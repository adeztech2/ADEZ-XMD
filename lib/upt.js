// .upt — developer update broadcast.
//
// How it reaches every ADEZ XMD deployment (no fake central registry):
// Arnold runs `.upt <text>` (or replies to media with `.upt`) on his bot.
// His bot posts the update, marked "📢 *ADEZ XMD UPDATE*", to the official
// ADEZ XMD WhatsApp channel. Every ADEZ XMD instance already auto-follows
// that channel on connect; the monitor below watches channel messages and
// forwards each marked update once to that deployment's CONNECTED bot
// number — the same number the connected alert goes to (socket.user.id),
// never the OWNER_NUMBER dev list.
// Posting requires Arnold's bot number to be an ADMIN of the channel —
// if it is not, WhatsApp rejects the post and .upt reports ❌ honestly.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
// Baileys imported lazily so this module loads/tests without the fork present.
async function downloadContentFromMessage(...args) {
  const { downloadContentFromMessage: fn } = await import('@whiskeysockets/baileys');
  return fn(...args);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const SEEN_FILE = path.join(DATA_DIR, 'upt-seen.json');

export const UPT_MARKER = '📢 *ADEZ XMD UPDATE*';
export const UPT_CHANNEL_INVITE = '0029VbEd5oaFcowAOEmPku1R';
// Known ADEZ XMD channel JID (same default chstatus/cdnwa use); metadata
// lookup by invite is tried first, this is only a fallback.
export const UPT_CHANNEL_JID_FALLBACK = '120363425667150709@newsletter';
export const DEV_NUMBER = '254111783552'; // official dev
export const OWNER_NUMBERS = ['254111783552', '254184273466', '2541186262049', '254107349826', '254101579396'];

const MEDIA_TYPES = {
  imageMessage: 'image',
  videoMessage: 'video',
  audioMessage: 'audio',
  pttMessage: 'audio',
  documentMessage: 'document',
  stickerMessage: 'sticker',
};

// ---------- seen / watermark store ----------
function loadStore() {
  try {
    const raw = JSON.parse(fs.readFileSync(SEEN_FILE, 'utf8'));
    return { ids: Array.isArray(raw.ids) ? raw.ids : [], hashes: Array.isArray(raw.hashes) ? raw.hashes : [], watermark: Number(raw.watermark) || 0, enabled: raw.enabled !== false };
  } catch {
    return { ids: [], hashes: [], watermark: 0, enabled: true };
  }
}
function saveStore(store) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    store.ids = store.ids.slice(-500);
    if (Array.isArray(store.hashes)) store.hashes = store.hashes.slice(-500);
    fs.writeFileSync(SEEN_FILE, JSON.stringify(store));
  } catch {}
}

// Called on connection open: first ever boot sets the watermark so old
// channel backlog is never forwarded; later boots keep it, so updates
// posted while this deployment was offline still arrive once.
export function initUptMonitor(nowSec = Math.floor(Date.now() / 1000)) {
  const store = loadStore();
  if (!store.watermark) {
    store.watermark = nowSec;
    saveStore(store);
  }
  return store.watermark;
}

export function recordPostedIds(ids) {
  const store = loadStore();
  for (const id of ids || []) if (id) store.ids.push(String(id));
  saveStore(store);
}

export function isUptEnabled() { return loadStore().enabled !== false; }
export function setUptEnabled(enabled) {
  const store = loadStore();
  store.enabled = !!enabled;
  saveStore(store);
  return store.enabled;
}

// Dev/owner check: any of the 5 owner numbers, in every form WhatsApp
// sends it: phone JID, LID (via lid->phone cache), or fromMe on the dev
// bot account itself.
export function isDevSender({ sender = '', participant = '', fromMe = false, botId = '', isDev = false } = {}) {
  if (isDev) return true;
  const digits = (v) => String(v || '').split('@')[0].split(':')[0].replace(/\D/g, '');
  for (const cand of [sender, participant]) {
    if (OWNER_NUMBERS.includes(digits(cand))) return true;
    if (String(cand).endsWith('@lid')) {
      try {
        const phone = globalThis.resolvePhoneFromLid?.(cand)
          || globalThis.lidPhoneCache?.get(digits(cand));
        if (OWNER_NUMBERS.includes(digits(phone))) return true;
      } catch {}
    }
  }
  // Owner typing on the bot account itself (fromMe) always works, even
  // when WhatsApp reports the bot id as a LID instead of the phone number.
  // Broadcasting still requires channel-admin, so a deployer owner cannot
  // post updates to the official channel with this alone.
  if (fromMe) return true;
  return false;
}

