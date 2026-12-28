// ADEZ XMD update engine — single implementation shared by .update, .triggerupdate
// and .vupdate.
//
// Lifecycle: detect hosting → check latest → report ONE clean status → apply the
// update only where it can actually persist → install dependencies reliably →
// restart safely → WhatsApp reconnects automatically → verify → report the real
// outcome.
//
// Hosting reality (the rule this engine follows):
//  - Platforms that build the app from GitHub (Railway, Heroku-style panels,
//    Render, Fly, Koyeb...) wipe everything inside the running container on the
//    next restart. Editing code in there can NOT permanently update the app, so
//    on those platforms the engine never edits code and never claims an
//    in-container update succeeded. The supported mechanism is the platform's
//    own redeploy from GitHub (automatic for push-connected apps); .update
//    reports the sync status and says exactly that, in one clean card.
//  - On a persistent checkout (own server / panel disk) the engine updates in
//    place: fetch/reset, dependencies, restart — and the reconnect handler
//    verifies what is actually running and reports it to the owner.
//  - Baileys is never bumped behind the user's back: npm install aligns with
//    the version pinned and tested in ADEZ XMD's package.json; .updatebails
//    (owner-only) handles explicit library updates.
//  - A pending-update marker (.update_pending) records the expected commit
//    before restarting; after reconnect the REAL outcome is reported.
//  - Truthful reporting: every failure is reported with a short real reason, a
//    restart is only claimed after a restart mechanism actually fired, and no
//    update is ever claimed successful unless it actually was. No API keys or
//    app names are required from users; credentials are only used silently when
//    the owner has already configured them.
//  - session.json (the deployed SESSION_ID) is never overwritten by the
//    repository copy — it is snapshotted around `git reset --hard` and restored
//    (older checkouts still track the file; without this the bot re-pairs on
//    every update). Sessions, credentials, configuration and user data are
//    never touched by an update.
//  - Concurrency-safe: a module-level lock serializes mutating runs.
import { sendInteractive } from './sendInteractive.js';
import { herokuAppName, getHerokuApiKey } from '../config/settings.js';
import { cmpVer, fetchLatestVersion, fetchRemoteHead, readDeployCommit, writeDeployCommit, evaluateBotSync } from './updateCheck.js';
import { writePendingUpdate } from './updateVerify.js';
import { BRAND, rule, footer as brandFooter } from './brand.js';
import { exec, spawn } from 'child_process';
import { promisify } from 'util';
import axios from 'axios';
import fs from 'fs';
import path from 'path';

const execAsync = promisify(exec);

// Branded update card. Accepts plain lines (no box-art prefixes).
const fmt = (msg) => `${msg}`;
export { fmt };

const REPO = (process.env.GITHUB_REPO || 'adeztech2/baileys').replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '');
const BRANCH_RE = /^[\w.~-]+$/;
// never copy or overwrite these when updating from an archive — they hold the
// session, credentials, configuration and user data
const SKIP = new Set(['.git', 'node_modules', '.env', 'config.env', 'session.json', 'creds.json', 'auth', 'Session', 'session', '.deploy_commit', '.update_pending', 'bot.log', 'whatsasena.json', '.toxic_update', '.toxic_update.zip', '.adez-xmd_update', '.adez-xmd_update.zip']);
// Files whose deployed contents must survive a git reset even if the checkout
// still tracks them (legacy deployments): the deployed SESSION_ID above all.
const RESET_PROTECT = ['session.json'];

// ── concurrency guard ────────────────────────────────────────────────────────
let updateBusy = false;
let lastMutatingRun = 0;
const MUTATING_COOLDOWN_MS = 120 * 1000;
const COOLDOWN_OWNER_BYPASS = true; // owners may bypass the anti-spam cooldown

// ── small helpers ────────────────────────────────────────────────────────────
function readVersion(file) {
    try { return JSON.parse(fs.readFileSync(file, 'utf8')).version || null; } catch { return null; }
}

function readJsonFile(file) {
    try { return fs.readFileSync(file, 'utf8'); } catch { return null; }
}

