// Group extras (admins only): tag admins, admin list, group name/desc/pic,
// lock/unlock settings, join requests.
import { downloadMediaMessage } from '@whiskeysockets/baileys';

const admin = (name, description, execute, extra = {}) => ({
  name, category: 'Group', permission: 'admin', groupOnly: true, description, ...extra,
  async execute(ctx) {
    try { await execute(ctx); }
    catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); }
  },
});

const isAdminParticipant = (p) => Boolean(p.admin || p.isAdmin || p.isSuperAdmin);
const targetJids = ({ mentioned, quotedParticipant, args }) => {
  if (mentioned?.length) return mentioned;
  if (quotedParticipant) return [quotedParticipant];
  const num = (args[0] || '').replace(/\D/g, '');
  return num ? [`${num}@s.whatsapp.net`] : [];
};

export default [
  admin('tagadmins', 'Mention all admins', async ({ sock, jid, query, groupMetadata }) => {
    const mentions = groupMetadata.participants.filter(isAdminParticipant).map((p) => p.id);
    if (!mentions.length) throw new Error('no admins found in group metadata');
    await sock.sendMessage(jid, {
      text: `${query || '👑 Admins'}\n\n${mentions.map((m) => `@${m.split('@')[0]}`).join(' ')}`,
      mentions,
    });
  }),
  admin('admins', 'List group admins', async ({ groupMetadata, reply }) => {
    const admins = groupMetadata.participants.filter(isAdminParticipant);
    await reply(`👑 *Admins (${admins.length})*\n${admins
      .map((p, i) => `${i + 1}. @${p.id.split('@')[0]}${p.admin === 'superadmin' || p.isSuperAdmin ? ' (owner)' : ''}`)
      .join('\n')}`);
  }),
  admin('setgname', 'Change group name', async ({ sock, jid, query, reply }) => {
    if (!query) return reply('❌ Usage: .setgname [new group name]');
    await sock.groupUpdateSubject(jid, query);
    await reply(`✅ Group name changed to: ${query}`);
  }, { botAdmin: true }),
  admin('setgdesc', 'Change group description', async ({ sock, jid, query, reply }) => {
    if (!query) return reply('❌ Usage: .setgdesc [description]');
    await sock.groupUpdateDescription(jid, query);
    await reply('✅ Group description updated');
  }, { botAdmin: true }),
  admin('setgpp', 'Set group picture (reply to image)', async (ctx) => {
    const contextInfo = ctx.msg.message?.extendedTextMessage?.contextInfo;
    const quoted = contextInfo?.quotedMessage;
    if (!quoted?.imageMessage) return ctx.reply('❌ Reply to an image with .setgpp');
    const buffer = await downloadMediaMessage(
      { key: { remoteJid: ctx.jid, id: contextInfo.stanzaId, participant: contextInfo.participant }, message: quoted },
      'buffer', {}, { reuploadRequest: ctx.sock.updateMediaMessage });
    await ctx.sock.updateProfilePicture(ctx.jid, buffer);
    await ctx.reply('✅ Group picture updated');
  }, { botAdmin: true }),
  admin('lock', 'Lock group settings (admins only)', async ({ sock, jid, reply }) => {
    await sock.groupSettingUpdate(jid, 'locked');
    await reply('🔒 Group settings locked (only admins can edit)');
  }, { botAdmin: true }),
  admin('unlock', 'Unlock group settings', async ({ sock, jid, reply }) => {
    await sock.groupSettingUpdate(jid, 'unlocked');
    await reply('🔓 Group settings unlocked (members can edit)');
  }, { botAdmin: true }),
  admin('requests', 'List pending join requests', async ({ sock, jid, reply }) => {
    const list = await sock.groupRequestParticipantsList(jid);
    if (!list?.length) return reply('✅ No pending join requests');
    await reply(`📥 *Join requests (${list.length})*\n${list
      .map((r, i) => `${i + 1}. @${String(r.jid || r).split('@')[0]}`).join('\n')}\nApprove with .approve @user or .approve all`);
  }, { botAdmin: true }),
  admin('approve', 'Approve join request(s)', async (ctx) => {
    let targets = targetJids(ctx);
    if ((ctx.args[0] || '').toLowerCase() === 'all') {
      const list = await ctx.sock.groupRequestParticipantsList(ctx.jid);
      targets = (list || []).map((r) => r.jid || r);
      if (!targets.length) return ctx.reply('✅ No pending join requests');
    }
    if (!targets.length) return ctx.reply('❌ Usage: .approve @user, .approve [number], or .approve all');
    await ctx.sock.groupRequestParticipantsUpdate(ctx.jid, targets, 'approve');
    await ctx.reply(`✅ Approved ${targets.length} join request(s)`);
  }, { botAdmin: true }),
];
