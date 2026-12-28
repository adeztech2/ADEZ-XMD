// Random: free public APIs + local lists. Clear errors on failure.
import { fetchPublic } from '../lib/net.js';
const cmd = (name, description, execute) => ({
  name, category: 'Random', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
async function getJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'ADEZ-XMD', Accept: 'application/vnd.api+json, application/json' }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json();
}
async function sendImageUrl(ctx, url, caption) {
  const image = await fetchPublic(url, {}, 15 * 1024 * 1024);
  if (!image.type.startsWith('image/')) throw new Error('service returned no image');
  await ctx.sock.sendMessage(ctx.jid, { image: image.buffer, caption }, { quoted: ctx.msg });
}
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const MOTIVATION = [
  'Discipline beats motivation. Show up today.',
  'Small steps every day beat big plans someday.',
  'Your future self is watching. Make them proud.',
  'Hard work in silence, success makes the noise.',
  'Do not wait for opportunity. Create it.',
  'Progress, not perfection.',
  'The best time to start was yesterday. The second best is now.',
  'Stay hungry, stay humble, keep building.',
];
const SPACE_FACTS = [
  'A day on Venus is longer than its year.',
  'Neutron stars can spin 600 times per second.',
  'There are more stars in the universe than grains of sand on Earth.',
  'The footprints on the Moon will stay for millions of years.',
  'Saturn would float in a big enough bathtub.',
  'Light from the Sun takes about 8 minutes to reach Earth.',
  'Jupiter\'s Great Red Spot is a storm bigger than Earth.',
  '99% of the solar system\'s mass is the Sun.',
];
const NAMES = ['Zuri', 'Baraka', 'Amani', 'Jabari', 'Nia', 'Kofi', 'Wanjiru', 'Otieno', 'Chebet', 'Mutiso', 'Achieng', 'Kamau', 'Nyambura', 'Maina', 'Wafula', 'Korir'];

