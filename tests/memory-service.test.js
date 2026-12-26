import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { MemoryService } from '../src/main/services/memory-service.js';
import { AppPaths } from '../src/main/services/paths.js';

test('MemoryService saves and retrieves memories correctly', async () => {
  const testPaths = new AppPaths('Stonic_Test');
  const service = new MemoryService(testPaths);

  const mem = service.addMemory({ content: 'Test memory entry #1', type: 'test' });
  assert.ok(mem.id);
  assert.equal(mem.content, 'Test memory entry #1');

  const list = service.listMemories({ query: 'entry #1' });
  assert.ok(list.length >= 1);
  assert.equal(list[0].id, mem.id);

  const del = service.deleteMemory(mem.id);
  assert.equal(del.ok, true);
});

test('MemoryService reads and saves SOUL.md personality file', async () => {
  const testPaths = new AppPaths('Stonic_Test');
  const service = new MemoryService(testPaths);

  const testSoul = 'You are a test personality for Stonic verification.';
  service.saveSoul(testSoul);

  const readBack = service.getSoul();
  assert.equal(readBack, testSoul);
});
