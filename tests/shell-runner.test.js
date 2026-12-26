import test from 'node:test';
import assert from 'node:assert/strict';
import { executeCommand, killProcessTree } from '../src/main/services/shell-runner.js';

test('PowerShell Runner executes basic commands and returns stdout with exitCode 0', async () => {
  const result = await executeCommand('Write-Output "STONIC_TEST_OK"', { timeoutMs: 5000 });
  assert.equal(result.exitCode, 0);
  assert.match(result.stdout, /STONIC_TEST_OK/);
  assert.equal(result.shell, 'powershell');
});

test('PowerShell Runner detects CMD syntax and falls back to cmd.exe', async () => {
  const result = await executeCommand('echo %USERPROFILE%', { timeoutMs: 5000 });
  assert.equal(result.exitCode, 0);
  assert.ok(result.stdout.length > 0);
  assert.equal(result.shell, 'cmd');
});

test('PowerShell Runner captures exit codes correctly on failure', async () => {
  const result = await executeCommand('exit 42', { timeoutMs: 5000 });
  assert.equal(result.exitCode, 42);
});

test('PowerShell Runner handles command execution timeout', async () => {
  const result = await executeCommand('Start-Sleep -Seconds 5', { timeoutMs: 1000 });
  assert.equal(result.timedOut, true);
  assert.equal(result.exitCode, 124);
});
