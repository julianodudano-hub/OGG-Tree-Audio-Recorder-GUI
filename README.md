# OGG Tree Audio Recorder

**OGG Tree Audio Recorder** is a Python-based audio recording and replacement tool available in two versions: a **Standalone Desktop Application** for Windows and Linux, and a **Web Client-Server Application** accessible through a web browser on desktop and mobile devices.

It is designed to simplify workflows involving the previewing, recording, replacing, and organizing of `.ogg` audio files across complex, deeply nested directory structures.

Both versions allow users to work through audio files one by one while preserving the original directory hierarchy and filenames.

---

## 🎯 Purpose & Use Cases

OGG Tree Audio Recorder was developed to automate and simplify audio replacement workflows involving large collections of `.ogg` files.

### Key Use Cases

- **Game Localization & Voice Over:** Re-record dialogue lines, character voices, and voice-over assets stored across complex game directory structures.
- **Audio Modding:** Replace sound effects, music, dialogue, and other audio assets in games and applications.
- **Batch Sample Recording:** Record multiple audio files while maintaining their original filenames and directory locations.
- **Content Creation:** Quickly record replacement audio while comparing it against the original source.
- **Audio Asset Management:** Organize and process large collections of audio files without manually recreating directory structures.

---

## ✨ Key Features

### 📁 Automatic Directory Tree Mirroring

- Recursively scans the selected source directory for `.ogg` files.
- Automatically recreates the original subfolder hierarchy in the destination directory.
- Preserves original filenames and relative paths.
- Saves recordings in the corresponding destination folders.
- Eliminates the need to manually navigate or recreate nested directories.

### 🔢 Natural File Sorting

Uses natural sorting to arrange files in an intuitive order.

For example:

```text
file1.ogg
file2.ogg
file3.ogg
file10.ogg
file11.ogg
```

### 🎧 Dual Audio Playback

- Listen to the original source audio.
- Preview your newly recorded audio.
- Compare original and replacement recordings before continuing.
- Easily navigate between audio files.

### 🎙️ Built-in Audio Recording

- Direct microphone capture.
- Recording in 44.1 kHz stereo in the Standalone version.
- Audio buffering and encoding into OGG Vorbis format.
- Configurable maximum recording duration.
- Recording countdown and duration indicators.
- One-click manual recording termination.
- Automatic saving of completed recordings.

### 🌊 Waveform Visualization

- Visual representation of the selected audio track.
- Waveform-based audio navigation and preview.
- Waveform area adapted to the available screen space in the Web version.

### ⏮️ File Navigation

- Previous and Next controls.
- Reset Recording functionality.
- File position indicator (e.g. `File [1/45]`).
- Recording status indicators.
- Search and filtering of audio files in the Web version.

### 🌙 Modern User Interface

**Standalone Desktop Application:**
- Dark Mode interface built with CustomTkinter.
- Multithreaded execution to keep the interface responsive.
- Dedicated playback and recording controls.

**Web Application:**
- Browser-based interface built with FastAPI, HTML, CSS, and JavaScript.
- Responsive layout for desktop, tablets, and smartphones.
- Real-time recording and playback controls.
- Waveform visualization.
- Searchable audio file list.
- Recording progress indicators.
- Automatic and manual recording workflows.

---

## 🌐 Web Version — Client-Server Architecture

The Web version separates the application into a server and a browser-based client.

### Server Responsibilities

- Stores and manages the original audio files.
- Manages the destination directory.
- Scans and indexes `.ogg` files.
- Maintains the mirrored directory structure.
- Receives uploaded recordings from clients.
- Converts recordings into OGG Vorbis format using FFmpeg.
- Provides API endpoints for file navigation, playback, and recording management.

### Client Responsibilities

- Provides the user interface through a web browser.
- Captures audio using the device's microphone.
- Allows users to preview original and recorded audio.
- Sends completed recordings to the server.
- Displays waveform visualizations and recording status.
- Provides navigation and file management controls.

### Multi-Device Support

