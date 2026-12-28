export default {
  name: 'demote', category: 'Group', description: 'Remove admin from a member (reply or @mention)',
  permission: 'admin', groupOnly: true, botAdmin: true,
  async execute({ sock, jid, reply, mentioned, quotedParticipant, args }) {
    const target = mentioned[0] || quotedParticipant ||
      (args[0] ? `${args[0].replace(/\D/g, '')}@s.whatsapp.net` : null);
    if (!target) return reply('Usage: .demote @user (or reply to their message)');
    await sock.groupParticipantsUpdate(jid, [target], 'demote');
    await reply('✅ Admin removed.');
  },
};
