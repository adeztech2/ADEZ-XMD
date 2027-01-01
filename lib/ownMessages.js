// Own-message registry: WhatsApp echoes every message the bot sends back
// through messages.upsert as fromMe. Without this, a bot reply that looks
// like a command (".upt is for dev/owner numbers only.") re-triggers the
// command and loops forever. The sendMessage wrapper records what the bot
// sent (chat + text, and the returned message id); the upsert handler and
// the command parser skip fromMe messages that match. Messages the owner
// types manually on the bot account are NOT recorded, so owner fromMe
// commands keep working.
const TTL_MS = 5 * 60 * 1000;

function store() {
  if (!globalThis._adezOwnSent) globalThis._adezOwnSent = new Map();
  return globalThis._adezOwnSent;
}

function prune(map, now) {
  if (map.size < 500) return;
  for (const [k, exp] of map) if (exp <= now) map.delete(k);
}

export function recordOwnSent(jid, content, resultKey) {
  try {
    const map = store();
    const now = Date.now();
    prune(map, now);
    const text = typeof content?.text === 'string' ? content.text.trim()
      : typeof content?.caption === 'string' ? content.caption.trim() : '';
    if (jid && text) map.set(`t|${jid}|${text}`, now + TTL_MS);
    const id = resultKey?.id || resultKey;
    if (id) map.set(`i|${id}`, now + TTL_MS);
  } catch {}
}

export function isOwnSent({ jid = '', id = '', text = '' } = {}) {
  try {
    const map = store();
    const now = Date.now();
    const hit = (k) => {
      const exp = map.get(k);
      if (!exp) return false;
      if (exp <= now) { map.delete(k); return false; }
      return true;
    };
    if (id && hit(`i|${id}`)) return true;
    const t = String(text || '').trim();
    if (jid && t && hit(`t|${jid}|${t}`)) return true;
  } catch {}
  return false;
}

// Rapid-repeat command dedupe: same chat + sender + body inside the
// window runs once. Fixed window (not sliding) so a legit repeat after
// the window still works.
export function isDuplicateCommand(chat, sender, body, windowMs = 5000) {
  try {
    if (!globalThis._adezCmdSeen) globalThis._adezCmdSeen = new Map();
    const map = globalThis._adezCmdSeen;
    const now = Date.now();
    if (map.size > 500) for (const [k, exp] of map) if (exp <= now) map.delete(k);
    const key = `${chat}|${sender}|${String(body || '').trim().toLowerCase()}`;
    const exp = map.get(key);
    if (exp && exp > now) return true;
    map.set(key, now + windowMs);
  } catch {}
  return false;
}
