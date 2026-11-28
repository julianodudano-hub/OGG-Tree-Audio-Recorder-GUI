from __future__ import annotations

import argparse
import os
import re
import shutil
import subprocess
import tempfile
import threading
from pathlib import Path
from typing import Optional

import soundfile as sf
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from starlette.requests import Request

APP_DIR = Path(__file__).resolve().parent
app = FastAPI(title="OGG Recorder Web")
templates = Jinja2Templates(directory=str(APP_DIR / "templates"))
app.mount("/static", StaticFiles(directory=str(APP_DIR / "static")), name="static")

ROOT = Path(os.environ.get("OGG_RECORDER_ROOT", str(Path.home()))).expanduser().resolve()
LOCK = threading.Lock()
ACTIVE_RECORDINGS: set[str] = set()


def safe_dir(raw: str) -> Path:
    """Resolve a directory and reject paths outside the configured server root."""
    candidate = (ROOT / raw).resolve() if raw else ROOT
    try:
        candidate.relative_to(ROOT)
    except ValueError:
        raise HTTPException(400, "Ścieżka wychodzi poza katalog serwera")
    if not candidate.exists() or not candidate.is_dir():
        raise HTTPException(404, "Folder nie istnieje")
    return candidate


def safe_file(base: Path, relative: str) -> Path:
    candidate = (base / relative).resolve()
    try:
        candidate.relative_to(base.resolve())
    except ValueError:
        raise HTTPException(400, "Nieprawidłowa ścieżka pliku")
    return candidate


def natural_key(value: str):
    return [int(part) if part.isdigit() else part.lower() for part in re.split(r"(\d+)", value)]


def audio_duration(path: Path) -> Optional[float]:
    try:
        return float(sf.info(str(path)).duration)
    except Exception:
        # ffprobe also handles formats that soundfile cannot inspect.
        ffprobe = shutil.which("ffprobe")
        if ffprobe:
            try:
                result = subprocess.run(
                    [ffprobe, "-v", "error", "-show_entries", "format=duration",
                     "-of", "default=noprint_wrappers=1:nokey=1", str(path)],
                    capture_output=True, text=True, timeout=10, check=True,
                )
                return float(result.stdout.strip())
            except Exception:
                pass
        return None


@app.get("/", response_class=HTMLResponse)
async def index(request: Request):
    return templates.TemplateResponse(
        request=request,
        name="index.html",
        context={"root_name": ROOT.name or str(ROOT)},
    )


@app.get("/api/config")
async def config():
    return {"root_name": ROOT.name or str(ROOT), "root": str(ROOT), "ffmpeg": bool(shutil.which("ffmpeg"))}


@app.get("/api/browse")
async def browse(path: str = ""):
    folder = safe_dir(path)
    dirs = []
    try:
        for item in folder.iterdir():
            if item.is_dir() and not item.name.startswith("."):
                rel = item.relative_to(ROOT).as_posix()
                dirs.append({"name": item.name, "path": rel})
    except PermissionError:
        raise HTTPException(403, "Brak uprawnień do odczytu folderu")
    dirs.sort(key=lambda x: natural_key(x["name"]))
    return {
        "current": folder.relative_to(ROOT).as_posix() if folder != ROOT else "",
        "parent": folder.parent.relative_to(ROOT).as_posix() if folder != ROOT else None,
        "directories": dirs,
    }


@app.get("/api/files")
async def list_files(src: str, dst: str):
    source_dir = safe_dir(src)
    destination_dir = safe_dir(dst)
    files = []
    try:
        for path in source_dir.rglob("*"):
            if path.is_file() and path.suffix.lower() == ".ogg":
                rel = path.relative_to(source_dir).as_posix()
                target = safe_file(destination_dir, rel)
                exists = target.is_file() and target.stat().st_size > 0
                files.append({
                    "path": rel,
                    "name": path.name,
                    "duration": audio_duration(path),
                    "recorded": exists,
                    "recorded_size": target.stat().st_size if exists else 0,
                })
    except PermissionError:
        raise HTTPException(403, "Brak uprawnień do odczytu folderu źródłowego")
    files.sort(key=lambda x: natural_key(x["path"]))
    done = sum(1 for item in files if item["recorded"])
    return {"files": files, "total": len(files), "done": done, "percent": (done / len(files) * 100) if files else 0}


@app.get("/api/audio")
async def get_audio(src: str, dst: str, path: str, kind: str = "source"):
    source_dir = safe_dir(src)
    destination_dir = safe_dir(dst)
    base = source_dir if kind == "source" else destination_dir if kind == "recorded" else None
    if base is None:
        raise HTTPException(400, "Nieznany typ audio")
    audio_path = safe_file(base, path)
    if not audio_path.is_file():
        raise HTTPException(404, "Plik nie istnieje")
    return FileResponse(audio_path, media_type="audio/ogg" if audio_path.suffix.lower() == ".ogg" else "application/octet-stream", filename=audio_path.name)


