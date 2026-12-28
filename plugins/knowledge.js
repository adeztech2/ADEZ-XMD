// Knowledge commands: countries.dev + Wikipedia summary APIs (free),
// with curated local topic lists. Source is labelled in replies.
import { fetchPublic } from '../lib/net.js';

const cmd = (name, description, execute) => ({
  name, category: 'Knowledge', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});

async function country(query) {
  if (!query) throw new Error('give a country name, e.g. Kenya');
  const res = await fetchPublic(
    `https://countries.dev/name/${encodeURIComponent(query.trim().toLowerCase())}`,
    {}, 2 * 1024 * 1024);
  const data = JSON.parse(res.buffer.toString('utf8'));
  if (!Array.isArray(data) || !data.length) throw new Error(`country not found: ${query}`);
  const c = data[0];
  // Normalise countries.dev shape to the fields used below.
  return {
    ...c,
    name: { common: c.name },
    capital: [c.capital].filter(Boolean),
    currencies: Object.fromEntries((c.currencies || []).map((v) => [v.code, v])),
    languages: Object.fromEntries((c.languages || []).map((v) => [v.iso639_1 || v.name, v.name])),
    idd: { root: `+${(c.callingCodes || [])[0] || ''}`, suffixes: [] },
  };
}
const countryCmd = (name, description, format) => cmd(name, description, async ({ query, reply }) => {
  const c = await country(query);
  await reply(`${format(c)}\nSource: countries.dev`);
});

