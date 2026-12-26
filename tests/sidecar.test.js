import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import readline from 'readline';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

test('Python Runner Sidecar starts and responds to ping with pong over NDJSON', async () => {
  const runnerPath = path.resolve(__dirname, '../src/sidecar/runner.py');
  const pythonExe = 'C:\\Users\\Pc\\AppData\\Local\\Programs\\Python\\Python312\\python.exe';

  const child = spawn(pythonExe, ['-u', runnerPath], {
    cwd: path.dirname(runnerPath),
    windowsHide: true,
  });

  const rl = readline.createInterface({ input: child.stdout });

  const events = [];
  const readyPromise = new Promise((resolve) => {
    rl.on('line', (line) => {
      try {
        const msg = JSON.parse(line.trim());
        events.push(msg);
        if (msg.event === 'ready' || msg.event === 'pong') {
          resolve(msg);
        }
      } catch {}
    });
  });

  // Wait for ready event
  const readyMsg = await readyPromise;
  assert.equal(readyMsg.event, 'ready');
  assert.ok(readyMsg.screen);

  // Send ping
  const pongPromise = new Promise((resolve) => {
    rl.on('line', (line) => {
      try {
        const msg = JSON.parse(line.trim());
        if (msg.event === 'pong') resolve(msg);
      } catch {}
    });
  });

  child.stdin.write(JSON.stringify({ cmd: 'ping' }) + '\n');
  const pongMsg = await pongPromise;
  assert.equal(pongMsg.event, 'pong');
  assert.equal(pongMsg.busy, false);

  // Send shutdown
  child.stdin.write(JSON.stringify({ cmd: 'shutdown' }) + '\n');
  child.kill();
});
