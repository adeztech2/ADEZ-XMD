import { config } from '../config.js';
const uptime = () => {
  const up = Math.floor(process.uptime());
  return `${Math.floor(up / 86400)}d ${Math.floor(up % 86400 / 3600)}h ${Math.floor(up % 3600 / 60)}m ${up % 60}s`;
};
export default [
  { name: 'uptime', category: 'Main', permission: 'user', description: 'Bot uptime',
    async execute({ reply }) { await reply(`⏱️ *${config.botName}* uptime: ${uptime()}`); } },
  { name: 'owner', category: 'Main', permission: 'user', description: 'Bot owner',
    async execute({ sock, jid, msg }) {
      const vcard = `BEGIN:VCARD\nVERSION:3.0\nFN:${config.ownerName}\nTEL;type=CELL;waid=${config.ownerNumber}:+${config.ownerNumber}\nEND:VCARD`;
      await sock.sendMessage(jid, {
        contacts: { displayName: config.ownerName, contacts: [{ vcard }] },
      }, { quoted: msg });
    } },
];
