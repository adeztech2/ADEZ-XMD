export default {
  name: 'tagall', category: 'Group', description: 'Mention everyone in the group',
  permission: 'admin', groupOnly: true,
  async execute({ sock, jid, query, groupMetadata }) {
    const mentions = groupMetadata.participants.map((p) => p.id);
    const text = `📢 ${query || 'Attention everyone!'}\n\n` +
      mentions.map((m) => `@${m.split('@')[0]}`).join(' ');
    await sock.sendMessage(jid, { text, mentions });
  },
};
