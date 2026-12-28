// SESSION_ID format shared with the pair site:
//   ADEZ~<base64 of creds.json, BufferJSON-encoded>
// Never log the session ID or the decoded credentials.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { BufferJSON } from '@whiskeysockets/baileys';

export function encodeSessionId(creds) {
  const json = JSON.stringify(creds, BufferJSON.replacer);
  return `ADEZ~${Buffer.from(json, 'utf8').toString('base64')}`;
}


// Repair double-encoded buffers: if the pair site read creds.json
// without BufferJSON.reviver, buffers arrive as Buffers containing
// JSON text like {"type":"Buffer","data":[1,2,3]}. Unwrap them.
function repairBuffers(value) {
  if (Buffer.isBuffer(value)) {
    const text = value.toString('utf8');
    if (text.startsWith('{"type":"Buffer"')) {
      try {
        const inner = JSON.parse(text);
        if (Array.isArray(inner.data)) return Buffer.from(inner.data);
        if (typeof inner.data === 'string') return Buffer.from(inner.data, 'base64');
      } catch { /* keep original */ }
    }
    // Double-encoded buffers arrive as ASCII base64 text of the
    // original bytes (e.g. "AQID" instead of <01 02 03>). Unwrap
    // when the text is canonical base64 decoding to fewer bytes.
    if (/^[A-Za-z0-9+/]+={0,2}$/.test(text) && text.length % 4 === 0) {
      const raw = Buffer.from(text, 'base64');
      if (raw.length && raw.length < value.length && raw.toString('base64') === text) return raw;
    }
    return value;
  }
  if (Array.isArray(value)) return value.map(repairBuffers);
  if (value && typeof value === 'object') {
    if (value.type === 'Buffer' && Array.isArray(value.data)) return Buffer.from(value.data);
    if (value.type === 'Buffer' && typeof value.data === 'string') {
      try {
        const inner = JSON.parse(Buffer.from(value.data, 'base64').toString('utf8'));
        if (Array.isArray(inner.data)) return Buffer.from(inner.data);
      } catch { /* fall through */ }
      return Buffer.from(value.data, 'base64');
    }
    for (const key of Object.keys(value)) value[key] = repairBuffers(value[key]);
  }
  return value;
}

export function decodeSessionId(sessionId) {
  const raw = String(sessionId || '').trim();
  // Example-bot formats: ADEZ~<gzip base64 of raw creds.json> and
  // ADEZ;;;<gzip base64 of {files:{'creds.json': base64}}>.
  const [head, data] = raw.split(';;;');
  if (head === 'ADEZ' && data) {
    const files = JSON.parse(zlib.gunzipSync(Buffer.from(data, 'base64')).toString('utf8')).files;
    return repairBuffers(JSON.parse(Buffer.from(files['creds.json'], 'base64').toString('utf8'), BufferJSON.reviver));
  }
  if (!raw.startsWith('ADEZ~')) throw new Error('SESSION_ID must start with ADEZ~');
  const bytes = Buffer.from(raw.slice(5), 'base64');
  let json;
  try { json = zlib.gunzipSync(bytes).toString('utf8'); } // gzip raw creds
  catch { json = bytes.toString('utf8'); } // plain base64 JSON (our pair site)
  const creds = repairBuffers(JSON.parse(json, BufferJSON.reviver));
  if (!creds?.noiseKey || !creds?.signedIdentityKey) {
    throw new Error('SESSION_ID is invalid or incomplete');
  }
  return creds;
}

// Seed auth/creds.json from SESSION_ID on first boot. If creds already
// exist (WhatsApp rotates them while running), keep the live ones.
export function loadSession(sessionId, authDir) {
  fs.mkdirSync(authDir, { recursive: true });
  const credsPath = path.join(authDir, 'creds.json');
  if (fs.existsSync(credsPath)) return { loaded: false, reason: 'existing-creds' };
  if (!sessionId) return { loaded: false, reason: 'no-session-id' };
  const creds = decodeSessionId(sessionId);
  fs.writeFileSync(credsPath, JSON.stringify(creds, BufferJSON.replacer), { mode: 0o600 });
  return { loaded: true };
}
