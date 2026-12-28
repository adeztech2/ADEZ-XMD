import os from 'node:os';
import { config } from '../config.js';
import { settings } from '../lib/settings.js';
import { categoriesOf } from '../lib/buttons.js';

const cmd = (name, description, execute) => ({
  name, category: 'Main', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
const uptime = () => {
  const up = Math.floor(process.uptime());
  return `${Math.floor(up / 86400)}d ${Math.floor(up % 86400 / 3600)}h ${Math.floor(up % 3600 / 60)}m ${up % 60}s`;
};

export default [
  cmd('help', 'How to use the bot', async ({ reply }) => {
    await reply(`❓ *${config.botName} help*\nSend ${config.prefix === 'none' ? 'menu' : `${config.prefix}menu`} and tap TAP HERE to browse categories.\nExample: ${config.prefix === 'none' ? 'play believer' : `${config.prefix}play believer`}\nOwner: ${config.ownerName} (${config.ownerNumber})`);
  }),
  cmd('botinfo', 'Bot information', async ({ commands, reply }) => {
    await reply(`🤖 *${config.botName}*\n👨‍💻 Dev: ${config.ownerName}\n🏷️ Brand: ${config.brand}\n🔣 Prefix: ${config.prefix}\n🌐 Mode: ${config.mode}\n📋 Commands: ${new Set(commands.values()).size}\n⏱️ Uptime: ${uptime()}`);
  }),
  cmd('speed', 'Response speed test', async ({ reply }) => {
    const start = Date.now();
    await reply('🏓 Testing...');
    await reply(`⚡ Speed: ${Date.now() - start}ms`);
  }),
  cmd('system', 'Server system info', async ({ reply }) => {
    await reply(`🖥️ *System*\nPlatform: ${os.platform()} ${os.arch()}\nNode: ${process.version}\nCPU cores: ${os.cpus().length}\nRAM: ${(os.freemem() / 1073741824).toFixed(2)}GB free / ${(os.totalmem() / 1073741824).toFixed(2)}GB total\nUptime: ${uptime()}`);
  }),
  cmd('memory', 'Bot memory usage', async ({ reply }) => {
    const mem = process.memoryUsage();
    await reply(`💾 *Memory*\nUsed: ${(mem.rss / 1048576).toFixed(1)}MB\nHeap: ${(mem.heapUsed / 1048576).toFixed(1)}MB / ${(mem.heapTotal / 1048576).toFixed(1)}MB`);
  }),
  cmd('version', 'Bot version', async ({ reply }) => {
    await reply(`🏷️ *${config.botName}* v3.0.0 (Baileys 7)`);
  }),
  cmd('support', 'Support contact', async ({ reply }) => {
    await reply(`💬 Support: ${config.ownerName}\n📞 wa.me/${config.ownerNumber}\n🔗 Pair site: ${config.websiteUrl}`);
  }),
  cmd('pair', 'Pair website link', async ({ reply }) => {
    await reply(`🔗 Pair your number here:\n${config.websiteUrl}`);
  }),
  cmd('script', 'Bot source code', async ({ reply }) => {
    await reply('💻 Source: https://github.com/adeztech2/atd-xmd-v3');
  }),
  cmd('feedback', 'Send feedback to owner', async (ctx) => {
    if (!ctx.query) return ctx.reply('❌ Usage: .feedback [message]');
    const list = settings.get('feedback', []) || [];
    list.push({ from: ctx.sender, text: ctx.query, at: new Date().toISOString() });
    await settings.set('feedback', list.slice(-100));
    await ctx.sock.sendMessage(`${config.ownerNumber}@s.whatsapp.net`,
      { text: `💬 Feedback from ${ctx.sender.split('@')[0]}:\n${ctx.query}` }).catch(() => {});
    await ctx.reply('✅ Feedback sent to owner. Thank you!');
  }),
  cmd('report', 'Report a problem to owner', async (ctx) => {
    if (!ctx.query) return ctx.reply('❌ Usage: .report [problem]');
    const list = settings.get('reports', []) || [];
    list.push({ from: ctx.sender, text: ctx.query, at: new Date().toISOString() });
    await settings.set('reports', list.slice(-100));
    await ctx.sock.sendMessage(`${config.ownerNumber}@s.whatsapp.net`,
      { text: `🚨 Report from ${ctx.sender.split('@')[0]}:\n${ctx.query}` }).catch(() => {});
    await ctx.reply('✅ Report sent to owner.');
  }),
  cmd('changelog', 'Recent bot updates', async ({ reply }) => {
    const res = await fetch('https://api.github.com/repos/adeztech2/atd-xmd-v3/commits?per_page=8',
      { headers: { 'User-Agent': 'ADEZ-XMD' }, signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`GitHub ${res.status}`);
    const commits = await res.json();
    await reply(`📜 *Changelog*\n${commits.map((c, i) => `${i + 1}. ${c.commit.message.split('\n')[0]}`).join('\n')}`);
  }),
  cmd('rules', 'Bot rules', async ({ reply }) => {
    await reply('📜 *Bot rules*\n1. No spam or flooding\n2. No abuse/harassment\n3. Respect group admins\n4. Owner can block misuse\n5. Downloads are for personal use');
  }),
  cmd('donate', 'Support the developer', async ({ reply }) => {
    await reply(`❤️ Support *${config.botName}* development\nContact ${config.ownerName}: wa.me/${config.ownerNumber}`);
  }),
  cmd('listcmd', 'List all commands by category', async ({ commands, reply }) => {
    const groups = categoriesOf(commands);
    const prefix = config.prefix === 'none' ? '' : config.prefix;
    const text = Object.entries(groups)
      .map(([cat, names]) => `*${cat} (${names.length})*\n${names.map((n) => `${prefix}${n}`).join(' ')}`)
      .join('\n\n');
    await reply(`📋 *All commands (${new Set(commands.values()).size})*\n\n${text}`.slice(0, 6000));
  }),
];
