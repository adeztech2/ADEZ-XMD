// GitHub commands - api.github.com (free, no key; optional GITHUB_TOKEN
// in .env raises rate limit). 20 commands.
const api = async (path) => {
  const headers = { 'User-Agent': 'ADEZ-XMD', Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com/${path}`, {
    headers, signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`GitHub ${res.status}${res.status === 404 ? ' (not found)' : ''}`);
  return res.json();
};
const cmd = (name, description, execute) => ({
  name, category: 'GitHub', permission: 'user', description,
  async execute(ctx) {
    try { await execute(ctx); }
    catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); }
  },
});
const repoArg = (ctx) => {
  const r = (ctx.args[0] || '').replace('https://github.com/', '').replace(/\.git$/, '');
  if (!/^[\w.-]+\/[\w.-]+$/.test(r)) throw new Error('usage: owner/repo');
  return r;
};
const list = (title, items) => items.length
  ? `${title}\n${items.slice(0, 15).map((x, i) => `${i + 1}. ${x}`).join('\n')}`
  : `${title}\n(none)`;

export default [
  cmd('gituser', 'GitHub user profile', async ({ args, reply }) => {
    if (!args[0]) return reply('❌ Usage: .gituser [username]');
    const u = await api(`users/${args[0]}`);
    await reply(`🐙 *${u.login}*${u.name ? ` (${u.name})` : ''}\n${u.bio || ''}\n📦 Repos: ${u.public_repos} | 👥 Followers: ${u.followers} | Following: ${u.following}\n🔗 ${u.html_url}`);
  }),
  cmd('repo', 'GitHub repo info', async (ctx) => {
    const r = await api(`repos/${repoArg(ctx)}`);
    await ctx.reply(`📦 *${r.full_name}*\n${r.description || ''}\n⭐ ${r.stargazers_count} | 🍴 ${r.forks_count} | 🐛 ${r.open_issues_count} issues\n💻 ${r.language || '-'} | 🔗 ${r.html_url}`);
  }),
  cmd('gitzip', 'Download repo ZIP', async (ctx) => {
    const repo = repoArg(ctx);
    await ctx.reply('⏳ Downloading...');
    const headers = { 'User-Agent': 'ADEZ-XMD' };
    if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    const res = await fetch(`https://api.github.com/repos/${repo}/zipball`, {
      headers, signal: AbortSignal.timeout(120000),
    });
    if (!res.ok) throw new Error(`GitHub ${res.status}`);
    const buffer = Buffer.from(await res.arrayBuffer());
    if (!buffer.length) throw new Error('empty zip');
    if (buffer.length > 50 * 1024 * 1024) throw new Error('zip over 50MB limit');
    await ctx.sock.sendMessage(ctx.jid, {
      document: buffer, mimetype: 'application/zip',
      fileName: `${repo.replace('/', '-')}.zip`,
    }, { quoted: ctx.msg });
  }),
  cmd('gitrepos', 'List user repos', async ({ args, reply }) => {
    if (!args[0]) return reply('❌ Usage: .gitrepos [username]');
    const repos = await api(`users/${args[0]}/repos?sort=updated&per_page=15`);
    await reply(list(`📦 *${args[0]} repos*`, repos.map((r) => `${r.name} ⭐${r.stargazers_count}`)));
  }),
  cmd('gitfollowers', 'List followers', async ({ args, reply }) => {
    if (!args[0]) return reply('❌ Usage: .gitfollowers [username]');
    const users = await api(`users/${args[0]}/followers?per_page=15`);
    await reply(list(`👥 *${args[0]} followers*`, users.map((u) => u.login)));
  }),
  cmd('gitfollowing', 'List following', async ({ args, reply }) => {
    if (!args[0]) return reply('❌ Usage: .gitfollowing [username]');
    const users = await api(`users/${args[0]}/following?per_page=15`);
    await reply(list(`👥 *${args[0]} following*`, users.map((u) => u.login)));
  }),
  cmd('gitsearch', 'Search repos', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .gitsearch [query]');
    const data = await api(`search/repositories?q=${encodeURIComponent(query)}&sort=stars&per_page=10`);
    await reply(list(`🔍 *Repos: ${query}*`, data.items.map((r) => `${r.full_name} ⭐${r.stargazers_count}`)));
  }),
  cmd('gitusersearch', 'Search users', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .gitusersearch [query]');
    const data = await api(`search/users?q=${encodeURIComponent(query)}&per_page=10`);
    await reply(list(`🔍 *Users: ${query}*`, data.items.map((u) => u.login)));
  }),
  cmd('gitissues', 'Repo open issues', async (ctx) => {
    const issues = await api(`repos/${repoArg(ctx)}/issues?state=open&per_page=10`);
    await ctx.reply(list('🐛 *Open issues*', issues.filter((i) => !i.pull_request).map((i) => `#${i.number} ${i.title}`)));
  }),
  cmd('gitprs', 'Repo open PRs', async (ctx) => {
    const prs = await api(`repos/${repoArg(ctx)}/pulls?state=open&per_page=10`);
    await ctx.reply(list('🔀 *Open pull requests*', prs.map((p) => `#${p.number} ${p.title}`)));
  }),
  cmd('gitcommits', 'Latest commits', async (ctx) => {
    const commits = await api(`repos/${repoArg(ctx)}/commits?per_page=10`);
    await ctx.reply(list('📝 *Latest commits*', commits.map((c) => `${c.sha.slice(0, 7)} ${c.commit.message.split('\n')[0]}`)));
  }),
  cmd('gitbranches', 'Repo branches', async (ctx) => {
    const branches = await api(`repos/${repoArg(ctx)}/branches?per_page=15`);
    await ctx.reply(list('🌿 *Branches*', branches.map((b) => b.name)));
  }),
  cmd('gitreleases', 'Repo releases', async (ctx) => {
    const releases = await api(`repos/${repoArg(ctx)}/releases?per_page=10`);
    await ctx.reply(list('🚀 *Releases*', releases.map((r) => `${r.tag_name} ${r.name || ''}`)));
  }),
  cmd('gitgists', 'User gists', async ({ args, reply }) => {
    if (!args[0]) return reply('❌ Usage: .gitgists [username]');
    const gists = await api(`users/${args[0]}/gists?per_page=10`);
    await reply(list(`📄 *${args[0]} gists*`, gists.map((g) => g.description || Object.keys(g.files)[0])));
  }),
  cmd('gitorg', 'Organization info', async ({ args, reply }) => {
    if (!args[0]) return reply('❌ Usage: .gitorg [org]');
    const o = await api(`orgs/${args[0]}`);
    await reply(`🏢 *${o.login}*${o.name ? ` (${o.name})` : ''}\n${o.description || ''}\n📦 Repos: ${o.public_repos}\n🔗 ${o.html_url}`);
  }),
  cmd('gitcontributors', 'Repo contributors', async (ctx) => {
    const users = await api(`repos/${repoArg(ctx)}/contributors?per_page=15`);
    await ctx.reply(list('👥 *Contributors*', users.map((u) => `${u.login} (${u.contributions})`)));
  }),
  cmd('gitlanguages', 'Repo languages', async (ctx) => {
    const langs = await api(`repos/${repoArg(ctx)}/languages`);
    const total = Object.values(langs).reduce((a, b) => a + b, 0) || 1;
    await ctx.reply(list('💻 *Languages*', Object.entries(langs).map(([k, v]) => `${k}: ${(v / total * 100).toFixed(1)}%`)));
  }),
  cmd('gitreadme', 'Repo README preview', async (ctx) => {
    const data = await api(`repos/${repoArg(ctx)}/readme`);
    const text = Buffer.from(data.content, 'base64').toString('utf8');
    await ctx.reply(`📖 *README*\n\n${text.slice(0, 1500)}`);
  }),
  cmd('gittrending', 'Trending repos today', async ({ reply }) => {
    const since = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const data = await api(`search/repositories?q=created:>${since}&sort=stars&per_page=10`);
    await reply(list('🔥 *Trending today*', data.items.map((r) => `${r.full_name} ⭐${r.stargazers_count}`)));
  }),
];