The Web version can be accessed from different devices connected to the server, including:

- Windows computers.
- Linux computers.
- Android smartphones.
- Other devices with a compatible modern web browser.

The microphone is accessed on the client device, meaning a smartphone can be used as the recording device while the server stores and manages the audio files.

**Note:** Browser microphone access generally requires HTTPS when connecting from another device. Localhost is treated as a secure context by modern browsers.

---

## 📱 Mobile Mode

The Web version includes a dedicated mobile-friendly interface designed for smaller screens.

### Mobile Features

- Compact interface designed to fit within the screen.
- No page scrolling during normal operation.
- Only the audio file list can be scrolled.
- Waveform visualization scales to the available screen height.
- Recording and playback controls remain accessible without scrolling.
- Larger touch-friendly buttons.
- Layout adapted for portrait and landscape orientations.
- Disabled pinch-to-zoom and double-tap zoom gestures.

The goal is to make the application comfortable to use on a smartphone without constantly scrolling or resizing the interface.

---

## 🔄 Workflow Overview

### Standalone Desktop Version

1. **Select Paths:** Choose the source folder containing original `.ogg` files and the destination folder for replacement recordings.
2. **Scan Structure:** The application indexes the audio files and creates a naturally sorted recording queue.
3. **Preview Original:** Listen to the selected source track.
4. **Record:** Capture a new version using the connected microphone.
5. **Preview Recording:** Listen to the new recording before continuing.
6. **Auto-Save:** Save the replacement audio under the original filename and mirrored directory path.
7. **Navigate:** Move to the next or previous file.
8. **Manage Recordings:** Reset or replace an existing recording when necessary.

### Web Version

1. **Start Server:** Launch the application server and select the source and destination directories.
2. **Connect Client:** Open the application in a web browser on a computer or mobile device.
3. **Browse Audio:** Select an audio file from the indexed list.
4. **Preview Original:** Listen to the original track.
5. **Record:** Capture audio using the microphone connected to the client device.
6. **Upload & Convert:** Send the recording to the server, where it is processed and saved as OGG Vorbis.
7. **Preview Result:** Listen to the replacement recording.
8. **Navigate:** Continue through the audio file queue.
9. **Manage Recordings:** Reset or replace recordings when needed.

---

## 🛠️ Technical Requirements

### Standalone Desktop Version

- Python 3.10+
- CustomTkinter — graphical user interface.
- Pygame — audio playback engine (SDL2).
- SoundDevice — microphone audio capture.
- SoundFile — audio file reading and OGG Vorbis encoding.
- NumPy — audio buffer processing.

### Web Version

- Python 3.10+
- FastAPI — backend API and server.
- Uvicorn — ASGI application server.
- Jinja2 — HTML template rendering.
- FFmpeg — audio conversion and OGG Vorbis encoding.
- HTML5 / CSS3 — user interface.
- JavaScript — browser-side application logic.
- MediaRecorder API — microphone recording in the browser.

---

## 🖥️ Platform Support

| Platform | Standalone Desktop | Web Client |
|---|---|---|
| Windows | ✅ | ✅ |
| Linux | ✅ | ✅ |
| macOS | Not officially supported | ✅ |
| Android | ❌ | ✅ |
| iOS / iPadOS | ❌ | Browser access, subject to compatibility |

The Web version runs on the server's operating system while clients connect through a browser.

---

## 🔒 Data & File Safety

- Original source files are preserved.
- Replacement recordings are stored separately in the destination directory.
- The server restricts file operations to the configured source and destination directories.
- The Web server should not be exposed directly to the public Internet without appropriate HTTPS protection and authentication.

---

## 🚀 Project Goals

OGG Tree Audio Recorder aims to provide a simple and efficient audio replacement workflow across desktop and mobile environments.

By combining automatic directory management, comparative audio playback, microphone recording, waveform visualization, and a browser-based client-server architecture, it eliminates much of the repetitive work involved in replacing large collections of audio assets.

**One audio file at a time. No manual folder recreation. No unnecessary file management.**
