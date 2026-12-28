// Load .env locally (Render/Heroku set real env vars, no file needed).
try { process.loadEnvFile(); } catch { /* no .env file - fine */ }

export const config = {
  botName: process.env.BOT_NAME || 'ADEZ XMD',
  ownerName: process.env.OWNER_NAME || 'Arnold Adez',
  ownerNumber: (process.env.OWNER_NUMBER || '254111783552').replace(/\D/g, ''),
  brand: process.env.BRAND || 'Adez Tech Nexus',
  prefix: process.env.PREFIX || '.',
  mode: process.env.MODE || 'public',
  websiteUrl: process.env.WEBSITE_URL || 'https://www.adezxmd.nx.kg/',
  sessionId: process.env.SESSION_ID || '',
  pairNumber: (process.env.PAIR_NUMBER || '').replace(/\D/g, ''),
  authDir: process.env.AUTH_DIR || 'auth',
  port: process.env.PORT !== undefined ? Number(process.env.PORT) : 3000,
  keepAliveUrl: (process.env.KEEP_ALIVE_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/+$/, ''),
  keepAliveMinutes: Math.max(1, Number(process.env.KEEP_ALIVE_INTERVAL_MINUTES) || 10),
  // Anti-spam
  cooldownMs: Number(process.env.COOLDOWN_MS) || 2000,
  maxCommandsPerMinute: Number(process.env.MAX_COMMANDS_PER_MINUTE) || 10,
};
