// ADEZ XMD design system — the single source of truth for response formatting.
//
// Every response composes through these helpers so the bot speaks one visual
// language (see the official PING reference):
//   • content-only panels
//   • heavy rules, bold labels, "label: value" rows, one functional icon max
//   • WhatsApp blockquotes (grey text) for hints and examples
//   • no footers
// No plugin may define its own box art or table template — add helpers HERE.
// legacyCard() is the migration shim the codemod rewires old box formatters
// to; it renders the same content in the ADEZ XMD identity.
import fs from 'fs';
import path from 'path';
import { DateTime } from 'luxon';

export const BRAND = Object.freeze({
    name: 'ADEZ XMD',
    upper: 'ADEZ XMD',
    tagline: 'More Than a Bot',
    taglines: {
        ping: 'Fast. Stable. Reliable.',
        downloader: 'Downloads. Delivered.',
        owner: 'Always Here For You',
        settings: 'Your Bot, Your Rules',
        menu: 'Fast · Powerful · Reliable',
        update: 'Always Up To Date'
    },
    dev: 'Arnold Adez',
    devNumber: '254111783552',
    brand: 'Adez Tech Nexus',
    repo: 'https://github.com/adeztech2/baylies'
});

const ICONS = Object.freeze({
    menu: '👑', ping: '⚡', settings: '⚙️', downloader: '⬇️', owner: '👑',
    group: '👥', ai: '🧠', tools: '🛠️', privacy: '🛡️',
    dev: '🧑‍💻', update: '🚀', warn: '⚠️', error: '❌', ok: '✅', info: 'ℹ️'
});
export const ICON = ICONS;

// Version lives in package.json; cached so commands never re-read the file.
let _version;
export function version() {
    if (_version) return _version;
    try {
        _version = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8')).version || '1.0.0';
    } catch {
        _version = '1.0.0';
    }
    return _version;
}

const RULE = '━━━━━━━━━━';
const time = () => DateTime.now().setZone('Africa/Nairobi').toLocaleString(DateTime.TIME_SIMPLE);

export function timeGreeting(hour = DateTime.now().setZone('Africa/Nairobi').hour) {
    if (hour >= 5 && hour < 12) return 'Good morning';
    if (hour >= 12 && hour < 17) return 'Good afternoon';
    if (hour < 21) return 'Good evening';
    return 'Good night';
}

// ── primitives ──────────────────────────────────────────────────────────────
export const rule = () => RULE;

// headers removed: content only
export function title() {
    return '';
}

// "▸ PERFORMANCE"
export const section = (name) => `*▸ ${String(name).toUpperCase()}*`;

// "▸ APK & Apps (5)" — preserves the label's own case (mockup group rows).
export const sectionRaw = (label) => `*▸ ${String(label)}*`;

// "⏱ Uptime: 2d 14h" — one functional icon, bold label, plain value.
export const row = (label, value, icon = '') => `${icon ? icon + ' ' : ''}*${label}:* ${String(value)}`;

// Grey blockquote line — WhatsApp renders these muted; use for hints/examples.
export const note = (text) => `> ${text}`;

// " > .play <song name>" — command example line.
export const example = (prefix, cmd, args = '') => `> \`${prefix}${cmd}${args ? ' ' + args : ''}\``;

// ── status indicators ───────────────────────────────────────────────────────
export const onOff = (v) => (v === true || v === 'true' || v === 1 ? '✅ ON' : '❌ OFF');

export function statusText(v, { on = 'ON', off = 'OFF' } = {}) {
    if (v === true || v === 'true' || v === 1) return `✅ ${on}`;
    if (v === false || v === 'false' || v === 0 || v == null) return `❌ ${off}`;
    return `⚙️ ${String(v)}`;
}

// ── footers ─────────────────────────────────────────────────────────────────
// footers removed: content only
export function footer() {
    return '';
}