export default [
  cmd('cat', 'Random cat picture', async (ctx) => {
    const data = await getJson('https://api.thecatapi.com/v1/images/search');
    if (!data[0]?.url) throw new Error('no cat image returned');
    await sendImageUrl(ctx, data[0].url, '🐱 Cat');
  }),
  cmd('dog', 'Random dog picture', async (ctx) => {
    const data = await getJson('https://dog.ceo/api/breeds/image/random');
    if (!data.message) throw new Error('no dog image returned');
    await sendImageUrl(ctx, data.message, '🐶 Dog');
  }),
  cmd('fox', 'Random fox picture', async (ctx) => {
    const data = await getJson('https://randomfox.ca/floof/');
    if (!data.image) throw new Error('no fox image returned');
    await sendImageUrl(ctx, data.image, '🦊 Fox');
  }),
  cmd('duck', 'Random duck picture', async (ctx) => {
    const data = await getJson('https://random-d.uk/api/v2/random');
    if (!data.url) throw new Error('no duck image returned');
    await sendImageUrl(ctx, data.url, '🦆 Duck');
  }),
  cmd('panda', 'Random panda picture', async (ctx) => {
    const data = await getJson('https://some-random-api.com/animal/panda');
    if (!data.image) throw new Error('service returned no image');
    await sendImageUrl(ctx, data.image, `🐼 Panda${data.fact ? `\n${data.fact}` : ''}`);
  }),
  cmd('apod', 'NASA astronomy picture of the day', async (ctx) => {
    const key = process.env.NASA_API_KEY || 'DEMO_KEY';
    const data = await getJson(`https://api.nasa.gov/planetary/apod?api_key=${key}`).catch(() => null);
    if (data?.url && data.media_type === 'image') {
      return sendImageUrl(ctx, data.url, `🔭 *${data.title}*\n${(data.explanation || '').slice(0, 500)}`);
    }
    // DEMO_KEY rate-limited: NASA image library fallback (free, no key).
    const topic = ['nebula', 'galaxy', 'earth from space', 'mars', 'aurora'][Math.floor(Math.random() * 5)];
    const search = await getJson(`https://images-api.nasa.gov/search?q=${encodeURIComponent(topic)}&media_type=image&page_size=5`);
    const item = (search.collection?.items || []).find((i) => i.links?.[0]?.href);
    if (!item) throw new Error('NASA image service unavailable right now');
    await sendImageUrl(ctx, item.links[0].href, `🔭 *${item.data?.[0]?.title || 'NASA'}*\n${(item.data?.[0]?.description || '').slice(0, 400)}`);
  }),
  cmd('pokemon', 'Random Pokemon (.pokemon pikachu)', async (ctx) => {
    const id = ctx.query.trim().toLowerCase() || Math.floor(Math.random() * 1025) + 1;
    const data = await getJson(`https://pokeapi.co/api/v2/pokemon/${id}`);
    const text = `⚡ *${data.name}* (#${data.id})\nType: ${data.types.map((t) => t.type.name).join(', ')}\nHeight: ${data.height / 10}m | Weight: ${data.weight / 10}kg\nAbilities: ${data.abilities.map((a) => a.ability.name).join(', ')}`;
    const sprite = data.sprites?.other?.['official-artwork']?.front_default || data.sprites?.front_default;
    if (sprite) {
      try { return await sendImageUrl(ctx, sprite, text); } catch { /* text fallback */ }
    }
    await ctx.reply(text);
  }),
  cmd('animequote', 'Random anime quote', async ({ reply }) => {
    const data = await getJson('https://api.animechan.io/v1/quotes/random').catch(() => null);
    const quote = data?.data?.content || data?.quote;
    const character = data?.data?.character?.name || data?.character;
    const anime = data?.data?.anime?.name || data?.anime;
    if (!quote) throw new Error('anime quote API unavailable right now');
    await reply(`🌸 "${quote}"\n- ${character || 'Unknown'} (${anime || 'Anime'})`);
  }),
  cmd('character', 'Random anime character', async ({ reply }) => {
    const offset = Math.floor(Math.random() * 200);
    const data = await getJson(`https://kitsu.io/api/edge/characters?page[limit]=5&page[offset]=${offset}`);
    const character = pick(data.data || [])?.attributes;
    if (!character) throw new Error('character API returned nothing');
    await reply(`🎭 *${character.canonicalName || character.name}*\nFavorites: ${character.favoritesCount?.toLocaleString() || '-'}\n${(character.description || '').replace(/\s+/g, ' ').slice(0, 500)}`);
  }),
  cmd('randomname', 'Random name', async ({ reply }) => {
    await reply(`🎲 Random name: *${pick(NAMES)} ${pick(NAMES)}*`);
  }),
  cmd('randomnumber', 'Random number (.randomnumber 1 100)', async (ctx) => {
    const min = Number(ctx.args[0]) || 1;
    const max = Number(ctx.args[1]) || 100;
    if (max <= min) return ctx.reply('❌ Usage: .randomnumber 1 100');
    await ctx.reply(`🎲 Random number (${min}-${max}): *${Math.floor(Math.random() * (max - min + 1)) + min}*`);
  }),
  cmd('randompick', 'Pick random option (.randompick a,b,c)', async (ctx) => {
    const options = ctx.query.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
    if (options.length < 2) return ctx.reply('❌ Usage: .randompick tea, coffee, juice');
    await ctx.reply(`🎲 I pick: *${pick(options)}*`);
  }),
  cmd('yesorno', 'Yes or no answer', async (ctx) => {
    const data = await getJson('https://yesno.wtf/api').catch(() => null);
    if (data?.answer) return ctx.reply(`🎱 *${data.answer.toUpperCase()}*`);
    await ctx.reply(`🎱 *${pick(['YES', 'NO'])}*`);
  }),
  cmd('motivation', 'Motivation quote', async ({ reply }) => {
    const data = await getJson('https://zenquotes.io/api/random').catch(() => null);
    if (data?.[0]?.q) return reply(`💪 "${data[0].q}"\n- ${data[0].a}`);
    await reply(`💪 ${pick(MOTIVATION)}`);
  }),
  cmd('devjoke', 'Developer joke', async ({ reply }) => {
    const data = await getJson('https://v2.jokeapi.dev/joke/Programming?type=single');
    if (!data.joke) throw new Error('joke API returned nothing');
    await reply(`💻 ${data.joke}`);
  }),
  cmd('dadjoke', 'Dad joke', async ({ reply }) => {
    const data = await getJson('https://icanhazdadjoke.com/');
    if (!data.joke) throw new Error('joke API returned nothing');
    await reply(`👨 ${data.joke}`);
  }),
  cmd('catfact', 'Cat fact', async ({ reply }) => {
    const data = await getJson('https://catfact.ninja/fact');
    if (!data.fact) throw new Error('cat fact API returned nothing');
    await reply(`🐱 ${data.fact}`);
  }),
  cmd('dogfact', 'Dog fact', async ({ reply }) => {
    const data = await getJson('https://dogapi.dog/api/v2/facts').catch(() => null);
    const fact = data?.data?.[0]?.attributes?.body;
    if (!fact) throw new Error('dog fact API unavailable right now');
    await reply(`🐶 ${fact}`);
  }),
  cmd('spacefact', 'Space fact', async ({ reply }) => {
    await reply(`🚀 ${pick(SPACE_FACTS)}`);
  }),
  cmd('affirmation', 'Daily affirmation', async ({ reply }) => {
    const data = await getJson('https://www.affirmations.dev/').catch(() => null);
    if (data?.affirmation) return reply(`✨ ${data.affirmation}`);
    await reply(`✨ ${pick(MOTIVATION)}`);
  }),
];
