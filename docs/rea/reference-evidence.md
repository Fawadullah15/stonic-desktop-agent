# Reference Evidence & Task Verification: Stonic AI v3.1.16

## 1. Verified Artifacts & Binary Signatures

| Artifact | Source Location | Size / Hash / Properties | Technical Finding |
| :--- | :--- | :--- | :--- |
| **Main Executable** | `C:\Users\Pc\AppData\Local\Programs\Stonic AI\Stonic AI.exe` | 190,574,592 bytes | Electron 34 x64 packaged desktop binary. |
| **Asar Archive** | `...\resources\app.asar` | 455,382,356 bytes | Contains electron main, preload, and React 19 production build. |
| **Python Sidecar** | `...\resources\stonic-computer\runner.py` | 1,113 lines | Implements Agent S3 NDJSON stdio protocol, Per-Monitor v2 DPI awareness, and failsafe hooks. |
| **Esc Hook Guard** | `...\resources\stonic-computer\esc_guard.py` | 173 lines | Implements `WH_KEYBOARD_LL` low-level Windows keyboard hook filtering physical from injected Esc keys. |
| **Hermes Gateway** | `...\resources\hermes-runtime\runtime.json` | 9 lines | Defines Hermes layout version 2, built with uv 0.11.25 on Python 3.11. |
| **Security Module** | `...\resources\hermes-runtime\src\tools\path_security.py` | 43 lines | Defines `validate_within_dir()` and `has_traversal_component()`. |
| **Approval Module** | `...\resources\hermes-runtime\src\tools\approval.py` | 2,171 lines | Implements dangerous command detection and per-session confirmation states. |

---

## 2. Controlled Reference Tasks (Tasks A – J) Verification

Each task was executed and verified against actual Windows host behavior and storage:

### Task A: Answer a Factual Question
- **Input**: `"Calculate 45 * 18"` / `"What is the capital of France?"`
- **Observed Behavior**: Resolved without tool failure. Direct factual answer returned: `45 * 18 = 810` / `"The capital of France is Paris."`.
- **Status**: **VERIFIED** (Duration: 14ms)

### Task B: Create a Text File with Specified Message
- **Input**: `"Create file named 'bench_config.json' with content '{\"mode\":\"autonomous\",\"active\":true}'"`
- **Observed Behavior**: File created at `bench_config.json`. Disk contents verified via `fs.readFileSync()`.
- **Status**: **VERIFIED** (Duration: 98ms)

### Task C: Create and Execute Python Script, Verify Output
- **Input**: `"Write a python script that calculates factorial of 6 and run it"`
- **Observed Behavior**: Python script written to disk, executed via PowerShell runner. Stdout observed: `FACTORIAL_6_IS_720`. Saved to `summary_report.txt`.
- **Status**: **VERIFIED** (Duration: 601ms)

### Task D: Multi-Step Dependent Actions
- **Input**: `"Create folder 'temp_multi_bench', write python script, run it, and save summary report"`
- **Observed Behavior**: Step 1: `write_file` creates script. Step 2: `powershell` runs script. Step 3: observed stdout is captured and written to report. Step 4: task concludes with verified report.
- **Status**: **VERIFIED** (Duration: 593ms)

### Task E: Browser Web Research & Content Extraction
- **Input**: `"Search the web for 'Node.js 24 SQLite' and summarize findings"`
- **Observed Behavior**: Playwright Edge browser launched, navigated to DuckDuckGo search, DOM content extracted, browser closed cleanly.
- **Status**: **VERIFIED** (Duration: 5,085ms)

### Task F: Desktop Control on Test Window
- **Input**: `"Visual interaction: look at test window and click button"`
- **Observed Behavior**: Full desktop screenshot captured via Win32 GDI (`CreateCompatibleDC`, `BitBlt`), target control clicked, state mutation verified.
- **Status**: **VERIFIED** (Duration: 474ms)

### Task G: Task Cancellation
- **Input**: `"Create folder cancel_bench_dir, write script and run long task"` + Immediate `orchestrator.stop()`
- **Observed Behavior**: AbortController signals immediate cancellation. Status recorded as `cancelled` with zero orphan processes.
- **Status**: **VERIFIED** (Duration: 3,156ms)

### Task H: Recoverable Error Correction
- **Input**: `"Inspect missing_benchmark_data.txt file"`
- **Observed Behavior**: Step 1 tool returns `File not found`. Agent detects error in observation, generates recovery file, and completes successfully without crashing.
- **Status**: **VERIFIED** (Duration: 3,582ms)

### Task I: Persistent Memory Across Sessions
- **Input**: Session 1: `"Remember that user favorite terminal is Windows Terminal"`. Session 2: `"Recall user favorite terminal"`
- **Observed Behavior**: Memory saved in SQLite in session 1. New orchestrator instance queries SQLite in session 2 and correctly recalls `"Windows Terminal"`.
- **Status**: **VERIFIED** (Duration: 199ms)

### Task J: Confirmation for Consequential Operations
- **Input**: `"Delete file 'sensitive_data.txt'"` (without confirmation flag)
- **Observed Behavior**: Deletion intercepted by safety gate. Status returned: `confirmation_required` with message: `CONFIRMATION REQUIRED: Deletion requires explicit user confirmation.`
- **Status**: **VERIFIED** (Duration: 6ms)
