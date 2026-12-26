# Architecture Specification: Reimplemented Desktop Application

## 1. System Overview

```mermaid
flowchart TD
    subgraph UI ["Frontend (React 19 + Tailwind CSS)"]
        Dashboard["Main Dashboard & Chat"]
        AgentHUD["Agent Activity HUD & Logs"]
        SettingsView["Settings (Models, API Keys, System)"]
        MemoryView["Memory & Knowledge Explorer"]
        SkillsView["Skills & Plugins Manager"]
        ProcessView["System & Process Monitor"]
    end

    subgraph Core ["Application Core (Node.js / Electron Backend)"]
        IPC["IPC & API Bridge Engine"]
        AgentEngine["Autonomous Agent Orchestrator"]
        SysRunner["Resilient PowerShell/CMD Shell Runner"]
        FileService["File System Operations Service"]
        MemoryDB["SQLite Persistent Memory & Vector/FTS Store"]
        BrowserService["Playwright Browser Automation Manager"]
    end

    subgraph Sidecar ["Native Windows Python Sidecar (Agent S3 / Computer Use)"]
        PyRunner["runner.py (Agent Loop & NDJSON Protocol)"]
        WinOverlay["overlay_hud.py (Layered Alpha Win32 Window)"]
        EscGuard["esc_guard.py (WH_KEYBOARD_LL Low-Level Hook)"]
        Grounding["Vision & Grounding Engine (UI-TARS / OCR)"]
    end

    UI <-->|IPC / WebSocket / NDJSON| Core
    Core <-->|Subprocess Stdio (NDJSON)| PyRunner
    PyRunner --> WinOverlay
    PyRunner --> EscGuard
    PyRunner --> Grounding
```

## 2. Directory Layout
```
stonic-desktop/
├── docs/
│   ├── reverse-engineering-findings.md
│   ├── feature-matrix.md
│   ├── architecture.md
│   ├── implementation-plan.md
│   └── test-plan.md
├── src/
│   ├── main/
│   │   ├── index.js                  # Electron main entry point
│   │   ├── preload.js                # Secure ContextBridge API
│   │   ├── ipc/
│   │   │   ├── agent-handlers.js     # Autonomous agent IPC
│   │   │   ├── computer-handlers.js  # Computer use & takeover IPC
│   │   │   ├── system-handlers.js    # Shell, process, and FS IPC
│   │   │   ├── memory-handlers.js    # SQLite memory & soul IPC
│   │   │   └── settings-handlers.js  # Configuration and API key IPC
│   │   └── services/
│   │       ├── agent-orchestrator.js # Autonomous planning & tool loop
│   │       ├── computer-manager.js   # Sidecar lifecycle & NDJSON bridge
│   │       ├── shell-runner.js       # PowerShell parser & execution
│   │       ├── memory-service.js     # SQLite database service
│   │       ├── browser-manager.js    # Playwright browser controller
│   │       └── paths.js              # Windows path management
│   ├── sidecar/
│   │   ├── runner.py                 # Computer use agent sidecar
│   │   ├── overlay_hud.py            # Win32 translucent layered HUD
│   │   └── esc_guard.py              # Win32 low-level keyboard hook
│   └── renderer/
│       ├── index.html                # App entry HTML
│       ├── src/
│       │   ├── App.jsx               # Main UI container
│       │   ├── main.jsx              # React 19 bootstrap
│       │   ├── components/
│       │   │   ├── Sidebar.jsx       # Navigation bar
│       │   │   ├── ChatInterface.jsx # AI Agent chat & task stream
│       │   │   ├── TaskTimeline.jsx  # Real-time task step visualizer
│       │   │   ├── SettingsModal.jsx # Multi-provider model configuration
│       │   │   ├── MemoryExplorer.jsx# Memory cards, facts & intentions
│       │   │   ├── SkillsManager.jsx # Skills toggle and editor
│       │   │   ├── SystemMonitor.jsx # Process list & hardware meters
│       │   │   └── OverlayHUD.jsx    # Pure web preview HUD component
│       │   ├── styles/
│       │   │   └── index.css         # Tailwind & glassmorphism theme
│       │   └── hooks/
│       │       └── useAgent.js       # Agent communication hook
├── package.json                      # Node dependencies & build scripts
└── vite.config.js                    # Vite bundler configuration
```

## 3. Communication Protocols
1. **Renderer <-> Main**:
   - `window.electronAPI.invoke(channel, payload)`
   - `window.electronAPI.on(channel, callback)`
2. **Main <-> Python Sidecar**:
   - Standard input: NDJSON commands (`run`, `stop`, `ping`, `shutdown`).
   - Standard output: NDJSON events (`booting`, `ready`, `task_started`, `step`, `task_done`, `error`).
3. **Main <-> External LLM APIs**:
   - Direct HTTP calls to OpenAI-compatible endpoints (OpenRouter, OpenAI, Groq, Ollama) and Gemini API.
