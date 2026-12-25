# KING AGENT — Desktop & Mobile Apps

Dedicated multi-platform workspace for **KING AGENT** using **Electron** and **Python**, targeting Windows (`.exe`), Linux (`.AppImage`, `.image`), macOS (`.dmg`), and Android (`.apk`).

> © 2026 KING AGENT. All rights reserved.

---

## Directory Structure

```text
king-agent-apps/
├── README.md
├── build_all.py                  # Multi-OS build & packaging orchestrator
├── electron/                     # Electron Desktop App (Windows .exe, Linux .AppImage/.image, macOS .dmg)
│   ├── package.json
│   ├── main.js
│   ├── preload.js
│   ├── offline.html
│   └── assets/icon.svg
├── python-desktop/               # Python 3 Desktop App (pywebview + tkinter fallback + PyInstaller .spec)
│   ├── king_agent_desktop.py
│   ├── king_agent_desktop.spec
│   └── requirements.txt
├── python-mobile/                # Python / Kivy Mobile App (Android .apk via Buildozer)
│   ├── main.py
│   ├── buildozer.spec
│   └── requirements.txt
└── dist/                         # Generated OS distribution outputs & BUILD-MANIFEST.json
    ├── windows/
    ├── linux/
    ├── macos/
    └── android/
```

---

## Running Directly (Development)

### 1. Electron Desktop App
```bash
cd king-agent-apps/electron
npm install
KING_AGENT_URL=http://localhost:3000 npm start
```

### 2. Python Desktop App
```bash
python3 king-agent-apps/python-desktop/king_agent_desktop.py --url http://localhost:3000
```
- Uses native WebView (`pywebview`) if installed, or automatically falls back to a built-in `tkinter` desktop client (supporting Guest Chat, Sign In, and Account Creation).

### 3. Python Mobile App (Preview on Desktop / Build for Android)
```bash
python3 king-agent-apps/python-mobile/main.py
```

---

## Building Native Installers

Run the orchestrator from the repo root:
```bash
python3 king-agent-apps/build_all.py
```

To compile **fully signed native binaries** with the target OS SDKs installed:

- **Windows `.exe` (Electron NSIS + Portable)**
  ```bash
  cd king-agent-apps/electron && npm install && npm run dist:win
  ```
- **Windows `.exe` (Python Standalone via PyInstaller on Windows)**
  ```bash
  cd king-agent-apps/python-desktop && pip install -r requirements.txt && pyinstaller king_agent_desktop.spec
  ```
- **Linux `.AppImage` / `.image`**
  ```bash
  cd king-agent-apps/electron && npm install && npm run dist:linux
  ```
- **macOS `.dmg` (on macOS)**
  ```bash
  cd king-agent-apps/electron && npm install && npm run dist:mac
  ```
- **Android `.apk` (requires Android SDK/NDK + Buildozer on Linux/WSL)**
  ```bash
  cd king-agent-apps/python-mobile && pip install -r requirements.txt && buildozer android debug
  ```
