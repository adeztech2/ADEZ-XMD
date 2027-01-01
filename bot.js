import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

import { legacyCard, withStatus } from './lib/brand.js';
import { stampSticker } from './lib/stickerlite.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const _SUPPRESS_LOG_PREFIXES = [
    'Closing session',
    'Closing open session in favor of incoming prekey bundle',
    'Failed to decrypt message with any known session',
    'Session error:',
    'Bad MAC',
    '[LID] ',
    'Decrypted message with closed session',
];
const _matchesSuppress = (s) => _SUPPRESS_LOG_PREFIXES.some(p => s.startsWith(p));

const _nativeLog = console.log;
console.log = (...a) => {
    if (typeof a[0] === 'string' && _matchesSuppress(a[0])) return;
    _nativeLog(...a);
};
const _nativeWarn = console.warn;
console.warn = (...a) => {
    if (typeof a[0] === 'string' && _matchesSuppress(a[0])) return;
    _nativeWarn(...a);
};
const _nativeError = console.error;
console.error = (...a) => {
    if (typeof a[0] === 'string' && _matchesSuppress(a[0])) return;
    _nativeError(...a);
};

const _origWrite = process.stdout.write.bind(process.stdout);
process.stdout.write = function(chunk, encoding, callback) {
    if (typeof chunk === 'string' && _SUPPRESS_LOG_PREFIXES.some(p => chunk.startsWith(p) || chunk.includes('\n' + p))) {
        if (typeof encoding === 'function') encoding();
        else if (typeof callback === 'function') callback();
        return true;
    }
    return _origWrite(chunk, encoding, callback);
};

import toxicConnect, { useMultiFileAuthState, useSqliteAuthState, DisconnectReason, downloadContentFromMessage, jidDecode, proto, getContentType, makeCacheableSignalKeyStore, Browsers, generateWAMessageContent, generateWAMessageFromContent, jidNormalizedUser, S_WHATSAPP_NET, ALL_WA_PATCH_NAMES } from '@whiskeysockets/baileys';
import { makeStore } from './lib/MakeStore.js';
import crmstore from './lib/crmstore.js';
global.crmstore = crmstore;

import pino from 'pino';
import { Boom } from '@hapi/boom';
import FileType from 'file-type';
import { exec, spawn, execSync } from 'child_process';
import axios from 'axios';
import chalk from 'chalk';
import express from 'express';
import PhoneNumber from 'awesome-phonenumber';
import { imageToWebp, videoToWebp, writeExifImg, writeExifVid } from './lib/exif.js';
import { isUrl, generateMessageTag, getBuffer, getSizeMedia, fetchJson, sleep } from './lib/botFunctions.js';
import authenticationn, { sameLinkedDevice } from './auth/auth.js';
import { smsg } from './handlers/smsg.js';
import { rememberPoll } from './lib/pollSecrets.js';
import { getBannedUsers, banUser, getSudoUsers, mapLidToPhone, getPhoneFromLid } from './database/config.js';
import { createAnticall } from './lib/anticall.js';
import { createAutocall } from './lib/autocall.js';
import { handleUptChannelMessage, initUptMonitor } from './lib/upt.js';
import { recordOwnSent, isOwnSent } from './lib/ownMessages.js';
import { restoreFromGist, startBackupInterval } from './lib/dbBackup.js';
import { getCachedSettings, getCachedSettingsSync, invalidateSettings } from './lib/settingsCache.js';
import { createRequire } from 'module';
import { botname } from './config/settings.js';
import { DateTime } from 'luxon';
import { commands, totalCommands, commandsReady } from './handlers/commandHandler.js';
import groupEvents from './handlers/eventHandler.js';
import connectionHandler from './handlers/connectionHandler.js';
import toxic from './src/MaloneX.js';
import antibot from './features/antibot.js';
import './features/cleanup.js';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import { createPairingGuard } from './lib/pairingGuard.js';

process.env.FFMPEG_PATH = ffmpegInstaller.path;

const app = express();
const port = process.env.PORT || 10000;
global.MESSAGE_CACHE_LIMIT = 50000;
const store = makeStore();

const sessionName = path.join(__dirname, 'Session');

if (!fs.existsSync(sessionName)) {
  fs.mkdirSync(sessionName, { recursive: true });
}

console.clear();

const CHANNEL_INVITE = '0029VbEd5oaFcowAOEmPku1R';
// Channels auto-followed on connect (first = ADEZ XMD, also used for auto-react)
const CHANNEL_INVITES = [
  CHANNEL_INVITE,
  '0029Vb9KYVhBPzjTXZIqkK3N',
  '0029Vb8N0xYLikgHxdGh790m'
];
let CHANNEL_JID = null;
const CHANNEL_EMOJIS = ['❤️', '🔥', '👍', '🎧', '💯'];
const _channelReacted = new Set();
const OWNER_NUMBERS = ['254111783552', '254184273466', '2541186262049', '254107349826', '254101579396'];
const DEV_NUMBER = OWNER_NUMBERS[0];

let currentSock = null;

const lidPhoneCache = new Map();
const phoneLidCache = new Map();
const lidMissCache = new Map();
const LID_MISS_TTL_MS = 60 * 1000;

const MAX_LID_CACHE = 20000;

function _capMap(map, max) {
    if (map.size > max) {
        const firstKey = map.keys().next().value;
        map.delete(firstKey);
    }
}

function cacheLidPhone(lidNum, phoneNum) {
    if (!lidNum || !phoneNum || lidNum === phoneNum) return;
    if (lidPhoneCache.get(lidNum) === phoneNum) return;
    lidPhoneCache.set(lidNum, phoneNum);
    phoneLidCache.set(phoneNum, lidNum);
    _capMap(lidPhoneCache, MAX_LID_CACHE);
    _capMap(phoneLidCache, MAX_LID_CACHE);
    mapLidToPhone(lidNum, phoneNum).catch(() => {});
}

function resolvePhoneFromLid(jid) {
    if (!jid) return null;
    const lidNum = String(jid).split('@')[0].split(':')[0].replace(/\D/g, '');
    if (!lidNum) return null;
    const cached = lidPhoneCache.get(lidNum);
    if (cached) return cached;
    const missAt = lidMissCache.get(lidNum);
    if (missAt && (Date.now() - missAt) < LID_MISS_TTL_MS) return null;
    if (missAt) lidMissCache.delete(lidNum);
    try {
        const sessionDirs = [
            path.join(__dirname, 'Session'),
            path.join(process.cwd(), 'Session'),
            path.join(__dirname, 'session')
        ];
        for (const sessionDir of sessionDirs) {
            if (!fs.existsSync(sessionDir)) continue;
            const revFile = path.join(sessionDir, `lid-mapping-${lidNum}_reverse.json`);
            if (fs.existsSync(revFile)) {
                try {
                    const val = JSON.parse(fs.readFileSync(revFile, 'utf8'));
                    const n = String(val).split('@')[0].split(':')[0].replace(/\D/g, '');
                    if (n && n.length >= 7 && n.length <= 15 && n !== lidNum) {
                        cacheLidPhone(lidNum, n);
                        return n;
                    }
                } catch {}
            }
            try {
                for (const f of fs.readdirSync(sessionDir)) {
                    if (!f.startsWith('lid-mapping-') || !f.endsWith('.json') || f.includes('_reverse')) continue;
                    const pnCandidate = f.replace('lid-mapping-', '').replace('.json', '');
                    if (!/^\d{7,15}$/.test(pnCandidate)) continue;
                    try {
                        const val = JSON.parse(fs.readFileSync(path.join(sessionDir, f), 'utf8'));
                        const lidVal = String(val).split('@')[0].split(':')[0].replace(/\D/g, '');
                        if (lidVal === lidNum) {
                            cacheLidPhone(lidNum, pnCandidate);
                            return pnCandidate;
                        }
                    } catch {}
                }
            } catch {}
        }
    } catch {}
    lidMissCache.set(lidNum, Date.now());
    if (lidMissCache.size > 2000) lidMissCache.delete(lidMissCache.keys().next().value);
    return null;
}

globalThis.resolvePhoneFromLid = resolvePhoneFromLid;
globalThis.readLidReverse = (lidNum) => {
    const r = resolvePhoneFromLid(String(lidNum) + '@lid');
    return r || null;
};
globalThis.cacheLidPhone = cacheLidPhone;

async function resolvePhoneFromLidAsync(jid) {
    if (!jid) return null;
    const lidNum = jid.split('@')[0].split(':')[0];
    const cached = lidPhoneCache.get(lidNum);
    if (cached) return cached;
    const stored = await getPhoneFromLid(lidNum).catch(() => null);
    if (stored) {
        lidPhoneCache.set(lidNum, stored);
        return stored;
    }
    if (!currentSock) return null;
    const formats = [jid, `${lidNum}:0@lid`, `${lidNum}@lid`];
    for (const fmt of formats) {
        try {
            const pn = await currentSock.signalRepository?.lidMapping?.getPNForLID?.(fmt);
            if (pn && typeof pn === 'string') {
                const num = pn.split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
                if (num.length >= 7 && num !== lidNum) {
                    cacheLidPhone(lidNum, num);
                    return num;
                }
            }
        } catch {}
    }
    return null;
}

globalThis.resolvePhoneFromLidAsync = resolvePhoneFromLidAsync;

