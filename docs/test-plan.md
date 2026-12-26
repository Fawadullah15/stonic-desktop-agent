# Test & Verification Plan

## 1. Test Strategy Overview
This test plan validates functional parity, stability, security safeguards, and user experience across all core components of the reimplemented application.

## 2. Test Suites

### 2.1. Backend Service Tests
1. **Shell Runner Test**:
   - Verify standard PowerShell commands (`Get-Process`, `Get-Date`) return expected output and exit code 0.
   - Verify CMD-specific commands (`dir /b`, `%USERPROFILE%`) execute correctly via CMD fallback.
   - Verify long-running process termination (`taskkill` kills process tree cleanly).
   - Verify timeout enforcement.
2. **File System Service Test**:
   - Verify relative path normalization within `Documents\Stonic Data`.
   - Verify read, write, edit, delete, and directory listing operations.
3. **Memory Store Test**:
   - Verify SQLite schema initialization (`memories`, `intentions`, `turns`, `sessions`).
   - Verify adding, retrieving, searching, and deleting memories.
   - Verify `SOUL.md` and `MEMORY.md` bootstrap creation and reading.
4. **Agent Orchestrator Test**:
   - Verify iterative execution loop with mock and real LLM completions.
   - Verify tool selection, parameter validation, and result parsing.
   - Verify task cancellation and error handling.

### 2.2. Native Sidecar & Win32 Tests
1. **Esc Guard Test**:
   - Verify physical key filtering logic (`feed(VK_ESCAPE, down=True, injected=False)` triggers callback).
   - Verify programmatic keys (`injected=True`) pass through without stopping.
2. **Overlay HUD Test**:
   - Verify creation of layered window without crashing.
   - Verify `WDA_EXCLUDEFROMCAPTURE` affinity is set properly.
3. **Computer Sidecar NDJSON Test**:
   - Verify `ping` -> `pong`.
   - Verify `run` -> `task_started` -> `step` -> `task_done`.
   - Verify mouse movement interruption (>60px threshold).

### 2.3. Frontend & UI Tests
1. **Navigation & Views**:
   - Verify switching between Chat, Tasks, Memories, Skills, System, and Settings.
2. **Interactive Controls**:
   - Verify prompt submission, model selection, theme switching.
   - Verify skill toggling and memory search.
   - Verify system process listing and termination trigger.
3. **Build & Bundling**:
   - Verify Vite compilation completes with 0 errors.
   - Verify Electron launch runs cleanly without console crashes.
