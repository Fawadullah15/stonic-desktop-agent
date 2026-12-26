# Reference Feature Workflows: Stonic AI v3.1.16

## 1. Natural Language Task Execution Workflow

The reference application executes user tasks using an asynchronous event-driven lifecycle:

```
[User Input in Chat]
         │
         ▼
[Electron IPC: agent:run-task]
         │
         ▼
[Hermes Gateway / Agent Orchestrator]
         │
         ├────────► Emits: agent:start { taskId, instruction }
         │
         ▼
[8-Stage Planning & Tool Loop]
  1. System Prompt + SOUL.md injected
  2. Model call with JSON schema response format
  3. Thought generation ──► Emits: agent:thought
  4. Tool selection & invocation ──► Emits: agent:tool_call
  5. Tool execution on Windows host
  6. Tool observation capture ──► Emits: agent:tool_result
  7. Loop detection check (signature repetition >= 3)
  8. Final answer synthesis or next step iteration
         │
         ▼
[Task Completion]
  - Record history in SQLite task_history table
  - Emits: agent:done { taskId, status, response, steps }
```

---

## 2. Desktop Takeover & Computer Control Workflow (`stonic-computer`)

The desktop takeover subsystem operates as a persistent daemon communicating over stdio NDJSON:

### Stdio NDJSON Protocol
- **Spawn**: Electron launches `runner.py` with `PYTHONUNBUFFERED=1`.
- **Handshake**:
  1. `runner.py` initializes Windows DPI awareness via `user32.SetProcessDpiAwarenessContext(-4)` (Per-Monitor v2).
  2. Emits `{"event": "ready", "screen": {"width": 1920, "height": 1080}}`.
- **Task Dispatch**:
  1. Electron sends: `{"cmd": "run", "id": "t1", "task": "...", "max_steps": 50}`.
  2. Sidecar emits: `{"event": "task_started", "id": "t1"}`.
  3. Sidecar arms the Win32 low-level keyboard hook (`EscGuard.arm()`).
  4. Sidecar captures a desktop screenshot via Win32 GDI (`CreateCompatibleDC`, `BitBlt`).
  5. Action coordinates are calculated and executed via `user32.SetCursorPos` and `user32.mouse_event`.
  6. Interruption guard: between every step, the physical mouse position is checked. If $\Delta > 60\text{px}$, execution immediately halts with `{"event": "task_done", "status": "interrupted"}`.
  7. Physical Esc keypress: intercepted by `WH_KEYBOARD_LL` (checking `LLKHF_INJECTED == 0`), halts execution immediately with `{"event": "task_done", "status": "stopped"}`.
  8. Normal completion emits: `{"event": "task_done", "status": "done", "steps": N}`.

---

## 3. Browser Automation Workflow

- **Browser Engine**: Playwright Chromium with channel fallback (`msedge` → `chrome` → bundled).
- **Session Lifecycle**:
  1. `browserManager.ensureBrowser()` launches a headless or headed browser context with realistic User-Agent.
  2. `navigate(url)`: Loads URL with `domcontentloaded` wait and 30s timeout.
  3. `extractContent()`: Clones DOM, removes noise tags (`<script>`, `<style>`, `<nav>`, `<footer>`), and returns clean text content up to 30,000 characters.
  4. `click(selector)` and `fill(selector, text)`: Direct selector interaction with 10s element wait timeout.
  5. `searchWeb(query)`: Queries DuckDuckGo HTML search endpoint and extracts parsed search results (`title`, `snippet`, `url`).
  6. `close()`: Closes browser context and frees resources cleanly.

---

## 4. Knowledge Persistence & Memory Synchronization Workflow

- **Database Layer**: SQLite database (`AppData\Roaming\stonic_gen3\memory\memory.db`) with tables:
  - `memories`: Fact statements with confidence and timestamp.
  - `facts`: Curated knowledge entries organized by category.
  - `intentions`: Active user goals and follow-up tasks.
  - `task_history`: Audit log of all completed instructions, step counts, and outputs.
- **File Synchronization Layer**:
  - Automatically exports and updates `Documents\Stonic Data\SOUL.md` (agent personality and behavioral rules).
  - Automatically updates `Documents\Stonic Data\MEMORY.md` with active facts and unresolved intentions.

---

## 5. Security & Dangerous Operation Approval Workflow

- **Pre-execution Command Audit**:
  - Commands parsed against dangerous regex signatures (`format`, `rmdir /s /q`, `del /f /s /q \windows`).
  - Target paths validated using `validate_within_dir()` to prevent directory traversal outside allowed roots.
  - Destructive operations (`delete_file`, process killing) require explicit confirmation unless `confirmed: true` is passed.
- **Process Protection**:
  - `SystemMonitor.terminateProcess()` checks PID against critical Windows system executables (`csrss.exe`, `explorer.exe`, `lsass.exe`, `dwm.exe`). Any termination request for critical processes is rejected with a security error.