const shortSha = (sha) => (sha ? String(sha).slice(0, 7) : 'unknown');

// First line only, and strip anything that could carry credentials (URLs with
// embedded user:pass, token-looking strings) out of chat output.
export function cleanError(e) {
    let s = String(e?.response?.data?.message || e?.message || e || 'unknown error');
    s = s.split('\n')[0];
    s = s.replace(/(?:https?:\/\/)[^\s/@]+:[^\s/@]+@/g, 'https://');
    s = s.replace(/(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{16,}/g, '[redacted]');
    s = s.slice(0, 300);
    return s;
}

// Internal error type: a mutating step failed in a state the caller should roll
// back (never shown to users as-is; the command handler turns it into one short,
// honest card).
class UpdateFailed extends Error {
    constructor(message, { rollback = false } = {}) {
        super(message);
        this.rollback = rollback;
    }
}

// True when the app runs on a platform that builds from GitHub and keeps only
// ephemeral container storage — in-place code changes there cannot persist.
export function platformManaged() {
    return !!(process.env.DYNO || process.env.HEROKU
        || process.env.RAILWAY_PROJECT_NAME || process.env.RAILWAY_SERVICE_NAME
        || process.env.RENDER || process.env.FLY_APP_NAME || process.env.KOYEB_APP_NAME);
}

// True only for Heroku-style platforms where the owner has already configured
// rebuild credentials: then the platform itself can rebuild the update. Never
// printed or required.
function platformRebuildPossible() {
    return !!(getHerokuApiKey() && herokuAppName);
}

// ── deployment / repo detection ──────────────────────────────────────────────
export async function detectDeployment(opts) {
    const root = process.cwd();
    let isGit = false;
    let branch = null;
    let originOwnerRepo = null;
    try {
        await execAsync('git rev-parse --is-inside-work-tree', opts);
        isGit = true;
    } catch {}
    if (isGit) {
        try {
            const r = await execAsync('git rev-parse --abbrev-ref HEAD', opts);
            if (r.stdout?.trim() && r.stdout.trim() !== 'HEAD') branch = r.stdout.trim();
        } catch {}
        try {
            const r = await execAsync('git config --get remote.origin.url', opts);
            const url = String(r.stdout || '').trim();
            const m = url.match(/github\.com[/:]([\w.-]+\/[\w.-]+?)(?:\.git)?$/i);
            if (m) originOwnerRepo = m[1];
        } catch {}
    }
    // the repo the comparison/update targets: prefer the checkout's own origin
    // (forks and renamed repos must not be compared against the default repo)
    const repo = (isGit && originOwnerRepo && REPO_RE_OK(originOwnerRepo)) ? originOwnerRepo : REPO;
    const targetBranch = branch && BRANCH_RE.test(branch) ? branch : 'main';
    return { root, isGit, branch, repo, targetBranch, managed: platformManaged(), rebuildable: platformRebuildPossible() };
}

function REPO_RE_OK(repo) {
    return /^[\w.-]+\/[\w.-]+$/.test(repo);
}

async function localHeadSha(opts) {
    try {
        const { stdout } = await execAsync('git rev-parse HEAD', opts);
        return stdout.trim() || null;
    } catch { return null; }
}

// ── version info (exported for the .update check path and tests) ─────────────
export async function collectVersionInfo(deploy) {
    const root = process.cwd();
    const botLocal = readVersion(path.join(root, 'package.json'));
    const bailsLocal = readVersion(path.join(root, 'node_modules', '@whiskeysockets', 'baileys', 'package.json'));

    let botLatest = null;
    let remoteHead = null;
    try { botLatest = await fetchLatestVersion(deploy.repo, deploy.targetBranch); } catch {}
    try { remoteHead = await fetchRemoteHead(deploy.repo, deploy.targetBranch); } catch {}

    // git deployments compare HEAD; other deployments compare the recorded commit
    const localCommit = deploy.isGit ? await localHeadSha({ cwd: root, timeout: 15000 }) : (process.env.HEROKU_SLUG_COMMIT || process.env.SOURCE_VERSION || readDeployCommit(root));
    const sync = evaluateBotSync({ botLocal, botLatest, localCommit, remoteHead });

    return { botLocal, botLatest, bailsLocal, remoteHead, localCommit, sync };
}

// The status lines of the one clean update card (no hosting internals — users
// see what they have, what is available and what happens next).
function statusBlock(v) {
    const sync = v.sync;
    const lines = [
        'ADEZ XMD: ' + (v.botLocal || 'unknown') + (v.botLatest ? ' → ' + v.botLatest + (sync.botOutdated ? ' ⬆️' : ' ✅') : '')
    ];
    if (v.localCommit && v.remoteHead) {
        lines.push('Commit: ' + shortSha(v.localCommit) + ' → ' + shortSha(v.remoteHead) + (sync.botOutdated ? ' ⬆️' : ' ✅'));
    }
    lines.push('WhatsApp library: ' + (v.bailsLocal || 'not installed') + ' — preserved (ADEZ XMD ships the tested version)');
    return lines;
}

// ── update mechanisms (persistent checkouts only) ────────────────────────────
// Toxic-MD-style progress flow, ADEZ XMD reliability: each step reports one
// short branded card — status → sync/install → restart — and failures never
// masquerade as success.
async function performGitUpdate(client, m, opts, deploy) {
    await sendInteractive(client, m, fmt('Syncing the latest ADEZ XMD code from GitHub (' + deploy.targetBranch + ') and installing dependencies...'));
    // Protect the deployed session identity from a tracked session.json in
    // legacy checkouts: snapshot → reset → restore if the reset changed it.
    const protectedBefore = {};
    for (const rel of RESET_PROTECT) protectedBefore[rel] = readJsonFile(path.join(deploy.root, rel));
    await execAsync('git fetch origin', opts);
    await execAsync('git reset --hard origin/' + deploy.targetBranch, opts);
    let restored = [];
    for (const rel of RESET_PROTECT) {
        const file = path.join(deploy.root, rel);
        const before = protectedBefore[rel];
        if (before != null && readJsonFile(file) !== before) {
            try { fs.writeFileSync(file, before); restored.push(rel); } catch {}
        }
    }
    // Record the tracked-file fix for future updates: the repo stopped tracking
    // session.json, but an existing checkout only untracks it via this call.
    try {
        const { stdout: tracked } = await execAsync('git ls-files --error-unmatch session.json', { ...opts, timeout: 10000 });
        if (String(tracked).includes('session.json')) {
            await execAsync('git rm --cached --quiet session.json', opts);
        }
    } catch {}
    const { stdout: full } = await execAsync('git rev-parse HEAD', opts);
    // record what this deployment now corresponds to (also used by reconnect
    // verification on deployments without a git checkout)
    writeDeployCommit(deploy.root, full.trim());
    const { stdout: head } = await execAsync('git rev-parse --short HEAD', opts);
    try {
        // Dependencies must really install — the update is not done until they
        // did. On failure the caller rolls the checkout back before reporting.
        await execAsync('npm install --no-audit --no-fund', opts);
    } catch (e) {
        throw new UpdateFailed('dependencies could not be installed (' + cleanError(e) + ')', { rollback: true });
    }
    return { head: head.trim(), fullHead: full.trim(), restored };
}

// Roll a persistent git checkout back to the state before a failed update and
// restore the dependency tree. Best effort — failures here are swallowed and
// the honest failure card still goes out.
async function rollbackGitUpdate(opts, deploy, prevCommit) {
    try {
        await execAsync('git reset --hard ORIG_HEAD', opts);
        if (prevCommit) writeDeployCommit(deploy.root, prevCommit);
        try { await execAsync('npm install --no-audit --no-fund', opts); } catch {}
    } catch {}
}

async function performZipUpdate(client, m, opts, deploy) {
    await sendInteractive(client, m, fmt('Downloading the latest ADEZ XMD from GitHub (' + deploy.targetBranch + ') and installing dependencies...'));
    let AdmZip;
    try { AdmZip = (await import('adm-zip')).default; } catch { throw new Error('adm-zip missing. Run npm install.'); }
    const zipPath = path.join(deploy.root, '.adez-xmd_update.zip');
    const exRoot = path.join(deploy.root, '.adez-xmd_update');
    const res = await axios.get('https://github.com/' + deploy.repo + '/archive/refs/heads/' + deploy.targetBranch + '.zip', {
        responseType: 'arraybuffer', timeout: 120000, maxContentLength: Infinity, maxBodyLength: Infinity,
        headers: { 'User-Agent': 'ADEZ XMD' }
    });
    fs.writeFileSync(zipPath, Buffer.from(res.data));
    fs.rmSync(exRoot, { recursive: true, force: true });
    new AdmZip(zipPath).extractAllTo(exRoot, true);
    fs.rmSync(zipPath, { force: true });
    const repoName = deploy.repo.split('/').pop();
    let srcDir = path.join(exRoot, repoName + '-' + deploy.targetBranch);
    if (!fs.existsSync(srcDir)) {
        const dirs = fs.readdirSync(exRoot).map(d => path.join(exRoot, d)).filter(p => fs.statSync(p).isDirectory());
        if (dirs.length) srcDir = dirs[0];
    }
    // Dependencies FIRST: install the new tree while the running code is still
    // the old one. If this fails nothing needs to be reverted except the two
    // manifest files — the bot keeps running its current working state.
    const pkgBackup = {
        pkg: readJsonFile(path.join(deploy.root, 'package.json')),
        lock: readJsonFile(path.join(deploy.root, 'package-lock.json')),
    };
    try {
        fs.copyFileSync(path.join(srcDir, 'package.json'), path.join(deploy.root, 'package.json'));
        if (fs.existsSync(path.join(srcDir, 'package-lock.json'))) {
            fs.copyFileSync(path.join(srcDir, 'package-lock.json'), path.join(deploy.root, 'package-lock.json'));
        }
        await execAsync('npm install --no-audit --no-fund', opts);
    } catch (e) {
        if (pkgBackup.pkg != null) { try { fs.writeFileSync(path.join(deploy.root, 'package.json'), pkgBackup.pkg); } catch {} }
        if (pkgBackup.lock != null) { try { fs.writeFileSync(path.join(deploy.root, 'package-lock.json'), pkgBackup.lock); } catch {} }
        fs.rmSync(exRoot, { recursive: true, force: true });
        throw new UpdateFailed('dependencies could not be installed (' + cleanError(e) + ')');
    }
    fs.cpSync(srcDir, deploy.root, {
        recursive: true, force: true,
        filter: (src) => {
            const rel = path.relative(srcDir, src);
            if (!rel) return true;
            const top = rel.split(path.sep)[0];
            if (SKIP.has(top)) return false;
            if (rel.endsWith('.session')) return false;
            if (top === 'database' && rel.endsWith('.db')) return false;
            return true;
        }
    });
    fs.rmSync(exRoot, { recursive: true, force: true });
    // the archive was cut from the branch head at download time; record the
    // matching commit (tiny race if a push lands between download and this call)
    const headSha = await fetchRemoteHead(deploy.repo, deploy.targetBranch).catch(() => null);
    if (headSha) writeDeployCommit(deploy.root, headSha);
    return { fullHead: headSha };
}

// ── restart: only claim success when a mechanism actually fired ──────────────
// Completion prefix for the restart card, e.g. "Update applied — v2.0.1 @ 41d3440 —"
function doneLine(expectedSha, expectedVersion) {
    const ver = expectedVersion ? 'v' + expectedVersion : 'Update applied';
    const sha = expectedSha ? ' @ ' + shortSha(expectedSha) : '';
    return 'Update applied — ' + (expectedVersion ? ver + sha : ver) + ' —';
}

function pm2Available(root) {
    return new Promise((resolve) => {
        if (process.env.pm_id !== undefined) return resolve(true); // running under pm2
        exec('pm2 ping', { cwd: root, timeout: 8000 }, (err) => resolve(!err));
    });
}

async function smartRestart(client, m, deploy, { expectedSha, expectedVersion, via }) {
    const root = deploy.root;
    // Record what SHOULD be running after this restart; handlers/connectionHandler
    // verifies it on reconnect and reports the true outcome to the bot owner.
    writePendingUpdate(root, { sha: expectedSha || '', version: expectedVersion || '', via: via || '' });

    if (await pm2Available(root)) {
        const ok = await new Promise((resolve) => {
            exec('pm2 restart adez-xmd || pm2 restart all', { cwd: root, timeout: 20000 }, (err) => resolve(!err));
        });
        if (ok) {
            await sendInteractive(client, m, fmt(doneLine(expectedSha, expectedVersion) + ' Restarting via pm2.\nWhatsApp reconnects automatically in a few seconds,\nand you get a verification message with the version actually running.'));
            setTimeout(() => process.exit(0), 1500);
            return;
        }
    }
    const ok = await new Promise((resolve) => {
        try {
            const out = fs.openSync(path.join(root, 'bot.log'), 'a');
            const child = spawn('npm', ['start'], { cwd: root, detached: true, stdio: ['ignore', out, out], shell: process.platform === 'win32' });
            child.on('error', () => resolve(false));
            child.unref();
            setTimeout(() => resolve(true), 2500);
        } catch { resolve(false); }
    });
    if (ok) {
        await sendInteractive(client, m, fmt(doneLine(expectedSha, expectedVersion) + ' Restarting now.\nWhatsApp reconnects automatically and you get a verification\nmessage with the version actually running.'));
        setTimeout(() => process.exit(0), 1500);
        return;
    }
    // no pm2 and the detached start could not launch — do NOT exit; stay truthful
    client.sendMessage(m.chat, { react: { text: '⚠️', key: m.reactKey } }).catch(() => {});
    await sendInteractive(client, m, fmt('The update is in place, but the automatic restart failed.\nRestart the bot once manually to load it — WhatsApp reconnects\nautomatically and the version is then verified on reconnect.'));
}

// ── platform rebuild (only when the owner already configured credentials) ────
async function performPlatformRebuild(client, m, deploy) {
    const apiKey = getHerokuApiKey();
    const appName = herokuAppName;
    // Build from the SAME repo/branch the deployment tracks — not a hardcoded
    // fork/branch — so forks and feature branches rebuild from their own source.
    const tarball = 'https://github.com/' + deploy.repo + '/tarball/' + deploy.targetBranch;
    await axios.post('https://api.heroku.com/apps/' + appName + '/builds',
        { source_blob: { url: tarball, version: (await fetchRemoteHead(deploy.repo, deploy.targetBranch).catch(() => null)) || undefined } },
        { headers: { Authorization: 'Bearer ' + apiKey, Accept: 'application/vnd.heroku+json; version=3', 'Content-Type': 'application/json' }, timeout: 60000 });
    // The platform rebuilds and restarts with the new code; the pending marker
    // lets the reconnect handler confirm the new version once it is back.
    const expected = await fetchRemoteHead(deploy.repo, deploy.targetBranch).catch(() => null);
    writePendingUpdate(deploy.root, { sha: expected || '', version: readVersion(path.join(deploy.root, 'package.json')) || '', via: 'platform rebuild' });
    return sendInteractive(client, m, fmt('✅ Heroku auto-update started — building latest GitHub main now.\nThe bot restarts automatically when the build finishes and WhatsApp reconnects.'));
}

// ── main entry ───────────────────────────────────────────────────────────────
// mode: 'check' | 'update' | 'force'; owner bypasses the anti-spam cooldown.
// Status-only paths send one clean card; a real update runs the Toxic-MD-style
// progress flow (status → sync/install → restart) in ADEZ XMD branding, and the
// reconnect report closes the loop with the verified outcome.
export async function runUpdateCommand(context, { mode = 'update', isOwner = false } = {}) {
    const { client, m } = context;
    const root = process.cwd();
    const opts = { cwd: root, timeout: 300000, maxBuffer: 1024 * 1024 * 20 };

    client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});

    if (updateBusy) {
        client.sendMessage(m.chat, { react: { text: '⏳', key: m.reactKey } }).catch(() => {});
        return sendInteractive(client, m, fmt('An update is already running — please wait for it to finish.'));
    }
    const mutating = mode !== 'check';
    if (mutating && !isOwner && Date.now() - lastMutatingRun < MUTATING_COOLDOWN_MS) {
        const wait = Math.ceil((MUTATING_COOLDOWN_MS - (Date.now() - lastMutatingRun)) / 1000);
        client.sendMessage(m.chat, { react: { text: '⏳', key: m.reactKey } }).catch(() => {});
        return sendInteractive(client, m, fmt('An update ran recently — try again in ' + wait + 's to protect the bot from update spam.'));
    }

    updateBusy = true;
    let prevCommitSha = null; // surviving a failure: the commit to restore
    try {
        const deploy = await detectDeployment(opts);
        const v = await collectVersionInfo(deploy);
        const checkFailed = !v.botLatest && !v.remoteHead;
        const status = statusBlock(v).join('\n');
        const redeployNote = 'Your hosting platform deploys ADEZ XMD from GitHub — updates arrive when the app is redeployed from GitHub (connected apps deploy automatically on push).';
        const herokuSetup = 'Heroku auto-update is not set up yet.\nSet these in Heroku → Settings → Config Vars, then run .vupdate again:\n• HEROKU_APP_NAME = your Heroku app name\n• HEROKU_API_KEY = your Heroku API key (Heroku → Account Settings → API Key)\nNever share your API key in chat.';

        if (mode === 'check') {
            client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
            let verdict;
            if (checkFailed) {
                verdict = 'Could not reach GitHub just now — try again in a minute.';
            } else if (v.sync.botOutdated) {
                verdict = deploy.managed
                    ? 'A newer version is available on GitHub.\n' + redeployNote
                    : 'A newer version is available — run .update to apply it.';
            } else if (v.sync.unverified) {
                verdict = 'Version matches, but the running commit could not be verified.\nRun .update force to sync and verify.';
            } else {
                verdict = 'You are on the latest version.';
            }
            return sendInteractive(client, m, fmt(status + '\n\n' + verdict));
        }

        // ── mutating modes ──────────────────────────────────────────────────
        // Platform-managed deployments: never edit code inside the container.
        // The only real update path is the platform's own redeploy from GitHub.
        if (deploy.managed) {
            client.sendMessage(m.chat, { react: { text: checkFailed || (!v.sync.botOutdated && !v.sync.unverified) ? '✅' : '⬆️', key: m.reactKey } }).catch(() => {});
            if (deploy.rebuildable && (v.sync.botOutdated || mode === 'force')) {
                // The owner already configured platform credentials: trigger a
                // real rebuild through the platform's own API (no setup asked
                // from the user, no credentials ever shown).
                return await performPlatformRebuild(client, m, deploy);
            }
            if (!v.sync.botOutdated && !v.sync.unverified && !checkFailed) {
                if (mode === 'force' && (process.env.DYNO || process.env.HEROKU) && !deploy.rebuildable)
                    return sendInteractive(client, m, fmt(status + '\n\n' + herokuSetup));
                return sendInteractive(client, m, fmt(status + '\n\nYou are on the latest version.'));
            }
            if (checkFailed) {
                return sendInteractive(client, m, fmt(status + '\n\nCould not reach GitHub just now — nothing was changed. Try again in a minute.'));
            }
            return sendInteractive(client, m, fmt(status
                + '\n\nA newer version is available on GitHub.\n' + ((process.env.DYNO || process.env.HEROKU) && !deploy.rebuildable ? herokuSetup : redeployNote)
                + '\n\nNothing was changed here — your session, settings and data are untouched.'));
        }

        // Persistent checkout (own server / panel disk): update in place.
        if (!v.sync.botOutdated && !v.sync.unverified && mode !== 'force') {
            client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
            if (checkFailed) {
                return sendInteractive(client, m, fmt(status + '\n\nCould not reach GitHub to verify the latest commit — nothing was changed. Run .update force to sync and be certain.'));
            }
            if (!v.sync.commitKnown) {
                return sendInteractive(client, m, fmt(status + '\n\nVersions match, but the running commit could not be verified.\nRun .update force to sync and verify.'));
            }
            return sendInteractive(client, m, fmt(status + '\n\nYou are on the latest version — verified at commit ' + shortSha(v.localCommit) + '.'));
        }
        if (checkFailed && mode !== 'force') {
            client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, fmt(status + '\n\nCould not reach GitHub to check for updates.\nNothing was changed. Try again, or use .update force.'));
        }

        lastMutatingRun = Date.now();
        prevCommitSha = deploy.isGit ? await localHeadSha({ cwd: root, timeout: 15000 }) : readDeployCommit(root);
        await sendInteractive(client, m, fmt(status + '\n\nUpdating' + (mode === 'force' ? ' (forced sync)' : '') + ' to the latest ADEZ XMD...'));
        let expectedSha = null;
        let via = 'direct update';
        if (deploy.isGit) {
            const r = await performGitUpdate(client, m, opts, deploy);
            expectedSha = r.fullHead || null;
        } else {
            const r = await performZipUpdate(client, m, opts, deploy);
            expectedSha = r.fullHead || null;
            via = 'GitHub sync';
        }

        client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
        await smartRestart(client, m, deploy, {
            expectedSha,
            expectedVersion: readVersion(path.join(root, 'package.json')),
            via,
        });
    } catch (e) {
        client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        let extra = '';
        if (e instanceof UpdateFailed && e.rollback) {
            // put the checkout back to the last working state before reporting
            const deploy = await detectDeployment({ cwd: process.cwd(), timeout: 60000 }).catch(() => null);
            if (deploy?.isGit) await rollbackGitUpdate({ cwd: deploy.root, timeout: 300000 }, deploy, prevCommitSha);
            extra = ' The previous version was restored — the bot keeps running unchanged.';
        }
        return sendInteractive(client, m, fmt('Update failed: ' + cleanError(e) + '.' + extra + '\nYour session and data are untouched.'));
    } finally {
        updateBusy = false;
    }
}


