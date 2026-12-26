const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'msedge' });
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  await page.goto('http://127.0.0.1:4200');
  await page.waitForTimeout(1000);

  // Tab 2: Computer Takeover
  await page.click('text="Computer Takeover"');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'tab-computer.png' });

  // Tab 3: Memory & SOUL
  await page.click('text="Memory & SOUL"');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'tab-memory.png' });

  // Tab 4: Skills & Tools
  await page.click('text="Skills & Tools"');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'tab-skills.png' });

  // Tab 5: System & Processes
  await page.click('text="System & Processes"');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'tab-system.png' });

  // Settings Modal
  await page.click('text="Settings"');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'tab-settings.png' });

  console.log('All tabs captured successfully!');
  await browser.close();
})();
