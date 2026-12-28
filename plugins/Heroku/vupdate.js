// .vupdate — owner-only forced update (legacy Heroku-folder variant, now routed
// through the shared engine in lib/updater.js so behaviour matches .update).
import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { runUpdateCommand } from '../../lib/updater.js';

export default async (context) => {
    return ownerMiddleware(context, async () => {
        return runUpdateCommand(context, { mode: 'force', isOwner: true });
    });
};
