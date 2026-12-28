const META_AI_JID = '867051314767696@bot';

export default {
  name: 'meta',
  aliases: ['metaai', 'addmeta'],
  description: 'Add or remove Meta AI from a group',
  run: async (context) => {
    const { client, m, text, prefix } = context;
    const isGroup = m.chat?.endsWith('@g.us');
    const tokens = String(text || '').trim().split(/\s+/).filter(Boolean);
    let action = (tokens[0] || '').toLowerCase().replace(/^-/, '');
    if (!action && isGroup) action = 'add';
    const reply = t => client.sendMessage(m.chat, { text: t }, { quoted: m });
    if (!['add', 'remove'].includes(action)) {
      return reply(`👾 *Meta AI group command*\n\nIn a group:\n• ${prefix}meta — add Meta AI\n• ${prefix}meta remove — remove Meta AI\n\nFrom DM:\n• ${prefix}meta add <group-jid>\n• ${prefix}meta remove <group-jid>`);
    }
    let target = m.chat;
    if (!isGroup) {
      const jid = (tokens[1] || '').trim();
      if (!/^\d+(?:-\d+)*(@g\.us)?$/.test(jid)) return reply('⚠️ Give a valid group JID, e.g. 120363401234567890@g.us');
      target = jid.endsWith('@g.us') ? jid : `${jid}@g.us`;
    }
    let meta;
    try { meta = await client.groupMetadata(target); }
    catch { return reply('❌ I could not access that group. Make sure the bot is a member.'); }
    const botId = (client.user?.id || '').split(':')[0];
    const participants = meta.participants || [];
    const isAdmin = id => participants.some(p =>
      (p.id || '').split(':')[0].split('@')[0] === String(id).split(':')[0].split('@')[0] &&
      (p.admin === 'admin' || p.admin === 'superadmin'));
    const sender = m.sender || m.key?.participant || '';
    if (isGroup && !isAdmin(sender) && !m.fromMe) {
      return reply('🚫 Only group admins can add or remove Meta AI.');
    }
    if (action === 'remove' && !isAdmin(botId)) {
      return reply('⚠️ The bot needs to be a group admin to remove Meta AI.');
    }
    try {
      await reply(`👾 ${action === 'add' ? 'Adding Meta AI to' : 'Removing Meta AI from'} *${meta.subject || 'group'}*...`);
      const result = await client.groupParticipantsUpdate(target, [META_AI_JID], action);
      const status = String((Array.isArray(result) ? result[0] : result)?.status ?? '');
      if (status === '200') return reply(action === 'add'
        ? `✅ Meta AI added to *${meta.subject}*. Mention Meta AI to chat.`
        : `✅ Meta AI removed from *${meta.subject}*.`);
      if (action === 'add' && status === '409') return reply(`ℹ️ Meta AI is already in *${meta.subject}*.`);
      if (action === 'remove' && ['404', '406'].includes(status)) return reply(`ℹ️ Meta AI is not in *${meta.subject}*.`);
      return reply(`❌ Could not ${action} Meta AI. WhatsApp status: ${status || 'unknown'}. Check admin permissions.`);
    } catch (e) {
      return reply(`❌ Could not ${action} Meta AI: ${e.message}`);
    }
  }
};
