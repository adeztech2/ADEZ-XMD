import { settings } from '../lib/settings.js';

const target = ({ mentioned, quotedParticipant, args }) => {
  const jid = mentioned?.[0] || quotedParticipant;
  if (jid) return jid.split('@')[0].split(':')[0].replace(/\D/g, '');
  return (args[0] || '').replace(/\D/g, '');
};

export default [
  { name: 'addsudo', category: 'Bot Settings', permission: 'owner', description: 'Add sudo user',
    async execute(ctx) {
      const num = target(ctx);
      if (!num) return ctx.reply('❌ Usage: .addsudo @user or number');
      const list = settings.get('sudo', []) || [];
      if (!list.includes(num)) list.push(num);
      try {
        await settings.set('sudo', list);
        await ctx.reply(`✅ Sudo added: ${num}`);
      } catch (e) { await ctx.reply(`❌ Add sudo failed: ${e.message}`); }
    } },
  { name: 'delsudo', category: 'Bot Settings', permission: 'owner', description: 'Remove sudo user',
    async execute(ctx) {
      const num = target(ctx);
      if (!num) return ctx.reply('❌ Usage: .delsudo @user or number');
      const list = (settings.get('sudo', []) || []).filter((n) => n !== num);
      try {
        await settings.set('sudo', list);
        await ctx.reply(`✅ Sudo removed: ${num}`);
      } catch (e) { await ctx.reply(`❌ Remove sudo failed: ${e.message}`); }
    } },
  { name: 'listsudo', category: 'Bot Settings', permission: 'owner', description: 'List sudo users',
    async execute({ reply }) {
      const list = settings.get('sudo', []) || [];
      await reply(list.length ? `👑 *Sudo users*\n${list.map((n, i) => `${i + 1}. ${n}`).join('\n')}` : '👑 No sudo users yet. Use .addsudo @user');
    } },
];
