// Settings database. Supabase when SUPABASE_URL + SUPABASE_KEY are set
// (table: settings(key text primary key, value jsonb)), else JSON file.
// Cache is loaded at startup; writes go to Supabase + file.
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';

const file = process.env.SETTINGS_FILE || path.join(process.cwd(), 'data', 'settings.json');
const supaUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const supaKey = process.env.SUPABASE_KEY || process.env.SUPABASE_SERVICE_KEY || '';
let cache = null;

function loadFile() {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; }
}
function saveFile() {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(`${file}.tmp`, JSON.stringify(cache, null, 2));
    fs.renameSync(`${file}.tmp`, file);
  } catch (e) { console.error('Settings file save failed:', e.message); }
}
async function supa(pathname, options = {}) {
  const res = await fetch(`${supaUrl}/rest/v1/${pathname}`, {
    ...options,
    headers: {
      apikey: supaKey, Authorization: `Bearer ${supaKey}`,
      'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates',
      ...(options.headers || {}),
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.status === 204 ? null : res.json().catch(() => null);
}

export async function initSettings() {
  cache = loadFile();
  if (supaUrl && supaKey) {
    try {
      const rows = await supa('settings?select=key,value');
      for (const row of rows || []) cache[row.key] = row.value;
      console.log('Settings loaded from Supabase ✅');
    } catch (e) {
      console.error('Supabase settings load failed, using file:', e.message);
    }
  }
  applyDynamicConfig();
  return cache;
}

export function applyDynamicConfig() {
  if (!cache) return;
  if (cache.prefix) config.prefix = cache.prefix;
  if (cache.botName) config.botName = cache.botName;
  if (cache.ownerName) config.ownerName = cache.ownerName;
  if (cache.ownerNumber) config.ownerNumber = cache.ownerNumber;
  if (cache.mode) config.mode = cache.mode;
}

function ensure() { if (!cache) { cache = loadFile(); applyDynamicConfig(); } return cache; }

export const settings = {
  get(key, fallback = undefined) {
    const v = ensure()[key];
    return v === undefined ? fallback : v;
  },
  async set(key, value) {
    ensure()[key] = value;
    saveFile();
    applyDynamicConfig();
    if (supaUrl && supaKey) {
      await supa('settings', { method: 'POST', body: JSON.stringify([{ key, value }]) });
    }
    return value;
  },
  chatOn(feature, jid) { return Boolean(ensure()[`${feature}:${jid}`]); },
  async setChat(feature, jid, on) { return settings.set(`${feature}:${jid}`, Boolean(on)); },
  usingSupabase: Boolean(supaUrl && supaKey),
};
