import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { downloadMediaMessage } from '@whiskeysockets/baileys';
import { config } from '../config.js';
import { settings } from '../lib/settings.js';

const assetsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const owner = (name, description, execute) => ({
  name, category: 'Bot Settings', permission: 'owner', description, execute,
});

export default [
  { name: 'mode', category: 'Bot Settings', permission: 'sudo', description: 'public/private mode', execute: async ({ args, reply }) => {
    const mode = (args[0] || '').toLowerCase();
    if (!['public', 'private'].includes(mode)) {
      return reply(`❌ Usage: ${config.prefix}mode public/private (now: ${config.mode})`);
    }
    try {
      await settings.set('mode', mode);
      await reply(`✅ Mode changed to ${mode}`);
    } catch (e) { await reply(`❌ Mode change failed: ${e.message}`); }
  } },
  owner('setprefix', 'Change prefix', async ({ args, reply }) => {
    const prefix = (args[0] || '').trim();
    if (!prefix || (prefix !== 'none' && prefix.length > 3)) return reply(`❌ Usage: ${config.prefix}setprefix [symbol]`);
    try {
      await settings.set('prefix', prefix);
      await reply(prefix === 'none' ? '✅ Prefix changed to none (type menu, play, alive without a dot)' : `✅ Prefix changed to ${prefix}`);
    } catch (e) { await reply(`❌ Prefix change failed: ${e.message}`); }
  }),
  owner('setbotname', 'Change bot name', async ({ query, reply }) => {
    if (!query) return reply(`❌ Usage: ${config.prefix}setbotname [name]`);
    try {
      await settings.set('botName', query);
      await reply(`✅ Bot name changed to ${query}`);
    } catch (e) { await reply(`❌ Bot name change failed: ${e.message}`); }
  }),
  owner('setownername', 'Change owner name', async ({ query, reply }) => {
    if (!query) return reply(`❌ Usage: ${config.prefix}setownername [name]`);
    try {
      await settings.set('ownerName', query);
      await reply(`✅ Owner name changed to ${query}`);
    } catch (e) { await reply(`❌ Owner name change failed: ${e.message}`); }
  }),
  owner('setownernumber', 'Change owner number', async ({ args, reply }) => {
    const number = (args[0] || '').replace(/\D/g, '');
    if (number.length < 10 || number.length > 15) {
      return reply(`❌ Usage: ${config.prefix}setownernumber [number with country code]`);
    }
    try {
      await settings.set('ownerNumber', number);
      await reply(`✅ Owner number changed to ${number}`);
    } catch (e) { await reply(`❌ Owner number change failed: ${e.message}`); }
  }),
  owner('setbotpic', 'Reply to image to set bot picture', async ({ sock, msg, reply }) => {
    const ctx = msg.message?.extendedTextMessage?.contextInfo;
    const quoted = ctx?.quotedMessage;
    if (!quoted?.imageMessage) {
      return reply(`❌ Reply to an image with ${config.prefix}setbotpic`);
    }
    try {
      const buffer = await downloadMediaMessage(
        { key: { remoteJid: msg.key.remoteJid, id: ctx.stanzaId, participant: ctx.participant }, message: quoted },
        'buffer', {}, { logger: undefined, reuploadRequest: sock.updateMediaMessage });
      fs.mkdirSync(assetsDir, { recursive: true });
      fs.writeFileSync(path.join(assetsDir, 'botpic.jpg'), buffer);
      await settings.set('botPic', buffer.toString('base64'));
      await reply('✅ Bot picture updated');
    } catch (e) { await reply(`❌ Bot picture failed: ${e.message}`); }
  }),
  owner('restart', 'Restart bot', async ({ reply }) => {
    await reply('♻️ Restarting bot...');
    setTimeout(() => process.exit(0), 1000);
  }),
];
