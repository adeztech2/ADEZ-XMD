import { sendInteractive } from '../../lib/sendInteractive.js';
import { sendAmLink } from '../../lib/alightmotion.js';

import { legacyCard } from '../../lib/brand.js';

const box = (title, body) => `${legacyCard(`${title}`, `${body}`)}`;

export default {
  name: 'amsend',
  aliases: ['amlink'],
  description: 'Send Alight Motion magic sign-in link to an email',
  run: async (context) => {
    const { client, m, text } = context;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});

    const email = (text || '').trim();
    if (!email || !email.includes('@')) {
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      return sendInteractive(client, m, box('ALIGHT MOTION', 'Give me an email address.\nExample: .amsend user@example.com'));
    }

    try {
      const res = await sendAmLink(email);
      await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
      return sendInteractive(client, m, box('ALIGHT MOTION', `Link sent!
Email: ${email}
Status: Success
Message: ${res?.message || 'Check your inbox/spam for the verification link.'}`));
    } catch (e) {
      console.error('amsend error:', e);
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      return sendInteractive(client, m, box('ALIGHT MOTION', `Failed: ${e.response?.data?.message || e.message || e}`));
    }
  }
};
