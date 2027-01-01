// Auto extras: toggles saved in settings (off by default), away message,
// scheduled message store. Enforcement hooks read these settings keys.
import { settings } from '../lib/settings.js';

const LABELS = {
  autobio: 'Auto bio',
  autoreply: 'Auto reply',
  autosticker: 'Auto sticker',
  autodownload: 'Auto download',
  autogreet: 'Auto greet',
  away: 'Away mode',
  antispam: 'Anti spam',
  antiflood: 'Anti flood',
  pmblock: 'PM block',
  cmdreact: 'Command react',
};

const toggle = (name, label) => ({
  name, category: 'Auto', permission: 'sudo', description: `${label} on/off`,
  async execute({ args, reply }) {
    const arg = (args[0] || '').toLowerCase();
    try {
      if (arg === 'on' || arg === 'off') await settings.set(name, arg === 'on');
      else if (arg) return reply(`❌ Usage: .${name} on/off`);
      await reply(`✅ ${label}: ${settings.get(name, false) ? 'ON' : 'OFF'}`);
    } catch (e) { await reply(`❌ ${label} failed: ${e.message}`); }
  },
});

export default [
  ...Object.entries(LABELS).map(([name, label]) => toggle(name, label)),
  {
    name: 'setaway', category: 'Auto', permission: 'sudo',
    description: 'Set away message text',
    async execute({ query, reply }) {
      if (!query) {
        const current = settings.get('awayMessage', '');
        return reply(current ? `💤 Away message: ${current}\nUse .setaway [text] or .setaway reset`
          : '💤 No away message set.\nUse .setaway [text], then .away on');
      }
      try {
        if (query.toLowerCase() === 'reset') {
          await settings.set('awayMessage', '');
          return reply('✅ Away message cleared');
        }
        await settings.set('awayMessage', query);
        await reply(`✅ Away message set: ${query}\nTurn it on with .away on`);
      } catch (e) { await reply(`❌ Set away failed: ${e.message}`); }
    },
  },
  {
    name: 'schedule', category: 'Auto', permission: 'sudo',
    description: 'Schedule a message (.schedule 14:30 text)',
    async execute({ query, jid, reply }) {
      const match = query.match(/^([01]?\d|2[0-3]):([0-5]\d)\s+(.+)$/);
      if (!match) {
        const list = settings.get('scheduled', []) || [];
        return reply(list.length
          ? `🗓️ *Scheduled messages*\n${list.map((s, i) => `${i + 1}. ${s.time} — ${s.text}`).join('\n')}\nAdd with .schedule HH:MM [text]`
          : '🗓️ No scheduled messages.\nUse .schedule HH:MM [text] e.g. .schedule 14:30 Hello group');
      }
      try {
        const time = `${match[1].padStart(2, '0')}:${match[2]}`;
        const list = settings.get('scheduled', []) || [];
        list.push({ time, text: match[3], jid, at: new Date().toISOString() });
        await settings.set('scheduled', list.slice(-50));
        await reply(`✅ Scheduled for ${time}: ${match[3]}`);
      } catch (e) { await reply(`❌ Schedule failed: ${e.message}`); }
    },
  },
];
