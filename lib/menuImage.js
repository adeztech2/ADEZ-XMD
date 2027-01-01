// Menu image rotation for the main ".menu" command.
//
// Predefined collection of APPROVED ADEZ XMD brand images shipped in the repo
// (no generated or external images — the permanent bot logo Malone.jpg stays
// the context.pict default for every other command and is also part of this
// collection). malonex-logo.png is deliberately excluded: at 1.8 MB it would
// add upload delay to the menu send, against the "load without unnecessary
// delays" requirement; every image here is ≤ ~175 KB.
//
// Contract:
//   • getRandomMenuPict(fallback) → Buffer: random pick from the collection,
//     never the immediately previous image when alternatives exist, falling
//     back to the provided default (context.pict) if nothing is readable.
//   • Buffers are read once and cached in memory, so the first and every
//     later menu send is disk-free.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Predefined, approved collection (repo paths, brand-consistent).
const MENU_IMAGE_PATHS = [
    path.resolve(__dirname, '../Malone.jpg'),            // current permanent menu image
    path.resolve(__dirname, '../assets/logo-banner.jpg'),
    path.resolve(__dirname, '../assets/logo-icon.png'),
    path.resolve(__dirname, '../assets/logo-wordmark.png'),
];

const _cache = new Map(); // path -> Buffer|null (null = unreadable, cached too)
// Survives hot reloads / multiple module instances in one process.
if (globalThis.__menuImageState === undefined) globalThis.__menuImageState = { lastPath: null };
const _state = globalThis.__menuImageState;

function loadBuffer(p) {
    if (_cache.has(p)) return _cache.get(p);
    let buf = null;
    try {
        const stat = fs.statSync(p);
        if (stat.isFile() && stat.size > 0) buf = fs.readFileSync(p);
    } catch {}
    _cache.set(p, buf);
    return buf;
}

export function getRandomMenuPict(fallback = null) {
    // Collection scan: available = non-empty readable buffers; the fallback
    // (permanent logo) is always the last-resort identity.
    const pool = [];
    for (const p of MENU_IMAGE_PATHS) {
        const buf = loadBuffer(p);
        if (buf && buf.length > 0) pool.push({ path: p, buf });
    }
    if (pool.length === 0) return fallback || null;

    // No immediate repeat: exclude the previous image when alternatives exist.
    const choices = pool.length > 1 && _state.lastPath
        ? pool.filter((e) => e.path !== _state.lastPath)
        : pool;
    const picked = choices[Math.floor(Math.random() * choices.length)];
    _state.lastPath = picked.path;
    return picked.buf;
}

// Diagnostics without secrets: which sources are usable (no buffers leaked).
export function menuImageStatus() {
    return MENU_IMAGE_PATHS.map((p) => ({
        file: path.basename(p),
        available: Boolean(loadBuffer(p)),
    }));
}