function getDisplayNumber(senderJid) {
    if (!senderJid) return 'unknown';
    const raw = String(senderJid).split('@')[0].split(':')[0].replace(/\D/g, '');
    if (String(senderJid).includes('@lid')) {
        let phone = lidPhoneCache.get(raw) || resolvePhoneFromLid(senderJid);
        if (phone) {
            const n = String(phone).replace(/\D/g, '');
            if (n && n.length >= 7 && n.length <= 15) return `+${n}`;
        }
        return `user`;
    }
    return raw ? `+${raw}` : 'unknown';
}

async function resolveSenderFromGroup(senderJid, chatId, sock) {
    if (!senderJid || !chatId || !sock) return senderJid;
    if (!senderJid.endsWith('@lid')) return senderJid;
    const lidNum = senderJid.split('@')[0].split(':')[0];
    const cached = lidPhoneCache.get(lidNum);
    if (cached) return cached + '@s.whatsapp.net';
    try {
        const meta = await sock.groupMetadata(chatId);
        for (const p of meta.participants || []) {
            const pLid = (p.lid || '').split('@')[0].split(':')[0];
            const pJid = p.jid || p.id || '';
            if (pLid && pLid === lidNum && pJid && !pJid.endsWith('@lid')) {
                const phone = pJid.split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
                if (phone) { cacheLidPhone(lidNum, phone); return phone + '@s.whatsapp.net'; }
            }
        }
    } catch {}
    return senderJid;
}

async function autoScanGroupsForSudo(sock, sudoUsers, cachedGroups) {
    if (!sock || !sudoUsers?.length) return;
    try {
        const groups = cachedGroups || await sock.groupFetchAllParticipating();
        for (const [, meta] of Object.entries(groups || {})) {
            for (const p of meta.participants || []) {
                const pJid = p.jid || p.id || '';
                const pLid = (pJid && pJid.endsWith('@lid') ? pJid : (p.lid || '')).split('@')[0].split(':')[0];
                const phone = (p.phoneNumber || p.phone_number || p.pn || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '') || (!pJid.endsWith('@lid') ? pJid.split('@')[0].split(':')[0].replace(/[^0-9]/g, '') : '');
                if (!pLid || !phone) continue;
                const isSudo = sudoUsers.some(s => {
                    const sNum = String(s).replace(/[^0-9]/g, '');
                    return sNum === phone || phone.endsWith(sNum) || sNum.endsWith(phone);
                });
                if (isSudo) cacheLidPhone(pLid, phone);
            }
        }
    } catch {}
}

globalThis.lidPhoneCache = lidPhoneCache;
globalThis.phoneLidCache = phoneLidCache;
globalThis.resolveSenderFromGroup = resolveSenderFromGroup;

function getCleanNumber(jid) {
    if (!jid) return 'Unknown';
    let num = resolvePhoneFromLid(jid);
    return num || 'Unknown';
}

function resolveLidToJid(jid) {
  if (!jid) return jid;
  if (jid.endsWith('@lid')) {
    const lidNum = jid.split('@')[0].split(':')[0];
    const mapped = lidPhoneCache.get(lidNum);
    if (mapped) {
      return mapped + '@s.whatsapp.net';
    }
    return jid;
  }
  return jid;
}

function normalizeNumber(jid) {
  if (!jid) return '';
  let clean = jid.split('@')[0].split(':')[0];
  clean = clean.replace(/[^\d]/g, '');
  return clean;
}

function isDevNumber(jid) {
  if (!jid) return false;
  const normalized = normalizeNumber(jid);
  if (String(jid).endsWith('@lid')) {
    try {
      const phone = globalThis.resolvePhoneFromLid && globalThis.resolvePhoneFromLid(jid);
      if (phone) return OWNER_NUMBERS.includes(normalizeNumber(phone));
    } catch {}
    return false;
  }
  if (OWNER_NUMBERS.includes(normalized)) return true;
  // NOTE: dev privileges come ONLY from OWNER_NUMBERS. A user-set WhatsApp
  // profile username (e.g. matching the bot's name) must never grant dev/owner
  // powers — that was an unauthenticated RCE path (usync usernames are
  // attacker-controlled).
  return false;
}

function invalidateSettingsCache() {
  try { invalidateSettings(); } catch (e) {}
}

async function resolveLidForStatus(sock, rawLidJid) {
  if (!rawLidJid || !rawLidJid.endsWith('@lid')) return rawLidJid;
  const lidNum = rawLidJid.split('@')[0].split(':')[0];
  const fromCache = lidPhoneCache?.get(lidNum);
  if (fromCache) {
    const n = String(fromCache).replace(/\D/g, '');
    if (n && n !== lidNum) return n + '@s.whatsapp.net';
  }
  if (sock.signalRepository?.lidMapping?.getPNForLID) {
    const variants = [rawLidJid, `${lidNum}:0@lid`, `${lidNum}:1@lid`, `${lidNum}@s.whatsapp.net`];
    for (const v of variants) {
      try {
        const pn = await sock.signalRepository.lidMapping.getPNForLID(v);
        if (pn && typeof pn === 'string') {
          const n = pn.split('@')[0].split(':')[0].replace(/\D/g, '');
          if (n && n.length >= 7 && n !== lidNum) {
            cacheLidPhone(lidNum, n);
            console.log(`[LID] signalRepo hit (${v}): ${rawLidJid} → ${n}@s.whatsapp.net`);
            return n + '@s.whatsapp.net';
          }
        }
      } catch {}
    }
  }
  try {
    const revFile = path.join(sessionName, `lid-mapping-${lidNum}_reverse.json`);
    if (fs.existsSync(revFile)) {
      const raw = fs.readFileSync(revFile, 'utf-8');
      const jid = JSON.parse(raw);
      if (jid) {
        const n = String(jid).split('@')[0].split(':')[0].replace(/\D/g, '');
        if (n && n.length >= 7 && n !== lidNum) {
          cacheLidPhone(lidNum, n);
          console.log(`[LID] Session file: ${rawLidJid} → ${n}@s.whatsapp.net`);
          return n + '@s.whatsapp.net';
        }
      }
    }
  } catch {}
  try {
    const cachedMetas = global._toxicGroupMetaCache ? [...global._toxicGroupMetaCache.values()].map(e => e.data) : [];
    const allGroups = cachedMetas.length > 0 ? cachedMetas : Object.values(await sock.groupFetchAllParticipating());
    for (const meta of allGroups || []) {
      for (const p of meta.participants || []) {
        const pLidNum = (p.lid || p.id || '').split('@')[0].split(':')[0].replace(/\D/g, '');
        if (pLidNum !== lidNum) continue;
        const pPhone = (p.phoneNumber || p.phone_number || p.pn || '').toString().replace(/\D/g, '');
        if (pPhone && pPhone.length >= 7) { cacheLidPhone(lidNum, pPhone); console.log(`[LID] Group scan (phoneNumber): ${rawLidJid} → ${pPhone}@s.whatsapp.net`); return pPhone + '@s.whatsapp.net'; }
        const pBase = p.id || p.jid || '';
        if (pBase && !pBase.endsWith('@lid') && pBase.includes('@')) {
          const n = pBase.split('@')[0].split(':')[0].replace(/\D/g, '');
          if (n && n.length >= 7) { cacheLidPhone(lidNum, n); console.log(`[LID] Group scan (id): ${rawLidJid} → ${n}@s.whatsapp.net`); return n + '@s.whatsapp.net'; }
        }
      }
    }
  } catch (e) { console.log(`[LID] Group scan error: ${e.message}`); }
  try {
    const phone = await resolvePhoneFromLidAsync(rawLidJid);
    if (phone && typeof phone === 'string') {
      const n = phone.replace(/\D/g, '');
      if (n && n !== lidNum) { console.log(`[LID] Async DB/signalRepo: ${rawLidJid} → ${n}@s.whatsapp.net`); return n + '@s.whatsapp.net'; }
    }
  } catch {}
  console.log(`[LID] All resolvers failed for ${rawLidJid} — will use LID directly`);
  return rawLidJid;
}

// ── Status auto-like/auto-view: shipped pipeline (lib/autolikestatus.cjs) ───
// The provided CommonJS script owns the whole status pipeline: CB:status
// stanzas and messages.upsert batches feed it, and it gates on the mapped
// settings below. Node's CJS resolver does not try .cjs for the script's
// extension-less require('./authorization'), so register the handler once
// at boot — the script itself stays byte-for-byte untouched.
const require = createRequire(import.meta.url);
if (!require.extensions['.cjs']) require.extensions['.cjs'] = require.extensions['.js'];
const { createStatusReactor, createStatusViewer, attachStatusStanzaListener, describeStatusError } = require('./lib/autolikestatus.cjs');

// Completed-action state for the status pipeline, module-level so both
// survive reconnects: an already-liked/viewed status is never repeated on
// redelivery. These MUST stay two separate Maps: the reactor records every
// status id it processes (even with autolike off), and the viewer skips any
// id already in its state. A shared Map would make the viewer silently drop
// everything the reactor saw, so auto view would only ever run when auto
// like also ran.
const statusLikeState = new Map();
const statusViewState = new Map();

// Map ADEZ XMD settings to the keys the shipped script reads. Existing
// setting keys and the .autolike/.autoview commands are untouched; values
// are read fresh on every call. statusLikeEmojis '' makes the script use
// its own default emoji.
const getStatusPipelineSettings = () => {
  const s = getCachedSettingsSync() || {};
  const emoji = s.autolikeemoji;
  return {
    autoLikeStatus: s.autolike === true || s.autolike === 'true' || s.autolike === 1,
    autoviewStatus: s.autoview === true || s.autoview === 'true' || s.autoview === 1,
    statusLikeEmojis: typeof emoji === 'string' && emoji && emoji !== 'random' ? emoji : '',
  };
};

