import { settings } from '../lib/settings.js';
const cmd = (name, description, execute) => ({
  name, category: 'Finance', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
const money = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
async function coin(id, label) {
  const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=usd,kes&include_24hr_change=true`,
    { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`CoinGecko ${res.status}`);
  const d = (await res.json())[id];
  if (!d) throw new Error('price unavailable');
  return `🪙 *${label}*\nUSD ${money(d.usd)}\nKES ${money(d.kes)}\n24h: ${d.usd_24h_change?.toFixed(2)}%`;
}
const userKey = (ctx, kind) => `finance:${kind}:${ctx.sender.split('@')[0]}`;

export default [
  cmd('btc', 'Bitcoin price', async ({ reply }) => reply(await coin('bitcoin', 'Bitcoin (BTC)'))),
  cmd('eth', 'Ethereum price', async ({ reply }) => reply(await coin('ethereum', 'Ethereum (ETH)'))),
  cmd('forex', 'Forex rate (.forex USD KES)', async (ctx) => {
    const from = (ctx.args[0] || 'USD').toUpperCase();
    const to = (ctx.args[1] || 'KES').toUpperCase();
    const data = await (await fetch(`https://open.er-api.com/v6/latest/${from}`,
      { signal: AbortSignal.timeout(20000) })).json();
    const rate = data.rates?.[to];
    if (!rate) throw new Error(`unknown pair ${from}/${to}`);
    await ctx.reply(`💱 1 ${from} = *${rate.toFixed(4)} ${to}*`);
  }),
  cmd('stocks', 'Stock price (.stocks AAPL)', async (ctx) => {
    const symbol = (ctx.args[0] || 'AAPL').toUpperCase();
    const res = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`,
      { headers: { 'User-Agent': 'Mozilla/5.0 ADEZ-XMD' }, signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`no data for ${symbol} (${res.status})`);
    const meta = (await res.json()).chart?.result?.[0]?.meta;
    if (!meta?.regularMarketPrice) throw new Error(`no data for ${symbol}`);
    const prev = meta.chartPreviousClose || meta.previousClose;
    const change = prev ? ((meta.regularMarketPrice - prev) / prev * 100).toFixed(2) : '-';
    await ctx.reply(`📈 *${meta.symbol}* (${meta.exchangeName || ''})\nPrice: ${meta.currency || 'USD'} ${meta.regularMarketPrice}\nChange: ${change}%\nDay range: ${meta.regularMarketDayLow ?? '-'} - ${meta.regularMarketDayHigh ?? '-'}`);
  }),
  cmd('gold', 'Gold price', async ({ reply }) => {
    const res = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=pax-gold&vs_currencies=usd,kes',
      { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`CoinGecko ${res.status}`);
    const d = (await res.json())['pax-gold'];
    await reply(`🥇 *Gold* (per troy oz, via PAX Gold)\nUSD ${money(d.usd)}\nKES ${money(d.kes)}`);
  }),
  cmd('interest', 'Simple interest (.interest principal rate% years)', async (ctx) => {
    const [p, r, y] = ctx.args.map(Number);
    if (!p || !r || !y) return ctx.reply('❌ Usage: .interest 10000 10 2');
    const interest = p * r / 100 * y;
    await ctx.reply(`🏦 Simple interest on ${money(p)} at ${r}% for ${y}y\nInterest: ${money(interest)}\nTotal: ${money(p + interest)}`);
  }),
  cmd('compound', 'Compound interest (.compound principal rate% years)', async (ctx) => {
    const [p, r, y] = ctx.args.map(Number);
    if (!p || !r || !y) return ctx.reply('❌ Usage: .compound 10000 10 5');
    const total = p * Math.pow(1 + r / 100, y);
    await ctx.reply(`📈 Compound: ${money(p)} at ${r}% for ${y}y\nFinal: *${money(total)}*\nGrowth: ${money(total - p)}`);
  }),
  cmd('tip', 'Tip calculator (.tip bill percent people)', async (ctx) => {
    const [bill, pct = 10, people = 1] = ctx.args.map(Number);
    if (!bill) return ctx.reply('❌ Usage: .tip 2000 10 4');
    const tip = bill * pct / 100;
    await ctx.reply(`🧾 Bill ${money(bill)} + ${pct}% tip (${money(tip)})\nTotal: ${money(bill + tip)}\nPer person (${people}): ${money((bill + tip) / people)}`);
  }),
  cmd('discount', 'Discount price (.discount price percent)', async (ctx) => {
    const [price, pct] = ctx.args.map(Number);
    if (!price || !pct) return ctx.reply('❌ Usage: .discount 5000 20');
    await ctx.reply(`🏷️ ${money(price)} - ${pct}%\nYou save: ${money(price * pct / 100)}\nPay: *${money(price * (1 - pct / 100))}*`);
  }),
  cmd('profit', 'Profit calculator (.profit cost price qty)', async (ctx) => {
    const [cost, price, qty = 1] = ctx.args.map(Number);
    if (!cost || !price) return ctx.reply('❌ Usage: .profit 800 1000 10');
    const profit = (price - cost) * qty;
    await ctx.reply(`💰 Cost ${money(cost)} → Sell ${money(price)} x${qty}\nProfit: *${money(profit)}*\nMargin: ${((price - cost) / price * 100).toFixed(1)}%`);
  }),
  cmd('budget', '50/30/20 budget (.budget income)', async (ctx) => {
    const income = Number(ctx.args[0]);
    if (!income) return ctx.reply('❌ Usage: .budget 80000');
    await ctx.reply(`📊 *Budget for ${money(income)}* (50/30/20)\nNeeds (50%): ${money(income * 0.5)}\nWants (30%): ${money(income * 0.3)}\nSavings (20%): ${money(income * 0.2)}`);
  }),
  cmd('expense', 'Add expense (.expense 500 transport)', async (ctx) => {
    const amount = Number(ctx.args[0]);
    const label = ctx.args.slice(1).join(' ') || 'expense';
    if (!amount) return ctx.reply('❌ Usage: .expense 500 transport');
    const list = settings.get(userKey(ctx, 'expenses'), []) || [];
    list.push({ amount, label, at: new Date().toISOString().slice(0, 10) });
    await settings.set(userKey(ctx, 'expenses'), list.slice(-200));
    await ctx.reply(`✅ Expense saved: ${money(amount)} - ${label}`);
  }),
  cmd('expenses', 'List expenses + total', async (ctx) => {
    const list = settings.get(userKey(ctx, 'expenses'), []) || [];
    if (!list.length) return ctx.reply('🧾 No expenses yet. Use .expense 500 transport');
    const total = list.reduce((s, e) => s + e.amount, 0);
    await ctx.reply(`🧾 *Expenses*\n${list.slice(-15).map((e, i) => `${i + 1}. ${e.at} ${money(e.amount)} ${e.label}`).join('\n')}\nTotal: *${money(total)}*`);
  }),
  cmd('savings', 'Savings goal (.savings goal monthly)', async (ctx) => {
    const [goal, monthly] = ctx.args.map(Number);
    if (!goal || !monthly) return ctx.reply('❌ Usage: .savings 100000 10000');
    const months = Math.ceil(goal / monthly);
    await ctx.reply(`🎯 Saving ${money(monthly)}/month for ${money(goal)}\nTime needed: *${months} months* (${(months / 12).toFixed(1)} years)`);
  }),
  cmd('invoice', 'Text invoice (.invoice Name | item | amount)', async (ctx) => {
    const [name, item, amountRaw] = ctx.query.split('|').map((s) => s?.trim());
    const amount = Number(amountRaw);
    if (!name || !item || !amount) return ctx.reply('❌ Usage: .invoice John | Web design | 15000');
    const no = `INV-${Date.now().toString().slice(-6)}`;
    await ctx.reply(`🧾 *INVOICE ${no}*\nDate: ${new Date().toISOString().slice(0, 10)}\nBilled to: ${name}\nItem: ${item}\nAmount: *KES ${money(amount)}*\nVAT 16%: KES ${money(amount * 0.16)}\nTotal due: *KES ${money(amount * 1.16)}*`);
  }),
  cmd('splitbill', 'Split bill (.splitbill total people)', async (ctx) => {
    const [total, people] = ctx.args.map(Number);
    if (!total || !people) return ctx.reply('❌ Usage: .splitbill 4000 4');
    await ctx.reply(`🍽️ ${money(total)} split by ${people}\nEach pays: *${money(total / people)}*`);
  }),
  cmd('salary', 'Net salary estimate KE (.salary gross)', async (ctx) => {
    const gross = Number(ctx.args[0]);
    if (!gross) return ctx.reply('❌ Usage: .salary 80000');
    const bands = [[24000, 0.10], [32333, 0.25], [500000, 0.30], [800000, 0.325], [Infinity, 0.35]];
    let tax = 0; let prev = 0;
    for (const [limit, rate] of bands) {
      if (gross <= prev) break;
      tax += (Math.min(gross, limit) - prev) * rate; prev = limit;
    }
    tax = Math.max(0, tax - 2400);
    const nssf = Math.min(gross, 8000) * 0.06 + Math.max(0, Math.min(gross, 72000) - 8000) * 0.06;
    const shif = Math.max(300, gross * 0.0275);
    const levy = gross * 0.015;
    const net = gross - tax - nssf - shif - levy;
    await ctx.reply(`💼 *Net salary* from ${money(gross)}\nPAYE: -${money(tax)}\nNSSF: -${money(nssf)}\nSHIF: -${money(shif)}\nHousing levy: -${money(levy)}\nNet: *${money(net)}*\n⚠️ Estimate (2025 rates) - confirm current.`);
  }),
  cmd('breakeven', 'Break-even units (.breakeven fixed cost price)', async (ctx) => {
    const [fixed, cost, price] = ctx.args.map(Number);
    if (!fixed || !cost || !price || price <= cost) return ctx.reply('❌ Usage: .breakeven 50000 800 1000');
    const units = Math.ceil(fixed / (price - cost));
    await ctx.reply(`⚖️ Fixed ${money(fixed)}, margin/unit ${money(price - cost)}\nBreak-even: *${units} units*`);
  }),
  cmd('margin', 'Margin % (.margin cost price)', async (ctx) => {
    const [cost, price] = ctx.args.map(Number);
    if (!cost || !price) return ctx.reply('❌ Usage: .margin 800 1000');
    await ctx.reply(`📊 Margin: *${((price - cost) / price * 100).toFixed(1)}%*\nProfit per unit: ${money(price - cost)}`);
  }),
  cmd('markup', 'Markup price (.markup cost percent)', async (ctx) => {
    const [cost, pct] = ctx.args.map(Number);
    if (!cost || !pct) return ctx.reply('❌ Usage: .markup 800 25');
    await ctx.reply(`🏷️ Cost ${money(cost)} + ${pct}% markup\nSelling price: *${money(cost * (1 + pct / 100))}*`);
  }),
];
