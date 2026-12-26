# Reverse Engineering Findings: Stonic AI (Tonic AI) Desktop Application

## 1. Executive Summary & Target Discovery
- **Application Identity**: Stonic AI (Internal name: `stonic_gen3`, Product Version: `3.1.16`)
- **Installation Path**: `C:\Users\Pc\AppData\Local\Programs\Stonic AI`
- **Application Data**: `C:\Users\Pc\AppData\Roaming\stonic_gen3`
- **UserData & State**: `Documents\Stonic Data` (contains `SOUL.md`, `MEMORY.md`, and custom skills)
- **Application Framework**: Electron 34+ bundled with Node.js v20/v22 runtime, embedded Python 3.11 runtime, React 19 frontend, TailwindCSS, Vite build system.

---

## 2. Binary and Runtime Architecture
The installed application consists of three concurrent execution layers:
1. **Electron Main & Renderer Layer**:
   - `Stonic AI.exe` (Main entry point launching `electron/main.js` via `bytenode` compiled bytecode `main.jsc`).
   - Renderer loaded via `dist/index.html` communicating exclusively via secure context-isolated IPC (`preload.js` with allowlist enforcement of 150+ explicit channels).
   - React 19 SPA bundled in `dist/assets/index-CR5AOCEN.js` and styled with TailwindCSS in `dist/assets/index-BXVKf-ta.css`.
2. **Embedded Python Runtime (`resources/python-embedded`)**:
   - Independent Python 3.11 64-bit environment with packages: `gui-agents` (Agent S3), `pyautogui`, `pillow`, `pywin32`, `pywinauto`, `pytesseract`, `fastapi`, `uvicorn`, `pipecat-ai`, `numpy`.
3. **External Agent runtimes (`resources/hermes-runtime` & `resources/stonic-voice`)**:
   - Hermes multi-agent runtime communicating via REST (`http://127.0.0.1:9119`) and WebSockets (`ws://127.0.0.1:9119/api/ws`).
   - Voice assistant microservice running FastAPI on dynamic localhost port with shared secret token authorization.

---

## 3. Core Subsystems Identified

### 3.1. Computer-Use Autonomous Desktop Agent (`stonic-computer`)
- **Engine**: Implements `Agent S3` architecture from `gui-agents`.
- **Protocol**: NDJSON over `stdin`/`stdout`.
- **Inputs**: Task description string, `max_steps` (default 50), `overlay` toggle, `fast` mode.
- **Workflow**:
  1. Captures full-screen screenshot (`pyautogui.screenshot()`) resized to 1920x1080 with Lanczos filter.
  2. Planner LLM (GPT-5.6 / GPT-4o / Claude) produces structured 4-section plan:
     - `(Previous action verification)`
     - `(Screenshot Analysis)`
     - `(Next Action)`
     - `(Grounded Action)`
  3. Grounding model (`bytedance/ui-tars-1.5-7b` or local OCR via Tesseract) translates semantic target into pixel coordinates `(x, y)`.
  4. Coordinates are rescaled back to physical screen resolution (handling multi-monitor & Windows DPI scaling via `SetProcessDpiAwarenessContext(-4)`).
  5. Action code is executed in sandboxed Python namespace with interruptible sleep.
  6. Emits progress events: `booting`, `loading`, `ready`, `task_started`, `step`, `task_done`.
  7. Human safety features: FailSafe on screen corners, automatic interruption if user moves physical mouse by >60px, emergency physical Esc detection.

### 3.2. Win32 Transparent Takeover HUD (`overlay_hud.py` & `stonic_overlay.py`)
- Created using native Win32 API calls (`CreateWindowExW`, `UpdateLayeredWindow`, `SetWindowDisplayAffinity`).
- Key characteristics:
  - `WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE`.
  - Marked with `WDA_EXCLUDEFROMCAPTURE = 0x11` so the agent's screenshots never see the HUD or glowing borders, ensuring zero visual occlusion during planning.
  - Rendered using PIL RGBA premultiplied BGRA buffers with smooth animated Sci-Fi Glow (Aura), Comet mouse trail, and top pill HUD.
  - Low-level keyboard hook (`WH_KEYBOARD_LL` in `esc_guard.py`) intercepts physical hardware Escape keys (`LLKHF_INJECTED == 0`) while allowing programmatic simulated Escape keys to pass through untouched.

### 3.3. Hermes Agent Orchestrator & Multi-Agent Town
- Manages an agent workspace with tools: PowerShell execution, file operations (read/write/edit/glob/grep), browser automation via Playwright, WhatsApp bridge pairing, and memory.
- Bridges agent outputs to desktop UI and mobile remote via Supabase real-time channels.

### 3.4. Memory & Knowledge Core
- SQLite storage at `AppData\Roaming\stonic_gen3\memory\...\memory.db`.
- Features semantic recall, turn history, automatic digest summarization, intention tracking, and user profile sync.
- Flat file fallback in `Documents\Stonic Data\SOUL.md` (persona instructions) and `MEMORY.md`.

### 3.5. System Operations & Shell Runner
- Intelligent Windows command runner:
  - Executes commands in PowerShell with UTF-8 encoding.
  - Detects CMD-specific syntax (`%VAR%`, `dir /s`, etc.) or parse errors and falls back to `cmd.exe` seamlessly.
  - Kills complete process trees on cancellation using `taskkill /pid <PID> /T /F`.
- File system operations (`system-fs-op`): read, write, append, delete, rename, list, file picker dialogs, and automated template variable path resolution.

### 3.6. Voice Engine (`stonic-voice`)
- FastAPI server running on localhost with WebRTC connection via Pipecat.
- Speech-to-text with Gemini Transcribe, Text-to-speech with Gemini 3.8 Flash TTS / Gemini Live, and dynamic character delivery.

---

## 4. UI/UX Visual Specification
- Dark Sci-Fi / Cyberpunk glassmorphism aesthetic (`#0A0D14`, `#121824`, `#1A2234`, border `#2A364F`).
- Primary accents:
  - Live/Active: Electric Blue (`#0A84FF`, `#4FB3FF`)
  - Success/Done: Emerald Green (`#30D158`, `#3DD66E`)
  - Warning/Stopped: Amber/Orange (`#FF9F0A`, `#FFB340`)
  - Error/Failed: Crimson Red (`#FF453A`, `#FF6961`)
- Typography: Inter font family with crisp monospace code blocks.
- Layout: Sidebar navigation with collapsible panels, top activity bar, real-time agent console, interactive prompt bar, and status indicators.