const onStatusPipelineError = (error, stage) => {
  console.log(`[STATUS] ${stage} error: ${describeStatusError(error)}`);
};

const onStatusDiagnostic = (stage, result, info) => {
  if (!process.env.DEBUG_STATUS) return;
  const extra = info ? ` received=${info.received} eligible=${info.eligible} queued=${info.queued}` : '';
  console.log(`[STATUS] ${stage}: ${result}${extra}`);
};

async function handleAutoViewStatus(sock, m) {
  if (!sock?.sessionConfig?.autoViewStatus) {
    return;
  }
  if (!m?.key) return;
  if (m.key.remoteJid !== 'status@broadcast') return;
  if (m.key.fromMe) return;
  const rawParticipant = m.key.remoteJidAlt || m.key.participant || '';
  let participantJid = rawParticipant;
  if (rawParticipant && rawParticipant.endsWith('@lid')) {
    const lidNum = rawParticipant.split('@')[0].split(':')[0];
    const cached = lidPhoneCache?.get(lidNum);
    if (cached) {
      const n = String(cached).replace(/\D/g, '');
      if (n && n !== lidNum) participantJid = n + '@s.whatsapp.net';
    }
  }
  const key = rawParticipant ? { ...m.key, participant: participantJid } : m.key;
  sock.readMessages([key]).catch((e) => console.error('[STATUS] view (messages.update) failed:', e?.message || e));
  if (participantJid === rawParticipant && rawParticipant && rawParticipant.endsWith('@lid')) {
    resolveLidForStatus(sock, rawParticipant).then(resolved => {
      if (resolved && resolved !== rawParticipant) {
        sock.readMessages([{ ...m.key, participant: resolved }]).catch((e) => console.error('[STATUS] resolved view failed:', e?.message || e));
      }
    }).catch((e) => console.error('[STATUS] lid resolve (messages.update) failed:', e?.message || e));
  }
}

let cleanupInterval = null;
let autobioInterval = null;
let storeWriteInterval = null;
let memoryCheckInterval = null;
let processedCallsInterval = null;
let watchdogInterval = null;
if (global._toxicLastActivity === undefined) global._toxicLastActivity = Date.now();

let reconnectAttempts = 0;
const maxReconnectAttempts = 15;
const baseReconnectDelay = 2000;
let followed = false;

if (global._toxicCurrentClient === undefined) global._toxicCurrentClient = null;
if (global._toxicIsStarting === undefined) global._toxicIsStarting = false;
if (global._toxicReconnectTimer === undefined) global._toxicReconnectTimer = null;
if (global._toxicShuttingDown === undefined) global._toxicShuttingDown = false;

// Bounds pairing-code requests so an unregistered deployment (missing or
// rejected SESSION with PAIRING_NUMBER/OWNER_NUMBER set) cannot push an
// "Enter code to link new device" notification to the target phone on every
// reconnect iteration. Cooldown + hard cap, persisted across respawns.
// See lib/pairingGuard.js for the policy and log privacy rules.
global.__pairingGuard = createPairingGuard({ stateFile: path.join(sessionName, 'pairing-guard.json') });

