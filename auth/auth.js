import { fileURLToPath } from 'url';
import { dirname } from 'path';
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

function isSafeAuthFileName(name) {
    return typeof name === 'string' && name.length > 0 && name.length <= 128 && !name.includes('/') && !name.includes('\\') && !name.includes('..');
}

function looksLikeCreds(obj) {
    return obj && typeof obj === 'object' && (obj.me || obj.signedIdentityKey || obj.noiseKey || obj.signedPreKey);
}

// True when two credential blobs belong to the SAME linked WhatsApp device.
// Exported for bot.js, which reconciles the SQLite auth store against
// creds.json when the operator rotates the SESSION env to a new device.
function sameLinkedDevice(a, b) {
    try {
        if (!a || !b) return false;
        if (a.advSecretKey && b.advSecretKey) return a.advSecretKey === b.advSecretKey;
        return !!a.signedIdentityKey && JSON.stringify(a.signedIdentityKey) === JSON.stringify(b.signedIdentityKey);
    } catch { return false; }
}


// Repair double-encoded buffers from pair sites that JSON.parse creds.json
// then re-encode with BufferJSON.replacer (bytes become base64-of-base64).
function repairBuffers(value) {
    if (Array.isArray(value)) return value.map(repairBuffers);
    if (value && typeof value === 'object') {
        if (value.type === 'Buffer' && typeof value.data === 'string') {
            let data = value.data;
            // unwrap nested Buffer JSON
            try {
                const inner = JSON.parse(Buffer.from(data, 'base64').toString('utf8'));
                if (inner && inner.type === 'Buffer' && typeof inner.data === 'string') data = inner.data;
            } catch {}
            // double-encoded: data decodes to canonical base64 text
            try {
                const decoded = Buffer.from(data, 'base64').toString('utf8');
                if (/^[A-Za-z0-9+/=]+$/.test(decoded) && Buffer.from(decoded, 'base64').toString('base64') === decoded) {
                    data = decoded;
                }
            } catch {}
            return { type: 'Buffer', data };
        }
        const out = {};
        for (const [k, v] of Object.entries(value)) out[k] = repairBuffers(v);
        return out;
    }
    return value;
}

let _keptLiveSessionLogged = false;
function liveSessionOnDisk(credsPath, incomingCreds) {
    try {
        if (!fs.existsSync(credsPath)) return false;
        const existing = JSON.parse(fs.readFileSync(credsPath, 'utf8'));
        if (!looksLikeCreds(existing) || !sameLinkedDevice(existing, incomingCreds)) return false;
        // If on-disk keys are double-encoded (differ from repaired incoming), overwrite
        const repaired = repairBuffers(incomingCreds);
        if (JSON.stringify(existing.noiseKey) !== JSON.stringify(repaired.noiseKey)) return false;
        if (!_keptLiveSessionLogged) {
            _keptLiveSessionLogged = true;
            console.log('✅ Session already on disk — keeping existing keys (not overwriting from SESSION)');
        }
        return true;
    } catch { return false; }
}

