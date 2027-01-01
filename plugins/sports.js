// Sports via ESPN public API (free, no key) + Google News RSS.
const cmd = (name, description, execute) => ({
  name, category: 'Sports', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
async function espn(path) {
  const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${path}`,
    { headers: { 'User-Agent': 'Mozilla/5.0 ADEZ-XMD' }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`ESPN ${res.status}`);
  return res.json();
}
const LEAGUES = { epl: 'soccer/eng.1', laliga: 'soccer/esp.1', ucl: 'soccer/uefa.champions', seriea: 'soccer/ita.1', bundesliga: 'soccer/ger.1', kpl: 'soccer/ken.1', nba: 'basketball/nba' };
const LABELS = { epl: 'Premier League', laliga: 'La Liga', ucl: 'Champions League', seriea: 'Serie A', bundesliga: 'Bundesliga', kpl: 'Kenyan Premier League', nba: 'NBA' };
function eventLine(e) {
  const comp = e.competitions?.[0];
  const home = comp?.competitors?.find((c) => c.homeAway === 'home');
  const away = comp?.competitors?.find((c) => c.homeAway === 'away');
  const date = (e.date || '').slice(0, 10);
  if (home && away) return `${date} ${home.team.displayName} ${home.score ?? '-'} : ${away.score ?? '-'} ${away.team.displayName} (${comp.status?.type?.shortDetail || ''})`;
  return `${date} ${e.name || e.shortName || ''}`;
}
async function scoreboard(path) {
  const data = await espn(`${path}/scoreboard`);
  return data.events || [];
}
const leagueCmd = (name) => cmd(name, `${LABELS[name]} fixtures/results`, async ({ reply }) => {
  const events = await scoreboard(LEAGUES[name]);
  if (!events.length) return reply(`⚽ *${LABELS[name]}*\nNo matches scheduled today. Try .fixtures [team] or .standings ${name}`);
  await reply(`⚽ *${LABELS[name]}*\n${events.slice(0, 12).map(eventLine).join('\n')}`);
});
async function findTeam(query) {
  const q = query.trim().toLowerCase();
  for (const code of ['soccer/eng.1', 'soccer/esp.1', 'soccer/ita.1', 'soccer/ger.1', 'soccer/ken.1', 'basketball/nba']) {
    const data = await espn(`${code}/teams?limit=100`).catch(() => null);
    const teams = data?.sports?.[0]?.leagues?.[0]?.teams || [];
    const hit = teams.find((t) => t.team.displayName.toLowerCase().includes(q) || t.team.shortDisplayName?.toLowerCase() === q || t.team.abbreviation?.toLowerCase() === q);
    if (hit) return { code, team: hit.team };
  }
  return null;
}
async function teamSchedule(query) {
  const found = await findTeam(query);
  if (!found) throw new Error(`team not found: ${query} (try Arsenal, Gor Mahia, Lakers)`);
  const data = await espn(`${found.code}/teams/${found.team.id}/schedule`).catch(() => ({}));
  return { ...found, events: data.events || [] };
}
async function news(topic, title, reply) {
  const { fetchPublic } = await import('../lib/net.js');
  const res = await fetchPublic(
    `https://news.google.com/rss/search?q=${encodeURIComponent(topic)}&hl=en&gl=KE&ceid=KE:en`,
    {}, 5 * 1024 * 1024);
  const titles = [...res.buffer.toString('utf8').matchAll(/<item>.*?<title>(.*?)<\/title>/gs)]
    .slice(0, 8).map((m) => m[1].replace(/<!\[CDATA\[|\]\]>/g, ''));
  if (!titles.length) throw new Error('no news found');
  await reply(`${title}\n${titles.map((t, i) => `${i + 1}. ${t}`).join('\n')}`);
}

export default [
  cmd('livescore', 'Live scores today', async ({ reply }) => {
    const [epl, kpl, nba] = await Promise.all([
      scoreboard(LEAGUES.epl).catch(() => []),
      scoreboard(LEAGUES.kpl).catch(() => []),
      scoreboard(LEAGUES.nba).catch(() => []),
    ]);
    const all = [...epl, ...kpl, ...nba];
    if (!all.length) return reply('⚽ No EPL/KPL/NBA matches listed today. Try .epl or .kpl later.');
    await reply(`⚽ *Scores today*\n${all.slice(0, 15).map(eventLine).join('\n')}`);
  }),
  cmd('fixtures', 'Fixtures for team (.fixtures Arsenal)', async (ctx) => {
    if (!ctx.query) return ctx.reply('❌ Usage: .fixtures Arsenal');
    const { team, events } = await teamSchedule(ctx.query);
    const upcoming = events.filter((e) => new Date(e.date) >= new Date(Date.now() - 86400000));
    if (!upcoming.length) return ctx.reply(`⚽ No upcoming fixtures listed for ${team.displayName}`);
    await ctx.reply(`⚽ *${team.displayName} fixtures*\n${upcoming.slice(0, 8).map(eventLine).join('\n')}`);
  }),
  cmd('standings', 'League table (.standings epl)', async (ctx) => {
    const keyName = (ctx.args[0] || 'epl').toLowerCase();
    const code = LEAGUES[keyName];
    if (!code || keyName === 'nba') return ctx.reply(`❌ Usage: .standings ${Object.keys(LEAGUES).filter((k) => k !== 'nba').join('/')}`);
    const res = await fetch(`https://site.api.espn.com/apis/v2/sports/${code}/standings`,
      { headers: { 'User-Agent': 'Mozilla/5.0 ADEZ-XMD' }, signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`ESPN standings ${res.status}`);
    const data = await res.json();
    const entries = data.children?.[0]?.standings?.entries || data.standings?.entries || [];
    if (!entries.length) throw new Error('table unavailable right now');
    const line = (e, i) => {
      const stat = (n) => e.stats?.find((s) => s.name === n)?.value ?? '-';
      return `${i + 1}. ${e.team.displayName} - ${stat('points')} pts (P${stat('gamesPlayed')} W${stat('wins')} D${stat('ties')} L${stat('losses')})`;
    };
    await ctx.reply(`🏆 *${LABELS[keyName]} table*\n${entries.slice(0, 15).map(line).join('\n')}`);
  }),
  cmd('topscorers', 'Top scorers (.topscorers epl)', async (ctx) => {
    const keyName = (ctx.args[0] || 'epl').toLowerCase();
    const code = LEAGUES[keyName];
    if (!code) return ctx.reply('❌ Usage: .topscorers epl');
    const data = await espn(`${code}/statistics`).catch(() => null);
    const findLeaders = (node, depth = 0) => {
      if (!node || depth > 6 || typeof node !== 'object') return null;
      if (Array.isArray(node.leaders) && node.leaders.length && /goal/i.test(`${node.name || ''} ${node.displayName || ''} ${node.abbreviation || ''}`)) return node.leaders;
      for (const v of Object.values(node)) { const hit = findLeaders(v, depth + 1); if (hit) return hit; }
      return null;
    };
    const leaders = findLeaders(data) || [];
    if (!leaders.length) throw new Error(`top scorers not published by free API for ${LABELS[keyName]} right now; try .sportsnews ${LABELS[keyName]} top scorers`);
    await ctx.reply(`👟 *Top scorers ${LABELS[keyName]}*\n${leaders.slice(0, 10).map((l, i) => `${i + 1}. ${l.athlete?.displayName || l.displayName || '-'} - ${l.value ?? l.displayValue ?? ''}`).join('\n')}`);
  }),
  leagueCmd('epl'), leagueCmd('laliga'), leagueCmd('ucl'), leagueCmd('seriea'), leagueCmd('bundesliga'),
  leagueCmd('kpl'), leagueCmd('nba'),
  cmd('f1', 'Formula 1 races', async ({ reply }) => {
    const events = await scoreboard('racing/f1');
    if (!events.length) return reply('🏎️ No F1 session listed today. Try .sportsnews Formula 1');
    await reply(`🏎️ *Formula 1*\n${events.slice(0, 10).map(eventLine).join('\n')}`);
  }),
  cmd('cricket', 'Cricket matches', async ({ reply }) => {
    const events = await scoreboard('cricket/8039').catch(() => []);
    if (!events.length) return reply('🏏 No cricket matches listed today. Try .sportsnews cricket');
    await reply(`🏏 *Cricket*\n${events.slice(0, 12).map(eventLine).join('\n')}`);
  }),
  cmd('tennis', 'Tennis matches', async ({ reply }) => {
    const events = await scoreboard('tennis/atp').catch(() => []);
    if (!events.length) return reply('🎾 No ATP tennis listed today. Try .sportsnews tennis');
    await reply(`🎾 *Tennis (ATP)*\n${events.slice(0, 12).map(eventLine).join('\n')}`);
  }),
  cmd('teaminfo', 'Team information (.teaminfo Arsenal)', async (ctx) => {
    if (!ctx.query) return ctx.reply('❌ Usage: .teaminfo Arsenal');
    const found = await findTeam(ctx.query);
    if (!found) throw new Error(`team not found: ${ctx.query}`);
    const t = found.team;
    await ctx.reply(`⚽ *${t.displayName}*\nLeague: ${LABELS[Object.keys(LEAGUES).find((k) => LEAGUES[k] === found.code)] || found.code}\nShort name: ${t.shortDisplayName || '-'}\nAbbreviation: ${t.abbreviation || '-'}\n${t.logos?.[0]?.href || ''}`);
  }),
  cmd('playerinfo', 'Player information (.playerinfo Saka)', async (ctx) => {
    if (!ctx.query) return ctx.reply('❌ Usage: .playerinfo Bukayo Saka');
    const search = await (await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(`${ctx.query} footballer`)}&format=json`,
      { headers: { 'User-Agent': 'ADEZ-XMD' }, signal: AbortSignal.timeout(20000) })).json();
    const title = search.query?.search?.[0]?.title;
    if (!title) throw new Error(`player not found: ${ctx.query}`);
    const page = await (await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
      { headers: { 'User-Agent': 'ADEZ-XMD' }, signal: AbortSignal.timeout(20000) })).json();
    await ctx.reply(`👤 *${page.title}*\n${(page.extract || '').slice(0, 700)}`);
  }),
  cmd('transfers', 'Transfer news', async (ctx) => news(ctx.query.trim() || 'football transfers', '🔁 *Transfers*', ctx.reply)),
  cmd('sportsnews', 'Sports headlines', async (ctx) => news(ctx.query.trim() || 'sports', '📰 *Sports news*', ctx.reply)),
  cmd('matchstats', 'Recent results for team (.matchstats Arsenal)', async (ctx) => {
    if (!ctx.query) return ctx.reply('❌ Usage: .matchstats Arsenal');
    const { team, events } = await teamSchedule(ctx.query);
    const done = events.filter((e) => e.competitions?.[0]?.status?.type?.completed).slice(-6);
    if (!done.length) return ctx.reply(`📊 No completed matches listed for ${team.displayName} yet`);
    await ctx.reply(`📊 *${team.displayName} recent results*\n${done.map(eventLine).join('\n')}`);
  }),
  cmd('nextmatch', 'Next match for team (.nextmatch Arsenal)', async (ctx) => {
    if (!ctx.query) return ctx.reply('❌ Usage: .nextmatch Arsenal');
    const { team, events } = await teamSchedule(ctx.query);
    const next = events.find((e) => new Date(e.date) >= new Date());
    if (!next) return ctx.reply(`⚽ No upcoming match listed for ${team.displayName}`);
    await ctx.reply(`⚽ *Next match: ${team.displayName}*\n${eventLine(next)}`);
  }),
];
