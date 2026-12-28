// .update — public command. Anyone can run it; the shared engine in
// lib/updater.js serializes runs, applies updates safely (session, credentials
// and user data are never touched) and reports success/failure truthfully.
import { runUpdateCommand } from '../../lib/updater.js';

export default {
    name: 'update',
    aliases: ['botupdate', 'selfupdate', 'checkupdate', 'upd'],
    description: 'Check and update ADEZ XMD — .update check to only compare versions, .update force to resync. Available to every user.',
    run: async (context) => {
        const { args } = context;
        const sub = (args?.[0] || '').toLowerCase();
        const mode = sub === 'check' ? 'check' : sub === 'force' ? 'force' : 'update';
        return runUpdateCommand(context, { mode, isOwner: !!context.Owner });
    }
};
