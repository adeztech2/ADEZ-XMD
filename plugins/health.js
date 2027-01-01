// Health calculators/info. General information only, NOT medical advice.
const DISCLAIMER = '\n⚠️ General info only, not medical advice. See a health professional for personal care.';
const cmd = (name, description, execute) => ({
  name, category: 'Health', permission: 'user', description,
  async execute(ctx) {
    try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); }
  },
});
const nums = (ctx, count, usage) => {
  const values = ctx.args.map(Number).filter((n) => Number.isFinite(n));
  if (values.length < count || values.some((n) => n <= 0)) throw new Error(`usage: ${usage}`);
  return values;
};
const sex = (ctx) => {
  const s = (ctx.args.find((a) => /^(m|f|male|female)$/i.test(a)) || '').toLowerCase();
  if (!s) throw new Error('include sex: m or f');
  return s.startsWith('m') ? 'm' : 'f';
};
const info = (name, description, text) => cmd(name, description, async ({ reply }) => {
  await reply(text + DISCLAIMER);
});
const round = (n, d = 1) => Number(n.toFixed(d));

export default [
  cmd('bmicalc', 'BMI (.bmicalc kg cm)', async (ctx) => {
    const [kg, cm] = nums(ctx, 2, '.bmicalc 70 175');
    const bmi = kg / ((cm / 100) ** 2);
    const cat = bmi < 18.5 ? 'underweight' : bmi < 25 ? 'healthy range' : bmi < 30 ? 'overweight' : 'obese range';
    await ctx.reply(`⚖️ BMI: *${round(bmi)}* (${cat})${DISCLAIMER}`);
  }),
  cmd('bmr', 'Basal metabolic rate (.bmr kg cm age m/f)', async (ctx) => {
    const [kg, cm, age] = nums(ctx, 3, '.bmr 70 175 30 m');
    const bmr = 10 * kg + 6.25 * cm - 5 * age + (sex(ctx) === 'm' ? 5 : -161);
    await ctx.reply(`🔥 BMR: *${Math.round(bmr)} kcal/day* (Mifflin-St Jeor)${DISCLAIMER}`);
  }),
  cmd('tdee', 'Daily calories (.tdee kg cm age m/f activity1-5)', async (ctx) => {
    const [kg, cm, age, activity = 3] = nums(ctx, 3, '.tdee 70 175 30 m 3');
    const factors = [1.2, 1.375, 1.55, 1.725, 1.9];
    const bmr = 10 * kg + 6.25 * cm - 5 * age + (sex(ctx) === 'm' ? 5 : -161);
    const tdee = bmr * (factors[Math.min(5, Math.max(1, Math.round(activity))) - 1]);
    await ctx.reply(`🔥 TDEE: *${Math.round(tdee)} kcal/day*${DISCLAIMER}`);
  }),
  cmd('calorie', 'Calorie targets (.calorie tdee)', async (ctx) => {
    const [tdee] = nums(ctx, 1, '.calorie 2500');
    await ctx.reply(`🍽️ Maintain: ${Math.round(tdee)} kcal\nLose ~0.5kg/week: ${Math.round(tdee - 500)} kcal\nGain ~0.5kg/week: ${Math.round(tdee + 500)} kcal${DISCLAIMER}`);
  }),
  cmd('protein', 'Protein target (.protein kg)', async (ctx) => {
    const [kg] = nums(ctx, 1, '.protein 70');
    await ctx.reply(`🥩 Protein: general ${round(kg * 0.8, 0)}g/day; active/training ${round(kg * 1.6, 0)}-${round(kg * 2.2, 0)}g/day${DISCLAIMER}`);
  }),
  cmd('waterintake', 'Water intake (.waterintake kg)', async (ctx) => {
    const [kg] = nums(ctx, 1, '.waterintake 70');
    await ctx.reply(`💧 Suggested water: about *${round(kg * 0.035, 2)} litres/day* (more in heat/exercise)${DISCLAIMER}`);
  }),
  cmd('heartrate', 'Heart-rate zones (.heartrate age)', async (ctx) => {
    const [age] = nums(ctx, 1, '.heartrate 30');
    const max = 220 - age;
    await ctx.reply(`❤️ Estimated max HR: ${max} bpm\nFat-burn zone (60-70%): ${Math.round(max * 0.6)}-${Math.round(max * 0.7)} bpm\nCardio zone (70-85%): ${Math.round(max * 0.7)}-${Math.round(max * 0.85)} bpm${DISCLAIMER}`);
  }),
  info('bloodpressureinfo', 'Blood pressure ranges', '🩺 Blood pressure (general): normal <120/80; elevated 120-129/<80; high stage 1 130-139/80-89; stage 2 ≥140/90. Confirm with repeated proper measurements.'),
  info('sugarinfo', 'Blood sugar info', '🍬 Fasting blood sugar (general): normal 3.9-5.5 mmol/L (70-99 mg/dL); prediabetes 5.6-6.9; diabetes ≥7.0 mmol/L on confirmatory testing.'),
  info('cholesterolinfo', 'Cholesterol info', '🫀 Total cholesterol (general): desirable <5.2 mmol/L (<200 mg/dL); LDL ideally <2.6 mmol/L for many adults; HDL higher is generally protective.'),
  cmd('sleepcalc', 'Sleep cycles (.sleepcalc 23:00)', async (ctx) => {
    const match = ctx.query.match(/^(\d{1,2}):(\d{2})$/);
    if (!match) throw new Error('usage: .sleepcalc 23:00 (bedtime)');
    const base = Number(match[1]) * 60 + Number(match[2]) + 15;
    const times = [4, 5, 6].map((cycles) => {
      const t = (base + cycles * 90) % 1440;
      return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')} (${cycles} cycles)`;
    });
    await ctx.reply(`😴 Wake-up options: ${times.join(', ')}${DISCLAIMER}`);
  }),
  cmd('stepscalc', 'Steps to distance/calories (.stepscalc steps)', async (ctx) => {
    const [steps] = nums(ctx, 1, '.stepscalc 10000');
    await ctx.reply(`👣 ${steps.toLocaleString()} steps ≈ ${round(steps * 0.000762, 2)} km, about ${Math.round(steps * 0.04)} kcal${DISCLAIMER}`);
  }),
  cmd('weightloss', 'Weight-loss plan (.weightloss kg targetkg weeks)', async (ctx) => {
    const [kg, target, weeks] = nums(ctx, 3, '.weightloss 90 80 20');
    if (target >= kg) throw new Error('target must be below current weight');
    const perWeek = (kg - target) / weeks;
    await ctx.reply(`📉 Lose ${round(kg - target)}kg in ${weeks} weeks = ${round(perWeek, 2)}kg/week, about ${Math.round(perWeek * 1100)} kcal/day deficit.${perWeek > 1 ? ' ⚠️ Faster than generally recommended.' : ''}${DISCLAIMER}`);
  }),
  cmd('weightgain', 'Weight-gain plan (.weightgain kg targetkg weeks)', async (ctx) => {
    const [kg, target, weeks] = nums(ctx, 3, '.weightgain 55 65 20');
    if (target <= kg) throw new Error('target must be above current weight');
    const perWeek = (target - kg) / weeks;
    await ctx.reply(`📈 Gain ${round(target - kg)}kg in ${weeks} weeks = ${round(perWeek, 2)}kg/week, about ${Math.round(perWeek * 1100)} kcal/day surplus + protein/strength training.${DISCLAIMER}`);
  }),
  cmd('bodyfat', 'Body-fat estimate (.bodyfat kg cm age m/f)', async (ctx) => {
    const [kg, cm, age] = nums(ctx, 3, '.bodyfat 70 175 30 m');
    const bmi = kg / ((cm / 100) ** 2);
    const bf = 1.2 * bmi + 0.23 * age - (sex(ctx) === 'm' ? 16.2 : 5.4);
    await ctx.reply(`📊 Estimated body fat: *${round(Math.max(2, bf))}%* (rough formula estimate)${DISCLAIMER}`);
  }),
  cmd('waisthip', 'Waist-hip ratio (.waisthip waistcm hipcm m/f)', async (ctx) => {
    const [waist, hip] = nums(ctx, 2, '.waisthip 80 95 m');
    const ratio = waist / hip;
    const high = sex(ctx) === 'm' ? ratio > 0.9 : ratio > 0.85;
    await ctx.reply(`📏 Waist-hip ratio: *${round(ratio, 2)}* (${high ? 'higher-risk range' : 'lower-risk range'})${DISCLAIMER}`);
  }),
  cmd('idealweight', 'Healthy weight range (.idealweight cm)', async (ctx) => {
    const [cm] = nums(ctx, 1, '.idealweight 175');
    const m2 = (cm / 100) ** 2;
    await ctx.reply(`⚖️ Healthy BMI weight range for ${cm}cm: *${round(18.5 * m2)}-${round(24.9 * m2)} kg*${DISCLAIMER}`);
  }),
  cmd('macros', 'Macro split (.macros kcal)', async (ctx) => {
    const [kcal] = nums(ctx, 1, '.macros 2500');
    await ctx.reply(`🍽️ ${kcal} kcal balanced split:\nProtein 30%: ${Math.round(kcal * 0.3 / 4)}g\nCarbs 40%: ${Math.round(kcal * 0.4 / 4)}g\nFat 30%: ${Math.round(kcal * 0.3 / 9)}g${DISCLAIMER}`);
  }),
  cmd('carbcalc', 'Carbs from calories (.carbcalc kcal percent)', async (ctx) => {
    const [kcal, percent = 40] = nums(ctx, 1, '.carbcalc 2500 40');
    await ctx.reply(`🍞 Carbs: *${Math.round(kcal * percent / 100 / 4)}g/day* (${percent}% of ${kcal} kcal)${DISCLAIMER}`);
  }),
  cmd('fatcalc', 'Fat from calories (.fatcalc kcal percent)', async (ctx) => {
    const [kcal, percent = 30] = nums(ctx, 1, '.fatcalc 2500 30');
    await ctx.reply(`🥑 Fat: *${Math.round(kcal * percent / 100 / 9)}g/day* (${percent}% of ${kcal} kcal)${DISCLAIMER}`);
  }),
  cmd('fiber', 'Fibre target (.fiber kcal)', async (ctx) => {
    const [kcal = 2500] = ctx.args.map(Number).filter(Number.isFinite);
    await ctx.reply(`🌾 Fibre target: about *${Math.round(kcal * 14 / 1000)}g/day* for ${kcal} kcal${DISCLAIMER}`);
  }),
  info('vitamininfo', 'Vitamin basics', '💊 Vitamins: A vision/immunity, B-complex energy metabolism, C immunity/skin, D bones/sunlight, E antioxidant, K blood clotting. Food first; supplements only as advised.'),
  info('exerciseinfo', 'Exercise guidelines', '🏃 Adults generally: 150-300 min moderate aerobic activity/week + muscle-strengthening 2 days/week (WHO general guidance). Start gradually.'),
  info('yogapose', 'Yoga pose guide', '🧘 Try: Mountain pose (posture), Cat-Cow (spine mobility), Downward Dog (stretch), Warrior II (legs), Child\'s Pose (rest). Stop if pain.'),
  info('stretch', 'Stretching routine', '🤸 5-minute stretch: neck rolls, shoulder rolls, chest opener, hamstring stretch, calf stretch, hip flexor stretch — 30s each side, no bouncing.'),
  info('breathing', 'Breathing exercise', '🌬️ Box breathing: inhale 4s, hold 4s, exhale 4s, hold 4s. Repeat 4 rounds. Or 4-7-8 for relaxation.'),
  cmd('meditationtimer', 'Meditation timer (.meditationtimer minutes)', async (ctx) => {
    const [minutes] = nums(ctx, 1, '.meditationtimer 5');
    if (minutes > 60) throw new Error('max 60 minutes');
    setTimeout(() => {
      ctx.sock.sendMessage(ctx.jid, { text: '🔔 Meditation complete. Well done.' }).catch(() => {});
    }, minutes * 60000).unref?.();
    await ctx.reply(`🧘 Meditation timer set for ${minutes} minute(s). Breathe slowly.`);
  }),
  cmd('periodcalc', 'Next period estimate (.periodcalc YYYY-MM-DD cycleDays)', async (ctx) => {
    const date = new Date(ctx.args[0]);
    const cycle = Number(ctx.args[1]) || 28;
    if (Number.isNaN(date.getTime())) throw new Error('usage: .periodcalc 2026-01-01 28');
    const next = new Date(date.getTime() + cycle * 86400000);
    await ctx.reply(`🗓️ Estimated next period: *${next.toISOString().slice(0, 10)}* (cycle ${cycle} days)${DISCLAIMER}`);
  }),
  cmd('ovulation', 'Ovulation estimate (.ovulation YYYY-MM-DD cycleDays)', async (ctx) => {
    const date = new Date(ctx.args[0]);
    const cycle = Number(ctx.args[1]) || 28;
    if (Number.isNaN(date.getTime())) throw new Error('usage: .ovulation 2026-01-01 28');
    const ovulation = new Date(date.getTime() + (cycle - 14) * 86400000);
    await ctx.reply(`🌸 Estimated ovulation: *${ovulation.toISOString().slice(0, 10)}*; fertile window roughly 5 days before to 1 day after.${DISCLAIMER}`);
  }),
  cmd('pregnancyweek', 'Pregnancy week (.pregnancyweek YYYY-MM-DD LMP)', async (ctx) => {
    const lmp = new Date(ctx.args[0]);
    if (Number.isNaN(lmp.getTime())) throw new Error('usage: .pregnancyweek 2026-01-01');
    const days = Math.floor((Date.now() - lmp.getTime()) / 86400000);
    if (days < 0 || days > 320) throw new Error('date out of pregnancy range');
    await ctx.reply(`🤰 About *${Math.floor(days / 7)} weeks ${days % 7} days* pregnant (from LMP).${DISCLAIMER}`);
  }),
  cmd('duedate', 'Due date (.duedate YYYY-MM-DD LMP)', async (ctx) => {
    const lmp = new Date(ctx.args[0]);
    if (Number.isNaN(lmp.getTime())) throw new Error('usage: .duedate 2026-01-01');
    const due = new Date(lmp.getTime() + 280 * 86400000);
    await ctx.reply(`👶 Estimated due date: *${due.toISOString().slice(0, 10)}* (40 weeks from LMP)${DISCLAIMER}`);
  }),
  info('babyweight', 'Baby weight guide', '👶 Average birth weight is about 2.5-4.0kg. Babies often regain birth weight by 2 weeks and roughly double it by 4-6 months. Growth charts at clinic matter most.'),
  info('childgrowth', 'Child growth guide', '🧒 Track weight/height on clinic growth charts; steady growth along a curve matters more than one measurement. Keep immunisations and nutrition up to date.'),
  info('vaccinationinfo', 'Vaccination info', '💉 Vaccines train immunity against diseases like measles, polio, TB and hepatitis. Follow your national immunisation schedule (Kenya: KEPI) and keep the child health card.'),
  info('firstaid', 'First aid basics', '⛑️ First aid: ensure safety, call emergency help, control bleeding with pressure, keep person warm/still. CPR: push hard/fast centre of chest 100-120/min if unresponsive and not breathing normally.'),
  info('burninfo', 'Burn first aid', '🔥 Burns: cool under running water 20 minutes, remove jewellery/tight items, cover loosely with clean cloth/cling film. Do not apply butter/toothpaste. Seek care for large/deep/face/hand burns.'),
  info('feverinfo', 'Fever info', '🌡️ Fever is generally ≥38°C. Rest, fluids, light clothing. Seek urgent care for infants, difficulty breathing, confusion, rash that does not fade, or fever lasting >3 days.'),
  info('headacheinfo', 'Headache info', '🤕 Common causes: dehydration, eye strain, poor sleep, stress. Rest, water, dark quiet room. Urgent care for sudden worst-ever headache, weakness, vision/speech changes, fever with neck stiffness.'),
  info('hydration', 'Hydration signs', '💧 Hydration: pale-yellow urine, moist mouth, normal energy. Dark urine, dizziness, dry mouth and headache can signal dehydration. Sip water regularly, more in heat/exercise.'),
  info('posture', 'Posture tips', '🧍 Posture: screen at eye level, feet flat, elbows ~90°, lumbar support, stand/stretch every 30-45 minutes, strengthen back/core.'),
];
