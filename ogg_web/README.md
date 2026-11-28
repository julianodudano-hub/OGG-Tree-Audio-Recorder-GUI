# OGG Recorder Web

A web-based audio recorder where the server stores the original and recorded audio files, while the client's browser captures audio from its microphone and uploads it to the server.

## Server Requirements

- Python 3.10+
- FFmpeg (recommended and required for converting recordings from Chrome/Chromium to OGG)

On Kubuntu/Ubuntu:

```bash
sudo apt update
sudo apt install ffmpeg
```

## Installation & Setup

```bash
cd ogg_web
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python server.py --root /home/YOUR_USERNAME/Music --host 0.0.0.0 --port 8000
```

Open the application on the server computer:

`http://127.0.0.1:8000`

To access it from another device on the same local network, open:

`http://SERVER_IP:8000`

The `--root` argument defines the parent directory accessible through the folder selector. For security reasons, the application does not allow browsing files outside this directory.

## How Recording Works

- Original `.ogg` files are selected from a directory stored on the server.
- The destination directory is also selected on the server.
- Audio is captured through the client's browser using its microphone (with the user's permission).
- The client uploads the recording to the server, where it is converted to OGG/Vorbis using FFmpeg.
- Original filenames and subdirectory structures are preserved.
- The green recording status is determined by checking whether a non-empty destination file exists.

## Important: Microphone Access

Browsers require a secure context to access the microphone.

- `localhost` works for local access.
- When accessing the application from another device over a LAN, HTTPS is required (for example, through a reverse proxy with a certificate), or a trusted certificate must be configured.
- A plain `http://SERVER_IP:8000` connection may not provide microphone access in the browser.

## Security

Do not expose the server directly to the public Internet.

By default, the application does not include authentication or HTTPS. Use it only within a trusted local network, or configure a reverse proxy with authentication and TLS encryption for more secure access.
