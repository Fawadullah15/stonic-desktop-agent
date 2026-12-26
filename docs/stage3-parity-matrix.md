# Stage 3 Parity Matrix: Reference Stonic AI vs. Stonic Reborn

## 1. Comparative Architecture & Engine Matrix

| Subsystem | Reference Stonic AI v3.1.16 | Stonic Reborn Implementation | Parity Assessment | Verification Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Desktop Shell** | Electron 34 with bytenode `main.jsc` | Electron v44 native binary in `bin/electron` | **Matches observed behavior** | Window creates and renders smoothly. |
| **IPC Bridge** | Preload ContextBridge with 150+ channels | Preload ContextBridge with channel allowlists | **Matches observed behavior** | Restricts `invoke` and `on` to safe channels. |
| **Agent Orchestration** | Hermes agent runtime on port 9119 | `AgentOrchestrator` native loop with multi-provider HTTP | **Matches observed behavior** | Implements 8-stage cycle, loop detection, and 30-step cap. |
| **LLM Provider Support** | OpenRouter, Gemini, OpenAI, Groq, Ollama | OpenRouter, Gemini, OpenAI, Groq, Ollama + Multimodal vision | **Matches observed behavior** | Supports JSON schema and image encoding in `formatMessagesForLLM`. |
| **Command Shell Runner** | PowerShell wrapper with CMD fallback | `shell-runner.js` with AST parsing & CMD fallback | **Matches observed behavior** | Exit code preservation and process-tree termination. |
| **Command Security** | Dangerous command detection & approval | `DANGEROUS_PATTERNS` regex & permission gate | **Matches observed behavior** | Rejects `format`, `rmdir C:\`, `del C:\Windows`. |
| **Filesystem Operations** | `file_tools.py` with `validate_within_dir` | `file-service.js` with path security & deletion limits | **Matches observed behavior** | Blocks deletion of critical Windows system directories. |
| **Browser Automation** | Playwright Chromium with stealth headers | Playwright Chromium with automatic Edge / Chrome channel | **Matches observed behavior** | Full 8-step lifecycle verified in test suite. |
| **Computer Control / Vision** | Agent S3 in Python using pyautogui & PIL | Native Win32 `ctypes` in `runner.py` (zero external deps) | **Matches observed behavior** | GDI screenshot capture to BMP, cursor movement, typing. |
| **Emergency Takeover Stop** | `WH_KEYBOARD_LL` low-level hook for physical Esc | `esc_guard.py` filtering physical Esc from synthetic keys | **Matches observed behavior** | Verified hook arming and cancellation signal. |
| **Takeover Mouse Guard** | Aborts takeover on user mouse move >60px | Hypotenuse mouse displacement check in `runner.py` | **Matches observed behavior** | Halts takeover and returns `interrupted` status. |
| **Visual Action Flow** | Multimodal screenshot analysis to action | `visual_action` tool (capture → act → capture → verify) | **Matches observed behavior** | Verified in BENCH-10 and unit test suite. |
| **Persistent Memory** | SQLite `memory.db` with `SOUL.md` sync | Native `node:sqlite` in WAL mode with `SOUL.md` sync | **Matches observed behavior** | Verified cross-session persistence in BENCH-09. |
| **Host System Monitor** | Host CPU/RAM stats and process explorer | `system-monitor.js` with critical process protection | **Matches observed behavior** | Prevents killing `explorer.exe` and system PIDs. |
| **UI Aesthetics & Theme** | Cyberpunk glassmorphism (`#0A0D14`, `#121824`) | React 19 UI with TailwindCSS and Cyberpunk theme | **Matches observed behavior** | Fully matches visual layout, sidebar, and HUD. |
| **Voice Interaction** | FastAPI Pipecat WebRTC voice server | Local Speech Synthesis in UI | **Partially matches** | Speech output supported; live WebRTC audio is optional. |
| **Mobile Remote Bridge** | Supabase real-time channel pairing | Local REST API and WebSocket events on port 4200 | **Partially matches** | Desktop local REST API fully active; Supabase optional. |

---

## 2. Parity Scorecard
- **Total Evaluated Capabilities**: 17
- **Matches Observed Behavior**: 15 / 17 (**88.2%**)
- **Partially Matches**: 2 / 17 (**11.8%**)
- **Missing / Fails Verification**: 0 / 17 (**0.0%**)