// ── Heroku auto-update ───────────────────────────────────────────────────────
// When HEROKU_API_KEY + HEROKU_APP_NAME are set, check GitHub main every
// 15 minutes (AUTO_UPDATE=false disables). Redeploys via Heroku API only when
// the running commit is known and differs — unknown commit never loops.
let autoStarted = false;
export function startHerokuAutoUpdate() {
    if (autoStarted) return;
    if (!(process.env.DYNO || process.env.HEROKU)) return;
    if (String(process.env.AUTO_UPDATE || 'true').toLowerCase() === 'false') return;
    if (!platformRebuildPossible()) { console.log('[auto-update] Set HEROKU_APP_NAME + HEROKU_API_KEY for Heroku auto-update.'); return; }
    autoStarted = true;
    const check = async () => {
        if (updateBusy) return;
        try {
            const deploy = await detectDeployment({ cwd: process.cwd(), timeout: 60000 });
            const v = await collectVersionInfo(deploy);
            if (v.sync.botOutdated && v.localCommit && v.remoteHead) {
                console.log('[auto-update] New commit ' + shortSha(v.remoteHead) + ' — redeploying on Heroku...');
                updateBusy = true;
                try { await performPlatformRebuild({ sendMessage: async () => {} }, { chat: '' }, deploy); }
                finally { updateBusy = false; }
            }
        } catch (e) { console.log('[auto-update] check failed:', cleanError(e)); }
    };
    setTimeout(check, 60 * 1000).unref?.();
    setInterval(check, 15 * 60 * 1000).unref?.();
    console.log('[auto-update] Heroku auto-update on (checks GitHub main every 15 min).');
}
