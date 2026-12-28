import { fetchPublic } from '../lib/net.js';
const cmd = (name, category, description, execute) => ({
  name, category, permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
const wiki = async (topic) => {
  const get = async (title) => {
    const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
      { headers: { 'User-Agent': 'ADEZ-XMD' }, signal: AbortSignal.timeout(20000) });
    return res.ok ? res.json() : null;
  };
  let data = await get(topic);
  if (!data?.extract) {
    const search = await (await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(topic)}&format=json`,
      { headers: { 'User-Agent': 'ADEZ-XMD' }, signal: AbortSignal.timeout(20000) })).json().catch(() => null);
    const title = search?.query?.search?.[0]?.title;
    if (title) data = await get(title);
  }
  if (!data?.extract) throw new Error(`no info found for ${topic}`);
  return `📚 *${data.title}*\n${data.extract.slice(0, 900)}`;
};
export default [
  cmd('ping2', 'Developer', 'Website ping timing', async ({ query, reply }) => {
    const host = (query.trim() || 'example.com').replace(/^https?:\/\//, '').split('/')[0];
    const start = Date.now();
    const res = await fetch(`https://${host}`, { method: 'HEAD', signal: AbortSignal.timeout(20000) });
    await reply(`🏓 ${host}: HTTP ${res.status} in ${Date.now() - start}ms`);
  }),
  cmd('testinginfo', 'Technology', 'Software testing basics', async ({ reply }) => {
    await reply('🧪 *Testing*\nUnit: test one function\nIntegration: parts together\nE2E: full user flow\nTip: test edge cases and error paths, not only success.');
  }),
  cmd('debugging', 'Technology', 'Debugging steps', async ({ reply }) => {
    await reply('🐛 *Debugging*\n1. Reproduce it\n2. Read the exact error\n3. Check recent changes\n4. Isolate with logs/breakpoints\n5. Fix root cause, add a test');
  }),
  cmd('shoeinfo', 'Lifestyle', 'Shoe care/sizing', async ({ reply }) => {
    await reply('👟 *Shoes*\nMeasure feet in the evening, leave thumb width at toes, clean with mild soap, air-dry away from direct sun.');
  }),
  cmd('watchinfo', 'Lifestyle', 'Watch care', async ({ reply }) => {
    await reply('⌚ *Watch care*\nKeep away from magnets, check water resistance rating before swimming, service automatic watches every 3-5 years.');
  }),
  cmd('baginfo', 'Lifestyle', 'Bag care', async ({ reply }) => {
    await reply('👜 *Bag care*\nStore stuffed to keep shape, wipe leather with damp cloth, condition occasionally, avoid overloading straps.');
  }),
  cmd('carbrand', 'Knowledge', 'Car brand info', async ({ query, reply }) => {
    await reply(await wiki(query.trim() || 'Toyota'));
  }),
  cmd('phonebrand', 'Knowledge', 'Phone brand info', async ({ query, reply }) => {
    await reply(await wiki(query.trim() || 'Samsung'));
  }),
  cmd('markscalc', 'Calculators', 'Marks percentage', async ({ args, reply }) => {
    const [got, total] = args.map(Number);
    if (!got || !total) return reply('❌ Usage: .markscalc 45 50');
    await reply(`📊 ${got}/${total} = *${(got / total * 100).toFixed(2)}%*`);
  }),
  cmd('compoundcalc', 'Calculators', 'Compound interest', async ({ args, reply }) => {
    const [p, r, y] = args.map(Number);
    if (!p || !r || !y) return reply('❌ Usage: .compoundcalc 10000 10 3 (principal rate% years)');
    const amount = p * (1 + r / 100) ** y;
    await reply(`💰 Amount after ${y} years: *${amount.toFixed(2)}* (interest ${(amount - p).toFixed(2)})`);
  }),
];
