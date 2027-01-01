// Pairing-code request guard.
//
// Every requestPairingCode() IQ makes WhatsApp push an "Enter code to link
// new device" notification to the target phone. The pairing block inside
// startToxic() re-runs on every reconnect (watchdog cycles, connection
// closes, keep-alive respawns), so a deployment with a missing or rejected
// SESSION and PAIRING_NUMBER/OWNER_NUMBER set used to request a fresh
// pairing code on EVERY loop iteration — the source of the endless
// "Enter code to link new device" notifications on the owner's phone.
//
// This guard bounds those requests: a cooldown between attempts plus a hard
// cap, persisted to disk so the limits survive reconnects, supervisor
// respawns and platform restarts (a fresh deploy resets them, which is
// exactly when a new code is legitimately needed). It suppresses nothing
// else and never touches a registered session: once the bot is linked, the
// caller's condition skips pairing entirely.
//
// Request counting policy: a request is recorded only when WhatsApp ACCEPTS
// it (requestPairingCode resolved) — that is the moment the notification is
// actually sent. Failed attempts (socket died first, rate-overlimit) send
// nothing to the phone, so they do not burn the cap.
//
// Privacy: logs carry the call source and a masked number (last 3 digits)
// only — never the full number, never session values, never the pairing
// code itself.
import fs from 'fs';
import path from 'path';

const MASK = (n) => (String(n || '').length > 3 ? '•••' + String(n).slice(-3) : '•••');

export function createPairingGuard({ stateFile, max, cooldownMs, log = (m) => console.log(m) } = {}) {
  // Explicit checks, not `||` chains: 0 is a meaningful value for both
  // options (an env cooldown of 0ms, or an explicit max) and must not be
  // silently replaced by the defaults.
  const envMax = parseInt(process.env.PAIRING_MAX_REQUESTS || '', 10);
  const MAX = (Number.isFinite(envMax) && envMax > 0) ? envMax : (Number.isFinite(max) && max > 0 ? max : 5);
  const envCooldown = parseInt(process.env.PAIRING_COOLDOWN_MS || '', 10);
  const COOLDOWN_MS = (Number.isFinite(envCooldown) && envCooldown >= 0) ? envCooldown
    : (Number.isFinite(cooldownMs) && cooldownMs >= 0 ? cooldownMs : 10 * 60 * 1000);
  let state = { count: 0, lastAt: 0 };
  try { state = { ...state, ...JSON.parse(fs.readFileSync(stateFile, 'utf8')) }; } catch {}
  const persist = () => {
    try {
      fs.mkdirSync(path.dirname(stateFile), { recursive: true });
      fs.writeFileSync(stateFile, JSON.stringify(state));
    } catch {}
  };

  function verdict() {
    const wait = COOLDOWN_MS - (Date.now() - state.lastAt);
    if (wait > 0) return { ok: false, reason: `cooldown active (${Math.ceil(wait / 1000)}s left)` };
    if (state.count >= MAX) return { ok: false, reason: `request cap reached (${state.count}/${MAX})` };
    return { ok: true };
  }

  // Decide whether a pairing-code request may go out now. `source` names the
  // caller path (diagnostics only). Returns true when the caller should send;
  // a false answer already logged the honest reason.
  function canRequest(source) {
    const v = verdict();
    if (v.ok) return true;
    log(`📵 [PAIRING] pairing-code request suppressed — ${v.reason}. The phone will NOT get another "Enter code to link new device" notification from this. To pair: set a valid SESSION (pairing site → deployment env) and restart, or delete ${stateFile} to open a fresh pairing window.`);
    return false;
  }

  // Record that a request went out and WhatsApp will show the notification.
  // Called AFTER requestPairingCode resolved (see the counting policy above).
  function markRequested(source, targetNumber) {
    state.count += 1;
    state.lastAt = Date.now();
    persist();
    log(`🔐 [PAIRING] pairing-code request #${state.count}/${MAX} — source: ${source}, target: ${MASK(targetNumber)} — WhatsApp will show one "Enter code to link new device" notification for this.`);
    if (state.count >= MAX) {
      log(`📵 [PAIRING] request cap reached (${state.count}/${MAX}) — this deployment stops requesting pairing codes until a valid SESSION is set or ${stateFile} is deleted. The pairing website remains the normal way to get a session.`);
    }
  }

  return { canRequest, markRequested };
}