// ── status emoji prefix ─────────────────────────────────────────────────────
// ON / enabled / success => ✅, OFF / disabled / error / restricted => ❌.
// Applied centrally (legacyCard/card here, sendMessage wrapper in bot.js),
// so no plugin adds its own. Idempotent and self-correcting: a wrong leading
// emoji is replaced (e.g. "❌ Anticall ON!" => "✅ Anticall ON!").
// Exceptions: ping keeps "*ADEZ XMD:* {ms} ms"; play/download media captions
// get no ✅ (❌ still applies to error captions); menus/lists/info get none.
// Error words are judged on the FIRST line only, so a trailing
// "Usage: .anticall on | .anticall off" hint never turns an ON reply into ❌.
const ERROR_HINT = /denied|error|fail|usage|invalid|restricted|banned|warn|not.?found/i;
const ERROR_TEXT = /restricted|access denied|permission denied|not allowed|only works in|admin(istrator)? (privileges?|rights?|access) (are |is )?required|need admin|owner only|only the bot owner|numbers only|dev\/owner|only group admins|banned from|failed|failure|something went wrong|not found|no results? found|invalid|usage\s*:|unknown setting|please (provide|enter|specify|reply|quote|tag|mention|send)|missing|unavailable|timed out|timeout|couldn'?t|could not|unable to|^\W*error\b/i;
const DOWNLOAD_HINT = /play|download|\bdl\b|video|audio|music|song|youtube|\byt\b|tiktok|instagram|facebook|spotify|soundcloud|apple|mediafire|mega|terabox|douyin|bilibili|capcut|pinterest|threads|twitter|apk|image|shazam|aio|alldl/i;
// Toggle state, judged on the first line. OFF checked first so
// "OFF activated! ... disabled" style copy still reads as OFF.
const OFF_TEXT = /\bOFF\b|\bDISABLED\b|\bDEACTIVATED\b|turned off|switched off|is now off|already off|has been disabled|disabled\s*[.!]|status:\s*off/i;
const ON_TEXT = /\bON\b|\bENABLED\b|\bACTIVATED\b|turned on|switched on|is now on|already on|has been enabled|enabled\s*[.!]|status:\s*on/i;
const SUCCESS_TEXT = /success(ful|fully)?|\*DONE\*|^done\b|has been (set|updated|saved|created|added|removed|changed)|\b(set|updated|saved|created|added|removed|changed) (to|successfully)\b|new .* set to/i;

