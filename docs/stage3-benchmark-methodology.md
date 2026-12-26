# Stage 3 Autonomous Agent Benchmark Methodology

## 1. Overview & Benchmark Objective

The Stage 3 benchmark suite provides an automated, machine-verifiable evaluation of Stonic Reborn's autonomous agent runtime on the live Windows host. Rather than assessing conversational fluency or static heuristic keyword matching, this benchmark measures whether instructions produce verified side effects on disk, in the browser, in the operating system, or across persistent storage.

---

## 2. Evaluation Criteria & Rigor Standards

1. **External Effect Verification**: A task is never marked as `PASS` merely because the agent outputted a successful message. The test harness inspects:
   - File presence and exact byte contents on disk.
   - Operating system process exit codes and standard error.
   - Live browser DOM state mutations and extracted page text.
   - SQLite table persistence across distinct orchestrator session instances.
   - Real-time abort signal dispatch and process tree cleanup.
2. **Varied Task Phrasing**: Tasks use natural, generalized phrasing (e.g., *"Calculate 45 * 18"*, *"Modify file '...' replacing '...' with '...'"*) to verify generalized intention parsing.
3. **Execution Budgets & Cancellation**: Tasks operate under explicit step caps (default 15–30 steps) and monitor `AbortController` cancellation signals.

---

## 3. The 12 Benchmark Task Categories

| Task ID | Category | Task Name | Evaluation Method |
| :--- | :--- | :--- | :--- |
| **BENCH-01** | Factual & Arithmetic | Arithmetic Calculation | Verifies arithmetic calculation (`45 * 18 = 810`) without tool invocation. |
| **BENCH-02** | File Creation | Structured JSON File Creation | Creates `bench_config.json`, reads bytes from disk, verifies JSON parsing. |
| **BENCH-03** | File Editing | In-Place Text Replacement | Edits target line in `bench_edit_test.txt`, verifies string mutation on disk. |
| **BENCH-04** | Directory Inspection | Workspace Directory Listing | Calls `list_files`, verifies presence of workspace root artifacts. |
| **BENCH-05** | Python Execution | Python Factorial Script Execution | Writes script, executes via PowerShell runner, verifies observed stdout contains `720`. |
| **BENCH-06** | Browser Research | Web Research & Summarization | Launches Playwright Edge browser, searches DuckDuckGo, extracts text, closes cleanly. |
| **BENCH-07** | Multi-Step Pipeline | Multi-Stage Project & Execution | Creates folder, writes script, runs script, generates completion report with observed output. |
| **BENCH-08** | Error Recovery | Missing File Recovery | Attempts read of non-existent file, catches error, initiates recovery file creation. |
| **BENCH-09** | Persistent Memory | Cross-Session Knowledge Storage | Stores fact in Session 1 SQLite DB; verifies recall in distinct Session 2 instance. |
| **BENCH-10** | Visual Desktop Control | Controlled Visual Action Loop | Captures before screenshot, interacts with target control, captures after screenshot, verifies. |
| **BENCH-11** | Task Cancellation | Mid-Execution Abort | Starts task, issues `stop()`, asserts task halts immediately with `cancelled` status. |
| **BENCH-12** | Permission Enforcement | Destructive Operation Gate | Attempts file deletion without confirmation; asserts interception with `confirmation_required`. |

---

## 4. Benchmark Execution Command

The benchmark is executed directly via npm:
```cmd
npm run benchmark
```
Outputs are rendered to stdout in real-time and written to the machine-readable output:
`tests/benchmark/benchmark-results.json`
