// lib/anticall.js — modular call-stanza handler.
//
// Behavior (wired from index.js via createAnticall()):
//   - Gate on the `anticall` setting (on/off via plugins/Settings/anticall.js)
//   - Reject the incoming call, always
//   - Warn the caller on every rejected call
//   - Block (ban) the caller after 3 calls within one hour — fair-warning rule
//   - Never reject/warn/ban the bot owner or sudo users
//   - cleanup() prunes expired call windows and bounds the dedupe cache
//
// All bot capabilities are injected as dependencies; this module has no
// direct imports from the bot internals.

export function createAnticall({
    getSettings,
    getSudo,
    getBanned,
    ban,
    isOwner,
    normalizeNumber,
    resolveJid,
    reject,
    send
}) {
    const MAX_CALLS = 3;
    const WINDOW_MS = 60 * 60 * 1000; // one hour
    const MAX_TRACKED_CALLERS = 500;  // bounds memory if spammed with callers

    // callerNumber -> array of call timestamps inside the current window
    const callTimes = new Map();
    // call-id dedupe: WhatsApp may deliver the same call stanza more than once
    const seenCallIds = new Set();

    function prune() {
        const now = Date.now();
        for (const [num, times] of callTimes) {
            const fresh = times.filter((t) => now - t < WINDOW_MS);
            if (fresh.length) callTimes.set(num, fresh);
            else callTimes.delete(num);
        }
        while (seenCallIds.size > 500) {
            // drop the oldest ids (Set iterates in insertion order)
            seenCallIds.delete(seenCallIds.values().next().value);
        }
    }

    async function onCallStanza(json) {
        const settings = await getSettings();
        if (!settings?.anticall || settings?.autocall) return; // autocall answers instead

        const content = json?.content?.[0];
        const callId = content?.attrs?.['call-id'];
        let callerJid = content?.attrs?.['call-creatorAlt'] || content?.attrs?.['call-creator'];
        if (!callId || !callerJid) return;
        if (callerJid.endsWith('@g.us')) return;

        if (seenCallIds.has(callId)) return;
        seenCallIds.add(callId);

        callerJid = resolveJid(callerJid) || callerJid;
        const callerNumber = normalizeNumber(callerJid);
        if (!callerNumber) return;

        // the bot owner and sudo users are never punished
        try { if (typeof isOwner === 'function' && isOwner(callerJid)) return; } catch {}
        try {
            const sudo = (await getSudo()) || [];
            const sudoNorm = sudo.map((s) => {
                try { return normalizeNumber(String(s)); } catch { return String(s); }
            });
            if (sudoNorm.includes(callerNumber)) return;
        } catch {}

        // reject the call itself, every time
        try { await reject(callId, callerJid); } catch {}

        const now = Date.now();
        const times = (callTimes.get(callerNumber) || []).filter((t) => now - t < WINDOW_MS);
        times.push(now);
        callTimes.set(callerNumber, times);
        if (callTimes.size > MAX_TRACKED_CALLERS) prune();

        if (times.length >= MAX_CALLS) {
            // third call within the window — block them from the bot
            let alreadyBanned = false;
            try {
                const banned = (await getBanned()) || [];
                alreadyBanned = banned.includes(callerNumber);
            } catch {}
            if (!alreadyBanned) {
                try { await send(callerJid, { text: '> You have been blocked from the bot for repeated calling. ⛔' }); } catch {}
                try { await ban(callerNumber); } catch {}
            }
            return;
        }

        const warningsLeft = MAX_CALLS - times.length;
        const warnText = warningsLeft > 0
            ? `> Calling without permission is highly prohibited ⚠️!
> Warning ${times.length}/${MAX_CALLS} — you will be blocked after ${MAX_CALLS} calls in an hour.`
            : '> Calling without permission is highly prohibited ⚠️!';
        try { await send(callerJid, { text: warnText }); } catch {}
    }

    return {
        onCallStanza,
        cleanup: prune
    };
}

export default createAnticall;
