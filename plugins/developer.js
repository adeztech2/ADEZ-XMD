import dns from 'node:dns/promises';
import tls from 'node:tls';
import crypto from 'node:crypto';
import { assertPublicUrl, fetchPublic } from '../lib/net.js';
import { screenshotUrl, screenshotHtml } from '../lib/screenshot.js';

const cmd = (name, description, execute) => ({
  name, category: 'Developer', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
const hostArg = (ctx) => {
  const host = ctx.query.trim().replace(/^https?:\/\//, '').split('/')[0].toLowerCase();
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host)) throw new Error('usage: example.com');
  return host;
};
const urlArg = (ctx) => {
  const raw = ctx.query.trim();
  if (!raw) throw new Error('usage: .web https://example.com');
  return /^https?:\/\//.test(raw) ? raw : `https://${raw}`;
};

export default [
  cmd('domain', 'Domain availability/info (RDAP)', async (ctx) => {
    const host = hostArg(ctx);
    let res = await fetch(`https://rdap.verisign.com/com/v1/domain/${host}`, { signal: AbortSignal.timeout(20000) });
    if (!res.ok && res.status !== 404) res = await fetch(`https://rdap.org/domain/${host}`, { signal: AbortSignal.timeout(20000) });
    if (res.status === 404) return ctx.reply(`🌐 *${host}* appears available (no RDAP record)`);
    if (!res.ok) throw new Error(`RDAP ${res.status}`);
    const data = await res.json();
    const expiry = data.events?.find((e) => e.eventAction === 'expiration')?.eventDate;
    await ctx.reply(`🌐 *${host}* is registered\nStatus: ${(data.status || []).join(', ')}\nExpires: ${expiry || '-'}`);
  }),
  cmd('dns', 'DNS records', async (ctx) => {
    const host = hostArg(ctx);
    const [a, mx, txt, ns] = await Promise.all([
      dns.resolve4(host).catch(() => []), dns.resolveMx(host).catch(() => []),
      dns.resolveTxt(host).catch(() => []), dns.resolveNs(host).catch(() => []),
    ]);
    await ctx.reply(`🧭 *DNS ${host}*\nA: ${a.join(', ') || '-'}\nMX: ${mx.map((m) => m.exchange).join(', ') || '-'}\nNS: ${ns.join(', ') || '-'}\nTXT: ${txt.flat().join(' | ').slice(0, 300) || '-'}`);
  }),
  cmd('whois', 'WHOIS via RDAP', async (ctx) => {
    const host = hostArg(ctx);
    let res = await fetch(`https://rdap.verisign.com/com/v1/domain/${host}`, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) res = await fetch(`https://rdap.org/domain/${host}`, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`RDAP ${res.status} (domain may be available)`);
    const data = await res.json();
    const registrar = data.entities?.find((e) => e.roles?.includes('registrar'))
      ?.vcardArray?.[1]?.find((v) => v[0] === 'fn')?.[3];
    const created = data.events?.find((e) => e.eventAction === 'registration')?.eventDate;
    const expiry = data.events?.find((e) => e.eventAction === 'expiration')?.eventDate;
    await ctx.reply(`🔎 *${host}*\nRegistrar: ${registrar || '-'}\nCreated: ${created || '-'}\nExpires: ${expiry || '-'}\nStatus: ${(data.status || []).join(', ')}`);
  }),
  cmd('ssl', 'SSL certificate info', async (ctx) => {
    const host = hostArg(ctx);
    await assertPublicUrl(`https://${host}`);
    const cert = await new Promise((resolve, reject) => {
      const socket = tls.connect(443, host, { servername: host, timeout: 15000 }, () => {
        resolve(socket.getPeerCertificate());
        socket.end();
      });
      socket.on('error', reject);
      socket.on('timeout', () => reject(new Error('connection timed out')));
    });
    await ctx.reply(`🔒 *${host}*\nIssuer: ${cert.issuer?.O || cert.issuer?.CN || '-'}\nValid from: ${cert.valid_from}\nValid to: ${cert.valid_to}`);
  }),
  cmd('headers', 'HTTP response headers', async (ctx) => {
    const url = await assertPublicUrl(urlArg(ctx));
    const res = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(20000) });
    const lines = [...res.headers.entries()].slice(0, 15).map(([k, v]) => `${k}: ${v.slice(0, 100)}`);
    await ctx.reply(`📋 *${url.hostname}* HTTP ${res.status}\n${lines.join('\n')}`);
  }),
  cmd('status', 'Website status + response time', async (ctx) => {
    const url = await assertPublicUrl(urlArg(ctx));
    const start = Date.now();
    const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
    await ctx.reply(`${res.ok ? '✅' : '⚠️'} *${url.hostname}* HTTP ${res.status} in ${Date.now() - start}ms`);
  }),
  cmd('ip', 'IP/domain lookup', async (ctx) => {
    const host = hostArg(ctx);
    const records = await dns.lookup(host, { all: true });
    await ctx.reply(`📍 *${host}*\n${records.map((r) => r.address).join('\n')}`);
  }),
  cmd('htmlpreview', 'Screenshot of replied HTML (sandboxed)', async (ctx) => {
    const quoted = ctx.msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const html = (ctx.query?.includes('<') ? ctx.query : null) || quoted?.conversation || quoted?.extendedTextMessage?.text || ctx.query;
    if (!html || !html.includes('<')) return ctx.reply('❌ Reply to HTML code with .htmlpreview');
    await ctx.reply('⏳ Rendering...');
    const image = await screenshotHtml(html);
    await ctx.sock.sendMessage(ctx.jid, { image, caption: '🖼️ HTML preview' }, { quoted: ctx.msg });
  }),
  cmd('web', 'Website screenshot + Open button', async (ctx) => {
    const raw = urlArg(ctx);
    const url = await assertPublicUrl(raw);
    await ctx.reply('⏳ Taking screenshot...');
    const image = await screenshotUrl(url.href);
    try {
      await ctx.sock.sendMessage(ctx.jid, {
        interactive: {
          header: { image },
          body: `🌐 ${url.hostname}`,
          footer: '',
          nativeFlow: { buttons: [{ type: 'cta_url', text: 'Open website', url: url.href }] },
        },
      }, { quoted: ctx.msg });
    } catch {
      await ctx.sock.sendMessage(ctx.jid, { image, caption: `🌐 ${url.href}` }, { quoted: ctx.msg });
    }
  }),
  cmd('ss', 'Website screenshot', async (ctx) => {
    const url = await assertPublicUrl(urlArg(ctx));
    await ctx.reply('⏳ Taking screenshot...');
    const image = await screenshotUrl(url.href);
    await ctx.sock.sendMessage(ctx.jid, { image, caption: `📸 ${url.hostname}` }, { quoted: ctx.msg });
  }),
  cmd('json', 'Validate/format JSON', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .json {"a":1}');
    const data = JSON.parse(query);
    await reply(`✅ Valid JSON\n\`\`\`\n${JSON.stringify(data, null, 2).slice(0, 3000)}\n\`\`\``);
  }),
  cmd('base64', 'Base64 encode/decode (.base64 encode text)', async ({ args, reply }) => {
    const mode = (args[0] || '').toLowerCase();
    const text = args.slice(1).join(' ');
    if (!['encode', 'decode'].includes(mode) || !text) return reply('❌ Usage: .base64 encode hello');
    await reply(mode === 'encode'
      ? Buffer.from(text).toString('base64')
      : Buffer.from(text, 'base64').toString('utf8'));
  }),
  cmd('urlencode', 'URL encode/decode', async ({ args, reply }) => {
    const mode = (args[0] || '').toLowerCase();
    const text = args.slice(1).join(' ');
    if (!['encode', 'decode'].includes(mode) || !text) return reply('❌ Usage: .urlencode encode hello world');
    await reply(mode === 'encode' ? encodeURIComponent(text) : decodeURIComponent(text));
  }),
  cmd('hash', 'Hash text (sha256/md5)', async ({ args, reply }) => {
    const algo = ['md5', 'sha1', 'sha256', 'sha512'].includes((args[0] || '').toLowerCase())
      ? args[0].toLowerCase() : 'sha256';
    const text = (algo === (args[0] || '').toLowerCase() ? args.slice(1) : args).join(' ');
    if (!text) return reply('❌ Usage: .hash sha256 hello');
    await reply(`#️⃣ ${algo}: ${crypto.createHash(algo).update(text).digest('hex')}`);
  }),
  cmd('uuid', 'Generate UUID', async ({ reply }) => {
    await reply(`🆔 ${crypto.randomUUID()}`);
  }),
  cmd('regex', 'Test regex (.regex pattern | text)', async ({ query, reply }) => {
    const [pattern, text] = query.split('|').map((s) => s?.trim());
    if (!pattern || !text) return reply('❌ Usage: .regex \\d+ | abc123');
    const match = text.match(new RegExp(pattern, 'g'));
    await reply(match ? `✅ Matches: ${match.join(', ')}` : '❌ No match');
  }),
  cmd('timestamp', 'Unix timestamp convert', async ({ query, reply }) => {
    if (!query) return reply(`🕐 Now: ${Math.floor(Date.now() / 1000)} (${new Date().toISOString()})`);
    const num = Number(query);
    const date = Number.isFinite(num) && num > 0
      ? new Date(num > 1e12 ? num : num * 1000) : new Date(query);
    if (Number.isNaN(date.getTime())) throw new Error('invalid timestamp/date');
    await reply(`🕐 ${date.toISOString()} | unix ${Math.floor(date.getTime() / 1000)}`);
  }),
  cmd('color', 'Color info (.color #ff0000)', async ({ query, reply }) => {
    const hex = query.trim().replace('#', '');
    if (!/^[0-9a-f]{6}$/i.test(hex)) return reply('❌ Usage: .color #ff0000');
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    await reply(`🎨 #${hex.toUpperCase()}\nRGB: ${r}, ${g}, ${b}`);
  }),
  cmd('npm', 'npm package info', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .npm express');
    const res = await fetch(`https://registry.npmjs.org/${encodeURIComponent(query.trim())}`,
      { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`package not found: ${query}`);
    const data = await res.json();
    await reply(`📦 *${data.name}* v${data['dist-tags']?.latest}\n${data.description || ''}\n🔗 https://npmjs.com/package/${data.name}`);
  }),
];
