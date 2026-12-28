// Post-restart update verification — closes the update lifecycle loop.
//
// lib/updater.js writes a pending marker (.update_pending) with the commit that
// SHOULD be running before it restarts the process. handlers/connectionHandler
// calls verifyPendingUpdate() on the first successful connection; the result is
// the REAL update outcome (verified / still-old / unknown), which gets reported
// to the bot owner instead of a blind "update complete".
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { readDeployCommit } from './updateCheck.js';

const MARKER = '.update_pending';

export function writePendingUpdate(root, { sha, version, via }) {
    try {
        fs.writeFileSync(path.join(root, MARKER), JSON.stringify({ sha: sha || '', version: version || '', via: via || '', at: Date.now() }));
    } catch {}
}

function consumePendingUpdate(root) {
    const file = path.join(root, MARKER);
    try {
        const data = JSON.parse(fs.readFileSync(file, 'utf8'));
        try { fs.unlinkSync(file); } catch {}
        return data;
    } catch {
        return null;
    }
}

function gitHead(root) {
    return new Promise((resolve) => {
        exec('git rev-parse HEAD', { cwd: root, timeout: 10000 }, (err, stdout) => {
            resolve(err ? null : String(stdout || '').trim() || null);
        });
    });
}

// Returns null when there is nothing pending; otherwise:
// { ok, expected: {sha, version, via}, runningSha, reason }
export async function verifyPendingUpdate(root = process.cwd()) {
    const pending = consumePendingUpdate(root);
    if (!pending) return null;

    const runningSha = (await gitHead(root)) || readDeployCommit(root);
    if (!runningSha) {
        return { ok: false, pending, runningSha: null, reason: 'could not determine the running commit' };
    }
    if (!pending.sha) {
        return { ok: false, pending, runningSha, reason: 'the expected commit was not recorded before the restart' };
    }
    const ok = runningSha === pending.sha;
    return { ok, pending, runningSha, reason: ok ? '' : `running ${String(runningSha).slice(0, 7)} but expected ${String(pending.sha).slice(0, 7)}` };
}

// Human-readable, branded one-shot report used by the reconnect handler.
export async function buildUpdateReport(root = process.cwd()) {
    const result = await verifyPendingUpdate(root);
    if (!result) return null;
    const { ok, pending, runningSha, reason } = result;
    if (ok) {
        return [
                        `─────────────────────`,
            `✅ The update persisted through the restart.`,
            ``,
            `🤖 *Version:* v${pending.version || 'unknown'}`,
            `📦 *Commit:* ${String(runningSha).slice(0, 7)}`,
            pending.via ? `🛠 *Method:* ${pending.via}` : '',
            `─────────────────────`,
            ``
        ].filter(Boolean).join('\n');
    }
    return [
                `─────────────────────`,
        `❌ The update did NOT fully persist.`,
        ``,
        `📦 *Expected:* ${pending.sha ? String(pending.sha).slice(0, 7) : 'unknown'} (v${pending.version || 'unknown'})`,
        `💻 *Running:* ${runningSha ? String(runningSha).slice(0, 7) : 'unknown commit'}`,
        `ℹ️ ${reason || ''}`,
        ``,
        `> Run .update for the current status, or redeploy the app from`,
        `> GitHub to retry — WhatsApp reconnects automatically either way.`,
        `─────────────────────`,
        ``
    ].filter(Boolean).join('\n');
}
