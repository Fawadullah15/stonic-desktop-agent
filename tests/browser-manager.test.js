import test from 'node:test';
import assert from 'node:assert/strict';
import { browserManager } from '../src/main/services/browser-manager.js';

test('BrowserManager navigates to URL and extracts DOM content', async () => {
  const navResult = await browserManager.navigate('https://example.com');
  assert.equal(navResult.status, 200);
  assert.match(navResult.title, /Example Domain/);

  const extractResult = await browserManager.extractContent();
  assert.match(extractResult.content, /documentation examples/);

  const shot = await browserManager.screenshot();
  assert.ok(shot.length > 500);

  await browserManager.close();
});
