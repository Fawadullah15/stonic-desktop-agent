# Implementation Plan: Stonic AI Reimplementation

## Phase 1: Environment & Project Scaffolding
- Initialize `package.json` with Electron, React 19, Vite, Tailwind CSS, Lucide icons, `better-sqlite3`, and `playwright`.
- Configure `vite.config.js` and Tailwind CSS configuration.
- Set up directory structure for main process, preload, renderer, and Python sidecar.

## Phase 2: Core Windows Backend & IPC Engine
- Implement `shell-runner.js`: PowerShell execution engine with UTF-8 encoding, parameter escaping, command validation, fallback to CMD, and `taskkill` process-tree termination.
- Implement file system services with support for `system-fs-op` (read, write, delete, append, list, exists, mkdir).
- Implement `memory-service.js` with SQLite database for long-term facts, turn history, intentions, and fallback to `Documents\Stonic Data\SOUL.md` and `MEMORY.md`.
- Implement `system-handlers.js` and `agent-handlers.js` exposing safe IPC to renderer via `preload.js`.

## Phase 3: Autonomous AI Agent Engine
- Implement `agent-orchestrator.js`:
  - Multi-step iterative plan-and-act loop.
  - Native tools: `powershell`, `read_file`, `write_file`, `edit_file`, `list_files`, `search_files`, `browser_open`, `browser_click`, `browser_extract`, `take_screenshot`, `memory_store`, `memory_recall`.
  - Configurable LLM adapter supporting OpenRouter, OpenAI, Groq, and Gemini.
  - Streaming step progress, thoughts, tool invocations, and tool results back to the renderer.

## Phase 4: Native Python Computer Use Sidecar & Overlay HUD
- Port `esc_guard.py`: Win32 low-level keyboard hook detecting hardware Escape key presses without blocking simulated Esc keys.
- Port `overlay_hud.py`: Win32 per-pixel layered alpha window with `WDA_EXCLUDEFROMCAPTURE`, glowing animated Sci-Fi aura, cursor comet trail, and top pill HUD.
- Port `runner.py`: NDJSON-driven desktop control agent with screenshot capture, coordinate scaling, safety interrupts (>60px mouse movement), and execution loop.
- Implement `computer-manager.js`: Lifecycle supervisor in Node.js managing the Python sidecar process.

## Phase 5: Complete Frontend UI (React 19 + Tailwind CSS)
- Build the dark glassmorphic Cyberpunk/Sci-Fi theme matching Stonic AI:
  - Sidebar with view switcher (Chat/Agent, Computer Tasks, Memories, Skills, System Monitor, Settings).
  - Main Chat/Agent view with message stream, code formatting, tool execution previews, and interactive prompt box with file attachment support.
  - Task Execution Timeline with live step indicators, thought logs, and action status.
  - Memory Explorer with view/add/delete interface for stored knowledge and persona editing.
  - Skills Manager displaying available skills, enabled toggles, and detail drawer.
  - System Monitor displaying live CPU/RAM stats, process explorer, and hardware details.
  - Settings Modal allowing user to configure API keys (Gemini, OpenRouter, OpenAI, Groq) and persona settings.

## Phase 6: Testing & Verification
- Unit and integration tests for shell runner, SQLite memory, agent loop, and IPC channels.
- Run the full application with Electron in development and verify all screens.
- Build production bundle.