// ---------- channel resolution ----------
let _channelJid = null;
export async function resolveUptChannelJid(client) {
  if (_channelJid) return _channelJid;
  if (process.env.UPT_CHANNEL_JID) return (_channelJid = process.env.UPT_CHANNEL_JID);
  for (const attempt of [
    () => client.newsletterMetadata('invite', UPT_CHANNEL_INVITE),
    () => client.newsletterMetadata(UPT_CHANNEL_INVITE),
  ]) {
    try {
      const meta = await attempt();
      const jid = meta?.id || meta?.jid;
      if (jid) return (_channelJid = jid);
    } catch {}
  }
  return (_channelJid = UPT_CHANNEL_JID_FALLBACK);
}

// ---------- building the update post ----------
export function quotedKind(quoted) {
  if (!quoted) return null;
  if (MEDIA_TYPES[quoted.mtype]) return MEDIA_TYPES[quoted.mtype];
  if (quoted.text || quoted.caption) return 'text';
  return null;
}

// Pure: returns the list of sendMessage contents to post to the channel.
// Audio/sticker cannot carry a caption, so a marker text goes first and
// the media follows; monitors pair them within a short window.
export function buildUpdateContents({ text = '', kind = null, buffer = null, quoted = {} } = {}) {
  const body = String(text || '').trim();
  const caption = body ? `${UPT_MARKER}\n\n${body}` : UPT_MARKER;
  if (!kind || kind === 'text') {
    const quotedText = String(quoted.text || quoted.caption || '').trim();
    const full = body || quotedText;
    if (!full) return [];
    return [{ text: `${UPT_MARKER}\n\n${full}` }];
  }
  if (!buffer?.length) return [];
  switch (kind) {
    case 'image': return [{ image: buffer, caption }];
    case 'video': return [{ video: buffer, caption }];
    case 'document':
      return [{
        document: buffer,
        mimetype: quoted.mimetype || 'application/octet-stream',
        fileName: quoted.fileName || 'file',
        caption,
      }];
    case 'audio':
      return [
        { text: caption },
        { audio: buffer, mimetype: quoted.mimetype || 'audio/ogg; codecs=opus', ptt: quoted.ptt === true },
      ];
    case 'sticker':
      return [{ text: caption }, { sticker: buffer }];
    default:
      return [];
  }
}

async function downloadQuoted(client, quoted, kind) {
  try {
    const stream = await downloadContentFromMessage(quoted, kind);
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const buf = Buffer.concat(chunks);
    if (buf.length) return buf;
  } catch {}
  try {
    const buf = await client.downloadMediaMessage({ message: { [quoted.mtype]: quoted } });
    return buf?.length ? buf : null;
  } catch {
    return null;
  }
}

// Posts the update to the official channel. Throws on failure (e.g. bot
// number is not a channel admin) so the caller can report ❌ honestly.
export async function broadcastUpdate(client, { text = '', quoted = null } = {}) {
  const kind = quotedKind(quoted);
  let buffer = null;
  if (kind && kind !== 'text') {
    buffer = await downloadQuoted(client, quoted, kind);
    if (!buffer) throw new Error('could not download the replied media');
  }
  const contents = buildUpdateContents({ text, kind, buffer, quoted: quoted || {} });
  if (!contents.length) throw new Error('nothing to send');
  const jid = await resolveUptChannelJid(client);
  const postedIds = [];
  for (const content of contents) {
    const res = await client.sendMessage(jid, content);
    const id = res?.key?.server_id || res?.key?.id;
    if (id) postedIds.push(String(id));
  }
  recordPostedIds(postedIds);
  // Also deliver to the number connected to THIS bot, like the connected
  // alert — the channel post alone is not the delivery Arnold wants.
  const selfJid = connectedBotJid(client);
  let deliveredTo = null;
  if (selfJid) {
    for (const content of contents) await client.sendMessage(selfJid, content);
    deliveredTo = selfJid;
  }
  return { jid, kind: kind || 'text', postedIds, deliveredTo };
}

// ---------- monitor: channel -> this deployment's owner ----------
let _pendingMediaUntil = 0;
const _claimed = new Set(); // in-memory claim set, survives store wipes mid-run

function innerMessage(mek) {
  let msg = mek?.message || {};
  for (const wrap of ['ephemeralMessage', 'viewOnceMessage', 'viewOnceMessageV2', 'documentWithCaptionMessage']) {
    if (msg[wrap]?.message) msg = msg[wrap].message;
  }
  return msg;
}

