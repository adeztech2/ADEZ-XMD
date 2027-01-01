// Sudo/owner management extras: bans, disabled commands, cooldown,
// maintenance, allowed groups, join/leave, stats, cache, profile picture.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { downloadMediaMessage } from '@whiskeysockets/baileys';
import { settings } from '../lib/settings.js';
import { config } from '../config.js';

const owner = (name, description, execute, extra = {}) => ({
  name, category: 'Bot Settings', permission: 'owner', description, ...extra,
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

export default [
  owner('ban', 'Ban a user from using the bot', async (ctx) => {
    const num = targetNumber(ctx);
    if (!num) return ctx.reply('❌ Usage: .ban @user or number');
    if ((config.ownerNumbers || [config.ownerNumber]).includes(num)) return ctx.reply('❌ You cannot ban the owner');
    const list = settings.get('banned', []) || [];
    if (!list.includes(num)) list.push(num);
    await settings.set('banned', list);
    await ctx.reply(`✅ Banned ${num} from using the bot`);
  }),
  owner('unban', 'Unban a user', async (ctx) => {
    const num = targetNumber(ctx);
    if (!num) return ctx.reply('❌ Usage: .unban @user or number');
    const list = (settings.get('banned', []) || []).filter((n) => n !== num);
    await settings.set('banned', list);
    await ctx.reply(`✅ Unbanned ${num}`);
  }),
  owner('listban', 'List banned users', async ({ reply }) => {
    const list = settings.get('banned', []) || [];
    await reply(list.length
      ? `🚫 *Banned users*\n${list.map((n, i) => `${i + 1}. ${n}`).join('\n')}`
      : '✅ No banned users');
  }),
  owner('disablecmd', 'Disable a command', async ({ args, commands, reply }) => {
    const name = (args[0] || '').toLowerCase().replace(/^\./, '');
    if (!name) return reply('❌ Usage: .disablecmd [command]');
    if (!commands.has(name)) return reply(`❌ Unknown command: ${name}`);
    const list = settings.get('disabledCmds', []) || [];
    if (!list.includes(name)) list.push(name);
    await settings.set('disabledCmds', list);
    await reply(`✅ Disabled command: ${name}`);
  }),
  owner('enablecmd', 'Enable a disabled command', async ({ args, reply }) => {
    const name = (args[0] || '').toLowerCase().replace(/^\./, '');
    if (!name) return reply('❌ Usage: .enablecmd [command]');
    const list = (settings.get('disabledCmds', []) || []).filter((n) => n !== name);
    await settings.set('disabledCmds', list);
    await reply(`✅ Enabled command: ${name}`);
  }),
  owner('listdisabled', 'List disabled commands', async ({ reply }) => {
    const list = settings.get('disabledCmds', []) || [];
    await reply(list.length
      ? `🚫 *Disabled commands*\n${list.map((n, i) => `${i + 1}. ${n}`).join('\n')}`
      : '✅ No disabled commands');
  }),
  owner('cooldown', 'Set command cooldown seconds', async ({ args, reply }) => {
    const seconds = Number(args[0]);
    if (!args[0]) return reply(`⏱️ Cooldown: ${(settings.get('cooldownMs', config.cooldownMs)) / 1000}s\nUse .cooldown [seconds]`);
    if (!Number.isFinite(seconds) || seconds < 0 || seconds > 60) {
      return reply('❌ Usage: .cooldown [0-60 seconds]');
    }
    await settings.set('cooldownMs', Math.round(seconds * 1000));
    config.cooldownMs = Math.round(seconds * 1000);
    await reply(`✅ Cooldown changed to ${seconds}s`);
  }),
  owner('maintenance', 'Maintenance mode on/off', async ({ args, reply }) => {
    const arg = (args[0] || '').toLowerCase();
    if (arg === 'on' || arg === 'off') await settings.set('maintenance', arg === 'on');
    else if (arg) return reply('❌ Usage: .maintenance on/off');
    await reply(`✅ Maintenance: ${settings.get('maintenance', false) ? 'ON' : 'OFF'}`);
  }),
  owner('allowgroup', 'Allow bot in this group', async ({ jid, isGroup, reply }) => {
    if (!isGroup) return reply('👥 Use this inside a group');
    const list = settings.get('allowedGroups', []) || [];
    if (!list.includes(jid)) list.push(jid);
    await settings.set('allowedGroups', list);
    await reply('✅ This group is now allowed');
  }),
  owner('disallowgroup', 'Disallow bot in this group', async ({ jid, isGroup, reply }) => {
    if (!isGroup) return reply('👥 Use this inside a group');
    const list = (settings.get('allowedGroups', []) || []).filter((g) => g !== jid);
    await settings.set('allowedGroups', list);
    await reply('✅ This group removed from allowed list');
  }),
  owner('allowedgroups', 'List allowed groups', async ({ reply }) => {
    const list = settings.get('allowedGroups', []) || [];
    await reply(list.length
      ? `✅ *Allowed groups*\n${list.map((g, i) => `${i + 1}. ${g}`).join('\n')}`
      : 'ℹ️ No allowed-groups list set (bot works in all groups)');
  }),
  owner('listgroups', 'List groups the bot is in', async ({ sock, reply }) => {
    const groups = await sock.groupFetchAllParticipating();
    const list = Object.values(groups || {});
    if (!list.length) return reply('👥 Bot is not in any group');
    await reply(`👥 *Groups (${list.length})*\n${list.slice(0, 30)
      .map((g, i) => `${i + 1}. ${g.subject} (${g.participants?.length || 0} members)`).join('\n')}`);
  }),
  owner('join', 'Join group via invite link', async ({ sock, query, reply }) => {
    const code = query.match(/chat\.whatsapp\.com\/([\w-]+)/)?.[1] || query.trim();
    if (!code) return reply('❌ Usage: .join [group invite link]');
    const jid = await sock.groupAcceptInvite(code);
    await reply(`✅ Joined group ${jid || ''}`.trim());
  }),
  owner('leave', 'Leave this group', async ({ sock, jid, isGroup, reply }) => {
    if (!isGroup) return reply('👥 Use this inside a group');
    await reply('👋 Leaving group...');
    await sock.groupLeave(jid);
  }),
  owner('cmdstats', 'Command usage statistics', async ({ commands, reply }) => {
    const stats = settings.get('cmdStats', {}) || {};
    const entries = Object.entries(stats).sort((a, b) => b[1] - a[1]);
    const total = entries.reduce((sum, [, n]) => sum + n, 0);
    await reply(entries.length
      ? `📊 *Command stats* (${total} runs, ${new Set(commands.values()).size} commands)\n${entries.slice(0, 15).map(([n, c], i) => `${i + 1}. ${n}: ${c}`).join('\n')}`
      : `📊 No command usage recorded yet (${new Set(commands.values()).size} commands loaded)`);
  }),
  owner('clearcache', 'Clear temporary cache files', async ({ reply }) => {
    let removed = 0;
    const dirs = [path.join(process.cwd(), 'data', 'cache'), os.tmpdir()];
    for (const dir of dirs) {
      if (!fs.existsSync(dir)) continue;
      for (const entry of fs.readdirSync(dir)) {
        if (!entry.startsWith('adez-')) continue;
        fs.rmSync(path.join(dir, entry), { recursive: true, force: true });
        removed++;
      }
    }
    await reply(`✅ Cleared ${removed} temporary cache item(s)`);
  }),
  owner('setpp', 'Set bot profile picture (reply to image)', async (ctx) => {
    const contextInfo = ctx.msg.message?.extendedTextMessage?.contextInfo;
    const quoted = contextInfo?.quotedMessage;
    if (!quoted?.imageMessage) return ctx.reply('❌ Reply to an image with .setpp');
    const buffer = await downloadMediaMessage(
      { key: { remoteJid: ctx.jid, id: contextInfo.stanzaId, participant: contextInfo.participant }, message: quoted },
      'buffer', {}, { reuploadRequest: ctx.sock.updateMediaMessage });
    const self = `${(ctx.sock.user?.id || '').split(':')[0].split('@')[0]}@s.whatsapp.net`;
    await ctx.sock.updateProfilePicture(self, buffer);
    await ctx.reply('✅ Profile picture updated');
  }),
];
