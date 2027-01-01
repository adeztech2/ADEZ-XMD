// .boost — ADEZGAINS SMM boosting from WhatsApp (owner only, it spends
// the ADEZGAINS balance tied to ADEZGAINS_API_KEY).
//   .boost                      help
//   .boost balance              ADEZGAINS balance
//   .boost services [search]    list/search services with IDs + prices
//   .boost order <id> <qty> <link>
//   .boost status <orderId>
//   .boost orders               recent orders
import { sendInteractive } from '../../lib/sendInteractive.js';
import { legacyCard } from '../../lib/brand.js';
import {
  adezgainsConfigured, boostBalance, boostServices, boostOrder,
  boostStatus, boostOrders, fmtKsh,
} from '../../lib/adezgains.js';

const box = (body) => `${legacyCard('', `${body}`)}`;

export default {
  name: 'boost',
  aliases: [],
  description: 'ADEZGAINS SMM boost: services, order, status, balance (owner)',
  run: async (context) => {
    const { client, m, text, prefix, Owner, isDev } = context;
    const p = prefix || '.';
    const react = (emoji) => client.sendMessage(m.chat, { react: { text: emoji, key: m.reactKey } }).catch(() => {});
    const reply = (body) => sendInteractive(client, m, box(body));

    if (!Owner && !isDev) {
      await react('❌');
      return reply('❌ .boost is owner only — it spends the ADEZGAINS balance.');
    }

    const parts = String(text || '').trim().split(/\s+/).filter(Boolean);
    const sub = (parts[0] || '').toLowerCase();
    const help = [
      '*ADEZGAINS Boost*',
      `${p}boost balance — wallet balance`,
      `${p}boost services [search] — services + IDs`,
      `${p}boost order <serviceId> <qty> <link>`,
      `${p}boost status <orderId>`,
      `${p}boost orders — recent orders`,
      '',
      'Example:',
      `${p}boost services tiktok followers`,
      `${p}boost order 1234 1000 https://tiktok.com/@you`,
    ].join('\n');

    if (!sub || sub === 'help') return reply(help);

    if (!adezgainsConfigured()) {
      await react('❌');
      return reply('❌ ADEZGAINS_API_KEY is not set on the bot host.\nCopy your key from ADEZGAINS > API page, set env ADEZGAINS_API_KEY, then redeploy.');
    }

    await react('⌛');
    try {
      if (sub === 'balance') {
        const b = await boostBalance();
        await react('✅');
        return reply(`*ADEZGAINS Balance*\nKSh ${Number(b.balanceKsh ?? b.balance ?? 0).toFixed(2)}${b.balanceUsd !== undefined ? `  ($${Number(b.balanceUsd).toFixed(2)})` : ''}`);
      }

      if (sub === 'services' || sub === 'service' || sub === 'list') {
        const q = parts.slice(1).join(' ');
        const list = await boostServices(q);
        if (!list.length) {
          await react('❌');
          return reply(`No services found${q ? ` for "${q}"` : ''}. Try: ${p}boost services tiktok`);
        }
        const lines = list.slice(0, 15).map(s =>
          `*${s.id}* ${s.name}\n${fmtKsh(s.coinsPer1000)}/1000 · min ${s.min} · max ${s.max}`);
        await react('✅');
        return reply(`${lines.join('\n\n')}${list.length > 15 ? `\n\n+${list.length - 15} more — narrow it: ${p}boost services <word>` : ''}\n\nOrder: ${p}boost order <id> <qty> <link>`);
      }

      if (sub === 'order' || sub === 'add' || sub === 'buy') {
        const serviceId = parts[1];
        const qty = Math.trunc(Number(parts[2]));
        const link = parts.slice(3).join(' ').trim();
        if (!serviceId || !(qty >= 1) || !/^https?:\/\/\S+\.\S+/i.test(link)) {
          await react('❌');
          return reply(`❌ Usage: ${p}boost order <serviceId> <qty> <link>\nExample: ${p}boost order 1234 1000 https://tiktok.com/@you\nFind IDs: ${p}boost services tiktok`);
        }
        const o = await boostOrder(serviceId, qty, link);
        await react('✅');
        const id = o.displayId || o.orderNo || o._id || o.id || '';
        const pending = o.pendingProvider || o.status === 'pending';
        return reply([
          `✅ Order created${id ? ` — #${id}` : ''}`,
          o.serviceName ? `${o.serviceName}` : '',
          `Qty: ${o.quantity ?? qty} · Charge: ${fmtKsh(o.coins)}`,
          `Status: ${pending ? 'Pending — will start automatically, or cancel + refund after 20 minutes' : (o.status || 'processing')}`,
          id ? `Check: ${p}boost status ${id}` : '',
        ].filter(Boolean).join('\n'));
      }

      if (sub === 'status' || sub === 'check') {
        const id = parts[1];
        if (!id) {
          await react('❌');
          return reply(`❌ Usage: ${p}boost status <orderId>`);
        }
        const o = await boostStatus(id);
        await react('✅');
        return reply([
          `*Order #${o.displayId || o.orderNo || id}*`,
          o.serviceName ? `${o.serviceName}` : '',
          `Status: ${o.status || 'unknown'}`,
          o.quantity !== undefined ? `Qty: ${o.quantity}${o.remains !== null && o.remains !== undefined ? ` · remains ${o.remains}` : ''}` : '',
          o.coins !== undefined ? `Charge: ${fmtKsh(o.coins)}${o.refunded ? ' (refunded)' : ''}` : '',
          o.error ? `${o.error}` : '',
        ].filter(Boolean).join('\n'));
      }

      if (sub === 'orders' || sub === 'myorders') {
        const list = await boostOrders();
        const arr = Array.isArray(list) ? list : (list.orders || []);
        if (!arr.length) {
          await react('✅');
          return reply('No orders yet.');
        }
        const lines = arr.slice(-10).reverse().map(o =>
          `*#${o.displayId || o.orderNo || o._id}* ${o.serviceName || ''}\n${o.quantity} · ${fmtKsh(o.coins)} · ${o.status}`);
        await react('✅');
        return reply(lines.join('\n\n'));
      }

      await react('❌');
      return reply(help);
    } catch (e) {
      console.error('boost error:', e);
      await react('❌');
      return reply(`❌ ${e?.message || 'Boost failed. Try again.'}`);
    }
  },
};