export function withStatus(text, hint = '') {
    const raw = String(text ?? '').replace(/^\s*\n+/, '');
    if (!raw.trim()) return raw;
    if (/^\*ADEZ XMD:\* \d+ ms$/.test(raw.trim())) return raw.trim();
    // Strip any existing leading status emoji; re-added correctly below.
    // Also drop a status emoji glued to ON/OFF in the first line
    // ("Status: ON ✅" / "ENABLED ✅") so the prefix is the only one.
    const body = raw.replace(/^\s*(✅|❌)\s*/, '')
        .replace(/^([^\n]*?)[ \t]*(✅|❌)[ \t]*(\n|$)/, '$1$3')
        .replace(/^([^\n]*?:\s*)(✅|❌)\s+(ON|OFF)\b/, '$1$3');
    const firstLine = body.split('\n')[0] || '';
    const isMedia = hint === 'media-caption' || DOWNLOAD_HINT.test(String(hint || ''));
    if (isMedia) {
        return ERROR_TEXT.test(firstLine) ? `❌ ${body}` : body;
    }
    if (OFF_TEXT.test(firstLine)) return `❌ ${body}`;
    if (ON_TEXT.test(firstLine) || SUCCESS_TEXT.test(firstLine)) return `✅ ${body}`;
    const warn = /^\s*(⚠️|🚫|⛔|❗)/.test(body);
    const clean = warn ? body.replace(/^\s*(⚠️|🚫|⛔|❗)\s*/, '') : body;
    const isError = warn || ERROR_HINT.test(String(hint || '')) || ERROR_TEXT.test(firstLine);
    // LOOP GUARD: a bot reply must never start with a command prefix
    // (e.g. ".upt is for dev/owner numbers only.") — WhatsApp echoes the
    // bot's own outgoing message back as fromMe, the command parser then
    // re-runs it and the reply loops forever. Keep a status emoji in
    // front of command-looking text so it can never parse as a command.
    const commandLike = /^[.!#\/$?+\-*~@%&^=|][A-Za-z]/.test(clean.trim());
    if (commandLike) return isError ? `❌ ${clean}` : `✅ ${clean}`;
    return isError ? `❌ ${clean}` : clean;
}

// ── card shells ─────────────────────────────────────────────────────────────
// Content only, with status emoji prefix. No headers, no footers.
export function card({ module, icon, body, tagline, withTime = true }) {
    return withStatus((Array.isArray(body) ? body : [body]).filter(l => l !== '').join('\n'), module);
}

export function errorCard(module, message, { hint } = {}) {
    const body = [`*❌ FAILED*`, '', String(message)];
    if (hint) body.push('', note(hint));
    return card({ module, icon: ICONS.error, body, tagline: '' });
}

export function okCard(module, message) {
    return card({ module, icon: ICONS.ok, body: [`*DONE*`, '', String(message)], tagline: '' });
}

// ── menu composition ────────────────────────────────────────────────────────
// Welcome head used by every menu variant: greeting, identity, session facts.
export function menuHead({ senderName, prefix, mode, totalCommands }) {
    return [
        `Hello, *${senderName}* — ${timeGreeting().toLowerCase()}.`,
        '',
        row('Bot', BRAND.name, '🤖'),
        row('Prefix', prefix || '.', '⌨️'),
        row('Mode', mode || 'private', '📡'),
        row('Commands', String(totalCommands), '📦')
    ];
}

// Command list body for one category: "cmd — description" or bare names.
export function commandList(commands, { perLine = 1, descriptions = null } = {}) {
    if (perLine === 1) {
        return commands.map(c => `• ${descriptions?.[c] ? `*${c}* — ${descriptions[c]}` : `*${c}*`}`);
    }
    const out = [];
    for (let i = 0; i < commands.length; i += perLine) {
        out.push(`• ` + commands.slice(i, i + perLine).map(c => `*${c}*`).join('  '));
    }
    return out;
}

// Rounded box panel (full menu / .menu2 style, Arnold's pick):
//   ╭─「 *GENERAL* 」─╮
//   │ .menu  .menu2  .menu3
//   ╰────────────────╯
export function roundedBox(titleText, lines = []) {
    return [
        `╭─「 *${String(titleText).replace(/\*/g, '')}* 」─╮`,
        ...lines.map(l => `│ ${l}`),
        '╰────────────────╯'
    ].join('\n');
}

// ── tables ───────────────────────────────────────────────────────────────────
// Genuine tabular data rendered in a WhatsApp monospace block, so columns line
// up on every device. Only use where rows are truly tabular (leaderboards,
// provider lists); otherwise prefer rows().
export function monoTable(headers, rows, { pad = 2 } = {}) {
    const clean = (s) => String(s ?? '').replace(/[*_~`]/g, '');
    const widths = headers.map((h, i) => Math.max(clean(h).length, ...rows.map(r => clean(r[i]).length)));
    const fmtRow = (cells) => cells.map((c, i) => clean(c).padEnd(widths[i])).join(' '.repeat(pad)).trimEnd();
    const out = ['```', fmtRow(headers), '─'.repeat(widths.reduce((a, b) => a + b, 0) + pad * (headers.length - 1))];
    for (const r of rows) out.push(fmtRow(r));
    out.push('```');
    return out.join('\n');
}

// ── migration shim (legacy box formatter compatibility) ─────────────────────
// Legacy plugins called a local fmt(title, msg) that drew box-art panels.
// The codemod rewires those calls to this shim, which renders the SAME
// content in the ADEZ XMD identity — so old call sites speak the new language
// untouched. Titles are normalized (fancy unicode → plain, uppercased).
export function legacyCard(titleText, body, { icon = '', tagline = '' } = {}) {
    const plain = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    const sc = { 'ʀ': 'R', 'ᴇ': 'E', 'ɴ': 'N', 'ᴏ': 'O', 'ᴠ': 'V', 'ᴀ': 'A', 'ᴄ': 'C', 'ᴅ': 'D', 'ɪ': 'I', 'ᴜ': 'U', 'ʟ': 'L', 'ʜ': 'H', 'ᴋ': 'K', 'ᴍ': 'M', 'ᴘ': 'P', 'ꜱ': 'S', 'ᴛ': 'T', 'ʙ': 'B', 'ɢ': 'G', 'ʏ': 'Y', 'ꜰ': 'F', 'ǫ': 'Q', 'ᴊ': 'J', 'ᴡ': 'W', 'ᴢ': 'Z' };
    const cleanTitle = String(titleText || '')
        .replace(/[\u{1D400}-\u{1D7FF}]/gu, ch => {
            const idx = ch.codePointAt(0) - 0x1D400;
            return /[A-Za-z0-9]/.test(ch) ? (plain[idx] || ch) : ch;
        })
        .replace(/[ʀᴇɴᴏᴠᴀᴄᴅɪᴜʟʜᴋᴍᴘꜱᴛʙɢʏꜰǫᴊᴡᴢ]/g, ch => sc[ch] || ch)
        .replace(/[「」]/g, '')
        .trim()
        .toUpperCase() || 'ADEZ XMD';

    // Body cleanup: drop legacy row prefixes and any box/footer residue that
    // survived inside concatenated arguments, so output never shows old art.
    const lines = String(body ?? '')
        .split('\n')
        .map(l => l.replace(/^│ ?/, '').replace(/^│$/, '').trimEnd())
        .filter(l => !/^╰[─]*$/.test(l))
        // standalone heavy rules inside legacy bodies are decoration the design
        // system replaces with bold section headers — drop them from dynamic
        // content too (sources were already normalized by the codemod)
        .filter(l => !/^━{4,}$/.test(l.trim()))
        .filter(l => !/^\*?[^*\n]*ADEZ XMD [·] [^*\n]*\*?$/.test(l.trim()))
        .filter(l => !/^>? ?👑 \*?ADEZ XMD\*?( · .*)?$/.test(l.trim()))
        .filter(l => !/^>? ?©/.test(l))
        .map(l => l.replace(/[╰╭][─]{2,}/g, '').replace(/^>? ?👑 \*ADEZ XMD\*$/, '').trimEnd())
        .filter(l => l.trim() !== '' || true)
        // collapse runs of blank lines created by the cleanup
        .reduce((acc, l) => {
            if (l === '' && (acc.length === 0 || acc[acc.length - 1] === '')) return acc;
            acc.push(l);
            return acc;
        }, []);

    return withStatus(lines.join('\n').trim(), cleanTitle);
}
