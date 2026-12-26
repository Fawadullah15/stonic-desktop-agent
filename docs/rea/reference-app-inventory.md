# Reference Application Inventory: Stonic AI v3.1.16

## 1. Application Identity & Metadata
- **Product Name**: Stonic AI (Tonic AI desktop distribution)
- **Product Version**: `3.1.16`
- **Internal Codename**: `stonic_gen3`
- **Installation Directory**: `C:\Users\Pc\AppData\Local\Programs\Stonic AI`
- **Application Executable**: `Stonic AI.exe` (190,574,592 bytes, 64-bit Electron binary)
- **Application Data Directory**: `C:\Users\Pc\AppData\Roaming\stonic_gen3`
- **User State & Knowledge Directory**: `C:\Users\Pc\Documents\Stonic Data`
- **Electron Version**: 34.x / Chromium 124.x
- **Embedded Python Runtime**: Python 3.11.9 (`resources\python-embedded\python.exe` and `resources\hermes-runtime\python\python.exe`)
- **Frontend Architecture**: React 19 SPA, TailwindCSS, Vite bundler (`dist\assets\index-*.js`)

---

## 2. Subsystem & Component Inventory

| Subsystem | Location | Runtime / Language | Description |
| :--- | :--- | :--- | :--- |
| **Electron Main Process** | `app.asar/electron/main.js` | Node.js (CommonJS / bytenode `main.jsc`) | Core supervisor managing window lifecycle, IPC dispatch, process supervision, and file system bridges. |
| **Preload Security Bridge** | `app.asar/electron/preload.js` | Node.js ContextBridge | Exposes 150+ explicit IPC channels with strict Context Isolation (`contextIsolation: true`, `nodeIntegration: false`). |
| **Hermes Multi-Agent Engine** | `resources/hermes-runtime` | Python 3.11 / FastAPI | Primary agent orchestration engine running on port 9119 (`http://127.0.0.1:9119`). Handles planning, tool dispatch, and streaming. |
| **Agent S3 Desktop Takeover** | `resources/stonic-computer` | Python 3.11 / Win32 / ctypes | Computer use agent operating over NDJSON stdio. Features screen capture, mouse/keyboard automation, and transparent HUD. |
| **Voice & Speech Microservice** | `resources/stonic-voice` | Python 3.11 / Pipecat / WebRTC | Local FastAPI service providing speech-to-text (Gemini Transcribe) and text-to-speech (Edge TTS / Gemini Live). |
| **Knowledge & Memory Store** | `AppData/Roaming/stonic_gen3/memory` | SQLite3 + Markdown flat files | Structured persistent database synchronized bidirectionally with `Documents\Stonic Data\SOUL.md` and `MEMORY.md`. |
| **React 19 Renderer** | `app.asar/dist/` | React 19, Lucide, TailwindCSS | Dark glassmorphism GUI (`#0A0D14`, `#121824`) featuring Sidebar, Live Chat Timeline, HUD, Memory Manager, and Settings. |

---

## 3. Reference Tool Surface Inventory (`hermes-runtime/src/tools`)

The reference application provides a structured tool registry with over 70 dedicated modules:

1. **System & Execution**:
   - `terminal_tool.py`: Executes PowerShell commands with UTF-8 encoding.
   - `read_terminal_tool.py`: Asynchronous reading of streaming terminal output.
   - `close_terminal_tool.py`: Clean process tree termination via `taskkill /pid <PID> /T /F`.
   - `code_execution_tool.py`: Sandboxed execution of Python and JavaScript snippets.
2. **File Operations**:
   - `file_tools.py` & `file_operations.py`: File read, write, edit, append, and line replacement.
   - `read_extract.py`: Selective text extraction from long files to prevent context exhaustion.
   - `patch_parser.py`: Unified diff applying and AST verification.
3. **Security & Boundary Enforcement**:
   - `path_security.py`: `validate_within_dir()` ensuring target paths resolve within authorized roots without `..` traversal.
   - `approval.py`: Interactive and programmatic confirmation gates for dangerous operations (`format`, `rmdir`, `taskkill`).
   - `threat_patterns.py` & `tirith_security.py`: Malicious instruction detection and input sanitization.
4. **Browser Automation**:
   - `browser_tool.py` & `browser_cdp_tool.py`: Playwright/CDP browser navigation, clicking, typing, and DOM extraction.
   - `browser_dialog_tool.py`: Handling JavaScript alerts, confirms, and prompts.
   - `url_safety.py`: Domain validation and URL sanitization.
5. **Desktop Takeover & Computer Use**:
   - `computer_use_tool.py`: Gateway dispatch to `stonic-computer` (`runner.py`).
   - `vision_tools.py`: Multimodal image encoding, OCR, and coordinate grounding.
   - `overlay_hud.py`: Win32 layered transparent window (`WS_EX_LAYERED | WDA_EXCLUDEFROMCAPTURE`).
   - `esc_guard.py`: Low-level keyboard hook (`WH_KEYBOARD_LL`) filtering physical Escape keys.
6. **Memory & Personality**:
   - `memory_tool.py`: SQLite memory storage, semantic search, intention tracking, and `SOUL.md` persona persistence.
   - `session_search_tool.py`: Historical task turn querying.

---

## 4. UI / Visual State Inventory
- **Window Dimensions**: Default `1400x900`, minimum `1024x700`, frame enabled, dark background `#0A0D14`.
- **Navigation Sidebar**:
  - `Chat / Agent`: Real-time chat input, streaming thought bubbles, tool invocation logs, and final responses.
  - `Computer Takeover`: Visual desktop takeover toggle with glowing HUD indicator and physical Esc warning.
  - `Memory & SOUL`: Knowledge table editor, category tags, and raw markdown editor for `SOUL.md`.
  - `Skills`: Toggle switches for individual tools (PowerShell, Filesystem, Browser, Desktop, Memory).
  - `System Monitor`: Host CPU%, RAM%, Uptime, and interactive process table with termination protection.
  - `Settings`: Model selection, API keys (Gemini, OpenRouter, OpenAI, Groq, Ollama), and connection testing.
