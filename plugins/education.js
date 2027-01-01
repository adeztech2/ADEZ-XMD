// Education commands: local logic/data + free dictionary/datamuse APIs.
const cmd = (name, description, execute) => ({
  name, category: 'Education', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
async function getJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'ADEZ-XMD' }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json();
}
const ELEMENTS = { h: 'Hydrogen (1)', he: 'Helium (2)', li: 'Lithium (3)', be: 'Beryllium (4)', b: 'Boron (5)', c: 'Carbon (6)', n: 'Nitrogen (7)', o: 'Oxygen (8)', f: 'Fluorine (9)', ne: 'Neon (10)', na: 'Sodium (11)', mg: 'Magnesium (12)', al: 'Aluminium (13)', si: 'Silicon (14)', p: 'Phosphorus (15)', s: 'Sulfur (16)', cl: 'Chlorine (17)', ar: 'Argon (18)', k: 'Potassium (19)', ca: 'Calcium (20)', fe: 'Iron (26)', cu: 'Copper (29)', zn: 'Zinc (30)', ag: 'Silver (47)', au: 'Gold (79)', pb: 'Lead (82)', u: 'Uranium (92)' };
const PLANETS = { mercury: 'Smallest planet, closest to the Sun. Year: 88 Earth days.', venus: 'Hottest planet, thick CO2 atmosphere. Year: 225 days.', earth: 'Our home. Year: 365.25 days, 1 moon.', mars: 'The red planet. Year: 687 days, 2 moons.', jupiter: 'Largest planet, Great Red Spot storm. Year: ~12 years.', saturn: 'Famous rings of ice and rock. Year: ~29 years.', uranus: 'Ice giant tilted on its side. Year: ~84 years.', neptune: 'Windiest planet, deep blue. Year: ~165 years.' };
const ANATOMY = { heart: 'Pumps blood around the body, ~100,000 beats/day.', brain: 'Controls thought, memory and the body; ~86 billion neurons.', liver: 'Filters blood, makes bile, stores energy.', lungs: 'Exchange oxygen and carbon dioxide when breathing.', kidney: 'Filters waste from blood to make urine.', bones: '206 bones in an adult human body.', skin: 'Largest organ, protects the body and regulates temperature.' };
const FLASHCARDS = [['What is the capital of Kenya?', 'Nairobi'], ['H2O is the chemical formula for?', 'Water'], ['What is 15% of 200?', '30'], ['Who wrote Romeo and Juliet?', 'William Shakespeare'], ['What planet is known as the Red Planet?', 'Mars']];
const MORSE = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', 0: '-----' };
const toRoman = (num) => {
  const table = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  for (const [v, s] of table) while (num >= v) { out += s; num -= v; }
  return out;
};

