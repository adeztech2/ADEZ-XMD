// Business calculators/templates. Formulas shown; confirm tax/legal details locally.
const cmd = (name, description, execute) => ({
  name, category: 'Business', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
const nums = (ctx, count, usage) => {
  const values = ctx.args.map((a) => Number(String(a).replace(/,/g, ''))).filter(Number.isFinite);
  if (values.length < count) throw new Error(`usage: ${usage}`);
  return values;
};
const money = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
const pct = (n) => `${Number(n.toFixed(2))}%`;
const template = (name, description, make) => cmd(name, description, async (ctx) => {
  await ctx.reply(make(ctx.query.trim() || 'your business'));
});
const calc = (name, description, usage, count, make) => cmd(name, description, async (ctx) => {
  await ctx.reply(make(...nums(ctx, count, usage)));
});

export default [
  template('businessplan', 'Business plan outline', (b) => `📋 *Business plan: ${b}*\n1. Executive summary\n2. Problem & solution\n3. Target market\n4. Products/services & pricing\n5. Marketing & sales\n6. Operations\n7. Team\n8. Financials (startup costs, forecast, break-even)\n9. Risks & milestones`),
  template('marketingplan', 'Marketing plan outline', (b) => `📣 *Marketing plan: ${b}*\nAudience: who + where they are\nOffer: clear benefit + price\nChannels: WhatsApp, social, referrals, local\nContent: 3 posts/week (educate, prove, sell)\nBudget & target: cost per customer, sales goal\nMeasure weekly and adjust.`),
  template('swot', 'SWOT template', (b) => `🧭 *SWOT: ${b}*\nStrengths: skills, quality, location\nWeaknesses: capital, time, reach\nOpportunities: new customers, partnerships, online\nThreats: competition, costs, regulations\nAction: use strengths to capture one opportunity this month.`),
  template('pestel', 'PESTEL template', (b) => `🌍 *PESTEL: ${b}*\nPolitical: policies/taxes\nEconomic: inflation, incomes\nSocial: habits, demographics\nTechnological: mobile money, AI, delivery\nEnvironmental: waste, weather\nLegal: licences, contracts, data protection`),
  template('canvasmodel', 'Business Model Canvas', (b) => `🧩 *Canvas: ${b}*\nCustomer segments | Value proposition | Channels\nCustomer relationships | Revenue streams\nKey resources | Key activities | Key partners | Cost structure\nFill one line each, then test with 5 customers.`),
  template('elevatorpitch', 'Elevator pitch template', (b) => `🎤 "Hi, I'm from ${b}. We help [customer] solve [problem] by [solution], unlike [alternative] because [advantage]. We're looking for [customers/partners] — can I show you in 2 minutes?"`),
  template('sloganbiz', 'Slogan ideas', (b) => `✨ Slogan ideas for *${b}*:\n• ${b}: Quality you can trust\n• ${b}: Made for you, priced for everyone\n• ${b}: Fast, friendly, reliable\n• ${b}: Your success is our business`),
  template('brandstrategy', 'Brand strategy outline', (b) => `🏷️ *Brand strategy: ${b}*\nPromise: one clear benefit\nPersonality: 3 words\nAudience: who it serves\nVisuals: consistent colours/logo/fonts\nVoice: how you speak\nProof: reviews, results, guarantees`),
  calc('pricing', 'Price from cost+margin (.pricing cost margin%)', '.pricing 100 30', 2,
    (cost, margin) => `🏷️ Price = cost ÷ (1 − margin): *${money(cost / (1 - margin / 100))}* (profit ${money(cost / (1 - margin / 100) - cost)})`),
  calc('breakevencalc', 'Break-even units (.breakevencalc fixed price variable)', '.breakevencalc 50000 500 300', 3,
    (fixed, price, variable) => {
      if (price <= variable) throw new Error('price must exceed variable cost');
      return `⚖️ Break-even: *${Math.ceil(fixed / (price - variable))} units* (contribution ${money(price - variable)}/unit)`;
    }),
  calc('profitmargin', 'Profit margin (.profitmargin profit revenue)', '.profitmargin 20000 100000', 2,
    (profit, revenue) => `📊 Profit margin: *${pct(profit / revenue * 100)}*`),
  calc('grossprofit', 'Gross profit (.grossprofit revenue cogs)', '.grossprofit 100000 60000', 2,
    (revenue, cogs) => `💰 Gross profit: *${money(revenue - cogs)}* (${pct((revenue - cogs) / revenue * 100)} margin)`),
  calc('netprofit', 'Net profit (.netprofit revenue expenses)', '.netprofit 100000 75000', 2,
    (revenue, expenses) => `💰 Net profit: *${money(revenue - expenses)}* (${pct((revenue - expenses) / revenue * 100)} margin)`),
  calc('roi', 'Return on investment (.roi gain cost)', '.roi 150000 100000', 2,
    (gain, cost) => `📈 ROI: *${pct((gain - cost) / cost * 100)}*`),
  calc('roas', 'Return on ad spend (.roas revenue adspend)', '.roas 50000 10000', 2,
    (revenue, spend) => `📣 ROAS: *${(revenue / spend).toFixed(2)}x*`),
  calc('ctr', 'Click-through rate (.ctr clicks impressions)', '.ctr 250 10000', 2,
    (clicks, impressions) => `🖱️ CTR: *${pct(clicks / impressions * 100)}*`),
  calc('conversionrate', 'Conversion rate (.conversionrate conversions visitors)', '.conversionrate 50 1000', 2,
    (conversions, visitors) => `🎯 Conversion rate: *${pct(conversions / visitors * 100)}*`),
  calc('churnrate', 'Churn rate (.churnrate lost start)', '.churnrate 20 500', 2,
    (lost, start) => `📉 Churn rate: *${pct(lost / start * 100)}*`),
  calc('retentionrate', 'Retention rate (.retentionrate end new start)', '.retentionrate 480 30 500', 3,
    (end, added, start) => `🔁 Retention rate: *${pct((end - added) / start * 100)}*`),
  calc('cac', 'Customer acquisition cost (.cac spend customers)', '.cac 50000 100', 2,
    (spend, customers) => `🧲 CAC: *${money(spend / customers)} per customer*`),
  calc('ltv', 'Customer lifetime value (.ltv avgorder ordersPerYear years margin%)', '.ltv 1000 12 3 40', 3,
    (avg, orders, years, margin = 100) => `♾️ LTV: *${money(avg * orders * years * margin / 100)}*`),
  calc('inventory', 'Inventory value (.inventory units unitcost)', '.inventory 200 350', 2,
    (units, cost) => `📦 Inventory value: *${money(units * cost)}*`),
  calc('reorderpoint', 'Reorder point (.reorderpoint dailyUse leadDays safety)', '.reorderpoint 20 5 50', 2,
    (daily, lead, safety = 0) => `🔔 Reorder point: *${Math.ceil(daily * lead + safety)} units*`),
  calc('depreciation', 'Straight-line depreciation (.depreciation cost salvage years)', '.depreciation 100000 10000 5', 3,
    (cost, salvage, years) => `📉 Depreciation: *${money((cost - salvage) / years)}/year*`),
  calc('amortization', 'Loan amortization (.amortization principal rate% months)', '.amortization 100000 12 12', 3,
    (principal, rate, months) => {
      const r = rate / 100 / 12;
      const payment = r === 0 ? principal / months : principal * r / (1 - (1 + r) ** -months);
      return `🏦 Monthly payment: *${money(payment)}*; total interest ${money(payment * months - principal)}`;
    }),
  calc('payroll', 'Payroll total (.payroll staff avgSalary)', '.payroll 10 50000', 2,
    (staff, salary) => `👥 Payroll: *${money(staff * salary)}* gross (before statutory deductions)`),
  template('payslip', 'Payslip template', (b) => `🧾 *Payslip — ${b}*\nEmployee: ___\nPeriod: ___\nBasic pay: ___\nAllowances: ___\nPAYE: ___  NSSF: ___  SHIF: ___\nOther deductions: ___\nNet pay: ___`),
  template('quotation', 'Quotation template', (b) => `📄 *Quotation — ${b}*\nTo: ___\nItem | Qty | Unit price | Total\n___ | ___ | ___ | ___\nSubtotal: ___  VAT: ___  Grand total: ___\nValid: 14 days. Terms: ___`),
  template('receiptgen', 'Receipt template', (b) => `🧾 *Receipt — ${b}*\nReceived from: ___\nAmount: ___\nFor: ___\nPayment method: ___\nDate: ___  Received by: ___`),
  template('purchaseorder', 'Purchase order template', (b) => `🛒 *Purchase Order — ${b}*\nSupplier: ___\nItem | Qty | Unit price | Total\n___ | ___ | ___ | ___\nDelivery date/address: ___\nApproved by: ___`),
  template('salesreport', 'Sales report template', (b) => `📊 *Sales report — ${b}*\nPeriod: ___\nUnits sold: ___  Revenue: ___\nTop product: ___\nNew customers: ___  Repeat customers: ___\nIssues/next actions: ___`),
  template('expensereport', 'Expense report template', (b) => `💸 *Expense report — ${b}*\nPeriod: ___\nRent: ___  Stock: ___  Transport: ___\nUtilities: ___  Marketing: ___  Other: ___\nTotal expenses: ___`),
  calc('cashflow', 'Net cash flow (.cashflow inflow outflow)', '.cashflow 120000 95000', 2,
    (inflow, outflow) => `💵 Net cash flow: *${money(inflow - outflow)}* (${inflow >= outflow ? 'positive' : 'negative'})`),
  template('balanceinfo', 'Balance sheet basics', (b) => `⚖️ Balance sheet (${b}): Assets = Liabilities + Equity. Assets: cash, stock, equipment. Liabilities: loans, payables. Equity: owner capital + retained profits.`),
  template('assetinfo', 'Assets explained', (b) => `🏦 Assets of ${b}: current (cash, inventory, receivables) + fixed (equipment, vehicles, property). Track purchase cost and depreciation.`),
  template('liabilityinfo', 'Liabilities explained', (b) => `📕 Liabilities of ${b}: current (payables, short loans, taxes due) + long-term (bank loans, leases). Watch due dates to protect cash flow.`),
  template('equityinfo', 'Equity explained', (b) => `📗 Equity of ${b}: owner contributions + retained earnings − drawings. Equity = Assets − Liabilities.`),
  template('taxinfo', 'Kenya tax basics', (b) => `🧾 Kenya tax basics for ${b}: VAT 16% (if registered), PAYE on salaries, withholding tax on some payments, turnover tax for eligible small businesses, annual income tax returns via iTax. Confirm current KRA rules.`),
  calc('vatamount', 'VAT amount (.vatamount amount rate%)', '.vatamount 10000 16', 1,
    (amount, rate = 16) => `🧾 VAT (${rate}%): *${money(amount * rate / 100)}*; total incl. VAT ${money(amount * (1 + rate / 100))}`),
  calc('withholding', 'Withholding tax (.withholding amount rate%)', '.withholding 100000 5', 1,
    (amount, rate = 5) => `🧾 Withholding (${rate}%): *${money(amount * rate / 100)}*; net payable ${money(amount * (1 - rate / 100))}`),
];
