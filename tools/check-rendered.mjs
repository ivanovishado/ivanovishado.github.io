// Run after build for the local portfolio, or pass one or more deployed site origins.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import worker from '../worker/index';
import { createDistAssets } from './serve-worker';

const origins = process.argv.slice(2);
const env = { ASSETS: createDistAssets() };
const local = origins.length ? null : Bun.serve({
  hostname: '127.0.0.1', port: 0, fetch: (request) => worker.fetch(request, env),
});
if (local) origins.push(local.url.origin);

const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const origin of origins) {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    const xml = await (await page.request.get(origin + '/sitemap.xml')).text();
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]));
    assert(urls.length, 'Empty sitemap');
    const paths = new Set(urls.map((url) => url.pathname));
    const titles = new Set();
    const descriptions = new Set();
    const metadata = () => page.evaluate(() => ({
      title: document.title,
      description: document.querySelector('meta[name="description"]')?.content,
      canonical: document.querySelector('link[rel="canonical"]')?.href,
      social: [...document.querySelectorAll('meta[property^="og:"],meta[name^="twitter:"]')].map((m) => m.outerHTML),
      schema: [...document.querySelectorAll('head script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent)),
      markdown: document.querySelector('link[type="text/markdown"]')?.href,
    }));
    const records = new Map();
    for (const url of urls) {
      const response = await page.goto(origin + url.pathname, { waitUntil: 'load' });
      assert.equal(response.status(), 200, url.href);
      await page.evaluate(() => document.fonts.ready.then(() => true));
      const data = await metadata();
      records.set(url.pathname, data);
      assert.equal(data.canonical, url.href, url.href);
      assert(data.title && !titles.has(data.title), url.href);
      assert(data.description && !descriptions.has(data.description), url.href);
      titles.add(data.title);
      descriptions.add(data.description);
      assert.equal(await page.locator('h1').count(), 1, url.href);
      const links = await page.evaluate(() => [...document.links].map((a) => a.href));
      for (const href of links) {
        const target = new URL(href);
        if (target.origin !== origin && target.origin !== url.origin) continue;
        if (!paths.has(target.pathname)) {
          const result = await page.request.get(origin + target.pathname);
          assert(result.ok(), url.href + ' → ' + href);
        }
      }
      if (url.hostname === 'talks.ivanovishado.dev' && url.pathname.startsWith('/s/')) {
        assert(await page.locator('article section').count() > 1, 'Transcript missing after load');
      }
    }
    if (records.has('/mentorship/')) {
      await page.goto(origin + '/');
      for (const path of ['/mentorship/', '/shelf/', '/']) {
        await page.locator('a[href="' + path + '"]').first().evaluate((a) => a.click());
        await page.waitForURL(origin + path);
        await page.waitForFunction(() => document.activeElement === document.querySelector('main'));
        assert.deepEqual(await metadata(), records.get(path), 'Stale metadata on ' + path);
      }
    }
    console.log('Rendered SEO checks passed:', origin, urls.length);
    await page.close();
  }
} finally {
  await browser.close();
  local?.stop();
}
