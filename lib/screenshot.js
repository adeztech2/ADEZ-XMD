// Sandboxed screenshots with headless Chromium (puppeteer-core).
// HTML preview: scripts stripped, no network to private addresses.
import { assertPublicUrl } from './net.js';

async function browser() {
  const { default: puppeteer } = await import('puppeteer-core');
  return puppeteer.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    timeout: 60000,
  });
}

export async function screenshotUrl(raw) {
  const url = await assertPublicUrl(raw);
  let b;
  try { b = await browser(); } catch {
    // No Chromium on this host: free screenshot endpoint fallback.
    const res = await fetch(`https://image.thum.io/get/width/1000/${url.href}`,
      { signal: AbortSignal.timeout(45000) });
    if (!res.ok) throw new Error(`screenshot service ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length) throw new Error('screenshot service returned empty image');
    return buf;
  }
  try {
    const page = await b.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await page.setRequestInterception(true);
    page.on('request', async (req) => {
      try { await assertPublicUrl(req.url()); req.continue(); }
      catch { req.abort(); }
    });
    await page.goto(url.href, { waitUntil: 'networkidle2', timeout: 45000 });
    return Buffer.from(await page.screenshot({ type: 'jpeg', quality: 80 }));
  } finally { await b.close().catch(() => {}); }
}

export async function screenshotHtml(html) {
  const safe = String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+="[^"]*"/gi, '')
    .replace(/javascript:/gi, '');
  let b;
  try { b = await browser(); } catch { throw new Error('HTML preview needs Chromium on the server (Docker deploy)'); }
  try {
    const page = await b.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await page.setJavaScriptEnabled(false);
    await page.setContent(safe, { waitUntil: 'load', timeout: 30000 });
    return Buffer.from(await page.screenshot({ type: 'jpeg', quality: 80 }));
  } finally { await b.close().catch(() => {}); }
}
