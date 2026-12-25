<div align="center">

<br>

# KING AGENT

### Your AI workspace for building, researching, and automating.

Chat immediately in Guest Mode, or sign in for isolated coding workspaces, document retrieval, notes, personas, automations, and cross-platform desktop and mobile builds.

**Guest-ready · Multi-provider · Isolated Work sandboxes · Desktop & Mobile builds · Private by default**

<br>

<p>
  <a href="./docs/index.html"><strong>Project Landing Page</strong></a> ·
  <a href="#features"><strong>Features</strong></a> ·
  <a href="#cross-platform-apps"><strong>Desktop &amp; Mobile Apps</strong></a> ·
  <a href="#quick-start"><strong>Quick Start</strong></a> ·
  <a href="./docs/00-README.md"><strong>Documentation</strong></a>
</p>

<br>

<img src="./public/assets/aistudio/3e3cbf84-956e-4302-898f-56b1db813cc7_36820d68.jpg" width="100%" alt="KING AGENT AI workspace interface">

</div>

---

## Overview

**KING AGENT** is a unified, self-hosted AI workspace engineered for individuals and teams who want direct ownership over their models, data, workflows, and client applications.

Visitors can start chatting on the homepage immediately in **Guest Mode** with zero sign-up friction, while signed-in users and administrators unlock the full workspace: persistent chats, project folders, isolated **Work** task sandboxes, hybrid document search (RAG), collaborative notes, scheduled automations, custom personas, and security controls.

---

## Landing Page & Project Showcase

A dedicated landing page presenting the full KING AGENT architecture, capabilities, deployment workflows, and multi-OS builds is included in this repository:

- **GitHub / Static Landing Page:** [`docs/index.html`](./docs/index.html)
- **Live Web App Overview Route:** `/overview` (also accessible at `/landing`)

---

## Features

| Area | Capabilities |
| --- | --- |
| **Guest Access** | Chat on the homepage and organize local notes immediately without creating an account. |
| **Workspace Chat** | Streaming multi-model conversations, prompt queueing, response comparison, conversation forking, and deep-link tabs. |
| **Isolated Work** | Persistent project environments with file management, syntax-highlighted code editing, diffs, terminal execution, and live previews. |
| **Knowledge & RAG** | Upload and query PDF, Office, Markdown, HTML, CSV, and source code files using hybrid semantic and keyword retrieval. |
| **Notes & Library** | Markdown notebook with revision history, attachments, and quick AI editing alongside a centralized artifact and file library. |
| **Personas & Prompts** | Custom assistant profiles with dedicated system instructions, model bindings, memory, and reusable prompt libraries. |
| **Automations & Calendar** | Scheduled AI tasks delivered directly into chat sessions plus encrypted personal and shared calendars. |
| **Media & Voice** | Image generation and editing, speech-to-text dictation, and text-to-speech playback. |
| **Team & Security** | Role-based access control, administrator approval queues, bcrypt password hashing, AES-256-GCM encryption at rest, rate limiting, and audit logs. |

---

## Supported Providers & Models

KING AGENT avoids vendor lock-in and works across cloud APIs, OpenAI-compatible gateways, and local inference engines:

- **Cloud & API Providers:** Google Gemini, OpenAI, Anthropic, Groq, Mistral, DeepSeek, Meta, Modal, Baseten, Amazon Bedrock, OpenRouter, Hugging Face, GitHub Models, and Moonshot / Kimi.
- **Local Inference (Optional):** Ollama (`OLLAMA_ENABLED=true`), MLX LM on Apple Silicon, and `llama.cpp` endpoints.
- **Speech & Media:** ElevenLabs, Qwen3-TTS, Kyutai TTS, and ComfyUI.

---

## Cross-Platform Apps

Dedicated Electron and Python client applications live in [`king-agent-apps/`](./king-agent-apps/README.md):

| Platform | Target Output | Implementation |
| --- | --- | --- |
| **Linux** | `.AppImage`, `.image` | Native ELF launcher + self-extracting Python/Electron bundle |
| **Windows** | `.exe` | Electron (`electron-builder` NSIS/portable) + Python desktop (`pywebview` / `tkinter` + PyInstaller spec) |
| **macOS** | `.dmg` | Electron universal desktop package (`npm run dist:mac`) |
| **Android** | `.apk` | Python Kivy mobile client with Buildozer (`buildozer android debug`) |

Build local distribution packages with:

```bash
python3 king-agent-apps/build_all.py
```

See [`king-agent-apps/README.md`](./king-agent-apps/README.md) for running the desktop and mobile clients directly or building signed native installers per target OS.

---

## Quick Start

### Requirements

- **Node.js 22.22+** and **npm**
- **Python 3.11+** (optional, for desktop/mobile packaging in `king-agent-apps/`)
- **Ollama** (optional, for local offline models)

### Run from Source

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

- **Guest Mode:** Chat directly on `/` and manage local notes on `/notes` without signing in.
- **Account Creation:** The first user who creates an account becomes the workspace administrator; subsequent sign-ups can be reviewed and approved by an admin in **Settings -> User Management**.

### Build for Production

```bash
npm run build
npm start
```

---

## Project Structure

```text
.
├── frontend/          # React 19, TypeScript, Vite, Tailwind CSS workspace UI
├── backend/           # Express 5, TypeScript ESM API, persistence, Work engine
├── king-agent-apps/   # Electron & Python desktop/mobile clients and OS build scripts
├── plugins/           # Provider manifests (Gemini, OpenAI, Anthropic, etc.)
├── docs/              # Documentation & GitHub landing page (docs/index.html)
├── deploy/            # Docker Compose, reverse-proxy, and Work Computer configs
└── helm/              # Kubernetes Helm chart
```

---

## Documentation Hub

Every Markdown guide in the repository is organized under **KING AGENT**:

- **Central Documentation Index:** [`docs/00-README.md`](./docs/00-README.md) & all feature guides in [`docs/`](./docs/)
- **Interactive Landing Pages:** [`docs/index.html`](./docs/index.html) (GitHub / static preview) and `/overview` (live web route)
- **Desktop & Mobile Builds:** [`king-agent-apps/README.md`](./king-agent-apps/README.md) (Electron & Python apps for `.exe`, `.image`, `.AppImage`, `.dmg`, `.apk`)
- **Architecture, Design & Governance:** [`DESIGN.md`](./DESIGN.md), [`CHARTER.md`](./CHARTER.md), [`SECURITY.md`](./SECURITY.md), [`CONTRIBUTING.md`](./CONTRIBUTING.md), [`CONTRIBUTORS.md`](./CONTRIBUTORS.md), [`AGENTS.md`](./AGENTS.md), and [`CHANGELOG.md`](./CHANGELOG.md)
- **Deployment & Optional Model Servers:** [`deploy/work-computer/README.md`](./deploy/work-computer/README.md), [`.github/DOCKERHUB.md`](./.github/DOCKERHUB.md), [`.oss-scanner/threat_model.md`](./.oss-scanner/threat_model.md), and [`examples/`](./examples/)

---

## Ownership & Copyright

**Copyright © 2026 KING AGENT. All rights reserved.**