async function startToxic() {
  if (global._toxicIsStarting) return;
  global._toxicIsStarting = true;

  try {
    if (!fs.existsSync(sessionName)) fs.mkdirSync(sessionName, { recursive: true });

    await commandsReady;
    await authenticationn();
    await restoreFromGist().catch(e => console.log('❌ [DB RESTORE]:', e.message));

    if (global._toxicReconnectTimer) {
      clearTimeout(global._toxicReconnectTimer);
      global._toxicReconnectTimer = null;
    }

    if (cleanupInterval) clearInterval(cleanupInterval);
    if (memoryCheckInterval) clearInterval(memoryCheckInterval);
    if (autobioInterval) clearInterval(autobioInterval);
    if (storeWriteInterval) clearInterval(storeWriteInterval);
    if (processedCallsInterval) clearInterval(processedCallsInterval);
    if (watchdogInterval) clearInterval(watchdogInterval);

    cleanupInterval = setInterval(cleanupSessionFiles, 24 * 60 * 60 * 1000);
    cleanupSessionFiles();

    memoryCheckInterval = setInterval(() => {
      try {
        const usedMB = Math.round(process.memoryUsage().rss / 1024 / 1024);
        if (usedMB > 450) { console.log(`⚠️ High memory: ${usedMB}MB`); if (global.gc) global.gc(); }
      } catch (e) {}
    }, 5 * 60 * 1000);

    watchdogInterval = setInterval(async () => {
      try {
        const cl = global._toxicCurrentClient;
        if (!cl || global._toxicShuttingDown || global._toxicIsStarting) return;
        const silentMs = Date.now() - global._toxicLastActivity;
        if (silentMs < 5 * 60 * 1000) return;
        if (!cl.ws || !cl.ws.isOpen) {
          console.log('⚠️ [WATCHDOG] WebSocket not open — reconnecting...');
          global._toxicCurrentClient = null;
          try { cl.ev.removeAllListeners(); } catch {}
          try { cl.ws?.close(); } catch {}
          if (!global._toxicReconnectTimer) {
            global._toxicReconnectTimer = setTimeout(() => { global._toxicReconnectTimer = null; startToxic(); }, 3000);
          }
        } else {
          try {
            await cl.query({ tag: 'iq', attrs: { to: 's.whatsapp.net', xmlns: 'passive', type: 'set' }, content: [{ tag: 'active', attrs: {} }] });
          } catch(e) {
            console.log('⚠️ [WATCHDOG] Ping failed — forcing reconnect...');
            global._toxicCurrentClient = null;
            try { cl.ev.removeAllListeners(); } catch {}
            try { cl.ws?.close(); } catch {}
            if (!global._toxicReconnectTimer) {
              global._toxicReconnectTimer = setTimeout(() => { global._toxicReconnectTimer = null; startToxic(); }, 3000);
            }
          }
          global._toxicLastActivity = Date.now();
        }
      } catch {}
    }, 30 * 1000);

    if (global._toxicCurrentClient) {
      try {
        global._toxicShuttingDown = true;
        global._toxicCurrentClient.ev.removeAllListeners();
        global._toxicCurrentClient.ws.removeAllListeners();
        try { global._toxicCurrentClient.__statusAutoCleanup?.(); } catch {}
        try { global._toxicCurrentClient.end(new Error("Restarting client")); } catch (e) {}
        try { global._toxicCurrentClient.ws.close(); } catch (e) {}
      } catch (e) {} finally {
        global._toxicCurrentClient = null;
        global._toxicShuttingDown = false;
      }
    }

    let settingss = await getCachedSettings();
    if (!settingss) {
      console.log('❌ ADEZ XMD FAILED TO CONNECT - Settings not found');
      global._toxicIsStarting = false;
      return;
    }

    const { autobio } = settingss;
    let version;
    try {
        const _vController = new AbortController();
        const _vTimer = setTimeout(() => _vController.abort(), 8000);
        let _vResp;
        try {
            _vResp = await fetch('https://raw.githubusercontent.com/WhiskeySockets/Baileys/master/src/Defaults/baileys-version.json', { signal: _vController.signal });
        } finally {
            clearTimeout(_vTimer);
        }
        version = (await _vResp.json()).version;
        if (!Array.isArray(version) || version.length < 3) throw new Error('bad version');
    } catch (_ve) {
        version = [2, 3000, 1015901307];
        console.log('⚠️ [VERSION] Failed to fetch Baileys version, using fallback:', version.join('.'));
    }
    let { saveCreds, state } = await useSqliteAuthState(sessionName, { migrateFromFolder: sessionName });
    // SESSION rotation: authenticationn() re-seeds creds.json from the SESSION
    // env, but the SQLite store wins once it exists — migrateFromFolder only
    // runs on an empty store, so a rotated session would never take effect.
    // When the disk creds belong to a different linked device than the store,
    // rebuild the store from the folder once.
    try {
      const _credsPath = path.join(sessionName, 'creds.json');
      if (fs.existsSync(_credsPath) && !sameLinkedDevice(JSON.parse(fs.readFileSync(_credsPath, 'utf8')), state?.creds)) {
        console.log('🔄 SESSION changed — rebuilding the local auth store from the new session…');
        fs.rmSync(path.join(sessionName, 'auth.db'), { force: true });
        ({ saveCreds, state } = await useSqliteAuthState(sessionName, { migrateFromFolder: sessionName }));
      }
    } catch (e) { console.log('⚠️ [AUTH] store reconciliation skipped:', e?.message || e); }
    try { console.log('🔐 Session state: ' + (state?.creds?.registered ? 'registered session available ✅' : 'no registered session yet (new setup, or the SESSION value was rejected — see session loader messages above)')); } catch {}

    if (state && state.creds) {
      if (!state.creds.myAppStateKeyId) {
        state.creds.myAppStateKeyId = 'AAAAAIDq';
        try { await saveCreds(); } catch (_) {}
      }
    }

    const client = toxicConnect({
      printQRInTerminal: false,
      syncFullHistory: false,
      markOnlineOnConnect: false,
      connectTimeoutMs: 60000,
      defaultQueryTimeoutMs: 60000,
      keepAliveIntervalMs: 25000,
      generateHighQualityLinkPreview: true,
      emitOwnEvents: true,
      fireInitQueries: true,
      retryRequestDelayMs: 250,
      maxMsgRetryCount: 5,
      enableAutoSessionRecreation: true,
      getMessage: async (key) => {
        const msg = store.loadMessage(key.remoteJid, key.id);
        return msg?.message || undefined;
      },
      transactionOpts: { maxCommitRetries: 3, delayBetweenTriesMs: 500 },
      patchMessageBeforeSending: (message) => {
        try {
          if (!message || typeof message !== 'object') return message;
          const hasLegacyInteractive = !!message.buttonsMessage || !!message.templateMessage || !!message.listMessage;
          if (!hasLegacyInteractive) return message;
          if (message.viewOnceMessage || message.ephemeralMessage) return message;
          return { viewOnceMessage: { message: { messageContextInfo: { deviceListMetadataVersion: 2, deviceListMetadata: {} }, ...message } } };
        } catch (error) { return message; }
      },
      version,
      browser: ['ADEZ XMD', 'Safari', '1.0.0'],
      logger: pino({ level: 'silent' }),
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, pino().child({ level: "silent", stream: 'store' }))
      }
    });

    global._toxicCurrentClient = client;
    global.currentSock = client;
    currentSock = client;

    {
      const _ur = await import('./lib/usernameResolver.js');
      client.getUsername = (id) => _ur.getUsername(client, id);
      client.getUsernames = (ids) => _ur.getUsernames(client, ids);
      client.resolveUsername = (username, opts) => _ur.resolveUsernameToJid(client, username, opts || {});
      client.resolveTarget = (ctx, opts) => _ur.resolveTarget(client, ctx || {}, opts || {});
      client.primeUsernames = (source, opts) => _ur.primeGroupUsernames(client, source, opts || {});
      globalThis.getUsername = client.getUsername;
      globalThis.getCachedUsername = _ur.getCachedUsername;
      globalThis.cacheUsername = _ur.cacheUsername;
      globalThis.resolveUsernameToJid = client.resolveUsername;
      globalThis.resolveUserTarget = client.resolveTarget;
    }

    client.storez = {};
    client.ws?.on('CB:message', (n) => {
      try {
        const sanitize = (obj) => JSON.parse(JSON.stringify(obj, (k, v) => {
          if (v?.type === 'Buffer' && Array.isArray(v.data)) return '[bytes]';
          if (Buffer.isBuffer(v)) return '[bytes]';
          return v;
        }));
        const attrs = n?.attrs || {};
        if (!attrs.id) return;
        client.storez[attrs.id] = { attrs, node: sanitize(n?.content) };
        const ids = Object.keys(client.storez);
        if (ids.length > 300) delete client.storez[ids[0]];
      } catch {}
    });

    client.sendJson = (jid, content, options = {}) => {
      const waMsg = generateWAMessageFromContent(jid, content, { userJid: client.user?.id, quoted: options.quoted });
      return client.relayMessage(jid, waMsg.message, { messageId: waMsg.key.id });
    };

    if (client.signalRepository?.lidMapping?.on) {
      client.signalRepository.lidMapping.on('update', (updates) => {
        for (const update of updates) {
          if (update.lid && update.pn) {
            const lidNum = update.lid.split('@')[0].split(':')[0];
            const phoneNum = update.pn.split('@')[0].split(':')[0].replace(/[^\d]/g, '');
            cacheLidPhone(lidNum, phoneNum);
          }
        }
      });
    }

    client.ev.on('lid-mapping.update', (map) => {
      for (const [lid, phoneNumber] of Object.entries(map)) {
        const lidClean = lid.split('@')[0].split(':')[0];
        const phoneClean = String(phoneNumber).split('@')[0].split(':')[0].replace(/[^\d]/g, '');
        cacheLidPhone(lidClean, phoneClean);
      }
    });

    // Pairing is only needed when NO usable session exists anywhere: neither a
    // registered session in the SQLite auth store (paired earlier, e.g. via
    // pairing code — creds.json is never written in that flow) nor a creds.json
    // seeded from the SESSION env. Checking only the file made every restart
    // after a successful pairing look like a fresh setup and re-request device
    // linking.
    if (!state?.creds?.registered && !fs.existsSync(path.join(sessionName, 'creds.json'))) {
      const _envSession = (process.env.SESSION || '').trim();
      console.log(!_envSession
        ? '📱 No SESSION configured — set the SESSION environment variable in your hosting panel (the session ID from the pairing site) and restart, or set PAIRING_NUMBER to request a pairing code.'
        : '📱 SESSION is set but no valid session was written to disk — the session ID was rejected (see the session loader messages above). Set a valid SESSION or PAIRING_NUMBER to request a pairing code.');
      // Pair the deployer's own number, never the developer's: DEV_NUMBER
      // stays hardcoded for owner features, but a pairing request is only
      // made for the host's own env number (PAIRING_NUMBER, or OWNER_NUMBER
      // as fallback). Hosts that set neither get no request at all, so
      // deployments without a SESSION stop prompting the developer's phone.
      const _pairNumber = String(process.env.PAIRING_NUMBER || process.env.OWNER_NUMBER || '').replace(/\D/g, '');
      if (_pairNumber.length < 8) {
        console.log('📵 No pairing request was sent — add your SESSION from the pairing site, or set PAIRING_NUMBER=<your number with country code, digits only> in your hosting panel.');
      } else if (!global.__pairingGuard.canRequest('startToxic boot (no registered session)')) {
        // Suppressed by the guard: the honest reason is already logged and
        // the phone will not receive another device-link push from this loop.
        // A valid SESSION (or clearing the guard state) restarts pairing.
      } else {
        setTimeout(async () => {
          try {
            const code = await client.requestPairingCode(_pairNumber);
            // Count only ACCEPTED requests: a resolution means WhatsApp sent
            // the device-link notification (counting policy in the guard).
            global.__pairingGuard.markRequested('startToxic boot (no registered session)', _pairNumber);
            console.log('🔐 PAIRING CODE:', code);
          } catch (err) {
            console.log('❌ Pairing code error:', err.message);
          }
        }, 3000);
      }
    }

    if (client?.ev && typeof client.ev.buffer === 'function') {
        client.ev.buffer = () => {};
    }

    client.sessionConfig = { autoViewStatus: settingss?.autoview === true || settingss?.autoview === 'true' || settingss?.autoview === 1 };

    // Status auto-like/view pipeline: one reactor + one viewer per socket.
    // startToxic() re-runs on every reconnect after tearing down the previous
    // socket (ws.removeAllListeners), so the CB:status listener never stacks.
    const statusReactor = createStatusReactor(client, {
      getSettings: getStatusPipelineSettings,
      state: statusLikeState,
      onError: onStatusPipelineError,
      onDiagnostic: onStatusDiagnostic,
    });
    const statusViewer = createStatusViewer(client, {
      getSettings: getStatusPipelineSettings,
      state: statusViewState,
      onError: onStatusPipelineError,
      onDiagnostic: onStatusDiagnostic,
      // Pace read receipts like reactions (the viewer's own default is 0):
      // after a reconnect catch-up the queue would otherwise fire readMessages
      // for the whole backlog in an unbounded burst.
      minInterval: 2000,
    });
    const detachStatusStanza = attachStatusStanzaListener(client, [statusReactor, statusViewer]);
    client.__statusAutoCleanup = () => {
      try { detachStatusStanza(); } catch {}
      try { statusReactor.stop(); } catch {}
      try { statusViewer.stop(); } catch {}
    };

    store.bind(client.ev);
    try { crmstore.bind(client); } catch (e) { console.log("CRMStore bind:", e.message); }

    {
      const _origChatModify = typeof client.chatModify === 'function' ? client.chatModify.bind(client) : null;
      if (_origChatModify) {
        client.chatModify = async function (mod, jid) {
          const maxAttempts = 3;
          let lastErr = null;
          for (let i = 0; i < maxAttempts; i++) {
            try {
              return await _origChatModify(mod, jid);
            } catch (err) {
              lastErr = err;
              const msg = String(err?.message || err || '');
              if (msg.includes('myAppStateKey') || msg.includes('app-state-sync-key') || err?.output?.statusCode === 404) {
                if (i < maxAttempts - 1) {
                  try {
                    if (client.authState?.creds && !client.authState.creds.myAppStateKeyId) {
                      client.authState.creds.myAppStateKeyId = 'AAAAAIDq';
                    }
                    if (typeof client.resyncAppState === 'function') {
                      await client.resyncAppState(ALL_WA_PATCH_NAMES, true).catch(() => {});
                    }
                  } catch {}
                  await new Promise(r => setTimeout(r, 800 * (i + 1)));
                  continue;
                }
                const e = new Error('App state not ready yet — wait a few seconds after connect and try again');
                e.output = { statusCode: 404 };
                throw e;
              }
              throw err;
            }
          }
          throw lastErr;
        };
      }
      client._appStateReady = false;
      const _markReady = () => { client._appStateReady = true; };
      setTimeout(_markReady, 4000);
      try {
        client.ev.on('creds.update', () => {
          if (client.authState?.creds?.myAppStateKeyId) _markReady();
        });
      } catch {}
      setTimeout(async () => {
        try {
          _markReady();
        } catch {}
      }, 2500);
    }

    if (!client.pinMessage) {
      client.pinMessage = async (jid, messageKey, type) => {
        const pinType = type === undefined ? 1 : type;
        const durations = { 1: '604800', 2: '86400', 3: '2592000' };
        const isPinning = pinType !== 0;
        const duration = durations[pinType] || '604800';
        const tag = isPinning ? 'add' : 'remove';
        const msgId = (typeof messageKey === 'string') ? messageKey : (messageKey.id || '');
        const itemAttrs = { id: msgId };
        if (isPinning) {
          let rawSender = (typeof messageKey === 'object') ? (messageKey.participant || (messageKey.fromMe ? (client.user?.id || jid) : messageKey.remoteJid)) : jid;
          if (rawSender && rawSender.endsWith('@lid')) rawSender = resolveLidToJid(rawSender) || rawSender;
          itemAttrs.sender = jidNormalizedUser(rawSender || jid);
          itemAttrs.type = duration;
        }
        await client.query({ tag: 'iq', attrs: { to: jid, xmlns: 'w:g:2', type: 'set' }, content: [{ tag: 'pin', attrs: { v: '2' }, content: [{ tag, attrs: itemAttrs }] }] });
      };
    }
    if (!client.clearChatMessages) client.clearChatMessages = async (jid, lastMsg) => {
        const lastMessages = lastMsg?.key?.id && lastMsg?.messageTimestamp ? [{ key: { ...lastMsg.key }, messageTimestamp: lastMsg.messageTimestamp }] : [];
        if (typeof client.clearChat === 'function') return client.clearChat(jid, lastMessages);
        return client.chatModify({ clear: true, lastMessages }, jid);
    };
    if (!client.updateCallPrivacy) {
      client.updateCallPrivacy = async (value) => {
        await client.query({ tag: 'iq', attrs: { xmlns: 'privacy', to: S_WHATSAPP_NET, type: 'set' }, content: [{ tag: 'privacy', attrs: {}, content: [{ tag: 'category', attrs: { name: 'calladd', value } }] }] });
      };
    }
    if (!client.updateMessagesPrivacy) {
      client.updateMessagesPrivacy = async (value) => {
        await client.query({ tag: 'iq', attrs: { xmlns: 'privacy', to: S_WHATSAPP_NET, type: 'set' }, content: [{ tag: 'privacy', attrs: {}, content: [{ tag: 'category', attrs: { name: 'messages', value } }] }] });
      };
    }
    if (!client.updateDisableLinkPreviewsPrivacy) client.updateDisableLinkPreviewsPrivacy = (isPreviewsDisabled) => client.chatModify({ disableLinkPreviews: { isPreviewsDisabled } }, '');
    if (!client.addOrEditContact) client.addOrEditContact = (jid, contact) => client.chatModify({ contact }, jid);
    if (!client.removeContact) client.removeContact = (jid) => client.chatModify({ contact: null }, jid);
    if (!client.addLabel) client.addLabel = (jid, labels) => client.chatModify({ addLabel: { ...labels } }, jid);

    client.ev.on("creds.update", saveCreds);

    storeWriteInterval = setInterval(() => { try { store.writeToFile("store.json"); } catch (e) {} }, 300000);

    if (autobio) {
      autobioInterval = setInterval(() => {
        try {
          const date = new Date();
          client.updateProfileStatus(`${botname} 𝐢𝐬 𝐚𝐜𝐭𝐢𝐯𝐞 𝟐𝟒/𝟕

${date.toLocaleString('en-US', { timeZone: 'Africa/Nairobi' })} 𝐈𝐭'𝐬 𝐚 ${date.toLocaleString('en-US', { weekday: 'long', timeZone: 'Africa/Nairobi' })}.`);
        } catch (e) {}
      }, 10 * 60 * 1000);
    }

    const anticall = createAnticall({
      getSettings: () => getCachedSettings(),
      getSudo: () => getSudoUsers(),
      getBanned: () => getBannedUsers(),
      ban: (num) => banUser(num),
      isOwner: (jid) => isDevNumber(jid),
      normalizeNumber,
      resolveJid: resolveLidToJid,
      reject: (callId, callFrom) => client.rejectCall(callId, callFrom),
      send: (jid, content) => client.sendMessage(jid, content)
    });
    processedCallsInterval = setInterval(() => anticall.cleanup(), 10 * 60 * 1000);

    const autocall = createAutocall({
      getSettings: () => getCachedSettings(),
      send: (jid, content) => client.sendMessage(jid, content),
      normalizeNumber,
      resolveJid: resolveLidToJid
    });
    autocall.initVoip(client).catch(() => {});

    client.ws.on('CB:call', (json) => {
      anticall.onCallStanza(json).catch((e) => console.log('❌ [ANTICALL]:', e?.message || e));
      autocall.onCallStanza(json).catch((e) => console.log('❌ [AUTOCALL]:', e?.message || e));
    });

    if (!client._stealthPatched) {
      client._stealthPatched = true;
      const _origSend = client.sendMessage.bind(client);
      client.sendMessage = async function (jid, content, options) {
        // Central status emoji: ✅ success / ❌ error-restricted on every
        // text/caption response (not reactions, deletes, edits, polls,
        // status or channel posts).
        try {
          if (content && jid !== 'status@broadcast' && !String(jid).endsWith('@newsletter')
              && !content.react && !content.delete && !content.edit && !content.poll) {
            if (typeof content.text === 'string' && content.text.trim()) {
              content = { ...content, text: withStatus(content.text) };
            } else if (typeof content.caption === 'string' && content.caption.trim()) {
              // Media captions are play/download titles: no ✅ prefix
              // (❌ still applies to error captions).
              content = { ...content, caption: withStatus(content.caption, 'media-caption') };
            }
          }
        } catch {}
        try { if (content && Buffer.isBuffer(content.sticker)) content = { ...content, sticker: stampSticker(content.sticker) }; } catch {}
        // Record BEFORE sending so the fromMe echo can never race us, then
        // again with the message id. Echoes are skipped in messages.upsert.
        recordOwnSent(jid, content);
        const result = await _origSend(jid, content, options);
        recordOwnSent(jid, content, result?.key);
        try {
          const st = getCachedSettingsSync() || {};
          const on = st.stealth === true || st.stealth === 'true' || st.stealth === 1;
          if (on && result?.key && !content?.delete) {
            setTimeout(() => {
              _origSend(jid, { delete: result.key }).catch(() => {});
            }, 3000);
          }
        } catch {}
        return result;
      };
    }
    client.ev.on("messages.upsert", async ({ messages, type }) => {
          global._toxicLastActivity = Date.now();
          if (!messages || !messages.length) return;
          // Feed the whole batch to the status auto-like/view pipeline once;
          // it filters status@broadcast messages itself and dedupes per id.
          statusReactor.handleUpsert({ messages });
          statusViewer.handleUpsert({ messages });
          for (const mek of messages) {
        try {
          if (!mek || !mek.key) continue;

          if (!mek.message && mek.key.remoteJid !== 'status@broadcast' && !mek.key.remoteJid?.endsWith('@newsletter')) {
            const _gjid = mek.key.remoteJidAlt || mek.key.remoteJid || '';
            if (_gjid.endsWith('@g.us') && !mek.key.fromMe) {
                const _pjid = mek.key.participantAlt || mek.key.participant || '';
                if (_pjid) {
                    antibot(client, { chat: _gjid, id: mek.key.id || '', key: mek.key, sender: _pjid, body: '', text: '' }).catch(() => {});
                }
            }
            continue;
          }

          if (mek.key.remoteJid === 'status@broadcast' || mek.key.remoteJidAlt === 'status@broadcast') {
            // Statuses are handled by the status reactor/viewer (batch feed
            // above); skip command processing for own and others' statuses.
            continue;
          }

          let remoteJid;
          if (mek.key.remoteJidAlt) {
            remoteJid = mek.key.remoteJidAlt;
          } else if (mek.key.remoteJid && mek.key.remoteJid.endsWith('@lid')) {
            const lidNum = mek.key.remoteJid.split('@')[0].split(':')[0];
            const mapped = lidPhoneCache.get(lidNum);
            if (mapped) {
              remoteJid = mapped + '@s.whatsapp.net';
            } else {
              if (client.signalRepository?.lidMapping?.getPNForLID) {
                Promise.resolve(client.signalRepository.lidMapping.getPNForLID(mek.key.remoteJid)).then(pn => {
                  if (pn) {
                    const phone = String(pn).split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
                    if (phone.length >= 7) cacheLidPhone(lidNum, phone);
                  }
                }).catch(() => {});
              }
              remoteJid = resolveLidToJid(mek.key.remoteJid);
            }
          } else {
            remoteJid = resolveLidToJid(mek.key.remoteJid);
          }

          if (type !== 'notify' && !mek.key.fromMe && remoteJid !== 'status@broadcast' && !remoteJid?.endsWith('@newsletter')) continue;
          if (!global._toxicSeenIds) global._toxicSeenIds = new Map();
          const _msgId = mek?.key?.id;
          const _dedupKey = remoteJid?.endsWith('@newsletter') ? `nl_${remoteJid}_${_msgId}` : _msgId;
          const _hasContent = mek.message ? Object.keys(mek.message).some(k => k !== 'senderKeyDistributionMessage' && k !== 'messageContextInfo') : false;
          if (_dedupKey) {
            const _seenContent = global._toxicSeenIds.get(_dedupKey);
            if (_seenContent !== undefined && (_seenContent || !_hasContent)) {
              continue;
            }
            global._toxicSeenIds.set(_dedupKey, _hasContent);
            if (global._toxicSeenIds.size > 500) { const _old = global._toxicSeenIds.keys().next().value; global._toxicSeenIds.delete(_old); }
          }
          // Ignore the bot's OWN outgoing messages echoed back as fromMe
          // (root of the .upt reply loop). Owner-typed fromMe commands are
          // not in the registry and still run.
          if (mek.key.fromMe) {
            const _ownText = mek.message?.conversation || mek.message?.extendedTextMessage?.text
              || mek.message?.imageMessage?.caption || mek.message?.videoMessage?.caption || '';
            if (isOwnSent({ jid: remoteJid, id: mek.key.id, text: _ownText })) continue;
          }
          const settings = getCachedSettingsSync();
          const { autolike, autoview, presence, autolikeemoji } = settings;
          if (remoteJid === "status@broadcast") {
            // own status — auto view/like only apply to other people's statuses
            continue;
          }
          if (remoteJid === CHANNEL_JID) {
            // .upt updates: forward marked channel posts to this owner once
            handleUptChannelMessage(client, mek).catch((e) => console.log('❌ [UPT]:', e?.message || e));
            (async () => {
              try {
                const messageId = mek.key?.server_id || mek.newsletterServerId || mek.key.id;
                const age = Date.now() / 1000 - Number(mek.messageTimestamp || 0);
                const reactKey = `${remoteJid}:${messageId}`;
                if (!messageId || !client?.user?.id || age > 300 || _channelReacted.has(reactKey)) {
                  return;
                }
                _channelReacted.add(reactKey);
                const emoji = CHANNEL_EMOJIS[Math.floor(Math.random() * CHANNEL_EMOJIS.length)];
                const delay = 3000 + Math.floor(Math.random() * 5000);
                await new Promise(r => setTimeout(r, delay));
                if (typeof client.newsletterReactMessage === 'function') {
                  await client.newsletterReactMessage(remoteJid, messageId.toString(), emoji);
                }
              } catch (e) {}
            })();
            continue;
          }
          if (!mek.message) continue;
          mek.message = Object.keys(mek.message)[0] === "ephemeralMessage" ? mek.message.ephemeralMessage.message : mek.message;
          if (!mek.message) continue;
          const isStealthOn = settings.stealth === 'true' || settings.stealth === true;
          if (!client.public && !mek.key.fromMe) continue;

          let sender = mek.key.participant || mek.key.remoteJid;
          if (mek.key.participantAlt) {
            sender = mek.key.participantAlt;
          } else if (mek.key.remoteJidAlt) {
            sender = mek.key.remoteJidAlt;
          }
          sender = resolveLidToJid(sender);

          if (!remoteJid.endsWith('@g.us') && remoteJid.includes('@lid')) {
            const numericPart = getCleanNumber(remoteJid);
            if (numericPart.length >= 10) {
              remoteJid = numericPart + '@s.whatsapp.net';
            }
          }

          if (mek.message?.interactiveResponseMessage) {
            try {
              const nfr = mek.message.interactiveResponseMessage.nativeFlowResponseMessage;
              if (nfr?.paramsJson) {
                const parsed = typeof nfr.paramsJson === 'string' ? JSON.parse(nfr.paramsJson) : nfr.paramsJson;
                const selectedCmd = parsed?.id;
                if (selectedCmd) {
                  const effectivePrefix = settings?.prefix || '.';
                  const command = selectedCmd.startsWith(effectivePrefix) ? selectedCmd.slice(effectivePrefix.length).toLowerCase() : selectedCmd.toLowerCase();
                  const effectiveSender = mek.key.fromMe ? (client.user?.id || sender) : sender;
                  const cleanSender = effectiveSender && effectiveSender.includes(':') && !effectiveSender.endsWith('@lid') ? effectiveSender.split(':')[0] + '@' + effectiveSender.split('@')[1] : effectiveSender;
                  const nfM = { ...mek, body: selectedCmd, text: selectedCmd, command, prefix: effectivePrefix, sender: cleanSender, from: remoteJid, chat: remoteJid, isGroup: remoteJid.endsWith('@g.us') };
                  toxic(client, nfM, { type: "notify" }, store).catch(e => console.log('❌ [ADEZ XMD INTERACTIVE]:', e.message));
                  continue;
                }
              }
            } catch {}
          }

          if (mek.message?.listResponseMessage) {
            const selectedCmd = mek.message.listResponseMessage.singleSelectReply?.selectedRowId;
            if (selectedCmd) {
              const effectivePrefix = settings?.prefix || '.';
              const command = selectedCmd.startsWith(effectivePrefix) ? selectedCmd.slice(effectivePrefix.length).toLowerCase() : selectedCmd.toLowerCase();
              const effectiveSenderL = mek.key.fromMe ? (client.user?.id || sender) : sender;
              const cleanSender = effectiveSenderL && effectiveSenderL.includes(':') && !effectiveSenderL.endsWith('@lid') ? effectiveSenderL.split(':')[0] + '@' + effectiveSenderL.split('@')[1] : effectiveSenderL;
              const listM = { ...mek, body: selectedCmd, text: selectedCmd, command, prefix: effectivePrefix, sender: cleanSender, from: remoteJid, chat: remoteJid, isGroup: remoteJid.endsWith('@g.us') };
              toxic(client, listM, { type: "notify" }, store).catch(e => console.log('❌ [ADEZ XMD LIST]:', e.message));
              setImmediate(() => {
                  if (settings?.autoread === true || settings?.autoread === 'true' || settings?.autoread === 1) { client.readMessages([mek.key]).catch(() => {}); }
                  if (remoteJid.endsWith('@s.whatsapp.net') && presence && presence !== 'off') {
                    try {
                      if (presence === 'online') client.sendPresenceUpdate('available', remoteJid).catch(() => {});
                      else if (presence === 'typing') client.sendPresenceUpdate('composing', remoteJid).catch(() => {});
                      else if (presence === 'recording') client.sendPresenceUpdate('recording', remoteJid).catch(() => {});
                    } catch {}
                  }
                });
              continue;
            }
          }
          const m = smsg(client, mek, store, remoteJid);
          if (sender && sender.includes(':') && !sender.endsWith('@lid')) {
            sender = sender.split(':')[0] + '@' + sender.split('@')[1];
          }
          m.sender = sender;
          m.chat = remoteJid;
          if (remoteJid && remoteJid.endsWith('@g.us') && !mek.key.fromMe) {
            const _altJid = mek.key.participantAlt || mek.key.remoteJidAlt || '';
            const _resolvedSender = (_altJid && !_altJid.endsWith('@lid')) ? _altJid : sender;
            const _sPhone = _resolvedSender.split('@')[0].split(':')[0].replace(/\D/g, '');
            if (_sPhone && !_sPhone.includes('@')) {
              if (!global._toxicMsgCounts) global._toxicMsgCounts = {};
              if (!global._toxicMsgCountsToday) global._toxicMsgCountsToday = {};
              if (!global._toxicMsgCountsByGroup) global._toxicMsgCountsByGroup = {};
              global._toxicMsgCounts[_sPhone] = (global._toxicMsgCounts[_sPhone] || 0) + 1;
              global._toxicMsgCountsToday[_sPhone] = (global._toxicMsgCountsToday[_sPhone] || 0) + 1;
              const _gKey = remoteJid + ':' + _sPhone;
              global._toxicMsgCountsByGroup[_gKey] = (global._toxicMsgCountsByGroup[_gKey] || 0) + 1;
              const _isSticker = !!(mek.message?.stickerMessage || mek.message?.ephemeralMessage?.message?.stickerMessage || mek.message?.viewOnceMessage?.message?.stickerMessage);
              if (_isSticker) {
                if (!global._toxicStickerCounts) global._toxicStickerCounts = {};
                if (!global._toxicStickerCountsByGroup) global._toxicStickerCountsByGroup = {};
                global._toxicStickerCounts[_sPhone] = (global._toxicStickerCounts[_sPhone] || 0) + 1;
                global._toxicStickerCountsByGroup[_gKey] = (global._toxicStickerCountsByGroup[_gKey] || 0) + 1;
              }
              const _pn = mek.pushName || '';
              if (_pn) {
                if (!globalThis._toxicPushNames) globalThis._toxicPushNames = new Map();
                globalThis._toxicPushNames.set(_sPhone, _pn);
                if (globalThis._toxicPushNames.size > 4000) globalThis._toxicPushNames.delete(globalThis._toxicPushNames.keys().next().value);
                if (globalThis.lidPhoneCache && mek.key.participant && mek.key.participant.endsWith('@lid')) {
                  const _lidNum = mek.key.participant.split('@')[0].split(':')[0];
                  if (_lidNum && !globalThis.lidPhoneCache.has(_lidNum)) {
                    globalThis.lidPhoneCache.set(_lidNum, _sPhone);
                  }
                }
              }
            }
          }
          try {
            const _pollContent = mek.message?.pollCreationMessageV3 || mek.message?.pollCreationMessage;
            if (_pollContent) {
              const _sec = mek.message?.messageContextInfo?.messageSecret || mek.messageContextInfo?.messageSecret || m.message?.messageContextInfo?.messageSecret || m.messageContextInfo?.messageSecret || null;
              const _creator = mek.key.participant || mek.key.remoteJid || remoteJid;
              const _key = mek.key || {};
              const _opts = (_pollContent.options || []).map(o => o.optionName).filter(Boolean);
              if (_sec) rememberPoll(remoteJid, mek.key.id, _sec, _creator, { participantAlt: _key.participantAlt || '', remoteJidAlt: _key.remoteJidAlt || '', addressingMode: _key.addressingMode || '', options: _opts });
            }
          } catch {}
          toxic(client, m, { type: "notify" }, store).catch(e => console.log('❌ [ADEZ XMD ASYNC]:', e.message));
          setImmediate(() => {
              if (settings?.autoread === true || settings?.autoread === 'true' || settings?.autoread === 1) { client.readMessages([mek.key]).catch(() => {}); }
              if (remoteJid.endsWith('@s.whatsapp.net') && presence && presence !== 'off') {
                try {
                  if (presence === 'online') client.sendPresenceUpdate('available', remoteJid).catch(() => {});
                  else if (presence === 'typing') client.sendPresenceUpdate('composing', remoteJid).catch(() => {});
                  else if (presence === 'recording') client.sendPresenceUpdate('recording', remoteJid).catch(() => {});
                } catch {}
              }
            });
        } catch (syncErr) { console.log('❌ [UPSERT SYNC]:', syncErr?.message || String(syncErr)); }
          }
      });

    client.ev.on("messages.update", (updates) => {
      Promise.all(updates.map(async (update) => {
        try {
          // Status view receipts are handled by the status viewer pipeline;
          // the old per-receipt auto-view path was removed with it.
        } catch (e) {}
      })).catch(() => {});
    });

    client.decodeJid = (jid) => {
      if (!jid) return jid;
      if (/:\d+@/gi.test(jid)) {
        let decode = jidDecode(jid) || {};
        return (decode.user && decode.server && decode.user + "@" + decode.server) || jid;
      } else return jid;
    };

    client.getName = (jid, withoutContact = false) => {
      const id = client.decodeJid(jid);
      withoutContact = client.withoutContact || withoutContact;
      let v;
      if (id.endsWith("@g.us")) {
        return new Promise(async (resolve) => {
          v = store.contacts[id] || {};
          if (!(v.name || v.subject)) v = await client.groupMetadata(id);
          resolve(v.name || v.subject || PhoneNumber("+" + id.replace("@s.whatsapp.net", "")).getNumber("international"));
        });
      } else {
        v = id === "0@s.whatsapp.net" ? { id, name: "WhatsApp" } : id === client.decodeJid(client.user.id) ? client.user : store.contacts[id] || {};
      }
      return (withoutContact ? "" : v.name) || v.subject || v.verifiedName || PhoneNumber("+" + jid.replace("@s.whatsapp.net", "")).getNumber("international");
    };

    client.public = true;
    try { Object.defineProperty(client, 'public', { get: () => true, set: () => {}, configurable: true }); } catch { client.public = true; } // always process commands including fromMe
    client.serializeM = (m) => smsg(client, m, store);

    client.ev.on("group-participants.update", async (m) => {
      try { await groupEvents(client, m, null); } catch (error) {
        console.log('[EVENTS] groupEvents error:', error.message);
      }
    });

    client.ev.on("presence.update", ({ id, presences }) => {
      if (!global._toxicPresenceMap) global._toxicPresenceMap = new Map();
      for (const [jid, data] of Object.entries(presences || {})) {
        const _entry = { ...data, timestamp: Date.now() };
        global._toxicPresenceMap.set(jid, _entry);
        const _rawNum = jid.split('@')[0].split(':')[0].replace(/\D/g, '');
        if (_rawNum) {
          if (jid.endsWith('@lid')) {
            global._toxicPresenceMap.set(_rawNum + '@lid', _entry);
            const _phone = globalThis.lidPhoneCache?.get(_rawNum);
            if (_phone) {
              const _phoneStr = String(_phone).replace(/\D/g, '');
              global._toxicPresenceMap.set(_phoneStr + '@s.whatsapp.net', _entry);
              global._toxicPresenceMap.set(_phoneStr, _entry);
            }
          } else {
            global._toxicPresenceMap.set(_rawNum + '@s.whatsapp.net', _entry);
            global._toxicPresenceMap.set(_rawNum, _entry);
            const _lid = globalThis.phoneLidCache?.get(_rawNum);
            if (_lid) global._toxicPresenceMap.set(_lid + '@lid', _entry);
          }
        }
      }
    });

    client.ev.on("connection.update", async (update) => {
      const { connection, lastDisconnect } = update;
      const reason = lastDisconnect?.error ? new Boom(lastDisconnect.error).output.statusCode : null;

      if (connection !== "open") {
        if (global._toxicKeepalive) { clearInterval(global._toxicKeepalive); global._toxicKeepalive = null; }
        if (global._toxicDrainInterval) { clearInterval(global._toxicDrainInterval); global._toxicDrainInterval = null; }
        if (global._toxicDrainTimer) { clearTimeout(global._toxicDrainTimer); global._toxicDrainTimer = null; }
        if (global._toxicGhost) { clearInterval(global._toxicGhost); global._toxicGhost = null; }
      }

      if (connection === "close") {
        // Stop this socket's status auto-like/view pipeline and detach its
        // CB:status listener so a reconnect never stacks listeners.
        try { client.__statusAutoCleanup?.(); } catch {}
      }

      if (connection === "open") {
        initUptMonitor();
        global._toxicSessionTs = Math.floor(Date.now() / 1000);
        global._toxicSeenIds = new Map();
        global._toxicRealTime = false;
        reconnectAttempts = 0;
        global._toxic401Count = 0;
        global._toxicLastActivity = Date.now();
        if (!followed) {
          followed = true;
          for (const invite of CHANNEL_INVITES) {
            try {
              let jid = invite === CHANNEL_INVITE ? CHANNEL_JID : null;
              for (const attempt of [
                () => client.newsletterMetadata('invite', invite),
                () => client.newsletterMetadata(invite)
              ]) {
                try { const meta = await attempt(); jid = meta?.id || meta?.jid || jid; if (jid) break; } catch {}
              }
              if (jid) {
                if (invite === CHANNEL_INVITE) CHANNEL_JID = jid;
                await client.newsletterFollow(jid).catch(() => {});
                await client.subscribeNewsletterUpdates?.(jid).catch(() => {});
                console.log('📢 Auto-followed channel ' + invite + (invite === CHANNEL_INVITE ? ' ✅ auto-react on' : ' ✅'));
              } else {
                console.log('📢 Channel auto-follow: invite resolve not supported by this Baileys fork, skipping ' + invite);
              }
            } catch (e) { console.log('📢 Channel auto-follow skipped ' + invite + ':', e?.message); }
          }
        }
        console.log(chalk.green(`
━━━━━━━━━━━━━━━━━━━━(    `) + chalk.bold.cyan(`𝐀𝐃𝐄𝐙 𝐗𝐌𝐃`) + chalk.green(`    )───`));
        console.log(chalk.green(`> ───≫ `) + chalk.yellow(`🚀 Connected Successfully`) + chalk.green(`<<───`));
        console.log(chalk.green(`> `) + chalk.white(`\`々\` 𝐒𝐭𝐚𝐭𝐮𝐬 : `) + chalk.green(`Started Successfully ✓`));
        // print the LIVE access mode (fresh read), not the boot-time snapshot:
        // a .mode change after startup must not leave the banner showing a stale value
        let _bootMode = settingss?.mode || 'public';
        try { const _freshMode = await getCachedSettings(); if (_freshMode?.mode) _bootMode = _freshMode.mode; } catch {}
        console.log(chalk.green(`> `) + chalk.white(`\`々\` 𝐌𝐨𝐝𝐞 : `) + chalk.cyan(`${_bootMode}`));
        console.log(chalk.green(`━━━━━━━━━━━━━━━━━━━━
`));
        global._toxicConnectTime = Date.now();
        if (global._toxicDrainTimer) clearTimeout(global._toxicDrainTimer);
        if (global._toxicDrainInterval) clearInterval(global._toxicDrainInterval);
        const _drainBuf = () => { try { if (typeof client.ev.flush === 'function') client.ev.flush(true); } catch {} };
        global._toxicDrainTimer = setTimeout(_drainBuf, 500);
        if (global._toxicKeepalive) clearInterval(global._toxicKeepalive);
        global._toxicKeepalive = null;

        if (global._toxicGhost) clearInterval(global._toxicGhost);

        if (client.ws && typeof client.ws.on === 'function') {
          // Guard: 'open' reaching this block twice for the same client must
          // not stack duplicate ws listeners.
          if (!client._adezXmdLifecycleBound) {
          client._adezXmdLifecycleBound = true;
          client.ws.on('close', () => {
            console.log('🔌 [WS CLOSE] WebSocket closed');
            if (!global._toxicShuttingDown && !global._toxicReconnectTimer) {
              global._toxicReconnectTimer = setTimeout(() => { global._toxicReconnectTimer = null; startToxic(); }, 3000);
            }
          });
          client.ws.on('CB:ib', (node) => {
            const child = (node?.content || []).map(c => c?.tag).join(',');
          });
          }
        }

        setTimeout(async () => {
          try {
            await client.query({ tag: 'iq', attrs: { to: 's.whatsapp.net', xmlns: 'passive', type: 'set' }, content: [{ tag: 'active', attrs: {} }] });
          } catch (e) {}
        }, 500);

        let _initDone = false;
        setTimeout(() => { _initDone = true; }, 2000);

        setTimeout(async () => {
          try {
            const groups = await client.groupFetchAllParticipating();
            if (!global._toxicGroupMetaCache) global._toxicGroupMetaCache = new Map();
            for (const [jid, meta] of Object.entries(groups || {})) {
              global._toxicGroupMetaCache.set(jid, { data: meta, time: Date.now() });
            }
            const { getSudoUsers } = await import('./database/config.js');
            const sudoList = await getSudoUsers().catch(() => []);
            autoScanGroupsForSudo(client, [...new Set([...sudoList, ...OWNER_NUMBERS])], groups).catch(() => {});
          } catch {}
        }, 4000);

        if (global._toxicBatchPoll) clearInterval(global._toxicBatchPoll);
        global._toxicBatchPoll = null;
      }

      if (connection === "close") {
        if (global._toxicShuttingDown) return;
        global._toxicCurrentClient = null;

        if (reason === DisconnectReason.loggedOut || reason === 401) {
          // WhatsApp rejected this device. The stored session is NOT deleted:
          // wiping it here is what used to lose the session across restarts
          // (panels that drop env vars could never recover it), and re-seeding
          // the same SESSION made two deployments fight over the connection —
          // each reconnect displacing the other, ending in another 401 about
          // a minute later. The stored creds stay on disk untouched.
          global._toxic401Count = (global._toxic401Count || 0) + 1;
          invalidateSettingsCache();
          console.log(chalk.red(legacyCard(`SESSION LOGGED OUT`, ``)));
          console.log(chalk.red('WhatsApp rejected this connection (401 / logged out).'));
          console.log(chalk.red('Most common cause: ANOTHER deployment (or an open pairing site) is connected with the same session — keep only ONE deployment per SESSION.'));
          console.log(chalk.yellow('The stored session was kept on disk — nothing was deleted.'));
          if ((global._toxic401Count || 0) <= 2) {
            console.log(chalk.yellow(`Retrying in 10 minutes (401 retry ${global._toxic401Count} of 2) — the web service stays up.`));
            if (!global._toxicReconnectTimer) global._toxicReconnectTimer = setTimeout(() => { global._toxicReconnectTimer = null; startToxic(); }, 600000);
          } else {
            console.log(chalk.yellow('Stopping WhatsApp retries after repeated 401s — the web service stays up.'));
            console.log(chalk.yellow('To recover: keep only ONE deployment for this session, then either set a fresh SESSION env and restart, or delete the Session folder and pair again via PAIRING_NUMBER.'));
          }
          return;
        }

        if (reason === DisconnectReason.connectionReplaced || reason === 440) {
          console.log(chalk.red(legacyCard(`SESSION REPLACED`, ``)));
          console.log(chalk.red('Another instance is connected with this same SESSION (440).'));
          console.log(chalk.yellow('Stop any other deployment using it, or keep only one running. Retrying in 5 minutes —'));
          console.log(chalk.yellow('when the other instance stops, this one recovers automatically instead of crash-looping.'));
          if (!global._toxicReconnectTimer) global._toxicReconnectTimer = setTimeout(() => { global._toxicReconnectTimer = null; startToxic(); }, 300000);
          return;
        }

        if (reason === DisconnectReason.forbidden || reason === 403) {
          console.log(chalk.red(legacyCard(`CONNECTION FORBIDDEN`, ``)));
          console.log(chalk.red('WhatsApp refused the connection (403) — the account may be banned or blocked.'));
          console.log(chalk.yellow('Resolve the account issue first. Retrying in 30 minutes — the web service stays up.'));
          if (!global._toxicReconnectTimer) global._toxicReconnectTimer = setTimeout(() => { global._toxicReconnectTimer = null; startToxic(); }, 1800000);
          return;
        }

        if (reason === DisconnectReason.connectionClosed || reason === DisconnectReason.connectionLost || reason === DisconnectReason.timedOut || reason === 408 || reason === 503 || reason === 500 || reason === 515) {
          const delay = Math.min(baseReconnectDelay * Math.pow(1.5, reconnectAttempts), 30000);
          reconnectAttempts++;
          if (!global._toxicReconnectTimer) global._toxicReconnectTimer = setTimeout(() => { global._toxicReconnectTimer = null; startToxic(); }, delay);
          return;
        }

        if (reconnectAttempts < maxReconnectAttempts) {
          const delay = Math.min(baseReconnectDelay * Math.pow(2, reconnectAttempts), 60000);
          reconnectAttempts++;
          if (!global._toxicReconnectTimer) global._toxicReconnectTimer = setTimeout(() => { global._toxicReconnectTimer = null; startToxic(); }, delay);
          return;
        } else {
          reconnectAttempts = 0;
          if (!global._toxicReconnectTimer) global._toxicReconnectTimer = setTimeout(() => { global._toxicReconnectTimer = null; startToxic(); }, 30000);
          return;
        }
      }

      try { await connectionHandler(client, update, startToxic); } catch (error) {}
    });

    client.sendText = (jid, text, quoted = "", options) => client.sendMessage(jid, { text, ...options }, { quoted });

    client.downloadMediaMessage = async (message) => {
      let mime = (message.msg || message).mimetype || '';
      let messageType = message.mtype ? message.mtype.replace(/Message/gi, '') : mime.split('/')[0];
      const validTypes = ['image', 'video', 'audio', 'sticker', 'document', 'ptv'];
      if (!validTypes.includes(messageType)) {
        if (mime.startsWith('application/') || mime.startsWith('text/')) messageType = 'document';
        else if (mime.startsWith('image/')) messageType = 'image';
        else if (mime.startsWith('video/')) messageType = 'video';
        else if (mime.startsWith('audio/')) messageType = 'audio';
        else messageType = 'document';
      }
      const stream = await downloadContentFromMessage(message, messageType);
      let buffer = Buffer.from([]);
      for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
      return buffer;
    };

    client.downloadAndSaveMediaMessage = async (message, filename, attachExtension = true) => {
      let quoted = message.msg ? message.msg : message;
      let mime = (message.msg || message).mimetype || '';
      let messageType = message.mtype ? message.mtype.replace(/Message/gi, '') : mime.split('/')[0];
      const validSaveTypes = ['image', 'video', 'audio', 'sticker', 'document', 'ptv'];
      if (!validSaveTypes.includes(messageType)) {
        if (mime.startsWith('application/') || mime.startsWith('text/')) messageType = 'document';
        else if (mime.startsWith('image/')) messageType = 'image';
        else if (mime.startsWith('video/')) messageType = 'video';
        else if (mime.startsWith('audio/')) messageType = 'audio';
        else messageType = 'document';
      }
      const stream = await downloadContentFromMessage(quoted, messageType);
      let buffer = Buffer.from([]);
      for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
      let type = await FileType.fromBuffer(buffer);
      const trueFileName = attachExtension && type?.ext ? (filename + '.' + type.ext) : filename;
      // async write: a multi-MB media save must not block the event loop
      await fs.promises.writeFile(trueFileName, buffer);
      return trueFileName;
    };

    global._toxicIsStarting = false;
  } catch (error) {
    console.log('❌ [START ADEZ XMD ERROR]:', error);
    global._toxicCurrentClient = null;
    global._toxicIsStarting = false;
    if (!global._toxicReconnectTimer) global._toxicReconnectTimer = setTimeout(() => { global._toxicReconnectTimer = null; startToxic(); }, 5000);
  }
}

