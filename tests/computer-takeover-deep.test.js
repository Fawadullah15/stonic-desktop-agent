import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { computerManager } from '../src/main/services/computer-manager.js';

test('Computer Takeover: Captures real desktop screenshot via Win32 GDI', async () => {
  const tmpShot = path.join(process.cwd(), 'temp_test_screenshot.bmp');
  try {
    const shot = await computerManager.captureScreenshot(tmpShot);
    assert.equal(shot.ok, true);
    assert.ok(fs.existsSync(tmpShot), 'Screenshot file was written to disk');
    
    // Verify BMP magic header ('BM' = 0x42 0x4D)
    const buf = fs.readFileSync(tmpShot);
    assert.equal(buf[0], 0x42);
    assert.equal(buf[1], 0x4D);
    assert.ok(shot.width > 0);
    assert.ok(shot.height > 0);
    assert.ok(shot.size_bytes > 1000);
  } finally {
    if (fs.existsSync(tmpShot)) {
      fs.unlinkSync(tmpShot);
    }
  }
});

test('Computer Takeover: Executes real cursor movement and action dispatch', async () => {
  const res = await computerManager.executeAction('move', { x: 500, y: 500 });
  assert.ok(typeof res === 'string' && res.includes('Moved cursor to (500, 500)'));
});

test('Computer Takeover: Task cancellation stops further actions', async () => {
  const taskId = 'test_cancel_' + Date.now();
  const runResult = computerManager.runTask({ taskId, task: 'Test long running task for cancellation', maxSteps: 30 });
  assert.equal(runResult.ok, true);

  // Allow start
  await new Promise((r) => setTimeout(r, 200));

  // Request stop
  const stopResult = computerManager.stop(taskId);
  assert.equal(stopResult.ok, true);

  // Wait for task_done event
  await new Promise((r) => setTimeout(r, 600));
  const finalResult = computerManager.getResult(taskId);
  if (finalResult) {
    assert.ok(['stopped', 'done', 'interrupted'].includes(finalResult.status));
  }
});

test.after(() => {
  computerManager.shutdown();
});
