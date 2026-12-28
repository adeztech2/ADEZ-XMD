import os from 'node:os';
import { config } from '../config.js';
import { botPicture } from '../lib/buttons.js';
export default {
  name: 'alive', category: 'Main', description: 'Check if the bot is online', permission: 'user',
  async execute({ sock, jid, msg, reply, commands }) {
    const up = Math.floor(process.uptime());
    const mem = process.memoryUsage();
    const text = `╭───〔 *${config.botName}* 〕──┈\n│✅ Status: Online\n│👨‍💻 Dev: ${config.ownerName}\n│🏷️ Brand: ${config.brand}\n│🔣 Prefix: ${config.prefix}\n│🌐 Mode: ${config.mode}\n│📋 Commands: ${new Set(commands.values()).size}\n│💾 RAM: ${(mem.rss / 1048576).toFixed(0)}MB / ${(os.totalmem() / 1073741824).toFixed(1)}GB\n│⏱️ Uptime: ${Math.floor(up / 86400)}d ${Math.floor(up % 86400 / 3600)}h ${Math.floor(up % 3600 / 60)}m ${up % 60}s\n╰────────────────┈⊷\n> Send ${config.prefix === 'none' ? 'menu' : `${config.prefix}menu`} to start`;
    const picture = botPicture();
    if (picture) {
      try { return await sock.sendMessage(jid, { image: picture, caption: text }, { quoted: msg }); }
      catch { /* text fallback */ }
    }
    await reply(text);
  },
};
