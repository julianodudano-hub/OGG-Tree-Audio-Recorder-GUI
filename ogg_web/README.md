# OGG Recorder Web

Webowy rejestrator: serwer przechowuje pliki źródłowe i wynikowe, a przeglądarka klienta nagrywa dźwięk z mikrofonu i wysyła go na serwer.

## Wymagania serwera

- Python 3.10+
- FFmpeg (zalecany i wymagany do konwersji nagrań z Chrome/Chromium do OGG)

Na Kubuntu/Ubuntu:

```bash
sudo apt update
sudo apt install ffmpeg
```

## Instalacja i uruchomienie

```bash
cd ogg_web
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python server.py --root /home/TWOJ_UZYTKOWNIK/Muzyka --host 0.0.0.0 --port 8000
```

Otwórz na komputerze serwera: `http://127.0.0.1:8000`.
Na innym urządzeniu w tej samej sieci otwórz: `http://IP_SERWERA:8000`.

`--root` wyznacza katalog nadrzędny widoczny w selektorze folderów. Dla bezpieczeństwa aplikacja nie pozwala przeglądać plików poza tym katalogiem.

## Jak działa nagrywanie

- Pliki źródłowe `.ogg` są wybierane z folderu na serwerze.
- Folder docelowy również jest wybierany na serwerze.
- Mikrofon jest pobierany przez przeglądarkę klienta (wymaga zgody użytkownika).
- Klient wysyła nagranie do serwera; serwer konwertuje je do OGG/Vorbis przez FFmpeg.
- Podfoldery i nazwy plików są zachowane.
- Zielony status jest wyliczany na podstawie istnienia niepustego pliku docelowego.

## Ważne: dostęp do mikrofonu

Przeglądarki wymagają bezpiecznego kontekstu dla mikrofonu. `localhost` działa lokalnie. Przy dostępie z innego urządzenia przez LAN użyj HTTPS (np. reverse proxy z certyfikatem) albo skonfiguruj zaufany certyfikat. Samo `http://IP_SERWERA:8000` może nie udostępnić mikrofonu w przeglądarce.

## Bezpieczeństwo

Nie wystawiaj serwera bezpośrednio do Internetu. Domyślnie aplikacja nie ma logowania ani HTTPS; używaj jej w zaufanej sieci lokalnej lub dodaj reverse proxy z uwierzytelnianiem i TLS.
