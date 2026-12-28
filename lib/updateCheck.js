// Shared update-detection helpers for the ADEZ XMD updater.
// Pure logic + GitHub probes + .deploy_commit IO only — no bot/boot dependencies,
// so the update decision can be unit-tested without starting the bot.
import fs from 'fs';
import path from 'path';
import axios from 'axios';
import { exec as cpExec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(cpExec);

export const DEPLOY_COMMIT_FILE = '.deploy_commit';

const REPO_RE = /^[\w.~-]+\/[\w.~-]+$/;
const BRANCH_RE = /^[\w.~-]+$/;

// Legacy semver-ish comparison; kept identical to the previous behaviour.
export function cmpVer(a, b) {
    const pa = String(a).split('-')[0].split('.').map(n => parseInt(n, 10) || 0);
    const pb = String(b).split('-')[0].split('.').map(n => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
    }
    return 0;
}

// package.json version currently on the repo's default branch (no auth needed).
export async function fetchLatestVersion(repo, branch, timeout = 20000) {
    const res = await axios.get('https://raw.githubusercontent.com/' + repo + '/' + branch + '/package.json', {
        timeout,
        headers: { 'User-Agent': 'ADEZ XMD' }
    });
    return res.data?.version || null;
}

// Latest commit SHA on the repo's default branch. Prefers the GitHub API; falls
// back to the git protocol, because api.github.com is rate-limited to 60
// unauthenticated requests/hour per IP — commonly exhausted on shared hosting.
export async function fetchRemoteHead(repo, branch = 'main', timeout = 20000) {
    if (!REPO_RE.test(repo) || !BRANCH_RE.test(branch)) throw new Error('invalid repo or branch');
    try {
        const res = await axios.get('https://api.github.com/repos/' + repo + '/commits/' + branch, {
            timeout,
            headers: { 'User-Agent': 'ADEZ XMD', Accept: 'application/vnd.github+json' }
        });
        return res.data?.sha || null;
    } catch {
        // no REST quota on the git smart-HTTP transport; works outside any repo too
        const { stdout } = await execAsync(
            `git ls-remote https://github.com/${repo}.git refs/heads/${branch}`,
            { timeout: timeout + 10000 }
        );
        const sha = (stdout || '').trim().split(/\s+/)[0];
        return /^[0-9a-f]{40}$/.test(sha) ? sha : null;
    }
}

// Commit the deployed files actually correspond to. Git deployments read HEAD;
// zip deployments keep a record written by the updater after each successful sync.
export function readDeployCommit(root) {
    try { return fs.readFileSync(path.join(root, DEPLOY_COMMIT_FILE), 'utf8').trim() || null; } catch { return null; }
}

export function writeDeployCommit(root, sha) {
    try { fs.writeFileSync(path.join(root, DEPLOY_COMMIT_FILE), String(sha || '').trim() + '\n'); } catch {}
}

// Decide whether the deployed ADEZ XMD code lags the repository.
// Commit comparison wins when both SHAs are known — a version bump is NOT required
// to detect new commits. When the remote commit is known but the deployment has no
// commit record, the result is `unverified`: the caller must not claim "up to date".
export function evaluateBotSync({ botLocal, botLatest, localCommit, remoteHead }) {
    if (localCommit && remoteHead) {
        return { commitKnown: true, unverified: false, botOutdated: localCommit !== remoteHead };
    }
    const versionOutdated = !botLocal || (botLatest ? cmpVer(botLatest, botLocal) > 0 : false);
    return {
        commitKnown: false,
        unverified: Boolean(remoteHead) && !localCommit,
        botOutdated: versionOutdated
    };
}
