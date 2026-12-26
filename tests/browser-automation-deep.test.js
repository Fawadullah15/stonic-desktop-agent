import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { browserManager } from '../src/main/services/browser-manager.js';

let testServer = null;
let testServerPort = 0;

test.before(async () => {
  // Start ephemeral test HTTP server serving a test HTML page with interactive elements
  testServer = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`
      <!DOCTYPE html>
      <html>
      <head><title>Stonic Browser Test Page</title></head>
      <body>
        <h1 id="title">Browser Validation Suite</h1>
        <p id="desc">Testing controlled browser automation interactions.</p>
        <input id="test-input" type="text" placeholder="Type here..." />
        <button id="test-button" onclick="document.getElementById('result').innerText = 'BUTTON_CLICKED_OK'">Click Me</button>
        <div id="result">INITIAL_STATE</div>
      </body>
      </html>
    `);
  });

  await new Promise((resolve) => {
    testServer.listen(0, '127.0.0.1', () => {
      testServerPort = testServer.address().port;
      resolve();
    });
  });
});

test('Browser: Complete 8-step controlled automation sequence', async () => {
  const testUrl = `http://127.0.0.1:${testServerPort}`;

  // 1. Start agent-controlled browser & 2. Open known test page
  const navResult = await browserManager.navigate(testUrl);
  assert.equal(navResult.status, 200);
  assert.equal(navResult.title, 'Stonic Browser Test Page');

  // 3. Read page content
  const extracted = await browserManager.extractContent();
  assert.ok(extracted.content.includes('Browser Validation Suite'));
  assert.ok(extracted.content.includes('INITIAL_STATE'));

  // 4. Find specified element & 5. Interact with it (fill input and click button)
  const fillResult = await browserManager.fill('#test-input', 'Automated Test Input Text');
  assert.equal(fillResult.ok, true);

  const clickResult = await browserManager.click('#test-button');
  assert.equal(clickResult.ok, true);

  // 6. Verify resulting page state
  const stateResult = await browserManager.evaluate(() => document.getElementById('result').innerText);
  assert.equal(stateResult.result, 'BUTTON_CLICKED_OK');

  const inputVal = await browserManager.evaluate(() => document.getElementById('test-input').value);
  assert.equal(inputVal.result, 'Automated Test Input Text');

  // 7. Capture a screenshot
  const shotPath = path.join(process.cwd(), 'temp_browser_test.png');
  try {
    const b64 = await browserManager.screenshot(shotPath);
    assert.ok(b64.length > 500);
    assert.ok(fs.existsSync(shotPath));
  } finally {
    if (fs.existsSync(shotPath)) fs.unlinkSync(shotPath);
  }

  // 8. Close browser cleanly
  const closeResult = await browserManager.close();
  assert.equal(closeResult.ok, true);
  assert.equal(browserManager.active, false);
});

test('Browser: Handles invalid URLs and error responses gracefully', async () => {
  await assert.rejects(
    async () => {
      await browserManager.navigate('http://127.0.0.1:59999/non_existent_page_dead_port');
    },
    { message: /net::ERR_CONNECTION_REFUSED/ }
  );

  // Clean close
  await browserManager.close();
});

test.after(async () => {
  await browserManager.close();
  if (testServer) {
    testServer.close();
  }
});
