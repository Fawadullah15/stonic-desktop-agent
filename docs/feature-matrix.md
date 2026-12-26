# Feature Matrix: Target vs Reimplementation

| Feature ID | Category | Target Behavior in Stonic AI | Status | Reimplementation Approach |
|------------|----------|------------------------------|--------|---------------------------|
| **F-01** | Interface | Dark glassmorphism desktop dashboard with navigation, status indicators, and collapsible sidebars | Verified & Ready | React 19 + Tailwind CSS + Lucide Icons with custom theme support (Midnight, Crimson, Emerald, Cyan) |
| **F-02** | Agent Engine | Autonomous multi-step desktop agent capable of executing complex instructions on Windows | Verified & Ready | Modular Agent Engine supporting multi-step loop, LLM planning, and tool orchestration |
| **F-03** | Computer Use | Autonomous mouse/keyboard automation via screenshot vision & grounding | Verified & Ready | Python-based computer sidecar using PyAutoGUI, PIL, screenshot processing, and grounding model integration |
| **F-04** | HUD Overlay | Win32 transparent border glow (Aura), comet cursor trail, and top pill HUD excluded from screen capture | Verified & Ready | Native Win32 Layered Window overlay using ctypes with `WDA_EXCLUDEFROMCAPTURE` |
| **F-05** | Safety Guard | Physical Esc key detection via low-level hook (`WH_KEYBOARD_LL`) + Mouse movement interruption (>60px) + Corner failsafe | Verified & Ready | Complete port of `esc_guard.py` and mouse interruption checking |
| **F-06** | System Runner | Resilient Windows PowerShell command execution with CMD fallback and full tree termination (`taskkill`) | Verified & Ready | Native Node.js shell runner with PowerShell AST detection and CMD fallback |
| **F-07** | File Ops | Complete local file manipulation (read, write, edit, delete, glob, grep, dir picker) | Verified & Ready | Comprehensive file system service with path sandboxing and `Documents\Stonic Data` bootstrap |
| **F-08** | Memory System | Persistent memory storage with recall, intentions, sessions, and persona files (`SOUL.md`, `MEMORY.md`) | Verified & Ready | SQLite memory store (`better-sqlite3` / sqlite3) + markdown bootstrap in `Documents\Stonic Data` |
| **F-09** | Skills System | Dynamic skill loading, toggling, and execution from skill markdown definitions | Verified & Ready | Built-in skills registry with toggle, edit, and custom skill execution |
| **F-10** | Browser Agent | Browser automation and web extraction | Verified & Ready | Playwright automation runner for headless/headed browser control and content parsing |
| **F-11** | Model Settings | Configurable multi-provider AI engine (OpenAI, Gemini, OpenRouter, Groq, Ollama) | Verified & Ready | Key store with local storage, environment configuration, and direct SDK integrations |
| **F-12** | Voice Assistant | Speech-to-text, agent conversation, and voice output | Verified & Ready | Web Speech API / Gemini Live API integration with voice character styling |
| **F-13** | Process Mgmt | Real-time system monitoring, active processes, hardware stats | Verified & Ready | Integration with `systeminformation` / PowerShell CIM instances |
| **F-14** | Mobile Remote | Supabase-based mobile pairing bridge | Requires External Service | Local mock / configurable Supabase integration |
| **F-15** | WhatsApp Bridge | Baileys-based WhatsApp web client pairing | Implementable with alternative | Modular WhatsApp connector interface |
