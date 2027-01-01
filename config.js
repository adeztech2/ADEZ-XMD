// Load .env locally (Render/Heroku set real env vars, no file needed).
try { process.loadEnvFile(); } catch { /* no .env file - fine */ }

export const config = {
  botName: process.env.BOT_NAME || 'ADEZ XMD',
  ownerName: process.env.OWNER_NAME || 'Arnold Adez',
  // Official dev / main owner contact
  ownerNumber: (process.env.OWNER_NUMBER || '254111783552').split(',')[0].replace(/\D/g, ''),
  // Bot owners list (exactly these numbers; OWNER_NUMBER env may override as comma list)
  ownerNumbers: (process.env.OWNER_NUMBER
    ? process.env.OWNER_NUMBER.split(',').map(s => s.replace(/\D/g, '')).filter(Boolean)
    : ['254111783552', '254184273466', '2541186262049', '254107349826', '254101579396']),
  brand: process.env.BRAND || 'Adez Tech Nexus',
  prefix: process.env.PREFIX || '.',
  mode: process.env.MODE || 'private',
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
