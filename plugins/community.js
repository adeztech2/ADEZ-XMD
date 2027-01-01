// Community: polls, pin, disappearing, group rules, AFK, members,
// events, giveaway, countdown, tally voting.
import { settings } from '../lib/settings.js';

const cmd = (name, description, execute, extra = {}) => ({
  name, category: 'Community', permission: 'user', description, ...extra,
  async execute(ctx) {
    try { await execute(ctx); }
    catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); }
  },
});
const admin = (name, description, execute, extra = {}) =>
  cmd(name, description, execute, { permission: 'admin', groupOnly: true, ...extra });

const quotedKey = (ctx) => {
  const info = ctx.msg.message?.extendedTextMessage?.contextInfo;
  if (!info?.stanzaId) return null;
  return {
    remoteJid: ctx.jid, id: info.stanzaId,
    participant: info.participant, fromMe: false,
  };
};
const participants = (ctx) => ctx.groupMetadata?.participants || [];
const randomMember = (ctx) => {
  const list = participants(ctx);
  if (!list.length) throw new Error('no group members found (use in a group)');
  return list[Math.floor(Math.random() * list.length)];
};

export default [
  admin('poll', 'Create a poll (.poll Question | opt1 | opt2)', async (ctx) => {
    const parts = ctx.query.split('|').map((s) => s.trim()).filter(Boolean);
    if (parts.length < 3) return ctx.reply('❌ Usage: .poll Question | option1 | option2');
    await ctx.sock.sendMessage(ctx.jid, {
      poll: { name: parts[0], values: parts.slice(1, 13), selectableCount: 1 },
    });
  }),
  admin('reject', 'Reject join request(s)', async (ctx) => {
    let targets = ctx.mentioned?.length ? ctx.mentioned
      : ctx.quotedParticipant ? [ctx.quotedParticipant] : [];
    const num = (ctx.args[0] || '').replace(/\D/g, '');
    if (!targets.length && num) targets = [`${num}@s.whatsapp.net`];
    if ((ctx.args[0] || '').toLowerCase() === 'all') {
      const list = await ctx.sock.groupRequestParticipantsList(ctx.jid);
      targets = (list || []).map((r) => r.jid || r);
      if (!targets.length) return ctx.reply('✅ No pending join requests');
    }
    if (!targets.length) return ctx.reply('❌ Usage: .reject @user, .reject [number], or .reject all');
    await ctx.sock.groupRequestParticipantsUpdate(ctx.jid, targets, 'reject');
    await ctx.reply(`✅ Rejected ${targets.length} join request(s)`);
  }, { botAdmin: true }),
  admin('pin', 'Pin replied message', async (ctx) => {
    const key = quotedKey(ctx);
    if (!key) return ctx.reply('❌ Reply to a message with .pin');
    await ctx.sock.sendMessage(ctx.jid, { pin: key, type: 1, time: 604800 });
    await ctx.reply('📌 Message pinned for 7 days');
  }),
  admin('unpin', 'Unpin replied message', async (ctx) => {
    const key = quotedKey(ctx);
    if (!key) return ctx.reply('❌ Reply to a pinned message with .unpin');
    await ctx.sock.sendMessage(ctx.jid, { pin: key, type: 2 });
    await ctx.reply('📌 Message unpinned');
  }),
  admin('disappear', 'Disappearing messages (.disappear 24h/7d/90d/off)', async (ctx) => {
    const arg = (ctx.args[0] || '').toLowerCase();
    const durations = { '24h': 86400, '7d': 604800, '90d': 7776000, off: 0 };
    if (!(arg in durations)) return ctx.reply('❌ Usage: .disappear 24h/7d/90d/off');
    await ctx.sock.groupToggleEphemeral(ctx.jid, durations[arg]);
    await ctx.reply(arg === 'off' ? '✅ Disappearing messages OFF' : `✅ Disappearing messages: ${arg}`);
  }, { botAdmin: true }),
  admin('setrules', 'Set group rules', async ({ query, jid, reply }) => {
    if (!query) return reply('❌ Usage: .setrules [rules text]');
    await settings.set(`grouprules:${jid}`, query);
    await reply('✅ Group rules saved. View with .grouprules');
  }),
  cmd('grouprules', 'Show group rules', async ({ jid, isGroup, reply }) => {
    if (!isGroup) return reply('👥 Use this inside a group');
    const rules = settings.get(`grouprules:${jid}`, '');
    await reply(rules ? `📜 *Group rules*\n${rules}` : 'ℹ️ No group rules set yet. Admins: .setrules [text]');
  }, { groupOnly: true }),
  cmd('afk', 'Set AFK status', async (ctx) => {
    const num = ctx.sender.split('@')[0].split(':')[0];
    const reason = ctx.query || 'AFK';
    await settings.set(`afk:${num}`, { reason, at: Date.now() });
    await ctx.reply(`💤 @${num} is now AFK: ${reason}`);
  }),
  cmd('topmembers', 'Most active members', async (ctx) => {
    const activity = settings.get(`activity:${ctx.jid}`, {}) || {};
    const entries = Object.entries(activity).sort((a, b) => b[1] - a[1]).slice(0, 10);
    if (!entries.length) {
      const list = participants(ctx);
      return ctx.reply(list.length
        ? `🏆 *Members (${list.length})*\nActivity tracking has no data yet.\n${list.slice(0, 10).map((p, i) => `${i + 1}. @${p.id.split('@')[0]}`).join('\n')}`
        : '👥 Use this inside a group');
    }
    await ctx.reply(`🏆 *Top members*\n${entries.map(([n, c], i) => `${i + 1}. @${n}: ${c} messages`).join('\n')}`);
  }, { groupOnly: true }),
  cmd('inactive', 'Inactive members', async (ctx) => {
    const list = participants(ctx);
    if (!list.length) return ctx.reply('👥 Use this inside a group');
    const activity = settings.get(`activity:${ctx.jid}`, {}) || {};
    const inactive = list.filter((p) => !activity[p.id.split('@')[0]]);
    await ctx.reply(inactive.length
      ? `😴 *Inactive members (${inactive.length})*\n${inactive.slice(0, 20).map((p, i) => `${i + 1}. @${p.id.split('@')[0]}`).join('\n')}`
      : '✅ Every member has recorded activity');
  }, { groupOnly: true }),
  cmd('members', 'List group members', async (ctx) => {
    const list = participants(ctx);
    if (!list.length) return ctx.reply('👥 Use this inside a group');
    await ctx.reply(`👥 *Members (${list.length})*\n${list.slice(0, 50)
      .map((p, i) => `${i + 1}. @${p.id.split('@')[0]}${p.admin ? ' 👑' : ''}`).join('\n')}`);
  }, { groupOnly: true }),
  cmd('newgroup', 'Create a group (.newgroup Name | 2547...,2547...)', async (ctx) => {
    const [name, numbers] = ctx.query.split('|').map((s) => s?.trim());
    if (!name) return ctx.reply('❌ Usage: .newgroup Group Name | 254700000001,254700000002');
    const members = (numbers || '').split(',').map((n) => n.replace(/\D/g, ''))
      .filter(Boolean).map((n) => `${n}@s.whatsapp.net`);
    const group = await ctx.sock.groupCreate(name, members);
    await ctx.reply(`✅ Group created: *${name}* (${members.length} invited)\nID: ${group.id}`);
  }, { permission: 'sudo' }),
  admin('delete', 'Delete replied message', async (ctx) => {
    const key = quotedKey(ctx);
    if (!key) return ctx.reply('❌ Reply to a message with .delete');
    await ctx.sock.sendMessage(ctx.jid, { delete: key });
    await ctx.reply('🗑️ Message deleted');
  }, { botAdmin: true }),
  cmd('quoted', 'Show quoted message text', async (ctx) => {
    const quoted = ctx.msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const text = quoted?.conversation || quoted?.extendedTextMessage?.text
      || quoted?.imageMessage?.caption || quoted?.videoMessage?.caption;
    if (!text) return ctx.reply('❌ Reply to a text message with .quoted');
    await ctx.reply(`💬 Quoted:\n${text.slice(0, 3000)}`);
  }),
  admin('event', 'Create group event (.event Title | YYYY-MM-DD HH:MM)', async (ctx) => {
    const [title, when] = ctx.query.split('|').map((s) => s?.trim());
    if (!title) return ctx.reply('❌ Usage: .event Title | 2026-12-31 20:00');
    const list = settings.get(`events:${ctx.jid}`, []) || [];
    list.push({ title, when: when || '', at: new Date().toISOString() });
    await settings.set(`events:${ctx.jid}`, list.slice(-20));
    const mentions = participants(ctx).map((p) => p.id);
    await ctx.sock.sendMessage(ctx.jid, {
      text: `📅 *Event: ${title}*${when ? `\n🕐 ${when}` : ''}\n${mentions.map((m) => `@${m.split('@')[0]}`).join(' ')}`,
      mentions,
    });
  }),
  cmd('randommember', 'Pick a random member', async (ctx) => {
    const member = randomMember(ctx);
    await ctx.sock.sendMessage(ctx.jid, {
      text: `🎲 Random member: @${member.id.split('@')[0]}`,
      mentions: [member.id],
    }, { quoted: ctx.msg });
  }, { groupOnly: true }),
  admin('attendance', 'Attendance check', async (ctx) => {
    const list = participants(ctx);
    const present = settings.get(`attendance:${ctx.jid}`, []) || [];
    await ctx.reply(`📋 *Attendance*\nPresent: ${present.length}/${list.length}\n${present.length
      ? present.map((n, i) => `${i + 1}. @${n}`).join('\n')
      : 'Reply .tally present to mark yourself present.'}`);
  }),
  admin('giveaway', 'Pick a giveaway winner', async (ctx) => {
    const winner = randomMember(ctx);
    await ctx.sock.sendMessage(ctx.jid, {
      text: `🎉 *Giveaway winner:* @${winner.id.split('@')[0]}${ctx.query ? `\nPrize: ${ctx.query}` : ''}\nCongratulations!`,
      mentions: [winner.id],
    }, { quoted: ctx.msg });
  }),
  cmd('countdown', 'Countdown to a date (.countdown 2027-01-01)', async ({ query, reply }) => {
    const target = new Date(query.trim());
    if (!query || Number.isNaN(target.getTime())) return reply('❌ Usage: .countdown 2027-01-01');
    const diff = target.getTime() - Date.now();
    if (diff <= 0) return reply(`⏳ ${query.trim()} has already passed`);
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor(diff % 86400000 / 3600000);
    const mins = Math.floor(diff % 3600000 / 60000);
    await reply(`⏳ Countdown to ${query.trim()}: *${days}d ${hours}h ${mins}m*`);
  }),
  cmd('tally', 'Vote tally (.tally option / .tally results / .tally reset)', async (ctx) => {
    const key = `tally:${ctx.jid}`;
    const arg = ctx.query.trim();
    if (!arg || arg.toLowerCase() === 'results') {
      const votes = settings.get(key, {}) || {};
      const entries = Object.entries(votes).sort((a, b) => b[1] - a[1]);
      return ctx.reply(entries.length
        ? `🗳️ *Tally results*\n${entries.map(([o, c], i) => `${i + 1}. ${o}: ${c}`).join('\n')}`
        : '🗳️ No votes yet. Vote with .tally [option]');
    }
    if (arg.toLowerCase() === 'reset') {
      if (!ctx.isAdmin) return ctx.reply('🔒 Group admins only.');
      await settings.set(key, {});
      await settings.set(`attendance:${ctx.jid}`, []);
      return ctx.reply('✅ Tally reset');
    }
    const votes = settings.get(key, {}) || {};
    votes[arg] = (votes[arg] || 0) + 1;
    await settings.set(key, votes);
    if (arg.toLowerCase() === 'present') {
      const present = settings.get(`attendance:${ctx.jid}`, []) || [];
      const num = ctx.sender.split('@')[0].split(':')[0];
      if (!present.includes(num)) present.push(num);
      await settings.set(`attendance:${ctx.jid}`, present);
    }
    await ctx.reply(`✅ Vote counted for: ${arg} (${votes[arg]} total)`);
  }),
];
