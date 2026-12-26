import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import http from 'http';
import { AgentOrchestrator } from '../src/main/services/agent-orchestrator.js';

test('Agent Scenario 1: Answers simple factual / arithmetic question without invoking tools', async () => {
  const orchestrator = new AgentOrchestrator();
  const res = await orchestrator.runTask('What is 15 + 27?');
  assert.equal(res.ok, true);
  assert.equal(res.steps, 1);
  assert.ok(res.response.includes('42'));
  assert.ok(res.response.includes('Local Fallback Planner'));
});

test('Agent Scenario 2: Performs single-step file creation operation and verifies on disk', async () => {
  const orchestrator = new AgentOrchestrator();
  const testFile = 'temp_scenario2_test.txt';
  try {
    const res = await orchestrator.runTask(`Create a file at "${testFile}" with content 'Unique validation string 9876'`);
    assert.equal(res.ok, true);
    assert.ok(fs.existsSync(testFile), 'File was created on disk');
    const content = fs.readFileSync(testFile, 'utf8');
    assert.equal(content, 'Unique validation string 9876');
  } finally {
    if (fs.existsSync(testFile)) fs.unlinkSync(testFile);
  }
});

test('Agent Scenario 3: Executes Phase 5 complex multi-step pipeline (folder + script + run + report)', async () => {
  const orchestrator = new AgentOrchestrator();
  const projectDir = 'temp_stage2_e2e';
  const scriptPath = path.join(projectDir, 'run_task.py');
  const reportPath = path.join(projectDir, 'completion_report.txt');

  try {
    const taskPrompt = `Create a temporary project folder "${projectDir}", write a Python script that prints 'STAGE2_VERIFIED_OUTPUT', run the script, verify its output, save a short completion report, and summarize the results.`;
    const res = await orchestrator.runTask(taskPrompt);

    assert.equal(res.ok, true);
    assert.ok(res.steps >= 3);
    assert.ok(res.response.includes('STAGE2_VERIFIED_OUTPUT'));

    // Verify files on disk
    assert.ok(fs.existsSync(scriptPath), 'Python script exists');
    assert.ok(fs.existsSync(reportPath), 'Completion report exists');

    const reportContent = fs.readFileSync(reportPath, 'utf8');
    assert.ok(reportContent.includes('Observed Output: STAGE2_VERIFIED_OUTPUT'));
    assert.ok(reportContent.includes('Status: Verified'));
  } finally {
    if (fs.existsSync(projectDir)) {
      fs.rmSync(projectDir, { recursive: true, force: true });
    }
  }
});

test('Agent Scenario 4: Error recovery from missing file observation', async () => {
  const orchestrator = new AgentOrchestrator();
  const res = await orchestrator.runTask('Inspect missing_nonexistent_data.txt file');
  assert.equal(res.ok, true);
  assert.ok(res.steps >= 1);
  assert.ok(res.response.length > 0);
});

test('Agent Scenario 5: Task cancellation halts execution immediately', async () => {
  const orchestrator = new AgentOrchestrator();
  const taskPromise = orchestrator.runTask('Create folder cancel_test, write script and run long task', { maxSteps: 20 });
  
  // Stop after slight delay
  await new Promise((r) => setTimeout(r, 80));
  orchestrator.stop();

  const res = await taskPromise;
  assert.equal(res.ok, false);
  assert.equal(res.status, 'cancelled');
  assert.ok(res.error.includes('cancelled'));
});

test('Agent Scenario 6: Real LLM provider integration with multi-turn tool calling protocol', async () => {
  let callCount = 0;
  // Mock LLM server implementing OpenAI/Gemini chat completions JSON protocol
  const mockServer = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      callCount++;
      res.writeHead(200, { 'Content-Type': 'application/json' });

      if (callCount === 1) {
        // First LLM call: model decides to call write_file tool
        const responseJson = {
          thought: 'I will write a greeting file to disk to complete the user instruction.',
          tool: 'write_file',
          params: { path: 'temp_mock_llm.txt', content: 'WRITTEN_BY_LLM_PROVIDER' },
          isFinal: false,
        };
        res.end(JSON.stringify({
          choices: [{ message: { content: JSON.stringify(responseJson) } }]
        }));
      } else {
        // Second LLM call: model receives tool output and finalizes
        const responseJson = {
          thought: 'File was written successfully. I will now inform the user.',
          tool: 'none',
          isFinal: true,
          finalResponse: 'LLM successfully wrote the greeting file.',
        };
        res.end(JSON.stringify({
          choices: [{ message: { content: JSON.stringify(responseJson) } }]
        }));
      }
    });
  });

  await new Promise((resolve) => mockServer.listen(0, '127.0.0.1', resolve));
  const port = mockServer.address().port;

  const orchestrator = new AgentOrchestrator();
  orchestrator.setConfig({
    provider: 'openai',
    apiKey: 'test-fake-key-for-mock-server',
    model: 'gpt-4o',
  });

  // Temporarily route axios to mock server
  const originalAxiosPost = (await import('axios')).default.post;
  const axios = (await import('axios')).default;
  axios.post = (url, data, config) => {
    return originalAxiosPost(`http://127.0.0.1:${port}/chat/completions`, data, config);
  };

  try {
    const res = await orchestrator.runTask('Write greeting file using configured AI provider');
    assert.equal(res.ok, true);
    assert.equal(callCount, 2, 'LLM was called twice: 1 for tool planning, 2 for observation synthesis');
    assert.equal(res.response, 'LLM successfully wrote the greeting file.');
    assert.ok(fs.existsSync('temp_mock_llm.txt'));
    assert.equal(fs.readFileSync('temp_mock_llm.txt', 'utf8'), 'WRITTEN_BY_LLM_PROVIDER');
  } finally {
    axios.post = originalAxiosPost;
    mockServer.close();
    if (fs.existsSync('temp_mock_llm.txt')) fs.unlinkSync('temp_mock_llm.txt');
  }
});
