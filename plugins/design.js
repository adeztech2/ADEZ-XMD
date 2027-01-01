// Design: sharp SVG text images + effects on replied image.
import { downloadMediaMessage } from '@whiskeysockets/baileys';
const cmd = (name, description, execute) => ({
  name, category: 'Design', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
async function svgImage(svg) {
  const { default: sharp } = await import('sharp');
  return sharp(Buffer.from(svg)).png().toBuffer();
}
async function textImage(text, { w = 1024, h = 1024, bg = '#050816', fg = '#38bdf8', accent = '#a855f7', size = 90 } = {}) {
  const lines = String(text).split('\n').slice(0, 4);
  const tspans = lines.map((line, i) =>
    `<tspan x="50%" dy="${i === 0 ? 0 : size * 1.2}">${esc(line.slice(0, 30))}</tspan>`).join('');
  return svgImage(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${fg}"/><stop offset="1" stop-color="${accent}"/>
    </linearGradient></defs>
    <rect width="100%" height="100%" fill="${bg}"/>
    <circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) * 0.38}" fill="none" stroke="url(#g)" stroke-width="6" opacity="0.7"/>
    <text x="50%" y="${h / 2 - (lines.length - 1) * size * 0.6}" text-anchor="middle"
      font-family="DejaVu Sans, Arial, sans-serif" font-size="${size}" font-weight="bold" fill="url(#g)">${tspans}</text>
  </svg>`);
}
async function quotedImage(ctx) {
  const q = ctx.msg.message?.extendedTextMessage?.contextInfo;
  if (!q?.quotedMessage?.imageMessage) throw new Error('reply to an image first');
  return downloadMediaMessage(
    { key: { remoteJid: ctx.jid, id: q.stanzaId, participant: q.participant }, message: q.quotedMessage },
    'buffer', {}, { reuploadRequest: ctx.sock.updateMediaMessage });
}
const sendImg = (ctx, buffer, caption) =>
  ctx.sock.sendMessage(ctx.jid, { image: buffer, caption }, { quoted: ctx.msg });
const effect = (name, description, apply) => cmd(name, description, async (ctx) => {
  const { default: sharp } = await import('sharp');
  const buffer = await quotedImage(ctx);
  const out = await apply(sharp(buffer), sharp);
  await sendImg(ctx, out, `🎨 ${name}`);
});
const textCmd = (name, description, options) => cmd(name, description, async (ctx) => {
  if (!ctx.query) return ctx.reply(`❌ Usage: .${name} [text]`);
  await sendImg(ctx, await textImage(ctx.query, options), `🎨 ${ctx.query}`);
});

export default [
  textCmd('logo', 'Logo image from text', { size: 110 }),
  textCmd('neon', 'Neon text image', { bg: '#000000', fg: '#22d3ee', accent: '#e879f9', size: 100 }),
  cmd('glitch', 'Glitch text image', async (ctx) => {
    if (!ctx.query) return ctx.reply('❌ Usage: .glitch [text]');
    const text = esc(ctx.query.slice(0, 24));
    const svg = `<svg width="1024" height="512" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="#0a0a0a"/>
      <text x="51%" y="54%" text-anchor="middle" font-family="DejaVu Sans" font-size="100" font-weight="bold" fill="#f0f" opacity="0.8">${text}</text>
      <text x="49%" y="52%" text-anchor="middle" font-family="DejaVu Sans" font-size="100" font-weight="bold" fill="#0ff" opacity="0.8">${text}</text>
      <text x="50%" y="53%" text-anchor="middle" font-family="DejaVu Sans" font-size="100" font-weight="bold" fill="#fff">${text}</text></svg>`;
    await sendImg(ctx, await svgImage(svg), `🎨 ${ctx.query}`);
  }),
  textCmd('banner', 'Wide banner image', { w: 1600, h: 600, size: 110 }),
  textCmd('poster', 'Poster image', { w: 900, h: 1300, size: 95 }),
  cmd('wallgen', 'Wallpaper generator', async (ctx) => {
    const hues = [[ '#0ea5e9', '#a855f7' ], [ '#f43f5e', '#f59e0b' ], [ '#10b981', '#0ea5e9' ]];
    const [a, b] = hues[Math.floor(Math.random() * hues.length)];
    const svg = `<svg width="1080" height="1920" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
      <rect width="100%" height="100%" fill="url(#g)"/>
      ${Array.from({ length: 12 }, (_, i) => `<circle cx="${(i * 173) % 1080}" cy="${(i * 311) % 1920}" r="${60 + i * 18}" fill="#ffffff" opacity="0.08"/>`).join('')}
      <text x="50%" y="52%" text-anchor="middle" font-family="DejaVu Sans" font-size="72" font-weight="bold" fill="#ffffff">${esc((ctx.query || 'ADEZ XMD').slice(0, 24))}</text></svg>`;
    await sendImg(ctx, await svgImage(svg), '🖼️ Wallpaper');
  }),
  cmd('avatar', 'Initials avatar (.avatar Arnold Adez)', async (ctx) => {
    if (!ctx.query) return ctx.reply('❌ Usage: .avatar Arnold Adez');
    const initials = ctx.query.split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
    await sendImg(ctx, await textImage(initials, { size: 360 }), `👤 ${ctx.query}`);
  }),
  cmd('gradient', 'Gradient image (.gradient blue purple)', async (ctx) => {
    const colors = { blue: '#2563eb', purple: '#9333ea', pink: '#ec4899', red: '#dc2626', green: '#16a34a', orange: '#ea580c', black: '#111827', cyan: '#06b6d4' };
    const [a, b] = ctx.args.map((c) => colors[c.toLowerCase()]);
    if (!a || !b) return ctx.reply(`❌ Usage: .gradient blue purple (colors: ${Object.keys(colors).join(', ')})`);
    const svg = `<svg width="1024" height="1024" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
      <rect width="100%" height="100%" fill="url(#g)"/></svg>`;
    await sendImg(ctx, await svgImage(svg), '🌈 Gradient');
  }),
  effect('watermark', 'Add watermark text to replied image', async (img, sharp) => {
    const meta = await img.metadata();
    const w = meta.width || 800; const h = meta.height || 800;
    const overlay = Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
      <text x="${w - 20}" y="${h - 24}" text-anchor="end" font-family="DejaVu Sans" font-size="${Math.max(24, w / 22)}" font-weight="bold" fill="#ffffff" opacity="0.75">ADEZ XMD</text></svg>`);
    return img.composite([{ input: overlay }]).png().toBuffer();
  }),
  effect('border', 'Add border to replied image', async (img) =>
    img.extend({ top: 24, bottom: 24, left: 24, right: 24, background: '#7c3aed' }).png().toBuffer()),
  effect('sepia', 'Sepia effect', async (img) => img
    .recomb([[0.393, 0.769, 0.189], [0.349, 0.686, 0.168], [0.272, 0.534, 0.131]])
    .png().toBuffer()),
  effect('pixelate', 'Pixelate replied image', async (img, sharp) => {
    const meta = await img.metadata();
    const small = await img.resize(Math.max(8, Math.floor((meta.width || 800) / 24))).png().toBuffer();
    return sharp(small).resize(meta.width || 800, meta.height || 800, { kernel: 'nearest' }).png().toBuffer();
  }),
  effect('sketch', 'Sketch effect', async (img) => img.grayscale().negate().blur(2).png().toBuffer()),
  effect('cartoon', 'Cartoon-ish effect', async (img) => img
    .modulate({ saturation: 1.8, brightness: 1.05 }).sharpen().png().toBuffer()),
  cmd('collage', 'Collage of replied image x4', async (ctx) => {
    const { default: sharp } = await import('sharp');
    const buffer = await quotedImage(ctx);
    const tile = await sharp(buffer).resize(512, 512, { fit: 'cover' }).png().toBuffer();
    const out = await sharp({ create: { width: 1024, height: 1024, channels: 3, background: '#050816' } })
      .composite([
        { input: tile, left: 0, top: 0 }, { input: tile, left: 512, top: 0 },
        { input: tile, left: 0, top: 512 }, { input: tile, left: 512, top: 512 },
      ]).png().toBuffer();
    await sendImg(ctx, out, '🖼️ Collage');
  }),
  cmd('memegen', 'Meme from replied image (.memegen top|bottom)', async (ctx) => {
    const { default: sharp } = await import('sharp');
    const buffer = await quotedImage(ctx);
    const [top = '', bottom = ''] = ctx.query.split('|').map((s) => s.trim().toUpperCase());
    const meta = await sharp(buffer).metadata();
    const w = meta.width || 800; const h = meta.height || 800;
    const size = Math.max(32, Math.floor(w / 12));
    const overlay = Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
      <text x="50%" y="${size + 10}" text-anchor="middle" font-family="DejaVu Sans" font-size="${size}" font-weight="bold" fill="#fff" stroke="#000" stroke-width="3">${esc(top.slice(0, 40))}</text>
      <text x="50%" y="${h - 20}" text-anchor="middle" font-family="DejaVu Sans" font-size="${size}" font-weight="bold" fill="#fff" stroke="#000" stroke-width="3">${esc(bottom.slice(0, 40))}</text></svg>`);
    const out = await sharp(buffer).composite([{ input: overlay }]).png().toBuffer();
    await sendImg(ctx, out, '😂 Meme');
  }),
  textCmd('thumbnail', 'YouTube thumbnail image', { w: 1280, h: 720, size: 105, bg: '#111827', fg: '#facc15', accent: '#ef4444' }),
  cmd('imginfo', 'Replied image info', async (ctx) => {
    const { default: sharp } = await import('sharp');
    const buffer = await quotedImage(ctx);
    const meta = await sharp(buffer).metadata();
    await ctx.reply(`🖼️ *Image info*\nFormat: ${meta.format}\nSize: ${meta.width}x${meta.height}\nFile: ${(buffer.length / 1024).toFixed(1)}KB\nChannels: ${meta.channels}`);
  }),
  effect('upscale', 'Upscale replied image 2x', async (img) => {
    const meta = await img.metadata();
    return img.resize((meta.width || 512) * 2, (meta.height || 512) * 2).png().toBuffer();
  }),
  cmd('pdf', 'Text to PDF (.pdf your text)', async (ctx) => {
    if (!ctx.query) return ctx.reply('❌ Usage: .pdf [text]');
    const lines = [];
    let line = '';
    for (const word of ctx.query.split(/\s+/)) {
      if ((line + ' ' + word).length > 85) { lines.push(line); line = word; }
      else line = line ? `${line} ${word}` : word;
    }
    if (line) lines.push(line);
    const content = ['BT /F1 12 Tf 50 800 Td',
      ...lines.slice(0, 45).map((l, i) => `${i ? '0 -16 Td ' : ''}(${l.replace(/([()\\])/g, '\\$1')}) Tj`),
      'ET'].join('\n');
    const objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
      `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ];
    let pdf = '%PDF-1.4\n';
    const offsets = [];
    objects.forEach((obj, i) => {
      offsets.push(Buffer.byteLength(pdf));
      pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
    });
    const xref = Buffer.byteLength(pdf);
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` +
      offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('') +
      `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    await ctx.sock.sendMessage(ctx.jid, {
      document: Buffer.from(pdf), mimetype: 'application/pdf', fileName: 'adez.pdf',
    }, { quoted: ctx.msg });
  }),
];
