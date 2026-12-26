import test from 'node:test';
import assert from 'node:assert/strict';
import { AgentOrchestrator } from '../src/main/services/agent-orchestrator.js';

test('AgentOrchestrator can execute tool calls and return structured results', async () => {
  const orchestrator = new AgentOrchestrator();

  // Test powershell tool execution
  const psResult = await orchestrator.executeTool('powershell', { command: 'echo "AGENT_PS_TEST"' });
  assert.equal(psResult.exitCode, 0);
  assert.match(psResult.stdout, /AGENT_PS_TEST/);

  // Test memory store tool execution
  const memResult = await orchestrator.executeTool('memory_store', { content: 'Agent remembered fact #42' });
  assert.ok(memResult.id);

  // Test memory recall tool execution
  const recallResult = await orchestrator.executeTool('memory_recall', { query: '#42' });
  assert.ok(recallResult.length >= 1);
});

test('AgentOrchestrator executes multi-step task loop and returns final response', async () => {
  const orchestrator = new AgentOrchestrator();
  const taskResult = await orchestrator.runTask('Check active system memory and processes');

  assert.equal(taskResult.ok, true);
  assert.ok(taskResult.steps >= 1);
  assert.ok(taskResult.response.length > 0);
});
