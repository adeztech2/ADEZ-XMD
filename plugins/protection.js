// Protection (admins, groups): anti-* toggles per chat, bad-word list,
// warn system, welcome/goodbye message text. antilink/welcome/goodbye
// toggles already exist in group-extra.js and are not duplicated here.
import { settings } from '../lib/settings.js';

const admin = (name, description, execute, extra = {}) => ({
  name, category: 'Protection', permission: 'admin', groupOnly: true, description, ...extra,
  async execute(ctx) {
    try { await execute(ctx); }
    catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); }
  },
});

const toggle = (name, label) => admin(name, `${label} on/off`, async ({ args, jid, reply }) => {
  const arg = (args[0] || '').toLowerCase();
  if (arg === 'on' || arg === 'off') await settings.setChat(name, jid, arg === 'on');
  else if (arg) return reply(`❌ Usage: .${name} on/off`);
  await reply(`✅ ${label}: ${settings.chatOn(name, jid) ? 'ON' : 'OFF'}`);
});

const targetNumber = ({ mentioned, quotedParticipant, args }) => {
  const jid = mentioned?.[0] || quotedParticipant;
  if (jid) return jid.split('@')[0].split(':')[0].replace(/\D/g, '');
  return (args[0] || '').replace(/\D/g, '');
};

const warnKey = (jid) => `warns:${jid}`;
const getWarns = (jid) => settings.get(warnKey(jid), {}) || {};

export default [
  toggle('antibadword', 'Anti bad word'),
  toggle('antibot', 'Anti bot'),
  toggle('antiword', 'Anti word filter'),
  toggle('antimention', 'Anti mention'),
  toggle('antisticker', 'Anti sticker'),
  toggle('antimedia', 'Anti media'),
  toggle('antiforward', 'Anti forward'),
  admin('addbadword', 'Add a bad word', async ({ query, jid, reply }) => {
    const word = query.trim().toLowerCase();
    if (!word) return reply('❌ Usage: .addbadword [word]');
    const key = `badwords:${jid}`;
    const list = settings.get(key, []) || [];
    if (!list.includes(word)) list.push(word);
    await settings.set(key, list);
    await reply(`✅ Bad word added: ${word} (${list.length} total)`);
  }),
  admin('delbadword', 'Remove a bad word', async ({ query, jid, reply }) => {
    const word = query.trim().toLowerCase();
    if (!word) return reply('❌ Usage: .delbadword [word]');
    const key = `badwords:${jid}`;
    const list = (settings.get(key, []) || []).filter((w) => w !== word);
    await settings.set(key, list);
    await reply(`✅ Bad word removed: ${word} (${list.length} left)`);
  }),
  admin('listbadword', 'List bad words', async ({ jid, reply }) => {
    const list = settings.get(`badwords:${jid}`, []) || [];
    await reply(list.length
      ? `🚫 *Bad words (${list.length})*\n${list.map((w, i) => `${i + 1}. ${w}`).join('\n')}`
      : '✅ No bad words set. Add with .addbadword [word]');
  }),
  admin('warn', 'Warn a member', async (ctx) => {
    const num = targetNumber(ctx);
    if (!num) return ctx.reply('❌ Usage: .warn @user [reason]');
    const warns = getWarns(ctx.jid);
    warns[num] = (warns[num] || 0) + 1;
    await settings.set(warnKey(ctx.jid), warns);
    const limit = Number(settings.get(`warnlimit:${ctx.jid}`, 3)) || 3;
    const reason = ctx.args.slice(1).join(' ');
    await ctx.reply(`⚠️ @${num} warned (${warns[num]}/${limit})${reason ? `\nReason: ${reason}` : ''}${warns[num] >= limit ? '\n🚨 Warn limit reached!' : ''}`);
  }),
  admin('unwarn', 'Remove one warning', async (ctx) => {
    const num = targetNumber(ctx);
    if (!num) return ctx.reply('❌ Usage: .unwarn @user');
    const warns = getWarns(ctx.jid);
    warns[num] = Math.max(0, (warns[num] || 0) - 1);
    if (!warns[num]) delete warns[num];
    await settings.set(warnKey(ctx.jid), warns);
    await ctx.reply(`✅ @${num} warnings: ${warns[num] || 0}`);
  }),
  admin('warnings', 'Show warnings', async (ctx) => {
    const warns = getWarns(ctx.jid);
    const num = targetNumber(ctx);
    if (num) return ctx.reply(`⚠️ @${num} has ${warns[num] || 0} warning(s)`);
    const entries = Object.entries(warns).filter(([, n]) => n > 0);
    await ctx.reply(entries.length
      ? `⚠️ *Warnings*\n${entries.map(([n, c], i) => `${i + 1}. @${n}: ${c}`).join('\n')}`
      : '✅ No warnings in this group');
  }),
  admin('resetwarn', 'Reset warnings for a member or all', async (ctx) => {
    const num = targetNumber(ctx);
    if ((ctx.args[0] || '').toLowerCase() === 'all' || !num) {
      await settings.set(warnKey(ctx.jid), {});
      return ctx.reply('✅ All warnings reset in this group');
    }
    const warns = getWarns(ctx.jid);
    delete warns[num];
    await settings.set(warnKey(ctx.jid), warns);
    await ctx.reply(`✅ Warnings reset for @${num}`);
  }),
  admin('setwarnlimit', 'Set warn limit', async ({ args, jid, reply }) => {
    const limit = Number(args[0]);
    if (!args[0]) return reply(`⚠️ Warn limit: ${settings.get(`warnlimit:${jid}`, 3)}\nUse .setwarnlimit [number]`);
    if (!Number.isInteger(limit) || limit < 1 || limit > 20) {
      return reply('❌ Usage: .setwarnlimit [1-20]');
    }
    await settings.set(`warnlimit:${jid}`, limit);
    await reply(`✅ Warn limit changed to ${limit}`);
  }),
  admin('setwelcome', 'Set welcome message text', async ({ query, jid, reply }) => {
    if (!query) {
      const current = settings.get(`welcomemsg:${jid}`, '');
      return reply(current ? `👋 Welcome message: ${current}\nUse .setwelcome [text] (@user = new member)`
        : '👋 No custom welcome message.\nUse .setwelcome [text] (@user = new member), then .welcome on');
    }
    await settings.set(`welcomemsg:${jid}`, query);
    await reply(`✅ Welcome message set: ${query}`);
  }),
  admin('setgoodbye', 'Set goodbye message text', async ({ query, jid, reply }) => {
    if (!query) {
      const current = settings.get(`goodbyemsg:${jid}`, '');
      return reply(current ? `👋 Goodbye message: ${current}\nUse .setgoodbye [text] (@user = leaving member)`
        : '👋 No custom goodbye message.\nUse .setgoodbye [text] (@user = leaving member), then .goodbye on');
    }
    await settings.set(`goodbyemsg:${jid}`, query);
    await reply(`✅ Goodbye message set: ${query}`);
  }),
];
