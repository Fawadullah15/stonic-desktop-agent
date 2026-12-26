import { chromium } from 'playwright';

export class BrowserManager {
  constructor() {
    this.browser = null;
    this.context = null;
    this.page = null;
    this.active = false;
  }

  async ensureBrowser(options = { headless: true }) {
    if (this.browser && this.page) {
      return this.page;
    }

    const launchOptions = {
      headless: options.headless !== undefined ? options.headless : true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    };

    // Try channels in priority order: msedge -> chrome -> bundled chromium
    const channels = ['msedge', 'chrome', undefined];
    let lastErr = null;

    for (const channel of channels) {
      try {
        const opts = channel ? { ...launchOptions, channel } : launchOptions;
        this.browser = await chromium.launch(opts);
        break;
      } catch (err) {
        lastErr = err;
      }
    }

    if (!this.browser) {
      throw new Error(`Failed to launch browser: ${lastErr ? lastErr.message : 'Unknown error'}`);
    }

    this.context = await this.browser.newContext({
      viewport: { width: 1280, height: 800 },
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    });
    this.page = await this.context.newPage();
    this.active = true;
    return this.page;
  }

  async navigate(url) {
    const page = await this.ensureBrowser();
    const finalUrl = url.startsWith('http') ? url : `https://${url}`;
    const response = await page.goto(finalUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    const title = await page.title();
    return {
      status: response ? response.status() : 200,
      title,
      url: page.url(),
    };
  }

  async extractContent() {
    if (!this.page) throw new Error('No active browser page');
    const title = await this.page.title();
    const url = this.page.url();
    const text = await this.page.evaluate(() => {
      const clone = document.body.cloneNode(true);
      const elementsToRemove = clone.querySelectorAll('script, style, noscript, svg, nav, footer');
      elementsToRemove.forEach((el) => el.remove());
      return clone.innerText.replace(/\s+/g, ' ').trim();
    });
    return {
      title,
      url,
      content: text.slice(0, 30000),
    };
  }

  async screenshot(filePath = null) {
    if (!this.page) throw new Error('No active browser page');
    const buffer = await this.page.screenshot({
      path: filePath || undefined,
      type: 'png',
    });
    return buffer.toString('base64');
  }

  async click(selector) {
    if (!this.page) throw new Error('No active browser page');
    await this.page.click(selector, { timeout: 10000 });
    return { ok: true, clicked: selector };
  }

  async fill(selector, text) {
    if (!this.page) throw new Error('No active browser page');
    await this.page.fill(selector, text, { timeout: 10000 });
    return { ok: true, filled: selector };
  }

  async evaluate(script) {
    if (!this.page) throw new Error('No active browser page');
    const result = await this.page.evaluate(script);
    return { result };
  }

  async searchWeb(query) {
    const page = await this.ensureBrowser();
    const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });

    const results = await page.evaluate(() => {
      const items = [];
      const links = document.querySelectorAll('.result__body');
      for (let i = 0; i < Math.min(links.length, 6); i++) {
        const item = links[i];
        const titleEl = item.querySelector('.result__title');
        const snippetEl = item.querySelector('.result__snippet');
        const urlEl = item.querySelector('.result__url');
        if (titleEl) {
          items.push({
            title: titleEl.innerText.trim(),
            snippet: snippetEl ? snippetEl.innerText.trim() : '',
            url: urlEl ? urlEl.innerText.trim() : '',
          });
        }
      }
      return items;
    });

    return { query, results };
  }

  async close() {
    if (this.browser) {
      try {
        await this.browser.close();
      } catch {}
      this.browser = null;
      this.context = null;
      this.page = null;
      this.active = false;
    }
    return { ok: true };
  }
}

export const browserManager = new BrowserManager();
