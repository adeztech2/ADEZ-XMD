// Keep-alive for Render/Heroku/Railway free tiers: bind PORT,
// answer GET /health, self-ping the public URL every few minutes.
import http from 'node:http';
import { config } from '../config.js';

let connected = false;
export function setConnected(v) { connected = Boolean(v); }

export function startKeepAlive() {
  const server = http.createServer((req, res) => {
    if (req.url === '/' || req.url === '/health' || req.url === '/ping') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        ok: true, bot: config.botName, brand: config.brand,
        status: 'online', connected, uptimeSeconds: Math.floor(process.uptime()),
      }));
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false }));
  });
  server.on('error', (e) => console.error('Keep-alive error:', e.message));
  server.listen(config.port, '0.0.0.0', () =>
    console.log(`🌐 Keep-alive on port ${config.port} (GET /health)`));

  if (config.keepAliveUrl) {
    const ping = () => fetch(`${config.keepAliveUrl}/health`)
      .then(() => console.log('💓 Keep-alive ping ok'))
      .catch((e) => console.log('Keep-alive ping failed:', e.message));
    const timer = setInterval(ping, config.keepAliveMinutes * 60_000);
    timer.unref?.();
    console.log(`💓 Self-ping every ${config.keepAliveMinutes} min`);
  }
  return server;
}
