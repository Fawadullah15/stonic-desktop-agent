# Stonic AI Desktop Agent (Reborn) — v3.1.16 Clean-Room Reimplementation

A high-performance, independent clean-room reimplementation of the **Stonic AI v3.1.16** Windows desktop agent. Built with modern Electron, React 19, native Win32 `ctypes` Python automation, Playwright browser orchestration, native SQLite memory storage, and multi-provider autonomous LLM orchestration.

---

## 🚀 Quick Start

### Option 1: Native Electron Desktop App (Recommended)
Double-click `run-stonic.bat` or run:
```cmd
npm start
```
or
```cmd
npm run app
```
This launches the native desktop window using the bundled Electron v44 runtime.

### Option 2: Standalone Web Server & Desktop Web App
Start the high-performance local server:
```cmd
node scripts/serve-ui.cjs
```
Then visit **`http://127.0.0.1:4200`** in your browser, or launch it in borderless app window mode:
```cmd
node scripts/start-app.cjs
```

---

## 🤖 AI Provider Configuration

Stonic AI supports both cloud LLM providers and 100% local offline models. You can configure them via the **Settings (⚙)** modal in the UI or by setting environment variables.

| Provider | Default Model | Configuration / Environment Variable |
| :--- | :--- | :--- |
| **Google Gemini** | `gemini-1.5-pro` / `gemini-2.0-flash` | Set `GEMINI_API_KEY` in Settings or environment |
| **OpenRouter** | `anthropic/claude-3.5-sonnet` | Set `OPENROUTER_API_KEY` in Settings or environment |
| **OpenAI** | `gpt-4o` | Set `OPENAI_API_KEY` in Settings or environment |
| **Groq** | `llama-3.3-70b-versatile` | Set `GROQ_API_KEY` in Settings or environment |
| **Local Ollama** | `llama3` / `mistral` | Set URL `http://localhost:11434` (no key required) |
| **Built-in Planner** | *Local heuristic multi-step* | **Zero configuration required** (works out-of-the-box) |

---

## 🛠️ Architecture & Core Components

```
stonic-desktop/
├── bin/
│   └── electron/              # Bundled native Electron v44 runtime
├── dist-renderer/             # Compiled production React 19 UI
├── docs/                      # Architectural specs & reverse-engineering findings
├── scripts/
│   ├── serve-ui.cjs           # Express REST API & static server (port 4200)
│   ├── start-app.cjs          # Launcher with automatic Electron/Edge app detection
│   └── package-app.cjs        # Packaging & release verification script
├── src/
│   ├── main/
│   │   ├── index.cjs          # Electron Main Process & IPC handlers
│   │   ├── preload.cjs        # Secure ContextBridge IPC surface
│   │   └── services/
│   │       ├── agent-orchestrator.js  # Autonomous loop, tool dispatcher, multi-provider LLM
│   │       ├── browser-manager.js     # Playwright automation (Edge/Chrome/bundled)
│   │       ├── computer-manager.js    # Supervisor for native Python sidecar
│   │       ├── file-service.js        # File read/write/edit/delete, recursive search
│   │       ├── memory-service.js      # Native node:sqlite storage & SOUL.md sync
│   │       ├── paths.js               # Windows user data & Stonic Data directories
│   │       ├── shell-runner.js        # Resilient PowerShell/CMD execution & AST parser
│   │       └── system-monitor.js      # Windows host stats & process protection
│   ├── renderer/              # Modern React 19 UI source code (Vite + Tailwind)
│   └── sidecar/
│       ├── runner.py          # Zero-dependency Win32 ctypes mouse/keyboard automation
│       └── esc_guard.py       # Low-level Win32 keyboard hook (WH_KEYBOARD_LL) for ESC abort
├── tests/                     # 17 automated unit and end-to-end tests
└── run-stonic.bat             # One-click portable launcher batch script
```

---

## ⚡ Autonomous Execution Cycle

Stonic AI executes instructions using a continuous autonomous cycle:

$$\text{User Instruction} \longrightarrow \text{Task Planning} \longrightarrow \text{Tool Selection} \longrightarrow \text{Execution} \longrightarrow \text{Observation} \longrightarrow \text{Plan Update} \longrightarrow \text{Verification} \longrightarrow \text{Final Report}$$

### Available Agent Tools:
1. **`shell_exec`**: Runs PowerShell / CMD commands with syntax AST verification and process tree termination (`taskkill /T /F`).
2. **`file_op`**: Inspects, writes, edits, or deletes files with diff verification.
3. **`browser_search` & `browser_navigate`**: Performs web research using Microsoft Edge via Playwright.
4. **`computer_action`**: Controls mouse and keyboard via native Windows `user32` calls.
5. **`memory_store` & `memory_query`**: Persists learned facts and user preferences into SQLite and `SOUL.md`.

---

## 🛡️ Safety & Failsafes

1. **Dual-Layer Computer Takeover Abort**:
   - **Physical Escape Key (`Esc`)**: Monitored by a low-level Win32 keyboard hook (`WH_KEYBOARD_LL`). Injected synthetic Esc key events from automation are filtered out so that physical user presses immediately abort execution.
   - **Mouse Displacement Guard**: If the physical mouse moves more than 60 pixels from the agent's target coordinates, control is instantaneously returned to the user.
2. **Process Termination Protection**:
   - Critical Windows system processes (`explorer.exe`, `csrss.exe`, `lsass.exe`, `winlogon.exe`, `dwm.exe`, etc.) cannot be killed by the agent.
3. **Loop Detection & Step Limits**:
   - The agent detects repetitive tool calls and enforces explicit execution budgets (default 15 steps) with timeout cancellation.

---

## 🧪 Automated Test Suite

Run all automated unit and integration tests:
```cmd
npm test
```

### Verified Test Results (17/17 Passing):
- ✔ `AgentOrchestrator` can execute tool calls and return structured results
- ✔ `AgentOrchestrator` executes multi-step task loop and returns final response
- ✔ `BrowserManager` navigates to URL and extracts DOM content
- ✔ `E2E`: Web Server serves HTML frontend
- ✔ `E2E`: System Info endpoint returns Windows host stats
- ✔ `E2E`: Memory Store endpoints persist and query facts in SQLite
- ✔ `E2E`: Process list endpoint queries live Windows processes with protection markers
- ✔ `E2E`: Skills Registry endpoints list and toggle skills
- ✔ `E2E`: Memory Export produces full structured backup dump
- ✔ `E2E`: Autonomous Agent executes instruction and returns result
- ✔ `MemoryService` saves and retrieves memories correctly
- ✔ `MemoryService` reads and saves `SOUL.md` personality file
- ✔ `PowerShell Runner` executes basic commands and returns stdout with exitCode 0
- ✔ `PowerShell Runner` detects CMD syntax and falls back to `cmd.exe`
- ✔ `PowerShell Runner` captures exit codes correctly on failure
- ✔ `PowerShell Runner` handles command execution timeout
- ✔ `Python Runner Sidecar` starts and responds to ping with pong over NDJSON