async function authenticationn() {
    try {
        const sessionDir = path.join(__dirname, '..', 'Session');
        const credsPath = path.join(sessionDir, 'creds.json');
        const sessionFilePath = path.join(__dirname, '..', 'session.json');

        if (!fs.existsSync(sessionDir)) {
            fs.mkdirSync(sessionDir, { recursive: true });
        }

        let sessionData = process.env.SESSION || process.env.SESSION_ID || '';

        if (!sessionData || sessionData === 'zokk') {
            if (fs.existsSync(sessionFilePath)) {
                const fileContent = fs.readFileSync(sessionFilePath, 'utf8').trim();
                if (fileContent && fileContent !== 'zokk') {
                    try {
                        const parsed = JSON.parse(fileContent);
                        const sid = parsed.SESSION_ID || parsed.session || parsed.SESSION || '';
                        if (sid && sid !== 'PASTE_YOUR_SESSION_ID_HERE') {
                            sessionData = sid;
                        } else if (looksLikeCreds(parsed) || (parsed && parsed.files)) {
                            sessionData = fileContent;
                        }
                    } catch {
                        sessionData = fileContent;
                    }
                }
            }
        }

        if (!sessionData || sessionData === 'zokk') {
            if (fs.existsSync(credsPath)) {
                // Env vars are not always durable across panel restarts — a
                // stored session keeps working without the env var, so this
                // is normal recovery, not a problem.
                console.log('✅ SESSION env not set this boot — using the session already stored on disk (Session/creds.json + auth.db). The session survives restarts even when the panel drops env vars.');
            } else {
                console.log('⚠️ No session detected! — set the SESSION environment variable in your hosting panel (the session ID from the pairing site), or paste your session ID in session.json. This message only shows up in the server/host logs, not in WhatsApp.');
            }
            return;
        }

        if (sessionData === 'PASTE_YOUR_SESSION_ID_HERE') {
            console.log('❌ Wrong session! — placeholder value detected, paste a real session ID');
            return;
        }

        const _trimmed0 = String(sessionData).trim();
        const _fmt = /^https?:\/\//i.test(_trimmed0) ? 'session link'
            : _trimmed0.startsWith('{') ? 'raw JSON bundle'
            : 'base64 session ID';
        console.log(`🔐 Session detected (${_fmt}, ${_trimmed0.length} chars) — loading...`);

        const retrievalMatch = _trimmed0.match(/^https?:\/\/[^\/\s]+\/session\/([0-9a-f]{24})$/i);
        if (retrievalMatch) {
            try {
                const controller = new AbortController();
                const timer = setTimeout(() => controller.abort(), 15000);
                const resp = await fetch(String(sessionData).trim(), { signal: controller.signal, headers: { 'Cache-Control': 'no-store' } });
                clearTimeout(timer);
                if (!resp.ok) {
                    console.log('❌ Wrong session! — session link expired or not found, pair again for a fresh link');
                    return;
                }
                sessionData = (await resp.text()).trim();
            } catch {
                console.log('❌ Wrong session! — could not fetch session bundle from the link');
                return;
            }
        }

        let decodedText;
        let parsed;
        try {
            const trimmed = String(sessionData).trim();
            // whitespace (accidental line breaks/spaces when pasting) is never valid
            const compact = trimmed.startsWith('{') ? trimmed : trimmed.replace(/\s+/g, '');
            const attemptDecode = (value) => {
                if (value.startsWith('{')) return value;
                const raw = Buffer.from(value, 'base64');
                try {
                    return zlib.gunzipSync(raw).toString('utf8');
                } catch {
                    return raw.toString('utf8');
                }
            };
            try {
                decodedText = attemptDecode(compact);
                parsed = JSON.parse(decodedText);
            } catch {
                // some pairing services prefix the id (e.g. __ADEZ XMD_PREFIX__<base64>).
                // Node's base64 decoder silently consumes the prefix characters,
                // corrupting the data — retry with everything before the first ~ removed.
                const tilde = compact.indexOf('~');
                if (tilde > 0 && compact.length - tilde - 1 >= 50) {
                    decodedText = attemptDecode(compact.slice(tilde + 1));
                    parsed = JSON.parse(decodedText);
                } else {
                    throw new Error('not valid base64 JSON');
                }
            }
        } catch {
            console.log('❌ Wrong session! — session data is corrupted or not valid base64 JSON');
            console.log('   Check the SESSION value in your hosting panel: paste the session ID exactly as you received it (no extra spaces or line breaks), or pair again for a fresh one.');
            return;
        }

        if (parsed && parsed.files && typeof parsed.files === 'object') {
            let credsText = null;
            if (typeof parsed.files['creds.json'] === 'string') {
                try { credsText = Buffer.from(parsed.files['creds.json'], 'base64').toString('utf8'); } catch {}
            } else if (parsed.creds) {
                try { credsText = JSON.stringify(parsed.creds); } catch {}
            }
            let credsObj = null;
            try { credsObj = credsText ? JSON.parse(credsText) : null; } catch {}
            if (!looksLikeCreds(credsObj)) {
                console.log('❌ Wrong session! — session bundle is missing valid credentials, existing session was not overwritten');
                return;
            }
            if (liveSessionOnDisk(credsPath, credsObj)) return;
            let written = 0;
            for (const [name, b64] of Object.entries(parsed.files)) {
                if (!isSafeAuthFileName(name) || typeof b64 !== 'string') continue;
                try {
                    fs.writeFileSync(path.join(sessionDir, name), Buffer.from(b64, 'base64'));
                    written++;
                } catch {}
            }
            if (written === 0 || !fs.existsSync(credsPath)) {
                fs.writeFileSync(credsPath, JSON.stringify(repairBuffers(credsObj)), 'utf8');
            }
            console.log('✅ Session Successfully loaded');
            return;
        }

        if (!looksLikeCreds(parsed)) {
            console.log('❌ Wrong session! — session data is missing valid credentials, existing session was not overwritten');
            return;
        }
        if (liveSessionOnDisk(credsPath, parsed)) return;

        fs.writeFileSync(credsPath, JSON.stringify(repairBuffers(parsed)), 'utf8');
        console.log('✅ Session Successfully loaded');
    } catch (e) {
        console.log('❌ Wrong session — ' + e.message);
        return;
    }
}

export { looksLikeCreds, sameLinkedDevice };
export default authenticationn;
