// Boot-time patches for @whiskeysockets/baileys' node_modules.
//
// Called from the index.js launcher BEFORE bot.js is dynamically imported,
// so every patch below is applied (and idempotently skipped on later boots)
// before Baileys' modules are linked. Patches that land take effect in THIS
// process — no restart is performed, so boot stays predictable under every
// supervisor (Procfile, npm prestart, PM2, keep-alive.js, plain node).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BAILEYS_LIB = path.join(__dirname, '..', 'node_modules', '@whiskeysockets', 'baileys', 'lib');

function patchEventBuffer() {
  const p = path.join(BAILEYS_LIB, 'Utils', 'event-buffer.js');
  if (!fs.existsSync(p)) return false;
  const src = fs.readFileSync(p, 'utf8');
  const broken = "const stringifyMessageKey = (key) => `${key.remoteJid},${key.id},${key.fromMe ? '1' : '0'}`;";
  const fixed = "const stringifyMessageKey = (key) => key ? `${key.remoteJid},${key.id},${key.fromMe ? '1' : '0'}` : `null,${Date.now()}-${Math.random().toString(36).slice(2)},0`;";
  if (src.includes(broken)) {
    fs.writeFileSync(p, src.replace(broken, fixed));
    console.log('[AutoPatch] ✅ event-buffer.js patched');
    return true;
  }
  return false;
}

function patchUsyncTimeout() {
  const p = path.join(BAILEYS_LIB, 'Socket', 'usync.js');
  if (!fs.existsSync(p)) return false;
  const src = fs.readFileSync(p, 'utf8');
  const orig = 'const result = await query(iq);';
  const patched = 'const result = await query(iq, 8000); /* __USYNC_TIMEOUT_PATCH__ */';
  const oldSlow = 'const result = await query(iq, 120000); /* __USYNC_TIMEOUT_PATCH__ */';
  if (src.includes(orig)) {
    fs.writeFileSync(p, src.replace(orig, patched));
    return true;
  }
  if (src.includes(oldSlow)) {
    fs.writeFileSync(p, src.replace(oldSlow, patched));
    return true;
  }
  return false;
}

// The pinned fork branch (`test`) ships socket.js importing
// makeOfflineResumeController without exporting it from Utils — a fresh
// `npm install` fails to LINK with "SyntaxError: ... does not provide an export
// named 'makeOfflineResumeController'". Shim contract (verified against every
// call site in the fork): begin(), attachQueue(queue), noteReceived(),
// handlePreview(count), handleTerminal(), dispose(). Offline stanzas are
// enqueued based on their own attrs.offline flag, so this controller only
// batches requests and finalizes the event buffer — it cannot drop messages.
function patchOfflineResumeShim() {
  const p = path.join(BAILEYS_LIB, 'Utils', 'index.js');
  if (!fs.existsSync(p)) return false;
  const src = fs.readFileSync(p, 'utf8');
  if (src.includes('makeOfflineResumeController')) return false;
  const shim = `

// __ADEZ XMD_OFFLINE_RESUME_SHIM__
function makeOfflineResumeController({ logger, drainTimeoutMs, sendBatchRequest, finalize } = {}) {
  const state = { disposed: false, started: false, drainTimer: null, queue: null };
  const clearDrainTimer = () => { if (state.drainTimer) { clearTimeout(state.drainTimer); state.drainTimer = null; } };
  const armDrainTimer = () => {
    clearDrainTimer();
    if (state.disposed || !state.started) return;
    state.drainTimer = setTimeout(() => { try { finalize('timed out'); } catch {} }, drainTimeoutMs || 60000);
  };
  return {
    begin() { if (state.disposed) return; state.started = true; armDrainTimer(); },
    attachQueue(queue) { state.queue = queue; },
    noteReceived() {},
    handlePreview(count) {
      if (state.disposed || !state.started) return;
      const c = parseInt(String(count), 10) || 0;
      if (c > 0 && typeof sendBatchRequest === 'function') {
        try { sendBatchRequest(c); } catch (e) { try { logger?.warn?.({ e }, 'offline batch request failed'); } catch {} }
      }
      armDrainTimer();
    },
    handleTerminal() {
      if (state.disposed) return;
      clearDrainTimer();
      try { finalize('completed'); } catch {}
      state.started = false;
    },
    dispose() { if (state.disposed) return; state.disposed = true; clearDrainTimer(); }
  };
}
export { makeOfflineResumeController };
`;
  fs.writeFileSync(p, src + shim);
  console.log('[AutoPatch] ✅ Utils/index.js offline-resume shim added');
  return true;
}

// The fork ships messages-recv.js declaring placeholderResendCache AFTER its
// first use — a use-before-declare ReferenceError on the message-retry path.
// Removing the late duplicate declaration lets the config-based fallback at
// the earlier site own the cache. Ported from patch-baileys.js (same marker,
// idempotent) so PM2 / keep-alive.js / JHP supervisors — which never run the
// npm prestart hook — get the same fix as Procfile and npm-start deploys.
function patchPlaceholderResend() {
  const p = path.join(BAILEYS_LIB, 'Socket', 'messages-recv.js');
  if (!fs.existsSync(p)) return false;
  const src = fs.readFileSync(p, 'utf8');
  if (src.includes('__PLACEHOLDER_RESEND_PATCH__')) return false;
  const constDecl = `\n    const placeholderResendCache = config.placeholderResendCache ||\n        new NodeCache({\n            stdTTL: DEFAULT_CACHE_TTLS.MSG_RETRY,\n            useClones: false\n        });`;
  const constDeclIndex = src.indexOf(constDecl);
  if (constDeclIndex === -1) return false;
  const allOccurrences = [...src.matchAll(/placeholderResendCache/g)];
  const appearsBeforeConst = allOccurrences.some(m => m.index < constDeclIndex);
  if (!appearsBeforeConst) return false;
  fs.writeFileSync(p, src.replace(constDecl, '\n    /* __PLACEHOLDER_RESEND_PATCH__ */'));
  return true;
}

export async function runBootPatches() {
  let changed = false;
  try {
    if (patchEventBuffer()) changed = true;
    if (patchUsyncTimeout()) changed = true;
    if (patchOfflineResumeShim()) changed = true;
    if (patchPlaceholderResend()) changed = true;
  } catch (e) {
    console.log('[AutoPatch] ⚠️ patch pass failed:', e?.message || e);
  }
  if (changed) {
    // No restart: index.js applies these patches BEFORE dynamically importing
    // bot.js, so the freshly written files are exactly what gets linked in
    // this process. The old spawn-child-and-exit restart raced process
    // supervisors (PM2 autorestart / keep-alive.js / platform restarts) into
    // starting a SECOND bot instance while the spawned child kept running —
    // two sockets sharing one session ends in WhatsApp 440 connectionReplaced.
    console.log('[AutoPatch] patches applied — continuing boot with patched files');
  }
}