export default [
  cmd('element', 'Chemical element by symbol', async ({ query, reply }) => {
    const el = ELEMENTS[query.trim().toLowerCase()];
    if (!el) return reply('❌ Usage: .element Fe (symbol) — common elements supported');
    await reply(`⚛️ ${query.trim()} = *${el}*`);
  }),
  cmd('synonym', 'Synonyms (Datamuse)', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .synonym [word]');
    const data = await getJson(`https://api.datamuse.com/words?rel_syn=${encodeURIComponent(query.trim())}&max=10`);
    if (!data.length) throw new Error(`no synonyms found for ${query}`);
    await reply(`📚 Synonyms of *${query}*: ${data.map((d) => d.word).join(', ')}`);
  }),
  cmd('antonym', 'Antonyms (Datamuse)', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .antonym [word]');
    const data = await getJson(`https://api.datamuse.com/words?rel_ant=${encodeURIComponent(query.trim())}&max=10`);
    if (!data.length) throw new Error(`no antonyms found for ${query}`);
    await reply(`📚 Antonyms of *${query}*: ${data.map((d) => d.word).join(', ')}`);
  }),
  cmd('rhyme', 'Rhyming words (Datamuse)', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .rhyme [word]');
    const data = await getJson(`https://api.datamuse.com/words?rel_rhy=${encodeURIComponent(query.trim())}&max=12`);
    if (!data.length) throw new Error(`no rhymes found for ${query}`);
    await reply(`🎵 Rhymes with *${query}*: ${data.map((d) => d.word).join(', ')}`);
  }),
  cmd('spell', 'Spell a word letter by letter', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .spell [word]');
    await reply(`🔤 ${query.trim().toUpperCase().split('').join('-')}`);
  }),
  cmd('pronounce', 'Pronunciation (dictionary API)', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .pronounce [word]');
    const data = await getJson(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(query.trim())}`);
    const phonetic = data[0]?.phonetic || data[0]?.phonetics?.find((p) => p.text)?.text;
    if (!phonetic) throw new Error(`no pronunciation found for ${query}`);
    await reply(`🗣️ *${query}* is pronounced ${phonetic}`);
  }),
  cmd('solve', 'Solve linear equation (.solve 2x+4=10)', async ({ query, reply }) => {
    const m = query.replace(/\s+/g, '').match(/^([+-]?\d*\.?\d*)x([+-]\d+\.?\d*)?=([+-]?\d+\.?\d*)$/i);
    if (!m) return reply('❌ Usage: .solve 2x+4=10');
    const a = m[1] === '' || m[1] === '+' ? 1 : m[1] === '-' ? -1 : Number(m[1]);
    const b = Number(m[2] || 0);
    const c = Number(m[3]);
    if (a === 0) throw new Error('not a linear equation in x');
    await reply(`🧮 ${query}\n${a}x = ${c - b}\n*x = ${(c - b) / a}*`);
  }),
  cmd('percentage', 'Percentage calc (.percentage 15 200)', async ({ args, reply }) => {
    const [pct, of] = args.map(Number);
    if (!Number.isFinite(pct) || !Number.isFinite(of)) return reply('❌ Usage: .percentage 15 200');
    await reply(`📊 ${pct}% of ${of} = *${(pct / 100 * of).toFixed(2)}*`);
  }),
  cmd('average', 'Average of numbers', async ({ args, reply }) => {
    const nums = args.map(Number).filter(Number.isFinite);
    if (!nums.length) return reply('❌ Usage: .average 10 20 30');
    await reply(`📊 Average of ${nums.join(', ')} = *${(nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2)}*`);
  }),
  cmd('prime', 'Check if number is prime', async ({ args, reply }) => {
    const n = Number(args[0]);
    if (!Number.isInteger(n) || n < 0) return reply('❌ Usage: .prime 17');
    let prime = n > 1;
    for (let i = 2; i * i <= n && prime; i++) if (n % i === 0) prime = false;
    await reply(prime ? `✅ ${n} is a prime number` : `❌ ${n} is not prime`);
  }),
  cmd('factorial', 'Factorial (.factorial 5)', async ({ args, reply }) => {
    const n = Number(args[0]);
    if (!Number.isInteger(n) || n < 0 || n > 170) return reply('❌ Usage: .factorial 5 (0-170)');
    let result = 1n;
    for (let i = 2n; i <= BigInt(n); i++) result *= i;
    await reply(`🧮 ${n}! = *${result}*`);
  }),
  cmd('roman', 'Number to Roman numerals', async ({ args, reply }) => {
    const n = Number(args[0]);
    if (!Number.isInteger(n) || n < 1 || n > 3999) return reply('❌ Usage: .roman 2026 (1-3999)');
    await reply(`🏛️ ${n} = *${toRoman(n)}*`);
  }),
  cmd('binary', 'Text/number to binary', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .binary 10 or .binary hi');
    const num = Number(query);
    const out = Number.isInteger(num) && query.trim() === String(num)
      ? num.toString(2)
      : [...query].map((c) => c.charCodeAt(0).toString(2).padStart(8, '0')).join(' ');
    await reply(`💻 ${query} = *${out}*`);
  }),
  cmd('morse', 'Text to Morse code', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .morse hello');
    const out = query.toLowerCase().split('').map((c) => (c === ' ' ? '/' : MORSE[c] || '?')).join(' ');
    await reply(`📡 ${out}`);
  }),
  cmd('onthisday', 'Historical events today (Wikipedia)', async ({ reply }) => {
    const now = new Date();
    const data = await getJson(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/events/${now.getMonth() + 1}/${now.getDate()}`);
    const events = (data.events || []).slice(-6);
    if (!events.length) throw new Error('no events returned');
    await reply(`📅 *On this day*\n${events.map((e) => `${e.year}: ${e.text}`).join('\n')}`);
  }),
  cmd('planet', 'Planet facts', async ({ query, reply }) => {
    const info = PLANETS[query.trim().toLowerCase()];
    if (!info) return reply('❌ Usage: .planet mars (mercury-neptune)');
    await reply(`🪐 *${query.trim()}*: ${info}`);
  }),
  cmd('anatomy', 'Body part facts', async ({ query, reply }) => {
    const info = ANATOMY[query.trim().toLowerCase()];
    if (!info) return reply(`❌ Usage: .anatomy heart (${Object.keys(ANATOMY).join(', ')})`);
    await reply(`🫀 *${query.trim()}*: ${info}`);
  }),
  cmd('flashcard', 'Random study flashcard', async ({ reply }) => {
    const [q, a] = FLASHCARDS[Math.floor(Math.random() * FLASHCARDS.length)];
    await reply(`🃏 ${q}\n\n||Answer: ${a}||`);
  }),
  cmd('studyplan', 'Simple study plan (.studyplan maths 7)', async ({ args, reply }) => {
    const subject = args.slice(0, -1).join(' ') || args[0];
    const days = Math.min(30, Math.max(1, Number(args.at(-1)) || 7));
    if (!subject) return reply('❌ Usage: .studyplan maths 7');
    const lines = Array.from({ length: days }, (_, i) =>
      `Day ${i + 1}: ${i === days - 1 ? 'Full revision + past paper' : `${subject} topic ${i + 1} — 45min study, 15min practice questions`}`);
    await reply(`📚 *${subject} study plan (${days} days)*\n${lines.join('\n')}`);
  }),
  cmd('gpa', 'GPA calculator (.gpa A B A C)', async ({ args, reply }) => {
    const points = { A: 4, B: 3, C: 2, D: 1, F: 0 };
    const grades = args.map((g) => g.toUpperCase()).filter((g) => g in points);
    if (!grades.length) return reply('❌ Usage: .gpa A B A C');
    const gpa = grades.reduce((sum, g) => sum + points[g], 0) / grades.length;
    await reply(`🎓 GPA for ${grades.join(', ')} = *${gpa.toFixed(2)}*`);
  }),
];