async function wikiSummary(topic) {
  const get = async (title) => {
    const res = await fetchPublic(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
      {}, 2 * 1024 * 1024);
    return JSON.parse(res.buffer.toString('utf8'));
  };
  let data = await get(topic).catch(() => null);
  if (!data?.extract) {
    const search = await fetchPublic(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(topic)}&format=json`,
      {}, 2 * 1024 * 1024).catch(() => null);
    const title = search && JSON.parse(search.buffer.toString('utf8')).query?.search?.[0]?.title;
    if (title) data = await get(title).catch(() => null);
  }
  if (!data?.extract) throw new Error(`no information found for ${topic}`);
  return `📚 *${data.title}*\n${data.extract.slice(0, 900)}\nSource: Wikipedia`;
}
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
// Topic command: user query wins, otherwise a curated notable example.
const topicCmd = (name, description, topics, suffix = '') => cmd(name, description, async ({ query, reply }) => {
  const topic = query.trim() ? `${query.trim()}${suffix}` : pick(topics);
  await reply(await wikiSummary(topic));
});

export default [
  countryCmd('capital', 'Capital city of a country', (c) => `🏛️ Capital of *${c.name.common}*: ${c.capital?.[0] || 'unknown'}`),
  countryCmd('currencyof', 'Currency of a country', (c) => `💱 Currency of *${c.name.common}*: ${Object.entries(c.currencies || {}).map(([code, v]) => `${v.name} (${code}${v.symbol ? `, ${v.symbol}` : ''})`).join(', ') || 'unknown'}`),
  countryCmd('languageof', 'Languages of a country', (c) => `🗣️ Languages of *${c.name.common}*: ${Object.values(c.languages || {}).join(', ') || 'unknown'}`),
  countryCmd('population', 'Population of a country', (c) => `👥 Population of *${c.name.common}*: ${Number(c.population).toLocaleString('en-US')}`),
  countryCmd('continent', 'Continent/region of a country', (c) => `🌍 *${c.name.common}* is in ${c.subregion || c.region} (${c.region})`),
  countryCmd('flagof', 'Flag of a country', (c) => `${c.flag || '🏳️'} Flag of *${c.name.common}*: ${c.flags?.png || 'no image available'}`),
  countryCmd('timezoneof', 'Timezones of a country', (c) => `🕐 Timezones in *${c.name.common}*: ${(c.timezones || []).join(', ') || 'unknown'}`),
  countryCmd('callingcode', 'Calling code of a country', (c) => `📞 Calling code for *${c.name.common}*: ${c.idd?.root || ''}${(c.idd?.suffixes || []).join(', ')}`),
  topicCmd('invention', 'Famous invention info', ['Printing press', 'Light bulb', 'Telephone', 'Internet', 'Penicillin', 'Steam engine', 'World Wide Web']),
  topicCmd('inventor', 'Famous inventor info', ['Thomas Edison', 'Alexander Graham Bell', 'Nikola Tesla', 'Marie Curie', 'Tim Berners-Lee', 'Johannes Gutenberg']),
  topicCmd('scientist', 'Famous scientist info', ['Albert Einstein', 'Isaac Newton', 'Marie Curie', 'Charles Darwin', 'Ada Lovelace', 'Alan Turing']),
  topicCmd('author', 'Famous author info', ['William Shakespeare', 'Jane Austen', 'Chinua Achebe', 'Ngugi wa Thiong\'o', 'Charles Dickens', 'Toni Morrison']),
  topicCmd('painter', 'Famous painter info', ['Leonardo da Vinci', 'Vincent van Gogh', 'Pablo Picasso', 'Frida Kahlo', 'Claude Monet']),
  topicCmd('composer', 'Famous composer info', ['Ludwig van Beethoven', 'Wolfgang Amadeus Mozart', 'Johann Sebastian Bach', 'Frédéric Chopin']),
  topicCmd('philosopher', 'Famous philosopher info', ['Socrates', 'Plato', 'Aristotle', 'Immanuel Kant', 'Confucius']),
  topicCmd('president', 'President info (.president Kenya)', ['President of Kenya', 'President of the United States', 'President of France'], ''),
  topicCmd('king', 'King/monarch info', ['Charles III', 'Mansa Musa', 'Shaka Zulu', 'Charlemagne']),
  topicCmd('queen', 'Queen info', ['Elizabeth II', 'Queen Victoria', 'Cleopatra', 'Queen Amina']),
  topicCmd('mountain', 'Mountain info', ['Mount Everest', 'Mount Kenya', 'Mount Kilimanjaro', 'Mont Blanc', 'Mount Fuji']),
  topicCmd('river', 'River info', ['Nile', 'Amazon River', 'Congo River', 'Yangtze', 'Mississippi River']),
  topicCmd('ocean', 'Ocean info', ['Pacific Ocean', 'Atlantic Ocean', 'Indian Ocean', 'Arctic Ocean', 'Southern Ocean']),
  topicCmd('desert', 'Desert info', ['Sahara', 'Gobi Desert', 'Kalahari Desert', 'Arabian Desert']),
  topicCmd('island', 'Island info', ['Madagascar', 'Greenland', 'Borneo', 'Zanzibar', 'Iceland']),
  topicCmd('volcano', 'Volcano info', ['Mount Vesuvius', 'Mount Etna', 'Krakatoa', 'Mount Fuji', 'Eyjafjallajökull']),
  topicCmd('earthquake', 'Earthquake info', ['Earthquake', '2011 Tōhoku earthquake and tsunami', '1906 San Francisco earthquake']),
  topicCmd('planetinfo', 'Planet info', ['Mercury (planet)', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune']),
  topicCmd('starinfo', 'Star info', ['Sun', 'Sirius', 'Betelgeuse', 'Proxima Centauri', 'Polaris']),
  topicCmd('mooninfo', 'Moon info', ['Moon', 'Europa (moon)', 'Titan (moon)', 'Ganymede (moon)']),
  topicCmd('constellation', 'Constellation info', ['Orion (constellation)', 'Ursa Major', 'Cassiopeia (constellation)', 'Crux']),
  topicCmd('galaxy', 'Galaxy info', ['Milky Way', 'Andromeda Galaxy', 'Triangulum Galaxy']),
  topicCmd('elementinfo', 'Chemical element info', ['Oxygen', 'Carbon', 'Gold', 'Iron', 'Hydrogen', 'Helium']),
  topicCmd('compoundinfo', 'Chemical compound info', ['Water', 'Carbon dioxide', 'Sodium chloride', 'Methane', 'Glucose']),
  topicCmd('vitamin', 'Vitamin info', ['Vitamin A', 'Vitamin C', 'Vitamin D', 'Vitamin B12', 'Vitamin K']),
  topicCmd('mineral', 'Mineral info', ['Quartz', 'Diamond', 'Gold', 'Calcite', 'Feldspar']),
  topicCmd('organ', 'Human organ info', ['Heart', 'Liver', 'Lung', 'Kidney', 'Brain', 'Skin']),
  topicCmd('bone', 'Bone info', ['Femur', 'Skull', 'Rib cage', 'Humerus', 'Vertebral column']),
  topicCmd('muscle', 'Muscle info', ['Biceps', 'Triceps', 'Quadriceps', 'Diaphragm (anatomy)', 'Gluteus maximus']),
  topicCmd('disease', 'Disease info (general, not diagnosis)', ['Malaria', 'Diabetes', 'Tuberculosis', 'Influenza', 'Cholera']),
  topicCmd('vaccine', 'Vaccine info', ['Vaccine', 'MMR vaccine', 'Polio vaccine', 'BCG vaccine']),
  topicCmd('animalinfo', 'Animal info', ['African elephant', 'Lion', 'Giraffe', 'Cheetah', 'Blue whale', 'Panda']),
  topicCmd('birdinfo', 'Bird info', ['African grey parrot', 'Ostrich', 'Flamingo', 'Peregrine falcon', 'Penguin']),
  topicCmd('fishinfo', 'Fish info', ['Nile tilapia', 'Great white shark', 'Clownfish', 'Atlantic salmon', 'Catfish']),
  topicCmd('treeinfo', 'Tree info', ['Baobab', 'Acacia', 'Oak', 'Pine', 'Mango tree']),
  topicCmd('flowerinfo', 'Flower info', ['Rose', 'Sunflower', 'Orchid', 'Tulip', 'Hibiscus']),
  topicCmd('fruitinfo', 'Fruit info', ['Mango', 'Banana', 'Avocado', 'Pineapple', 'Watermelon']),
  topicCmd('vegetableinfo', 'Vegetable info', ['Kale', 'Carrot', 'Spinach', 'Potato', 'Broccoli']),
  topicCmd('spiceinfo', 'Spice info', ['Turmeric', 'Cinnamon', 'Black pepper', 'Cardamom', 'Ginger']),
  topicCmd('instrumentinfo', 'Musical instrument info', ['Piano', 'Guitar', 'Violin', 'Drum', 'Trumpet', 'Nyatiti']),
  topicCmd('sportinfo', 'Sport info', ['Association football', 'Athletics (sport)', 'Basketball', 'Rugby union', 'Marathon']),
  topicCmd('gameinfo', 'Game info', ['Chess', 'Scrabble', 'Monopoly (game)', 'Football', 'Sudoku']),
];
