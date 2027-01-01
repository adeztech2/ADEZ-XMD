export default {
  name: 'dev',
  aliases: ['developer', 'contact', 'owner', 'creator', 'devcontact'],
  description: 'Developer contact',
  run: async (context) => {
    const { client, m } = context;
    const vcard = 'BEGIN:VCARD\nVERSION:3.0\nFN:Arnold Adez\nORG:Adez Tech Nexus\nTEL;type=CELL;waid=254111783552:+254111783552\nEND:VCARD';
    await client.sendMessage(m.chat, {
      contacts: { displayName: 'Arnold Adez', contacts: [{ vcard }] }
    }, { quoted: m });
  }
};
