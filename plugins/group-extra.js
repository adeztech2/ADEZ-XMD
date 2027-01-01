import { settings } from '../lib/settings.js';
import { config } from '../config.js';

const admin = (name, description, execute, extra = {}) => ({
  name, category: 'Group', permission: 'admin', groupOnly: true, description, execute, ...extra,
});
const targetJids = ({ mentioned, quotedParticipant, args }) => {
  if (mentioned?.length) return mentioned;
  if (quotedParticipant) return [quotedParticipant];
  const num = (args[0] || '').replace(/\D/g, '');
  return num ? [`${num}@s.whatsapp.net`] : [];
};
const toggle = (name, label) => admin(name, `${label} on/off`, async ({ args, jid, reply }) => {
  const arg = (args[0] || '').toLowerCase();
  try {
    if (arg === 'on' || arg === 'off') await settings.setChat(name, jid, arg === 'on');
    else if (arg) return reply(`❌ Usage: .${name} on/off`);
    await reply(`✅ ${label}: ${settings.chatOn(name, jid) ? 'ON' : 'OFF'}`);
  } catch (e) { await reply(`❌ ${label} failed: ${e.message}`); }
});

export default [
  admin('hidetag', 'Mention everyone silently', async ({ sock, jid, query, groupMetadata, reply }) => {
    const mentions = groupMetadata.participants.map((p) => p.id);
    await sock.sendMessage(jid, { text: query || '📢', mentions });
  }),
  admin('add', 'Add member by number', async ({ sock, jid, args, reply }) => {
    const num = (args[0] || '').replace(/\D/g, '');
    if (!num) return reply(`❌ Usage: ${config.prefix}add [number with country code]`);
    try {
      const res = await sock.groupParticipantsUpdate(jid, [`${num}@s.whatsapp.net`], 'add');
      const status = res?.[0]?.status;
      if (status && String(status) !== '200') throw new Error(`WhatsApp status ${status} (privacy/invite needed)`);
      await reply(`✅ Added ${num}`);
    } catch (e) { await reply(`❌ Add failed: ${e.message}`); }
  }, { botAdmin: true }),
  admin('mute', 'Only admins can send', async ({ sock, jid, reply }) => {
    try {
      await sock.groupSettingUpdate(jid, 'announcement');
      await reply('✅ Group muted (only admins can send)');
    } catch (e) { await reply(`❌ Mute failed: ${e.message}`); }
  }, { botAdmin: true }),
  admin('unmute', 'Everyone can send', async ({ sock, jid, reply }) => {
    try {
      await sock.groupSettingUpdate(jid, 'not_announcement');
      await reply('✅ Group unmuted (everyone can send)');
    } catch (e) { await reply(`❌ Unmute failed: ${e.message}`); }
  }, { botAdmin: true }),
  toggle('antilink', 'Anti link'),
  toggle('welcome', 'Welcome'),
  toggle('goodbye', 'Goodbye'),
  admin('grouplink', 'Group invite link', async ({ sock, jid, reply }) => {
    try {
      const code = await sock.groupInviteCode(jid);
      await reply(`🔗 https://chat.whatsapp.com/${code}`);
    } catch (e) { await reply(`❌ Group link failed: ${e.message}`); }
  }, { botAdmin: true }),
  admin('groupinfo', 'Group information', async ({ groupMetadata, reply }) => {
    const g = groupMetadata;
    await reply([
      `👥 *${g.subject}*`,
      `🆔 ${g.id}`,
      `👤 Members: ${g.participants.length}`,
      `👑 Admins: ${g.participants.filter((p) => p.admin).length}`,
      g.desc ? `📝 ${g.desc}` : '',
    ].filter(Boolean).join('\n'));
  }),
];
