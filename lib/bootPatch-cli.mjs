// Runs the Baileys boot patches at npm postinstall time, so the patched files
// are PERMANENT for the installed node_modules and runtime boots find nothing
// left to do (runBootPatches logs only when it changes something — after
// postinstall it stays silent).
//
// Advisory only: always exits 0 so a patch failure can never fail dependency
// installation; index.js re-applies idempotently in-process as a safety net.
import { runBootPatches } from './bootPatch.js';

try {
  await runBootPatches();
} catch (e) {
  console.log('[PostInstallPatch] ⚠️ skipped (non-fatal):', e?.message || e);
}
process.exit(0);
