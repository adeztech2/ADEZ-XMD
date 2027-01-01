import { downloadMediaMessage } from '@whiskeysockets/baileys';
import { aiChat, namedAiChat } from '../lib/ai.js';
import { fetchPublic } from '../lib/net.js';

const cmd = (name, description, execute) => ({
  name, category: 'AI', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
const promptCmd = (name, description, makePrompt, named) => cmd(name, description, async ({ query, reply }) => {
  if (!query) return reply(`❌ Usage: .${name} [text]`);
  const text = named ? await namedAiChat(named, makePrompt(query)) : await aiChat(makePrompt(query));
  await reply(text);
});

async function quotedBuffer(sock, msg) {
  const ctx = msg.message?.extendedTextMessage?.contextInfo;
  if (!ctx?.quotedMessage) return null;
  if (!ctx.quotedMessage.imageMessage && !ctx.quotedMessage.videoMessage && !ctx.quotedMessage.audioMessage && !ctx.quotedMessage.stickerMessage && !ctx.quotedMessage.documentMessage) return { buffer: null, quoted: ctx.quotedMessage };
  const buffer = await downloadMediaMessage(
    { key: { remoteJid: msg.key.remoteJid, id: ctx.stanzaId, participant: ctx.participant }, message: ctx.quotedMessage },
    'buffer', {}, { reuploadRequest: sock.updateMediaMessage });
  return { buffer, quoted: ctx.quotedMessage };
}

export default [
  promptCmd('ai', 'Ask AI (fallback providers)', (q) => q),
  promptCmd('gpt', 'ChatGPT model', (q) => q, 'gpt'),
  promptCmd('gemini', 'Google Gemini model', (q) => q, 'gemini'),
  promptCmd('claude', 'Claude model via OpenRouter', (q) => q, 'claude'),
  promptCmd('llama', 'Llama model via Groq/OpenRouter', (q) => q, 'llama'),
  promptCmd('deepseek', 'DeepSeek model via OpenRouter', (q) => q, 'deepseek'),
  cmd('imagine', 'AI image (Pollinations free)', async (ctx) => {
    if (!ctx.query) return ctx.reply('❌ Usage: .imagine [description]');
    await ctx.reply('⏳ Generating image...');
    const seed = Math.floor(Math.random() * 99999);
    let image = null; let lastErr = null;
    for (const url of [
      `https://image.pollinations.ai/prompt/${encodeURIComponent(ctx.query)}?width=768&height=768&seed=${seed}&model=turbo&nologo=true&referrer=adez-xmd`,
      `https://gen.pollinations.ai/image/${encodeURIComponent(ctx.query)}?width=768&height=768&seed=${seed}&model=flux`,
      `https://image.pollinations.ai/prompt/${encodeURIComponent(ctx.query)}?width=768&height=768&seed=${seed}`,
    ]) {
      image = await fetchPublic(url, { timeout: 90000 }, 15 * 1024 * 1024).catch((e) => { lastErr = e; return null; });
      if (image?.type.startsWith('image/')) break;
      image = null;
    }
    if (!image) throw new Error(`image service unavailable (${lastErr?.message || 'no image'}); try again later`);
    if (!image.type.startsWith('image/')) throw new Error('image service returned no image');
    await ctx.sock.sendMessage(ctx.jid, { image: image.buffer, caption: `🎨 ${ctx.query}` }, { quoted: ctx.msg });
  }),
  promptCmd('summarize', 'Summarize text', (q) => `Summarize this clearly in short bullet points:\n\n${q}`),
  promptCmd('code', 'Write code', (q) => `Write clean code for: ${q}. Include brief explanation.`),
  promptCmd('debug', 'Debug code/error', (q) => `Debug this and give the fix:\n\n${q}`),
  promptCmd('explain', 'Explain a topic', (q) => `Explain simply with an example: ${q}`),
  promptCmd('grammar', 'Fix grammar', (q) => `Correct the grammar, return only the corrected text:\n\n${q}`),
  promptCmd('rewrite', 'Rewrite text', (q) => `Rewrite this better, keep the meaning:\n\n${q}`),
  promptCmd('essay', 'Write an essay', (q) => `Write a short essay about: ${q}`),
  promptCmd('quiz', 'Generate quiz questions', (q) => `Make 5 quiz questions with answers about: ${q}`),
  promptCmd('recipe', 'Recipe ideas', (q) => `Give a simple recipe for: ${q}`),
  promptCmd('story', 'Write a short story', (q) => `Write a short interesting story about: ${q}`),
  cmd('transcribe', 'Transcribe replied voice/audio (Groq Whisper)', async (ctx) => {
    if (!process.env.GROQ_API_KEY) throw new Error('transcribe unavailable: GROQ_API_KEY not set in Render');
    const media = await quotedBuffer(ctx.sock, ctx.msg);
    if (!media?.quoted?.audioMessage) return ctx.reply('❌ Reply to a voice note/audio with .transcribe');
    const form = new FormData();
    form.append('file', new Blob([media.buffer], { type: 'audio/ogg' }), 'audio.ogg');
    form.append('model', 'whisper-large-v3-turbo');
    const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST', headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
      body: form, signal: AbortSignal.timeout(120000),
    });
    if (!res.ok) throw new Error(`Groq Whisper ${res.status}`);
    const data = await res.json();
    await ctx.reply(`📝 ${data.text || '(no speech detected)'}`);
  }),
  cmd('vision', 'Describe replied image (Gemini)', async (ctx) => {
    if (!process.env.GEMINI_API_KEY) throw new Error('vision unavailable: GEMINI_API_KEY not set in Render');
    const media = await quotedBuffer(ctx.sock, ctx.msg);
    if (!media?.quoted?.imageMessage) return ctx.reply('❌ Reply to an image with .vision [question]');
    const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [
        { text: ctx.query || 'Describe this image in detail.' },
        { inline_data: { mime_type: 'image/jpeg', data: media.buffer.toString('base64') } },
      ] }] }),
      signal: AbortSignal.timeout(60000),
    });
    if (!res.ok) throw new Error(`Gemini vision ${res.status}`);
    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('').trim();
    if (!text) throw new Error('Gemini returned no description');
    await ctx.reply(`👁️ ${text}`);
  }),
];