export function extractUpdate(mek) {
  const msg = innerMessage(mek);
  const type = Object.keys(msg)[0] || '';
  const inner = msg[type] || {};
  const text = inner.text || inner.caption || msg.conversation || '';
  return { type, inner, text: String(text || ''), kind: MEDIA_TYPES[type] || (text ? 'text' : null) };
}

// The number connected to this bot — exactly where the connected alert
// goes (handlers/connectionHandler.js botJid from socket.user.id).
// OWNER_NUMBER is the dev/owner list and must NOT be used here, or every
// deployment would forward updates to Arnold instead of its own number.
export function connectedBotJid(client) {
  const raw = String(client?.user?.id || '');
  const num = raw.split(':')[0].split('@')[0].replace(/\D/g, '');
  if (!num) return null;
  if (raw.endsWith('@lid')) {
    try {
      const phone = globalThis.resolvePhoneFromLid?.(raw)
        || globalThis.lidPhoneCache?.get(num);
      const digits = String(phone || '').split('@')[0].split(':')[0].replace(/\D/g, '');
      if (digits) return `${digits}@s.whatsapp.net`;
    } catch {}
    return `${num}@lid`;
  }
  return `${num}@s.whatsapp.net`;
}

export function ownerJid(client) {
  return connectedBotJid(client);
}

// Returns true if forwarded. `send`/`download` injectable for tests.
export async function handleUptChannelMessage(client, mek, opts = {}) {
  const send = opts.send || ((jid, content) => client.sendMessage(jid, content));
  const download = opts.download || (async (inner, kind) => {
    const stream = await downloadContentFromMessage(inner, kind);
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    return Buffer.concat(chunks);
  });
  const nowSec = opts.nowSec || Math.floor(Date.now() / 1000);

  if (!mek?.key || mek.key.fromMe) return false;
  if (!isUptEnabled()) return false;
  const { type, inner, text, kind } = extractUpdate(mek);
  if (!kind) return false;

  const marked = text.includes('ADEZ XMD UPDATE');
  // Unmarked audio/sticker right after a marked text = second half of an
  // .upt audio/sticker update.
  const pairedMedia = !marked && (kind === 'audio' || kind === 'sticker') && nowSec * 1000 <= _pendingMediaUntil;
  if (!marked && !pairedMedia) return false;

  const store = loadStore();
  const ts = Number(mek.messageTimestamp) || nowSec;
  // Ignore backlog from before this deployment first ran the monitor, and
  // stale history-sync replays (the loop-spam source): only fresh updates.
  if (store.watermark && ts < store.watermark - 60) return false;
  if (ts < nowSec - 86400 || ts > nowSec + 300) return false;

  // Dedupe on EVERY id variant + content hash, claimed BEFORE sending so
  // re-deliveries (history sync, reactions, reconnects) can never re-forward.
  const idVariants = [mek.key.server_id, mek.newsletterServerId, mek.key.id]
    .filter(Boolean).map(String);
  const hash = crypto.createHash('sha256').update(`${kind}|${ts}|${text}`).digest('hex');
  if (!idVariants.length) return false;
  if (idVariants.some((id) => store.ids.includes(id) || _claimed.has(id))) return false;
  if (store.hashes.includes(hash) || _claimed.has(hash)) return false;
  for (const id of idVariants) { _claimed.add(id); store.ids.push(id); }
  _claimed.add(hash); store.hashes.push(hash);
  saveStore(store);

  const target = opts.ownerJid || ownerJid(client);
  if (!target) return false;

  let content;
  if (kind === 'text') {
    content = { text };
  } else {
    const buffer = await download(inner, kind).catch(() => null);
    if (!buffer?.length) return false;
    if (kind === 'image') content = { image: buffer, caption: text };
    else if (kind === 'video') content = { video: buffer, caption: text };
    else if (kind === 'document') content = { document: buffer, mimetype: inner.mimetype || 'application/octet-stream', fileName: inner.fileName || 'file', caption: text };
    else if (kind === 'audio') content = { audio: buffer, mimetype: inner.mimetype || 'audio/ogg; codecs=opus', ptt: inner.ptt === true };
    else if (kind === 'sticker') content = { sticker: buffer };
  }

  await send(target, content);
  if (marked && kind === 'text') _pendingMediaUntil = nowSec * 1000 + 120000;
  if (pairedMedia) _pendingMediaUntil = 0;
  return true;
}
