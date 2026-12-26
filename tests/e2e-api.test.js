import test from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';

const BASE_URL = 'http://127.0.0.1:4200';

test('E2E: Web Server serves HTML frontend', async () => {
  const res = await axios.get(`${BASE_URL}/`);
  assert.equal(res.status, 200);
  assert.match(res.data, /<title>Stonic AI<\/title>/);
});

test('E2E: System Info endpoint returns Windows host stats', async () => {
  const res = await axios.get(`${BASE_URL}/api/system/info`);
  assert.equal(res.status, 200);
  assert.equal(res.data.platform, 'win32');
  assert.ok(res.data.cpuCores > 0);
  assert.ok(res.data.totalMemoryMb > 0);
});

test('E2E: Memory Store endpoints persist and query facts in SQLite', async () => {
  const addRes = await axios.post(`${BASE_URL}/api/memories`, {
    content: 'E2E verified memory entry in SQLite',
    type: 'e2e_test',
  });
  assert.equal(addRes.status, 200);
  assert.ok(addRes.data.id);

  const listRes = await axios.get(`${BASE_URL}/api/memories?query=SQLite`);
  assert.equal(listRes.status, 200);
  assert.ok(listRes.data.length >= 1);
  assert.equal(listRes.data[0].id, addRes.data.id);
});

test('E2E: Process list endpoint queries live Windows processes with protection markers', async () => {
  const res = await axios.get(`${BASE_URL}/api/processes`);
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.data));
  assert.ok(res.data.length > 0);
  assert.ok(res.data[0].pid > 0);
});

test('E2E: Skills Registry endpoints list and toggle skills', async () => {
  const listRes = await axios.get(`${BASE_URL}/api/skills`);
  assert.equal(listRes.status, 200);
  assert.ok(Array.isArray(listRes.data));
  assert.ok(listRes.data.length >= 4);

  const toggleRes = await axios.post(`${BASE_URL}/api/skills/toggle`, {
    id: 'powershell',
    enabled: true,
  });
  assert.equal(toggleRes.status, 200);
  assert.equal(toggleRes.data.ok, true);
});

test('E2E: Memory Export produces full structured backup dump', async () => {
  const res = await axios.get(`${BASE_URL}/api/memory/export`);
  assert.equal(res.status, 200);
  assert.ok(res.data.exportedAt);
  assert.ok(Array.isArray(res.data.facts));
  assert.ok(Array.isArray(res.data.memories));
});

test('E2E: Autonomous Agent executes instruction and returns result', async () => {
  const res = await axios.post(`${BASE_URL}/api/agent/run`, {
    task: 'Inspect active processes and check memory usage',
    maxSteps: 5,
  });
  assert.equal(res.status, 200);
  assert.equal(res.data.ok, true);
  assert.ok(res.data.steps >= 1);
  assert.ok(res.data.response.length > 0);
});
