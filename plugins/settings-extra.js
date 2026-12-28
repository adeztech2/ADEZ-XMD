// Bot Settings extras (owner only): footer/timezone/lang/menu style,
// shutdown, update check, backup/restore, logs, clear session, block.
import fs from 'node:fs';
import path from 'node:path';
import { downloadMediaMessage } from '@whiskeysockets/baileys';
import { config } from '../config.js';
import { settings } from '../lib/settings.js';

const owner = (name, description, execute) => ({
  name, category: 'Bot Settings', permission: 'owner', description,
  async execute(ctx) {
    try { await execute(ctx); }
    catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); }
  },
});

const targetNumber = ({ mentioned, quotedParticipant, args }) => {
  const jid = mentioned?.[0] || quotedParticipant;
  if (jid) return jid.split('@')[0].split(':')[0].replace(/\D/g, '');
  return (args[0] || '').replace(/\D/g, '');
};

const SECRET_KEY = /(key|token|secret|password|session|auth|credential|botpic)/i;

export default [
  owner('setfooter', 'Set menu footer text', async ({ query, reply }) => {
    if (!query) {
      const current = settings.get('footer', '');
      return reply(current ? `🦶 Footer: ${current}\nUse .setfooter [text] or .setfooter reset`
        : '🦶 No custom footer set.\nUse .setfooter [text]');
    }
    if (query.toLowerCase() === 'reset') {
      await settings.set('footer', '');
      return reply('✅ Footer reset to default');
    }
    await settings.set('footer', query);
    await reply(`✅ Footer changed to: ${query}`);
  }),
  owner('settimezone', 'Set bot timezone', async ({ args, reply }) => {
    const tz = (args[0] || '').trim();
    if (!tz) return reply(`🕐 Timezone: ${settings.get('timezone', 'Africa/Nairobi')}\nUse .settimezone Africa/Nairobi`);
    try {
      new Date().toLocaleString('en-GB', { timeZone: tz });
    } catch { return reply(`❌ Unknown timezone: ${tz} (example: Africa/Nairobi)`); }
    await settings.set('timezone', tz);
    const now = new Date().toLocaleString('en-GB', { timeZone: tz });
    await reply(`✅ Timezone changed to ${tz} (now ${now})`);
  }),
  owner('setlang', 'Set bot language', async ({ args, reply }) => {
    const lang = (args[0] || '').toLowerCase();
    const supported = ['en', 'sw', 'fr', 'es', 'ar', 'pt', 'de', 'hi', 'ur', 'id'];
    if (!lang) return reply(`🌐 Language: ${settings.get('lang', 'en')}\nSupported: ${supported.join(', ')}`);
    if (!supported.includes(lang)) return reply(`❌ Unsupported language: ${lang}\nSupported: ${supported.join(', ')}`);
    await settings.set('lang', lang);
    await reply(`✅ Language changed to ${lang}`);
  }),
  owner('setmenu', 'Set menu style (buttons/text)', async ({ args, reply }) => {
    const style = (args[0] || '').toLowerCase();
    if (!style) return reply(`📋 Menu style: ${settings.get('menuStyle', 'buttons')}\nUse .setmenu buttons or .setmenu text`);
    if (!['buttons', 'text'].includes(style)) return reply('❌ Usage: .setmenu buttons/text');
    await settings.set('menuStyle', style);
    await reply(`✅ Menu style changed to ${style}`);
  }),
  owner('shutdown', 'Shut down the bot', async ({ reply }) => {
    await reply('🛑 Shutting down bot...');
    setTimeout(() => process.exit(0), 1000);
  }),
  owner('update', 'Check for bot updates on GitHub', async ({ reply }) => {
    const res = await fetch('https://api.github.com/repos/adeztech2/atd-xmd-v3/commits/main', {
      headers: { 'User-Agent': 'ADEZ-XMD' }, signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(`GitHub ${res.status}`);
    const data = await res.json();
    const when = new Date(data.commit.author.date).toLocaleString('en-GB',
      { timeZone: settings.get('timezone', 'Africa/Nairobi') });
    await reply(`🔄 *Latest version on GitHub*\n${data.sha.slice(0, 7)} — ${data.commit.message.split('\n')[0]}\n🕐 ${when}\nRedeploy on Render to apply the latest code.`);
  }),
  owner('backup', 'Download settings backup (no secrets)', async (ctx) => {
    const file = process.env.SETTINGS_FILE || path.join(process.cwd(), 'data', 'settings.json');
    let data = {};
    try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { data = {}; }
    // Include live dynamic values that may only be in memory/Supabase.
    for (const key of ['prefix', 'botName', 'ownerName', 'ownerNumber', 'mode',
      'footer', 'timezone', 'lang', 'menuStyle', 'sudo', 'banned', 'disabledCmds']) {
      const value = settings.get(key);
      if (value !== undefined) data[key] = value;
    }
    for (const key of Object.keys(data)) {
      if (SECRET_KEY.test(key)) delete data[key];
    }
    const buffer = Buffer.from(JSON.stringify(data, null, 2));
    await ctx.sock.sendMessage(ctx.jid, {
      document: buffer, mimetype: 'application/json',
      fileName: `adez-xmd-backup-${new Date().toISOString().slice(0, 10)}.json`,
      caption: '💾 Settings backup (secrets and bot picture excluded). Reply to this file with .restore to import.',
    }, { quoted: ctx.msg });
  }),
  owner('restore', 'Restore settings from replied backup JSON', async (ctx) => {
    const contextInfo = ctx.msg.message?.extendedTextMessage?.contextInfo;
    const quoted = contextInfo?.quotedMessage;
    if (!quoted?.documentMessage) {
      return ctx.reply('❌ Reply to a backup JSON document with .restore');
    }
    const buffer = await downloadMediaMessage(
      { key: { remoteJid: ctx.jid, id: contextInfo.stanzaId, participant: contextInfo.participant }, message: quoted },
      'buffer', {}, { reuploadRequest: ctx.sock.updateMediaMessage });
    let data;
    try { data = JSON.parse(buffer.toString('utf8')); }
    catch { return ctx.reply('❌ That document is not valid JSON'); }
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return ctx.reply('❌ Backup must be a JSON object of settings');
    }
    let count = 0;
    for (const [key, value] of Object.entries(data)) {
      if (SECRET_KEY.test(key)) continue;
      await settings.set(key, value);
      count++;
    }
    await ctx.reply(`✅ Restored ${count} settings from backup`);
  }),
  owner('logs', 'Show recent bot log lines', async ({ args, reply }) => {
    const file = path.join(process.cwd(), 'data', 'bot.log');
    if (!fs.existsSync(file)) {
      return reply('📄 No log file yet (data/bot.log). Check your host logs (e.g. Render → Logs) for live output.');
    }
    const lines = fs.readFileSync(file, 'utf8').trim().split('\n');
    const count = Math.min(50, Math.max(1, Number(args[0]) || 20));
    await reply(`📄 *Last ${Math.min(count, lines.length)} log lines*\n${lines.slice(-count).join('\n').slice(0, 3500)}`);
  }),
  owner('clearsession', 'Delete saved WhatsApp auth session', async ({ args, reply }) => {
    if ((args[0] || '').toLowerCase() !== 'confirm') {
      return reply('⚠️ This deletes the saved WhatsApp login. The bot will need a fresh SESSION_ID / pairing after restart.\nSend .clearsession confirm to continue.');
    }
    const dir = path.resolve(config.authDir || 'auth');
    if (!fs.existsSync(dir)) return reply('✅ No auth folder found — nothing to clear.');
    let removed = 0;
    for (const entry of fs.readdirSync(dir)) {
      fs.rmSync(path.join(dir, entry), { recursive: true, force: true });
      removed++;
    }
    await reply(`✅ Cleared ${removed} session files from ${path.basename(dir)}/. Restart the bot and pair again with a fresh SESSION_ID.`);
  }),
  owner('block', 'Block a user', async (ctx) => {
    const num = targetNumber(ctx);
    if (!num) return ctx.reply('❌ Usage: .block @user or number');
    await ctx.sock.updateBlockStatus(`${num}@s.whatsapp.net`, 'block');
    await ctx.reply(`✅ Blocked ${num}`);
  }),
  owner('unblock', 'Unblock a user', async (ctx) => {
    const num = targetNumber(ctx);
    if (!num) return ctx.reply('❌ Usage: .unblock @user or number');
    await ctx.sock.updateBlockStatus(`${num}@s.whatsapp.net`, 'unblock');
    await ctx.reply(`✅ Unblocked ${num}`);
  }),
];
