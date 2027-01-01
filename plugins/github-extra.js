// Extra GitHub names requested (same free api.github.com).
const api = async (path) => {
  const headers = { 'User-Agent': 'ADEZ-XMD', Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com/${path}`, { headers, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`GitHub ${res.status}${res.status === 404 ? ' (not found)' : ''}`);
  return res.json();
};
const cmd = (name, description, execute) => ({
  name, category: 'GitHub', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
const repoArg = (ctx) => {
  const r = (ctx.args[0] || '').replace('https://github.com/', '').replace(/\.git$/, '');
  if (!/^[\w.-]+\/[\w.-]+$/.test(r)) throw new Error('usage: owner/repo');
  return r;
};
const list = (title, items) => items.length
  ? `${title}\n${items.slice(0, 15).map((x, i) => `${i + 1}. ${x}`).join('\n')}` : `${title}\n(none)`;

export default [
  cmd('gitfile', 'Repo file content (.gitfile owner/repo path)', async (ctx) => {
    const repo = repoArg(ctx);
    const path = ctx.args.slice(1).join('/');
    if (!path) return ctx.reply('❌ Usage: .gitfile owner/repo path/to/file');
    const data = await api(`repos/${repo}/contents/${path}`);
    if (!data.content) throw new Error('not a file');
    const text = Buffer.from(data.content, 'base64').toString('utf8');
    await ctx.reply(`📄 *${path}*\n\n${text.slice(0, 3000)}`);
  }),
  cmd('readme', 'Repo README', async (ctx) => {
    const data = await api(`repos/${repoArg(ctx)}/readme`);
    await ctx.reply(`📖 *README*\n\n${Buffer.from(data.content, 'base64').toString('utf8').slice(0, 1500)}`);
  }),
  cmd('commits', 'Latest commits', async (ctx) => {
    const commits = await api(`repos/${repoArg(ctx)}/commits?per_page=10`);
    await ctx.reply(list('📝 *Latest commits*', commits.map((c) => `${c.sha.slice(0, 7)} ${c.commit.message.split('\n')[0]}`)));
  }),
  cmd('branches', 'Repo branches', async (ctx) => {
    const branches = await api(`repos/${repoArg(ctx)}/branches?per_page=15`);
    await ctx.reply(list('🌿 *Branches*', branches.map((b) => b.name)));
  }),
  cmd('releases', 'Repo releases', async (ctx) => {
    const releases = await api(`repos/${repoArg(ctx)}/releases?per_page=10`);
    await ctx.reply(list('🚀 *Releases*', releases.map((r) => `${r.tag_name} ${r.name || ''}`)));
  }),
  cmd('issues', 'Open issues', async (ctx) => {
    const issues = await api(`repos/${repoArg(ctx)}/issues?state=open&per_page=10`);
    await ctx.reply(list('🐛 *Open issues*', issues.filter((i) => !i.pull_request).map((i) => `#${i.number} ${i.title}`)));
  }),
  cmd('pulls', 'Open pull requests', async (ctx) => {
    const prs = await api(`repos/${repoArg(ctx)}/pulls?state=open&per_page=10`);
    await ctx.reply(list('🔀 *Open pull requests*', prs.map((p) => `#${p.number} ${p.title}`)));
  }),
  cmd('contributors', 'Contributors', async (ctx) => {
    const users = await api(`repos/${repoArg(ctx)}/contributors?per_page=15`);
    await ctx.reply(list('👥 *Contributors*', users.map((u) => `${u.login} (${u.contributions})`)));
  }),
  cmd('languages', 'Repo languages', async (ctx) => {
    const langs = await api(`repos/${repoArg(ctx)}/languages`);
    const total = Object.values(langs).reduce((a, b) => a + b, 0) || 1;
    await ctx.reply(list('💻 *Languages*', Object.entries(langs).map(([k, v]) => `${k}: ${(v / total * 100).toFixed(1)}%`)));
  }),
  cmd('stars', 'Repo stars', async (ctx) => {
    const r = await api(`repos/${repoArg(ctx)}`);
    await ctx.reply(`⭐ *${r.full_name}* has ${r.stargazers_count} stars`);
  }),
  cmd('forks', 'Repo forks', async (ctx) => {
    const r = await api(`repos/${repoArg(ctx)}`);
    await ctx.reply(`🍴 *${r.full_name}* has ${r.forks_count} forks`);
  }),
  cmd('followers', 'User followers', async ({ args, reply }) => {
    if (!args[0]) return reply('❌ Usage: .followers [username]');
    const users = await api(`users/${args[0]}/followers?per_page=15`);
    await reply(list(`👥 *${args[0]} followers*`, users.map((u) => u.login)));
  }),
  cmd('following', 'User following', async ({ args, reply }) => {
    if (!args[0]) return reply('❌ Usage: .following [username]');
    const users = await api(`users/${args[0]}/following?per_page=15`);
    await reply(list(`👥 *${args[0]} following*`, users.map((u) => u.login)));
  }),
  cmd('gists', 'User gists', async ({ args, reply }) => {
    if (!args[0]) return reply('❌ Usage: .gists [username]');
    const gists = await api(`users/${args[0]}/gists?per_page=10`);
    await reply(list(`📄 *${args[0]} gists*`, gists.map((g) => g.description || Object.keys(g.files)[0])));
  }),
  cmd('license', 'Repo license', async (ctx) => {
    const repo = repoArg(ctx);
    const data = await api(`repos/${repo}/license`).catch((e) => {
      if (/404/.test(e.message)) return null;
      throw e;
    });
    if (!data) return ctx.reply(`⚖️ *${repo}* has no license file on GitHub.`);
    await ctx.reply(`⚖️ License: *${data.license?.name || 'none'}* (${data.license?.spdx_id || '-'})`);
  }),
  cmd('trending', 'Trending repos today', async ({ reply }) => {
    const since = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const data = await api(`search/repositories?q=created:>${since}&sort=stars&per_page=10`);
    await reply(list('🔥 *Trending today*', data.items.map((r) => `${r.full_name} ⭐${r.stargazers_count}`)));
  }),
];