@app.post("/api/record")
async def upload_recording(
    src: str = Form(...),
    dst: str = Form(...),
    path: str = Form(...),
    audio: UploadFile = File(...),
):
    source_dir = safe_dir(src)
    destination_dir = safe_dir(dst)
    source_file = safe_file(source_dir, path)
    if not source_file.is_file() or source_file.suffix.lower() != ".ogg":
        raise HTTPException(404, "Nie znaleziono źródłowego pliku OGG")

    output_file = safe_file(destination_dir, path)
    output_file.parent.mkdir(parents=True, exist_ok=True)
    lock_key = str(output_file)
    with LOCK:
        if lock_key in ACTIVE_RECORDINGS:
            raise HTTPException(409, "Ten plik jest już nagrywany przez innego klienta")
        ACTIVE_RECORDINGS.add(lock_key)

    suffix = Path(audio.filename or "recording.webm").suffix or ".webm"
    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix, dir=str(output_file.parent)) as tmp:
            temp_path = Path(tmp.name)
            while chunk := await audio.read(1024 * 1024):
                tmp.write(chunk)

        if temp_path.stat().st_size == 0:
            raise HTTPException(400, "Otrzymano puste nagranie")

        # Convert browser recording (usually WebM/Opus or OGG/Opus) to OGG/Vorbis.
        ffmpeg = shutil.which("ffmpeg")
        if ffmpeg:
            converted = output_file.with_name(output_file.name + ".uploading.ogg")
            result = subprocess.run(
                [ffmpeg, "-y", "-i", str(temp_path), "-vn", "-c:a", "libvorbis", "-q:a", "5", str(converted)],
                capture_output=True, text=True,
            )
            if result.returncode != 0 or not converted.exists() or converted.stat().st_size == 0:
                converted.unlink(missing_ok=True)
                raise HTTPException(400, "Nie udało się przekonwertować nagrania. Szczegóły: " + result.stderr[-500:])
            os.replace(converted, output_file)
        else:
            # Firefox can provide OGG directly. Do not silently give WebM an .ogg extension.
            if suffix.lower() not in {".ogg", ".oga"}:
                raise HTTPException(500, "Serwer nie ma FFmpeg. Zainstaluj ffmpeg, aby konwertować nagrania przeglądarki do OGG.")
            os.replace(temp_path, output_file)
            temp_path = None

        return {"ok": True, "path": path, "size": output_file.stat().st_size, "duration": audio_duration(output_file)}
    finally:
        if temp_path:
            temp_path.unlink(missing_ok=True)
        with LOCK:
            ACTIVE_RECORDINGS.discard(lock_key)


@app.delete("/api/recording")
async def delete_recording(src: str, dst: str, path: str):
    """Delete only the recording corresponding to an existing source OGG."""
    source_dir = safe_dir(src)
    destination_dir = safe_dir(dst)
    source_file = safe_file(source_dir, path)
    if not source_file.is_file() or source_file.suffix.lower() != ".ogg":
        raise HTTPException(404, "Nie znaleziono źródłowego pliku OGG")

    output_file = safe_file(destination_dir, path)
    # Never allow this endpoint to remove the source, even if src and dst overlap.
    if output_file == source_file:
        raise HTTPException(400, "Folder źródłowy i docelowy wskazują ten sam plik")

    lock_key = str(output_file)
    with LOCK:
        if lock_key in ACTIVE_RECORDINGS:
            raise HTTPException(409, "Nie można usunąć pliku podczas nagrywania")
        if not output_file.is_file():
            raise HTTPException(404, "Nie znaleziono nagrania do usunięcia")
        try:
            output_file.unlink()
        except OSError as exc:
            raise HTTPException(500, f"Nie udało się usunąć nagrania: {exc}")

    # Remove now-empty subdirectories, but never remove the selected destination root.
    parent = output_file.parent
    while parent != destination_dir and destination_dir in parent.parents:
        try:
            parent.rmdir()
        except OSError:
            break
        parent = parent.parent

    return {"ok": True, "path": path}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Webowy rejestrator OGG")
    parser.add_argument("--host", default="0.0.0.0", help="Adres nasłuchiwania (domyślnie 0.0.0.0)")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--root", default=str(Path.home()), help="Katalog serwera, w którym można wybierać foldery")
    args = parser.parse_args()
    ROOT = Path(args.root).expanduser().resolve()
    ROOT.mkdir(parents=True, exist_ok=True)
    import uvicorn
    print(f"OGG Recorder działa: http://127.0.0.1:{args.port}")
    print(f"Dostęp z sieci lokalnej: http://IP_SERWERA:{args.port}")
    print(f"Foldery dostępne do wyboru: {ROOT}")
    uvicorn.run(app, host=args.host, port=args.port)
