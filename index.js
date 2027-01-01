// Launcher entry point.
//
// Applies node_modules patches via DYNAMIC import before the bot's static
// import graph (bot.js) is linked. This order matters: a named-import failure
// anywhere in the graph (e.g. the pinned Baileys fork shipping an export its
// Utils doesn't provide) aborts LINKING before any module body could run, so
// the patches can never live in a statically imported module.
import { fileURLToPath } from 'url';
import { runBootPatches } from './lib/bootPatch.js';

// Stray promise rejections must never kill the bot: log them and keep going.
// Registered BEFORE the bot loads so rejections during startup are captured
// too. Uncaught exceptions are handled only after a successful boot (below),
// so genuine startup failures still exit and let the supervisor restart us.
process.on('unhandledRejection', (reason) => {
  const msg = (reason && (reason.stack || reason.message)) || String(reason);
  console.log('⚠️ [unhandledRejection]', String(msg).split('\n').slice(0, 6).join('\n'));
});

// Optional .env support for panel hosts that have no environment-variable UI.
// Read from the folder this file lives in (not the process cwd). Real environment
// variables always win; the file only fills in what is missing. A missing .env is fine.
try { process.loadEnvFile(fileURLToPath(new URL('./.env', import.meta.url))); } catch {}
await runBootPatches();
await import('./bot.js');

// bot.js evaluated successfully. From here on an uncaught exception should
// not silently kill a healthy session: log it and stay up; if they pile up,
// exit non-zero so PM2 / keep-alive.js / the hosting platform recycles the
// process instead of it limping along half-broken.
const BOOM_WINDOW_MS = 60000;
const BOOM_LIMIT = 5;
let boomCount = 0;
let boomWindowStart = 0;
process.on('uncaughtException', (err) => {
  const now = Date.now();
  if (now - boomWindowStart > BOOM_WINDOW_MS) { boomWindowStart = now; boomCount = 0; }
  boomCount++;
  console.log('❌ [uncaughtException]', (err && (err.stack || err.message)) || String(err));
  if (boomCount >= BOOM_LIMIT) {
    console.log('❌ [uncaughtException] limit reached — exiting for a supervisor restart');
    process.exit(1);
  }
});

// Persist pending auto-status-like dedupe claims before a supervised stop.
// bot.js registers the actual flusher as globalThis.__flushStatusActions once
// loaded; this handler must not exit by itself — lib/crmstore.js owns the
// SIGTERM/SIGINT exit so its own flush runs too.
const flushPendingState = () => { try { globalThis.__flushStatusActions?.(); } catch {} };
process.on('SIGTERM', flushPendingState);
process.on('SIGINT', flushPendingState);
