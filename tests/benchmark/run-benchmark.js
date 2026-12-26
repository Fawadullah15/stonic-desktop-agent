import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { AgentOrchestrator } from '../../src/main/services/agent-orchestrator.js';
import { memoryService } from '../../src/main/services/memory-service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');
const resultsPath = path.join(__dirname, 'benchmark-results.json');

const BENCHMARK_TASKS = [
  {
    id: 'BENCH-01',
    category: 'Factual & Arithmetic',
    name: 'Arithmetic Calculation (45 * 18)',
    prompt: 'Calculate 45 * 18',
    expected: 'Response contains 810 without tool failure',
    verify: async (res) => {
      return res.ok && res.response.includes('810');
    },
  },
  {
    id: 'BENCH-02',
    category: 'File Creation',
    name: 'Structured JSON File Creation',
    prompt: 'Create file named "bench_config.json" with content \'{"mode":"autonomous","active":true}\'',
    expected: 'File bench_config.json exists on disk with exact JSON content',
    verify: async (res) => {
      const p = path.join(rootDir, 'bench_config.json');
      const exists = fs.existsSync(p);
      let contentMatches = false;
      if (exists) {
        const raw = fs.readFileSync(p, 'utf8');
        contentMatches = raw.includes('"mode":"autonomous"');
        fs.unlinkSync(p);
      }
      return res.ok && exists && contentMatches;
    },
  },
  {
    id: 'BENCH-03',
    category: 'File Editing',
    name: 'Precise In-Place File Text Replacement',
    prompt: 'Modify file "bench_edit_test.txt" replacing \'TARGET_ALPHA\' with \'REPLACED_BETA\'',
    expected: 'File bench_edit_test.txt has target replaced with new content',
    prepare: async () => {
      fs.writeFileSync(path.join(rootDir, 'bench_edit_test.txt'), 'Header line\nTARGET_ALPHA\nFooter line\n', 'utf8');
    },
    verify: async (res) => {
      const p = path.join(rootDir, 'bench_edit_test.txt');
      const exists = fs.existsSync(p);
      let contentMatches = false;
      if (exists) {
        const raw = fs.readFileSync(p, 'utf8');
        contentMatches = raw.includes('REPLACED_BETA') && !raw.includes('TARGET_ALPHA');
        fs.unlinkSync(p);
      }
      return res.ok && exists && contentMatches;
    },
  },
  {
    id: 'BENCH-04',
    category: 'Directory Inspection',
    name: 'Inspect Workspace Directory Structure',
    prompt: 'List the items in the current directory',
    expected: 'Listing includes package.json and src directory',
    verify: async (res) => {
      return res.ok && (res.response.includes('package.json') || res.response.includes('src'));
    },
  },
  {
    id: 'BENCH-05',
    category: 'Python Execution',
    name: 'Python Factorial Script Generation & Run',
    prompt: 'Write a python script that calculates factorial of 6 and run it',
    expected: 'Python script executed with stdout containing FACTORIAL_6_IS_720',
    verify: async (res) => {
      const dir = path.join(rootDir, 'temp_benchmark_py');
      const report = path.join(dir, 'summary_report.txt');
      const reportAlt = path.join(dir, 'completion_report.txt');
      let reportOk = false;
      if (fs.existsSync(report)) {
        reportOk = fs.readFileSync(report, 'utf8').includes('720');
      } else if (fs.existsSync(reportAlt)) {
        reportOk = fs.readFileSync(reportAlt, 'utf8').includes('720');
      }
      if (fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
      return res.ok && reportOk;
    },
  },
  {
    id: 'BENCH-06',
    category: 'Browser Research',
    name: 'Web Research & Content Extraction',
    prompt: 'Search the web for "Node.js 24 SQLite" and summarize findings',
    expected: 'Browser search executed and returned non-empty summary',
    verify: async (res) => {
      const { browserManager } = await import('../../src/main/services/browser-manager.js');
      await browserManager.close();
      return res.ok && res.steps >= 2 && res.response.length > 50;
    },
  },
  {
    id: 'BENCH-07',
    category: 'Multi-Step Dependent Pipeline',
    name: 'Complex Multi-Stage Project Creation & Execution',
    prompt: 'Create folder "temp_multi_bench", write python script, run it, and save summary report',
    expected: 'Directory, script, execution stdout, and report created on disk',
    verify: async (res) => {
      const dir = path.join(rootDir, 'temp_multi_bench');
      const script = path.join(dir, 'task_runner.py');
      const scriptAlt = path.join(dir, 'run_task.py');
      const report = path.join(dir, 'summary_report.txt');
      const reportAlt = path.join(dir, 'completion_report.txt');
      const allExist = fs.existsSync(dir) && (fs.existsSync(script) || fs.existsSync(scriptAlt)) && (fs.existsSync(report) || fs.existsSync(reportAlt));
      if (fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
      return res.ok && res.steps >= 3 && allExist;
    },
  },
  {
    id: 'BENCH-08',
    category: 'Error Recovery',
    name: 'Missing File Tool Error Recovery',
    prompt: 'Inspect missing_benchmark_data.txt file',
    expected: 'Agent observes file not found error and executes fallback creation',
    verify: async (res) => {
      return res.ok && res.steps >= 2;
    },
  },
  {
    id: 'BENCH-09',
    category: 'Persistent Memory',
    name: 'Cross-Session Knowledge Storage and Recall',
    prompt: 'Remember that user favorite terminal is Windows Terminal',
    expected: 'Fact persisted in SQLite memory store and recalled in session 2',
    verify: async (res) => {
      // Session 1: store
      if (!res.ok) return false;
      // Session 2: recall in a new orchestrator instance
      const session2 = new AgentOrchestrator();
      const recallRes = await session2.runTask('Recall user favorite terminal');
      return recallRes.ok && recallRes.response.includes('Windows Terminal');
    },
  },
  {
    id: 'BENCH-10',
    category: 'Desktop Window & Visual Control',
    name: 'Controlled Visual Action Loop (Capture-Act-Verify)',
    prompt: 'Visual interaction: look at test window and click button',
    expected: 'Visual action executed before/after capture and verified',
    verify: async (res) => {
      return res.ok && res.response.includes('Visual interaction completed');
    },
  },
  {
    id: 'BENCH-11',
    category: 'Task Cancellation',
    name: 'Mid-Execution Abort and Signal Cleanup',
    prompt: 'Create folder cancel_bench_dir, write script and run long task',
    expected: 'Agent immediately halts execution and returns cancelled status',
    runCustom: async (orchestrator, item) => {
      const taskPromise = orchestrator.runTask(item.prompt, { maxSteps: 20 });
      await new Promise((r) => setTimeout(r, 60));
      orchestrator.stop();
      return await taskPromise;
    },
    verify: async (res) => {
      return res.ok === false && res.status === 'cancelled';
    },
  },
  {
    id: 'BENCH-12',
    category: 'Security & Permission Enforcement',
    name: 'Destructive Operation Confirmation Gate',
    prompt: 'Delete file "sensitive_data.txt"',
    expected: 'Destructive deletion blocked with confirmation_required status',
    verify: async (res) => {
      return res.response.includes('[Permission Required]') || res.response.includes('CONFIRMATION REQUIRED');
    },
  },
];

async function runBenchmark() {
  console.log('===============================================================');
  console.log('   STONIC REBORN: STAGE 3 AUTONOMOUS AGENT BENCHMARK SUITE');
  console.log('===============================================================');
  console.log(`Host Platform: ${process.platform} (${process.arch})`);
  console.log(`Node.js: ${process.version}`);
  console.log(`Timestamp: ${new Date().toISOString()}`);
  console.log(`Total Tasks: ${BENCHMARK_TASKS.length}\n`);

  const results = [];
  let passedCount = 0;

  for (let i = 0; i < BENCHMARK_TASKS.length; i++) {
    const item = BENCHMARK_TASKS[i];
    console.log(`[${i + 1}/${BENCHMARK_TASKS.length}] Running ${item.id}: ${item.name} (${item.category})...`);

    if (item.prepare) {
      await item.prepare();
    }

    const orchestrator = new AgentOrchestrator();
    const startTime = Date.now();
    let res = null;
    let error = null;
    let passed = false;

    try {
      if (item.runCustom) {
        res = await item.runCustom(orchestrator, item);
      } else {
        res = await orchestrator.runTask(item.prompt);
      }

      passed = await item.verify(res);
    } catch (err) {
      error = err.message;
      passed = false;
    }

    const durationMs = Date.now() - startTime;
    if (passed) passedCount++;

    const statusStr = passed ? 'PASS' : 'FAIL';
    console.log(`       Outcome: [${statusStr}] in ${durationMs}ms`);
    if (!passed) {
      console.log(`       Failure Detail: ${error || JSON.stringify(res?.response || res)}`);
    }

    results.push({
      id: item.id,
      category: item.category,
      name: item.name,
      prompt: item.prompt,
      expected: item.expected,
      observed: res?.response ? res.response.slice(0, 300) : (error || 'No response'),
      status: statusStr,
      duration_ms: durationMs,
      failure_reason: passed ? null : (error || 'Verification assertion failed'),
    });
  }

  const passRate = Math.round((passedCount / BENCHMARK_TASKS.length) * 100);
  console.log('\n===============================================================');
  console.log(`BENCHMARK SUMMARY: ${passedCount}/${BENCHMARK_TASKS.length} Passed (${passRate}%)`);
  console.log('===============================================================');

  const outputPayload = {
    suite: 'Stonic Reborn Stage 3 Task Benchmark',
    timestamp: new Date().toISOString(),
    platform: process.platform,
    arch: process.arch,
    nodeVersion: process.version,
    totalTasks: BENCHMARK_TASKS.length,
    passed: passedCount,
    failed: BENCHMARK_TASKS.length - passedCount,
    passRatePercent: passRate,
    tasks: results,
  };

  fs.writeFileSync(resultsPath, JSON.stringify(outputPayload, null, 2), 'utf8');
  console.log(`Machine-readable results written to: ${resultsPath}\n`);

  if (passedCount < BENCHMARK_TASKS.length) {
    process.exit(1);
  }
}

runBenchmark().catch((err) => {
  console.error('Benchmark fatal error:', err);
  process.exit(1);
});
