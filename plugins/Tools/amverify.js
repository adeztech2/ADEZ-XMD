import { sendInteractive } from '../../lib/sendInteractive.js';
import { verifyAmAccount } from '../../lib/alightmotion.js';

import { legacyCard } from '../../lib/brand.js';

const box = (title, body) => `${legacyCard(`${title}`, `${body}`)}`;

export default {
  name: 'amverify',
  aliases: ['amverif'],
  description: 'Verify an Alight Motion account with email + magic link',
  run: async (context) => {
    const { client, m, text } = context;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});

    const parts = (text || '').trim().split(/\s+/);
    const email = parts[0];
    const link = parts.slice(1).join(' ');
    if (!email || !link || !email.includes('@') || !link.startsWith('http')) {
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      return sendInteractive(client, m, box('ALIGHT MOTION', 'Format: .amverify <email> <verification link>\nExample: .amverify user@example.com https://alightcreative.com/signin?oobCode=xxxx'));
    }

    try {
      const res = await verifyAmAccount(email, link);
      await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
      return sendInteractive(client, m, box('ALIGHT MOTION', `Verified!
Email: ${email}
Order ID: ${res?.orderId || '-'}
UID: ${res?.uid || '-'}
Status: Successfully verified`));
    } catch (e) {
      console.error('amverify error:', e);
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      return sendInteractive(client, m, box('ALIGHT MOTION', `Failed: ${e.response?.data?.message || e.message || e}`));
    }
  }
};