function cleanupSessionFiles() {
    try {
        if (!fs.existsSync(sessionName)) return;
        const files = fs.readdirSync(sessionName);
        const keepFiles = ['creds.json', 'auth.db', 'app-state-sync-version-', 'pre-key-', 'session-', 'sender-key-', 'app-state-sync-key-', 'lid-mapping-', 'status-likes.json'];
        files.forEach(file => {
            const filePath = path.join(sessionName, file);
            try {
                const stats = fs.statSync(filePath);
                const shouldKeep = keepFiles.some(pattern => pattern.endsWith('-') ? file.startsWith(pattern) : file === pattern);
                if (!shouldKeep) {
                    const hoursOld = (Date.now() - stats.mtimeMs) / (1000 * 60 * 60);
                    if (hoursOld > 24) fs.unlinkSync(filePath);
                }
            } catch (fileError) {}
        });
    } catch (error) {}
}

app.use(express.static('public'));
app.get("/", (req, res) => { res.sendFile(path.join(__dirname, 'public', 'index.html')); });
app.get("/health", (req, res) => res.json({ status: "ok", uptime: process.uptime() }));
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
  // Keep-alive self-ping (Render/Heroku free tiers sleep when idle)
  const keepAliveUrl = process.env.KEEP_ALIVE_URL || process.env.RENDER_EXTERNAL_URL || null;
  if (keepAliveUrl) {
    const ping = () => fetch(`${keepAliveUrl.replace(/\/$/, '')}/health`)
      .then(() => console.log('💓 Keep-alive ping ok'))
      .catch(() => {});
    setInterval(ping, (Number(process.env.KEEP_ALIVE_INTERVAL_MINUTES) || 10) * 60000);
    console.log('💓 Keep-alive self-ping every 10 min');
  }
});

startBackupInterval();
startToxic();

export { startToxic, invalidateSettingsCache, cacheLidPhone, lidPhoneCache, phoneLidCache, getCleanNumber, getDisplayNumber, resolvePhoneFromLid, resolvePhoneFromLidAsync, resolveSenderFromGroup, autoScanGroupsForSudo };