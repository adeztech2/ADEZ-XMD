import { getGroupSettings, updateGroupSetting, getGroupSettingsFresh, getWarnLimit } from '../../database/config.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

const fmt = (msg) => `${legacyCard(`ANTIGROUPSTATUS`, `${msg}`)}`;

const validModes = ['off', 'warn', 'kick', 'delete'];

export default {
    name: 'antigroupstatus',
    aliases: ['antigcstatus', 'ags', 'nogroupstatus', 'blockgcstatus'],
    description: 'Toggle anti-group-status protection. Usage: .antigroupstatus warn|kick|delete|off',
    run: async (context) => {
        const { client, m, args, prefix } = context;
        if (!m.chat?.endsWith('@g.us')) {
            return sendInteractive(client, m, fmt('This command is for groups only.'));
        }
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

        const val = (args[0] || '').toLowerCase();
        const gs = await getGroupSettings(m.chat);
        const current = gs?.antigroupstatus || 'off';

        const normalised =
            val === 'on' || val === 'enable' || val === 'enabled' || val === 'activate' || val === 'true' || val === '1' || val === 'yes' ? 'delete' :
            val === 'disable' || val === 'disabled' || val === 'deactivate' || val === 'false' || val === '0' || val === 'no' || val === 'stop' ? 'off' :
            val;

        if (!normalised) {
            const modeLabel =
                current === 'warn'   ? 'WARN ⚠️'   :
                current === 'kick'   ? 'KICK 🚫'   :
                current === 'delete' ? 'DELETE 🗑️' : 'OFF ❌';
            await client.sendMessage(m.chat, { react: { text: '📋', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, fmt(
                `Status: *${modeLabel}*

Watches this group for group
statuses and punishes non-admins
who post one.

Usage:
*${prefix}antigroupstatus warn*   → warn first, kick on repeat
*${prefix}antigroupstatus kick*   → delete + instant kick
*${prefix}antigroupstatus delete* → delete only, no punishment
*${prefix}antigroupstatus off*    → disable`
            ));
        }

        if (!validModes.includes(normalised)) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, fmt(`Invalid option: *${val}*
Use: *warn*, *kick*, *delete*, or *off*`));
        }

        if (current === normalised) {
            await client.sendMessage(m.chat, { react: { text: '⚠️', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, fmt(`Antigroupstatus is already *${normalised.toUpperCase()}*. Pay attention.`));
        }

        await updateGroupSetting(m.chat, 'antigroupstatus', normalised);
        await getGroupSettingsFresh(m.chat);
        await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});

        const warnLimit = await getWarnLimit(m.chat);
        const desc =
            normalised === 'off'    ? 'Anti-Group Status *DISABLED ❌*\nGroup statuses are now allowed.' :
            normalised === 'warn'   ? `Anti-Group Status set to *WARN ⚠️*
Message deleted + sender warned.
At *${warnLimit}* warns they're auto-kicked.` :
            normalised === 'kick'   ? 'Anti-Group Status set to *KICK 🚫*\nNon-admins posting = Instant kick.' :
                                     'Anti-Group Status set to *DELETE 🗑️*\nMessage deleted, no warning or kick.';
        return sendInteractive(client, m, fmt(desc));
    }
};
