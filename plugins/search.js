// Search commands using free APIs. No fake results.
import { fetchPublic } from '../lib/net.js';

const cmd = (name, description, execute) => ({
  name, category: 'Search', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
async function getJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 ADEZ-XMD' }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json();
}
async function ddg(query) {
  const data = await getJson(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1`);
  const topics = (data.RelatedTopics || []).flatMap((t) => t.Topics || [t])
    .filter((t) => t.Text).slice(0, 5);
  return { abstract: data.AbstractText, heading: data.Heading, topics };
}
const webSearch = (name, label) => cmd(name, `${label} search`, async ({ query, reply }) => {
  if (!query) return reply(`❌ Usage: .${name} [query]`);
  const result = await ddg(query);
  const lines = [
    result.abstract ? `🔍 *${result.heading || query}*\n${result.abstract}` : `🔍 *${query}*`,
    ...result.topics.map((t, i) => `${i + 1}. ${t.Text.slice(0, 160)}\n${t.FirstURL || ''}`),
  ];
  if (!result.abstract && !result.topics.length) throw new Error(`no results for "${query}"`);
  await reply(lines.join('\n'));
});
const wikiSearch = (name, label) => cmd(name, `${label} info (Wikipedia)`, async ({ query, reply }) => {
  if (!query) return reply(`❌ Usage: .${name} [title]`);
  const search = await getJson(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json`);
  const title = search.query?.search?.[0]?.title;
  if (!title) throw new Error(`no results for "${query}"`);
  const page = await getJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`);
  await reply(`🎬 *${page.title}*\n${(page.extract || '').slice(0, 900)}\n${page.content_urls?.desktop?.page || ''}`);
});

export default [
  webSearch('google', 'Web'),
  webSearch('bing', 'Web'),
  webSearch('duckduckgo', 'DuckDuckGo'),
  wikiSearch('imdb', 'Movie/series'),
  wikiSearch('movie', 'Movie'),
  wikiSearch('series', 'TV series'),
  cmd('anime', 'Anime info (Jikan)', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .anime [title]');
    const data = await getJson(`https://kitsu.io/api/edge/anime?filter[text]=${encodeURIComponent(query)}&page[limit]=1`);
    const a = data.data?.[0]?.attributes;
    if (!a) throw new Error(`anime not found: ${query}`);
    await reply(`🌸 *${a.canonicalTitle}* (${(a.startDate || '').slice(0, 4) || '-'})\n⭐ Rating: ${a.averageRating || '-'} | Episodes: ${a.episodeCount || '-'}\n${(a.synopsis || '').slice(0, 600)}\nhttps://kitsu.io/anime/${data.data[0].id}`);
  }),
  cmd('manga', 'Manga info (Jikan)', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .manga [title]');
    const data = await getJson(`https://kitsu.io/api/edge/manga?filter[text]=${encodeURIComponent(query)}&page[limit]=1`);
    const m = data.data?.[0]?.attributes;
    if (!m) throw new Error(`manga not found: ${query}`);
    await reply(`📚 *${m.canonicalTitle}*\n⭐ Rating: ${m.averageRating || '-'} | Chapters: ${m.chapterCount || '-'}\n${(m.synopsis || '').slice(0, 600)}\nhttps://kitsu.io/manga/${data.data[0].id}`);
  }),
  cmd('book', 'Book info (OpenLibrary)', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .book [title]');
    const data = await getJson(`https://openlibrary.org/search.json?title=${encodeURIComponent(query)}&limit=1`);
    const book = data.docs?.[0];
    if (!book) throw new Error(`book not found: ${query}`);
    await reply(`📖 *${book.title}*\n✍️ ${(book.author_name || []).join(', ') || '-'}\n📅 First published: ${book.first_publish_year || '-'}\nhttps://openlibrary.org${book.key}`);
  }),
  cmd('artist', 'Artist info (iTunes)', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .artist [name]');
    const data = await getJson(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=musicArtist&limit=1`);
    const artist = data.results?.[0];
    if (!artist) throw new Error(`artist not found: ${query}`);
    await reply(`🎤 *${artist.artistName}*\nGenre: ${artist.primaryGenreName || '-'}\n${artist.artistLinkUrl || ''}`);
  }),
  cmd('album', 'Album info (iTunes)', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .album [name]');
    const data = await getJson(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=album&limit=3`);
    if (!data.results?.length) throw new Error(`album not found: ${query}`);
    await reply(`💿 *Albums: ${query}*\n${data.results.map((a, i) => `${i + 1}. ${a.collectionName} — ${a.artistName} (${(a.releaseDate || '').slice(0, 4)})`).join('\n')}`);
  }),
  cmd('country', 'Country info (REST Countries)', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .country Kenya');
    const data = await getJson(`https://countries.dev/name/${encodeURIComponent(query.trim().toLowerCase())}`);
    const c = Array.isArray(data) ? data[0] : null;
    if (!c) throw new Error(`country not found: ${query}`);
    await reply(`${c.flag || '🌍'} *${c.name}*\nCapital: ${c.capital || '-'}\nPopulation: ${c.population?.toLocaleString() || '-'}\nRegion: ${c.region || '-'}\nCurrency: ${(c.currencies || []).map((x) => x.name).join(', ') || '-'}`);
  }),
  cmd('city', 'City info (Wikipedia + weather coords)', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .city Nairobi');
    const geo = await getJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1`);
    const place = geo.results?.[0];
    if (!place) throw new Error(`city not found: ${query}`);
    await reply(`🏙️ *${place.name}, ${place.country}*\n📍 ${place.latitude}, ${place.longitude}\n👥 Population: ${place.population?.toLocaleString() || '-'}\n🕐 Timezone: ${place.timezone || '-'}`);
  }),
  cmd('university', 'University search', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .university [name or country]');
    const data = await getJson(`https://universities.hipolabs.com/search?name=${encodeURIComponent(query)}`);
    if (!data.length) throw new Error(`no universities found for ${query}`);
    await reply(`🎓 *Universities: ${query}*\n${data.slice(0, 8).map((u, i) => `${i + 1}. ${u.name} (${u.country})\n${u.web_pages?.[0] || ''}`).join('\n')}`);
  }),
  cmd('wallpaper', 'Random wallpaper image', async (ctx) => {
    const seed = encodeURIComponent(ctx.query || 'nature');
    const image = await fetchPublic(`https://picsum.photos/seed/${seed}-${Date.now()}/1080/1920`, {}, 15 * 1024 * 1024);
    if (!image.type.startsWith('image/')) throw new Error('wallpaper service returned no image');
    await ctx.sock.sendMessage(ctx.jid, { image: image.buffer, caption: `🖼️ Wallpaper${ctx.query ? `: ${ctx.query}` : ''}` }, { quoted: ctx.msg });
  }),
  cmd('playstore', 'Play Store app search (link)', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .playstore [app name]');
    const result = await ddg(`${query} site:play.google.com`);
    const link = result.topics.find((t) => t.FirstURL?.includes('play.google.com'))?.FirstURL;
    await reply(`▶️ *${query}*\n${link || `https://play.google.com/store/search?q=${encodeURIComponent(query)}&c=apps`}`);
  }),
  cmd('pypi', 'PyPI package info', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .pypi requests');
    const data = await getJson(`https://pypi.org/pypi/${encodeURIComponent(query.trim())}/json`);
    await reply(`🐍 *${data.info.name}* v${data.info.version}\n${data.info.summary || ''}\nhttps://pypi.org/project/${data.info.name}/`);
  }),
  cmd('stackoverflow', 'StackOverflow search', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .stackoverflow [question]');
    const data = await getJson(`https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q=${encodeURIComponent(query)}&site=stackoverflow&pagesize=5`);
    if (!data.items?.length) throw new Error(`no StackOverflow results for ${query}`);
    await reply(`💻 *StackOverflow: ${query}*\n${data.items.map((q, i) => `${i + 1}. ${q.title}\n${q.link}`).join('\n')}`);
  }),
  cmd('crypto', 'Crypto price (CoinGecko)', async ({ query, reply }) => {
    const coin = (query.trim() || 'bitcoin').toLowerCase().replace(/\s+/g, '-');
    const data = await getJson(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(coin)}&vs_currencies=usd,kes&include_24hr_change=true`);
    const info = data[coin];
    if (!info) throw new Error(`coin not found: ${query} (try .crypto bitcoin)`);
    await reply(`🪙 *${coin}*\n💵 $${info.usd?.toLocaleString()} | KSh ${info.kes?.toLocaleString()}\n24h: ${info.usd_24h_change?.toFixed(2)}%`);
  }),
  cmd('map', 'Map image of a place (OpenStreetMap)', async (ctx) => {
    if (!ctx.query) return ctx.reply('❌ Usage: .map Nairobi');
    const geo = await getJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(ctx.query)}&count=1`);
    const place = geo.results?.[0];
    if (!place) throw new Error(`place not found: ${ctx.query}`);
    const zoom = 12; const n = 2 ** zoom;
    const tileX = Math.floor(((place.longitude + 180) / 360) * n);
    const latRad = place.latitude * Math.PI / 180;
    const tileY = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n);
    const image = await fetchPublic(
      `https://tile.openstreetmap.org/${zoom}/${tileX}/${tileY}.png`,
      { headers: { 'User-Agent': 'ADEZ-XMD WhatsApp bot' } }, 10 * 1024 * 1024);
    if (!image.type.startsWith('image/')) throw new Error('map service returned no image');
    await ctx.sock.sendMessage(ctx.jid, {
      image: image.buffer,
      caption: `🗺️ ${place.name}, ${place.country}\nhttps://www.openstreetmap.org/?mlat=${place.latitude}&mlon=${place.longitude}#map=12/${place.latitude}/${place.longitude}`,
    }, { quoted: ctx.msg });
  }),
];
