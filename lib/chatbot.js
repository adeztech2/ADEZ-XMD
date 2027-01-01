// Chatbot AI replies. API key from .env: AI_API_KEY (or OPENAI_API_KEY),
// AI_MODEL (default gpt-4o-mini), AI_BASE_URL (default OpenAI).
import { settings } from './settings.js';
import { config } from '../config.js';

const history = new Map(); // jid -> [{role, content}] short history
const lastReply = new Map(); // sender -> timestamp (cooldown)
const COOLDOWN_MS = Number(process.env.CHATBOT_COOLDOWN_MS) || 5000;

export async function maybeChatbotReply(sock, msg, text) {
  const jid = msg.key.remoteJid;
  if (!text || text.startsWith(config.prefix)) return false;
  if (!settings.get('chatbot', false) && !settings.chatOn('chatbot', jid)) return false;
  if (msg.key.fromMe) return false; // never reply to itself
  const sender = msg.key.participant || jid;
  if (sender.endsWith('@bot') || /bot/i.test(msg.pushName || '')) return false;
  const isGroup = jid.endsWith('@g.us');
  const ctx = msg.message?.extendedTextMessage?.contextInfo || {};
  if (isGroup) {
    const botIds = [sock.user?.id, sock.user?.lid].filter(Boolean)
      .map((i) => i.split('@')[0].split(':')[0]);
    const tagged = (ctx.mentionedJid || []).some((m) => botIds.includes(m.split('@')[0].split(':')[0]));
    const repliedToBot = ctx.participant && botIds.includes(ctx.participant.split('@')[0].split(':')[0]);
    if (!tagged && !repliedToBot) return false;
  }
  const now = Date.now();
  if (now - (lastReply.get(sender) || 0) < COOLDOWN_MS) return false;
  const apiKey = process.env.AI_API_KEY || process.env.OPENAI_API_KEY;
  if (!apiKey) {
    await sock.sendMessage(jid, { text: '🤖 Chatbot is on but AI_API_KEY is not set in .env.' }, { quoted: msg });
    return true;
  }
  lastReply.set(sender, now);
  const hist = history.get(jid) || [];
  hist.push({ role: 'user', content: text.slice(0, 1000) });
  try {
    const base = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: process.env.AI_MODEL || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: `You are ${config.botName}, a helpful WhatsApp assistant by ${config.ownerName}. Reply short and friendly.` },
          ...hist.slice(-10),
        ],
        max_tokens: 300,
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) throw new Error(`AI API ${res.status}`);
    const data = await res.json();
    const replyText = data.choices?.[0]?.message?.content?.trim();
    if (!replyText) throw new Error('empty AI reply');
    hist.push({ role: 'assistant', content: replyText });
    history.set(jid, hist.slice(-10));
    await sock.sendMessage(jid, { text: replyText }, { quoted: msg });
  } catch (error) {
    console.error('Chatbot failed:', error.message);
    await sock.sendMessage(jid, { text: '🤖 AI is unavailable right now. Try again later.' }, { quoted: msg });
  }
  return true;
}
