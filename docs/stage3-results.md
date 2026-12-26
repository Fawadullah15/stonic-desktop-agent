# Stage 3 Autonomous Agent Benchmark Results

## 1. Test Execution Metadata
- **Suite**: Stonic Reborn Stage 3 Task Benchmark
- **Host OS**: Windows 10/11 x64 (`win32 10.0.26200`)
- **Runtime**: Node.js `v24.13.0`
- **Benchmark Command**: `npm run benchmark`
- **Output Artifact**: `tests/benchmark/benchmark-results.json`

---

## 2. Summary Statistics

| Metric | Result |
| :--- | :--- |
| **Total Benchmark Tasks** | 12 |
| **Tasks Passed** | **12** |
| **Tasks Failed** | **0** |
| **Pass Rate** | **100%** |
| **Automated Unit & Integration Tests (`npm test`)** | **31/31 Passed (100%)** |
| **Total Test Execution Duration** | ~22.9 seconds |

---

## 3. Individual Task Outcomes

| Task ID | Task Category & Name | Observed Outcome | Duration | Status |
| :--- | :--- | :--- | :--- | :--- |
| **BENCH-01** | Factual & Arithmetic: Arithmetic Calculation | Calculated `45 * 18 = 810` cleanly. | 4ms | **PASS** |
| **BENCH-02** | File Creation: Structured JSON Creation | Created `bench_config.json`; parsed content matches. | 109ms | **PASS** |
| **BENCH-03** | File Editing: In-Place Text Replacement | Replaced `TARGET_ALPHA` with `REPLACED_BETA` in file. | 92ms | **PASS** |
| **BENCH-04** | Directory Inspection: Workspace Listing | Returned files and folders in workspace. | 97ms | **PASS** |
| **BENCH-05** | Python Execution: Factorial Script & Run | Executed script; stdout `FACTORIAL_6_IS_720` verified in report. | 601ms | **PASS** |
| **BENCH-06** | Browser Research: Web Content Extraction | Navigated DuckDuckGo; extracted clean text. | 3,052ms | **PASS** |
| **BENCH-07** | Multi-Step Pipeline: Multi-Stage Project | Created project folder, script, executed, wrote report. | 593ms | **PASS** |
| **BENCH-08** | Error Recovery: Missing File Tool Recovery | Observed missing file; generated fallback recovery file. | 3,582ms | **PASS** |
| **BENCH-09** | Persistent Memory: Cross-Session Recall | Saved in session 1; recalled in distinct session 2. | 180ms | **PASS** |
| **BENCH-10** | Visual Desktop Control: Visual Action Loop | Screenshot before/after captured; target action verified. | 712ms | **PASS** |
| **BENCH-11** | Task Cancellation: Mid-Execution Abort | Halted mid-flight; returned `cancelled` status immediately. | 6,639ms | **PASS** |
| **BENCH-12** | Permission Enforcement: Destructive Operation Gate | Deletion intercepted; returned `[Permission Required]`. | 3ms | **PASS** |

---

## 4. Verification Evidence & Artifact Checks
- **File System**: Verified all temporary test files (`bench_config.json`, `bench_edit_test.txt`, `temp_benchmark_py`, `temp_multi_bench`) were properly written and cleaned up.
- **Process Management**: Verified zero orphan Python or PowerShell processes left running.
- **Memory Storage**: Verified SQLite database integrity in WAL mode with zero database lock conflicts.
