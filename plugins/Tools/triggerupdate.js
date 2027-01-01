// .triggerupdate — legacy alias kept for backward compat; owner-only.
// Runs the shared update engine (lib/updater.js) without the version checks
// that gate the plain .update flow — same mechanism, forced sync.
import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { runUpdateCommand } from '../../lib/updater.js';

export default {
    name: 'triggerupdate',
    aliases: [],
    description: 'Owner alias kept for backward compat — forces an update sync (use .update instead)',
    run: async (context) => {
        return ownerMiddleware(context, async () => {
            return runUpdateCommand(context, { mode: 'force', isOwner: true });
        });
    }
};
