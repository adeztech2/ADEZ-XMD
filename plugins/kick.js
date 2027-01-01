export default {
  name: 'kick', category: 'Group', description: 'Remove a member (reply or @mention)',
  permission: 'admin', groupOnly: true, botAdmin: true,
  async execute({ sock, jid, reply, mentioned, quotedParticipant, args }) {
    const target = mentioned[0] || quotedParticipant ||
      (args[0] ? `${args[0].replace(/\D/g, '')}@s.whatsapp.net` : null);
    if (!target) return reply('Usage: .kick @user (or reply to their message)');
    await sock.groupParticipantsUpdate(jid, [target], 'remove');
    await reply('✅ Member removed.');
  },
};
