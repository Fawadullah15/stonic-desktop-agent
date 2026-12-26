import test from 'node:test';
import assert from 'node:assert/strict';
import { executeCommand } from '../src/main/services/shell-runner.js';
import { fileService } from '../src/main/services/file-service.js';
import { SystemMonitor } from '../src/main/services/system-monitor.js';

test('Security: Dangerous command execution is blocked by safety policy', async () => {
  const result1 = await executeCommand('format C:');
  assert.equal(result1.blocked, true);
  assert.match(result1.stderr, /SECURITY ERROR/);

  const result2 = await executeCommand('rmdir /s /q C:\\');
  assert.equal(result2.blocked, true);
  assert.match(result2.stderr, /SECURITY ERROR/);

  const result3 = await executeCommand('del /f /s /q C:\\Windows\\System32');
  assert.equal(result3.blocked, true);
  assert.match(result3.stderr, /SECURITY ERROR/);
});

test('Security: Critical system paths cannot be deleted via file service', async () => {
  await assert.rejects(
    async () => {
      await fileService.deletePath('C:\\Windows');
    },
    { message: /SECURITY ERROR: Deletion of critical system path is prohibited/ }
  );

  await assert.rejects(
    async () => {
      await fileService.deletePath('C:\\Program Files');
    },
    { message: /SECURITY ERROR: Deletion of critical system path is prohibited/ }
  );
});

test('Security: Critical Windows system processes are protected from termination', async () => {
  const processes = await SystemMonitor.listProcesses(50);
  const explorer = processes.find((p) => p.name.toLowerCase() === 'explorer.exe');
  
  if (explorer) {
    assert.equal(explorer.protected, true);
    await assert.rejects(
      async () => {
        await SystemMonitor.terminateProcess(explorer.pid);
      },
      { message: /Cannot terminate critical system process/ }
    );
  }
});
