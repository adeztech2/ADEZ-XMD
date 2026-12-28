import { config } from '../config.js';
import { settings } from '../lib/settings.js';
const cmd = (name, category, permission, description, execute) => ({
  name, category, permission, description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
export default [
  cmd('channel', 'Main', 'user', 'WhatsApp channel link', async ({ reply }) => {
    const link = settings.get('channelLink') || process.env.CHANNEL_LINK;
    await reply(link ? `📢 *${config.botName} Channel*\n${link}` :
      '❌ No channel set yet. Owner: .setchannel [link]');
  }),
  cmd('setchannel', 'Bot Settings', 'owner', 'Set channel link', async ({ query, reply }) => {
    if (!/^https:\/\//.test(query.trim())) return reply('❌ Usage: .setchannel https://whatsapp.com/channel/...');
    await settings.set('channelLink', query.trim());
    await reply('✅ Channel link saved');
  }),
  cmd('followchannel', 'Main', 'user', 'Follow a WhatsApp channel', async ({ sock, query, reply }) => {
    const link = query.trim() || settings.get('channelLink') || process.env.CHANNEL_LINK;
    if (!link) return reply('❌ Usage: .followchannel [channel link]');
    const code = link.split('/').filter(Boolean).at(-1);
    const meta = await sock.newsletterMetadata('invite', code);
    await sock.newsletterFollow(meta.id);
    await reply(`✅ Now following channel: ${meta.name || meta.id}`);
  }),
  cmd('channelinfo', 'Main', 'user', 'Channel info', async ({ sock, query, reply }) => {
    const link = query.trim() || settings.get('channelLink') || process.env.CHANNEL_LINK;
    if (!link) return reply('❌ Usage: .channelinfo [channel link]');
    const code = link.split('/').filter(Boolean).at(-1);
    const meta = await sock.newsletterMetadata('invite', code);
    await reply(`📢 *${meta.name || 'Channel'}*\n👥 Followers: ${meta.subscribers ?? '?'}\n📝 ${meta.description || ''}`);
  }),
  cmd('call', 'Main', 'owner', 'Call a number (bot cannot voice call)', async ({ reply }) => {
    await reply('📞 WhatsApp bots cannot place voice calls (Baileys limitation). Use .anticall on to auto-reject calls, or wa.me link to call manually.');
  }),
  cmd('env', 'Bot Settings', 'owner', 'Show which env vars are set (names only)', async ({ reply }) => {
    const names = ['SESSION_ID','BOT_NAME','OWNER_NUMBER','PREFIX','WEBSITE_URL','CHANNEL_LINK',
      'GROQ_API_KEY','GEMINI_API_KEY','OPENROUTER_API_KEY','OPENAI_API_KEY','REMOVEBG_API_KEY',
      'AUDD_API_KEY','NASA_API_KEY','GITHUB_TOKEN','SUPABASE_URL','SUPABASE_KEY','YT_COOKIES_FILE',
      'DOWNLOAD_MAX_MB','KEEP_ALIVE_URL'];
    await reply(`🔐 *Environment*\n${names.map((n) => `${process.env[n] ? '✅' : '❌'} ${n}`).join('\n')}\n(values hidden for safety)`);
  }),
  cmd('setenv', 'Bot Settings', 'owner', 'How to set env vars', async ({ reply }) => {
    await reply('🔐 Set env vars in Render → your service → Environment → Add. Then redeploy. Use .env to check which are set. Never send API keys in chat.');
  }),
];
