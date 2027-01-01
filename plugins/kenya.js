// Kenya commands: real calculators + local reference data.
// Rates/fees labelled with year - always confirm current figures.
const cmd = (name, description, execute) => ({
  name, category: 'Kenya', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
const kes = (n) => `KES ${Number(n).toLocaleString('en-KE', { maximumFractionDigits: 2 })}`;
const num = (ctx) => Number(String(ctx.args[0] || '').replace(/,/g, ''));
const NOTE = '\n⚠️ Approximate (2025 rates) - confirm current before paying.';

// M-Pesa send-to-registered-user fee bands [maxAmount, fee] approx 2025
const MPESA = [[100,0],[500,7],[1000,13],[1500,23],[2500,33],[3500,53],[5000,57],[7500,78],[10000,90],[15000,100],[20000,105],[35000,108],[50000,108],[250000,108]];
const AIRTEL = [[100,0],[500,5],[1000,11],[2500,30],[5000,50],[10000,80],[20000,95],[50000,100],[250000,105]];
const feeFor = (table, amount) => table.find(([max]) => amount <= max)?.[1];

const COUNTIES = ['Mombasa','Kwale','Kilifi','Tana River','Lamu','Taita Taveta','Garissa','Wajir','Mandera','Marsabit','Isiolo','Meru','Tharaka Nithi','Embu','Kitui','Machakos','Makueni','Nyandarua','Nyeri','Kirinyaga',"Murang'a",'Kiambu','Turkana','West Pokot','Samburu','Trans Nzoia','Uasin Gishu','Elgeyo Marakwet','Nandi','Baringo','Laikipia','Nakuru','Narok','Kajiado','Kericho','Bomet','Kakamega','Vihiga','Bungoma','Busia','Siaya','Kisumu','Homa Bay','Migori','Kisii','Nyamira','Nairobi'];
const POSTCODES = { nairobi:'00100', mombasa:'80100', kisumu:'40100', nakuru:'20100', eldoret:'30100', thika:'01000', nyeri:'10100', machakos:'90100', meru:'60200', kakamega:'50100', kisii:'40200', garissa:'70100', kitale:'30200', malindi:'80200', naivasha:'20117', kericho:'20200', embu:'60100', bungoma:'50200', busia:'50400', narok:'20500' };
const SWAHILI = { hello:'jambo', thank_you:'asante', please:'tafadhali', yes:'ndiyo', no:'hapana', friend:'rafiki', water:'maji', food:'chakula', money:'pesa', love:'upendo', good:'nzuri', morning:'asubuhi', night:'usiku', today:'leo', tomorrow:'kesho', house:'nyumba', child:'mtoto', school:'shule', work:'kazi', happy:'furaha', jambo:'hello', asante:'thank you', rafiki:'friend', maji:'water', chakula:'food', pesa:'money', nyumba:'house', mtoto:'child', shule:'school', kazi:'work' };
const SHENG = { msee:'guy/person', dem:'girl', buda:'boss/friend', form:'plan', noma:'tough/serious', poa:'cool/fine', rada:'what is happening', mbogi:'crew/group', ganji:'money', doo:'money', kitu:'thing', chali:'boyfriend', msupa:'beautiful girl', waks:'work', keja:'house/home', tao:'town/CBD', mat:'matatu', fare:'transport money', sherehe:'party', kusota:'being broke' };

function payeTax(gross) {
  const bands = [[24000, 0.10], [32333, 0.25], [500000, 0.30], [800000, 0.325], [Infinity, 0.35]];
  let tax = 0; let prev = 0;
  for (const [limit, rate] of bands) {
    if (gross <= prev) break;
    tax += (Math.min(gross, limit) - prev) * rate;
    prev = limit;
  }
  return Math.max(0, tax - 2400); // personal relief
}

export default [
  cmd('mpesafees', 'M-Pesa sending fee estimate', async (ctx) => {
    const amount = num(ctx);
    if (!amount || amount <= 0) return ctx.reply('❌ Usage: .mpesafees 1000');
    const fee = feeFor(MPESA, amount);
    if (fee === undefined) throw new Error('amount above M-Pesa limit (250,000)');
    await ctx.reply(`📱 *M-Pesa fee* for ${kes(amount)}\nFee: ${kes(fee)}\nTotal deducted: ${kes(amount + fee)}${NOTE}`);
  }),
  cmd('airtelfees', 'Airtel Money fee estimate', async (ctx) => {
    const amount = num(ctx);
    if (!amount || amount <= 0) return ctx.reply('❌ Usage: .airtelfees 1000');
    const fee = feeFor(AIRTEL, amount);
    if (fee === undefined) throw new Error('amount above Airtel Money limit');
    await ctx.reply(`📱 *Airtel Money fee* for ${kes(amount)}\nFee: ${kes(fee)}\nTotal deducted: ${kes(amount + fee)}${NOTE}`);
  }),
  cmd('fuliza', 'Fuliza fee estimate (.fuliza amount days)', async (ctx) => {
    const amount = num(ctx); const days = Number(ctx.args[1]) || 1;
    if (!amount || amount <= 0) return ctx.reply('❌ Usage: .fuliza 1000 7');
    const access = amount * 0.01;
    const daily = amount <= 100 ? 0 : amount <= 500 ? 2.5 : amount <= 1000 ? 5 : amount <= 1500 ? 18 : amount <= 2500 ? 20 : 25;
    const total = access + daily * days;
    await ctx.reply(`💸 *Fuliza* ${kes(amount)} for ${days} day(s)\nAccess fee (1%): ${kes(access)}\nDaily fee: ${kes(daily)} x ${days}\nTotal fees: ${kes(total)}\nRepay: ${kes(amount + total)}${NOTE}`);
  }),
  cmd('kplc', 'KPLC token estimate (.kplc amount)', async (ctx) => {
    const amount = num(ctx);
    if (!amount || amount <= 0) return ctx.reply('❌ Usage: .kplc 500');
    const perUnit = 28; // approx all-in KES/kWh domestic 2025
    const units = amount / perUnit;
    await ctx.reply(`💡 *KPLC tokens* for ${kes(amount)}\nEstimated units: ~${units.toFixed(1)} kWh\n(at ~${kes(perUnit)}/kWh incl. levies & VAT)${NOTE}`);
  }),
  cmd('paye', 'PAYE income tax (.paye grossMonthly)', async (ctx) => {
    const gross = num(ctx);
    if (!gross || gross <= 0) return ctx.reply('❌ Usage: .paye 80000');
    const tax = payeTax(gross);
    await ctx.reply(`🧾 *PAYE* on ${kes(gross)}/month\nTax after personal relief: ${kes(tax)}\nEffective rate: ${(tax / gross * 100).toFixed(1)}%${NOTE}`);
  }),
  cmd('nssf', 'NSSF contribution (.nssf grossMonthly)', async (ctx) => {
    const gross = num(ctx);
    if (!gross || gross <= 0) return ctx.reply('❌ Usage: .nssf 80000');
    const tier1 = Math.min(gross, 8000) * 0.06;
    const tier2 = Math.max(0, Math.min(gross, 72000) - 8000) * 0.06;
    await ctx.reply(`🏦 *NSSF* on ${kes(gross)}\nTier I: ${kes(tier1)}\nTier II: ${kes(tier2)}\nEmployee total: ${kes(tier1 + tier2)} (employer matches)${NOTE}`);
  }),
  cmd('shif', 'SHIF contribution 2.75% (.shif grossMonthly)', async (ctx) => {
    const gross = num(ctx);
    if (!gross || gross <= 0) return ctx.reply('❌ Usage: .shif 80000');
    await ctx.reply(`🏥 *SHIF* (2.75% of ${kes(gross)})\nContribution: ${kes(Math.max(300, gross * 0.0275))}/month${NOTE}`);
  }),
  cmd('housinglevy', 'Affordable Housing Levy 1.5%', async (ctx) => {
    const gross = num(ctx);
    if (!gross || gross <= 0) return ctx.reply('❌ Usage: .housinglevy 80000');
    await ctx.reply(`🏠 *Housing Levy* (1.5% of ${kes(gross)})\nEmployee: ${kes(gross * 0.015)}\nEmployer matches: ${kes(gross * 0.015)}${NOTE}`);
  }),
  cmd('fuelprice', 'Kenya fuel prices (EPRA)', async ({ reply }) => {
    await reply('⛽ *Fuel prices* change monthly by EPRA.\nCheck current: epra.go.ke or search ".kenyanews fuel prices".\nTypical 2025 Nairobi range: Petrol ~KES 175-185/L, Diesel ~KES 165-175/L, Kerosene ~KES 150-160/L.' + NOTE);
  }),
  cmd('kes', 'Convert to/from KES (.kes 100 USD)', async (ctx) => {
    const amount = num(ctx); const code = (ctx.args[1] || 'USD').toUpperCase();
    if (!amount) return ctx.reply('❌ Usage: .kes 100 USD');
    let rate = null;
    try {
      const data = await (await fetch(`https://open.er-api.com/v6/latest/${code}`,
        { signal: AbortSignal.timeout(20000) })).json();
      rate = data.rates?.KES;
    } catch { /* fallback below */ }
    if (!rate) {
      const data = await (await fetch(`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/${code.toLowerCase()}.json`,
        { signal: AbortSignal.timeout(20000) })).json();
      rate = data[code.toLowerCase()]?.kes;
    }
    if (!rate) throw new Error(`unknown currency ${code}`);
    await ctx.reply(`💱 ${amount} ${code} = *${kes(amount * rate)}* (1 ${code} = ${rate.toFixed(2)} KES)`);
  }),
  cmd('county', 'Kenya counties list/search', async (ctx) => {
    const q = ctx.query.trim().toLowerCase();
    if (!q) return ctx.reply(`🗺️ *47 counties*\n${COUNTIES.map((c, i) => `${i + 1}. ${c}`).join('\n')}`);
    const found = COUNTIES.map((c, i) => [c, i + 1]).filter(([c]) => c.toLowerCase().includes(q));
    if (!found.length) throw new Error(`no county matching "${ctx.query}"`);
    await ctx.reply(found.map(([c, n]) => `🗺️ County ${String(n).padStart(3, '0')}: *${c}*`).join('\n'));
  }),
  cmd('postcode', 'Kenya postal code (.postcode Nairobi)', async (ctx) => {
    const q = ctx.query.trim().toLowerCase();
    if (!q) return ctx.reply('❌ Usage: .postcode Nairobi');
    const code = POSTCODES[q];
    if (!code) throw new Error(`postcode for "${ctx.query}" not in list. Known: ${Object.keys(POSTCODES).join(', ')}`);
    await ctx.reply(`✉️ *${ctx.query}* postal code: *${code}*`);
  }),
  cmd('holidays', 'Kenya public holidays', async ({ reply }) => {
    const year = new Date().getFullYear();
    await reply(`🎉 *Kenya public holidays ${year}*\n1 Jan New Year\nGood Friday & Easter Monday (vary)\n1 May Labour Day\n1 Jun Madaraka Day\nEid al-Fitr & Eid al-Adha (vary)\n10 Oct Utamaduni Day\n20 Oct Mashujaa Day\n12 Dec Jamhuri Day\n25 Dec Christmas\n26 Dec Boxing Day`);
  }),
  cmd('kenyanews', 'Kenya news headlines', async (ctx) => {
    const topic = ctx.query.trim() || 'Kenya';
    const { fetchPublic } = await import('../lib/net.js');
    const res = await fetchPublic(
      `https://news.google.com/rss/search?q=${encodeURIComponent(topic)}+Kenya&hl=en&gl=KE&ceid=KE:en`,
      {}, 5 * 1024 * 1024);
    const titles = [...res.buffer.toString('utf8').matchAll(/<item>.*?<title>(.*?)<\/title>/gs)]
      .slice(0, 8).map((m) => m[1].replace(/<!\[CDATA\[|\]\]>/g, ''));
    if (!titles.length) throw new Error('no news found');
    await ctx.reply(`🇰🇪 *Kenya news: ${topic}*\n${titles.map((t, i) => `${i + 1}. ${t}`).join('\n')}`);
  }),
  cmd('swahili', 'Swahili dictionary/translate', async (ctx) => {
    const q = ctx.query.trim().toLowerCase().replace(/\s+/g, '_');
    if (!q) return ctx.reply('❌ Usage: .swahili hello');
    if (SWAHILI[q]) return ctx.reply(`🇰🇪 *${ctx.query}* = *${SWAHILI[q]}*`);
    const res = await fetch(
      `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=sw&dt=t&q=${encodeURIComponent(ctx.query)}`,
      { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000) });
    const data = await res.json().catch(() => null);
    const out = data?.[0]?.map((s) => s[0]).join('');
    if (!out) throw new Error('translation unavailable, try a single common word');
    await ctx.reply(`🇰🇪 *${ctx.query}* = *${out}*`);
  }),
  cmd('sheng', 'Sheng dictionary', async (ctx) => {
    const q = ctx.query.trim().toLowerCase();
    if (!q) return ctx.reply(`🗣️ *Sheng words*\n${Object.entries(SHENG).map(([k, v]) => `${k} = ${v}`).join('\n')}`);
    if (!SHENG[q]) throw new Error(`"${q}" not in sheng dictionary. Try .sheng for list`);
    await ctx.reply(`🗣️ *${q}* = ${SHENG[q]}`);
  }),
  cmd('kcsegrade', 'KCSE grade (.kcsegrade 74 mean score or 65 points)', async (ctx) => {
    const value = num(ctx);
    if (!value) return ctx.reply('❌ Usage: .kcsegrade 74 (mean %) or .kcsegrade 65 points');
    if (ctx.args[1] === 'points' || value <= 84 && ctx.args[1] === 'pts') {
      const grade = value >= 81 ? 'A' : value >= 74 ? 'A-' : value >= 67 ? 'B+' : value >= 60 ? 'B' : value >= 53 ? 'B-' : value >= 46 ? 'C+' : value >= 39 ? 'C' : value >= 32 ? 'C-' : value >= 25 ? 'D+' : value >= 18 ? 'D' : value >= 11 ? 'D-' : 'E';
      return ctx.reply(`🎓 ${value} points ≈ mean grade *${grade}* (approx)`);
    }
    const grade = value >= 80 ? 'A' : value >= 75 ? 'A-' : value >= 70 ? 'B+' : value >= 65 ? 'B' : value >= 60 ? 'B-' : value >= 55 ? 'C+' : value >= 50 ? 'C' : value >= 45 ? 'C-' : value >= 40 ? 'D+' : value >= 35 ? 'D' : value >= 30 ? 'D-' : 'E';
    await ctx.reply(`🎓 Mean score ${value}% ≈ grade *${grade}* (approx, KNEC grading varies yearly)`);
  }),
  cmd('loancalc', 'Loan repayment (.loancalc amount rate% months)', async (ctx) => {
    const principal = num(ctx); const rate = Number(ctx.args[1]); const months = Number(ctx.args[2]);
    if (!principal || !rate || !months) return ctx.reply('❌ Usage: .loancalc 100000 12 24');
    const r = rate / 100 / 12;
    const monthly = principal * r / (1 - Math.pow(1 + r, -months));
    await ctx.reply(`🏦 *Loan* ${kes(principal)} at ${rate}% for ${months} months\nMonthly: ${kes(monthly)}\nTotal repay: ${kes(monthly * months)}\nTotal interest: ${kes(monthly * months - principal)}`);
  }),
  cmd('vat', 'VAT 16% (.vat amount [inclusive])', async (ctx) => {
    const amount = num(ctx);
    if (!amount) return ctx.reply('❌ Usage: .vat 1000 or .vat 1160 inclusive');
    if ((ctx.args[1] || '').toLowerCase() === 'inclusive') {
      const net = amount / 1.16;
      return ctx.reply(`🧾 ${kes(amount)} incl. VAT\nNet: ${kes(net)}\nVAT (16%): ${kes(amount - net)}`);
    }
    await ctx.reply(`🧾 ${kes(amount)} excl. VAT\nVAT (16%): ${kes(amount * 0.16)}\nTotal: ${kes(amount * 1.16)}`);
  }),
  cmd('bizname', 'Business name ideas (.bizname tech)', async (ctx) => {
    const base = (ctx.query.trim() || 'Adez').replace(/\s+/g, '');
    const cap = base[0].toUpperCase() + base.slice(1);
    const suffixes = ['Hub', 'Tech', 'Solutions', 'Ventures', 'Labs', 'Digital', 'Works', 'Point', 'Connect', 'Enterprises'];
    const prefixes = ['Prime', 'Swift', 'Nova', 'Apex', 'Zuri', 'Savanna', 'Rift', 'Equator'];
    const ideas = [
      ...suffixes.slice(0, 5).map((s) => `${cap} ${s}`),
      ...prefixes.slice(0, 5).map((p) => `${p} ${cap}`),
    ];
    await ctx.reply(`💡 *Business name ideas*\n${ideas.map((n, i) => `${i + 1}. ${n}`).join('\n')}\nCheck availability on eCitizen/BRS before registering.`);
  }),
];
