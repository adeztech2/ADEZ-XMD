import { getGroupSettings, updateGroupSetting, getWarnLimit } from '../../database/config.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    const { client, m, args, isAdmin, isBotAdmin, prefix } = context;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

    const fmt = (msg) => `${legacyCard(`ANTILINK`, `${msg}`)}`;

    if (!m.isGroup) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return await client.sendMessage(m.chat, { text: fmt('Groups only, genius.') });
    }

    if (!isAdmin) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return await client.sendMessage(m.chat, { text: fmt("Admins only. You're not special enough.") });
    }

    if (!isBotAdmin) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return await client.sendMessage(m.chat, { text: fmt("Make me admin first. I can't enforce rules without power.") });
    }

    try {
        const groupSettings = await getGroupSettings(m.chat);
        let value = args.join(" ").toLowerCase().trim();
        if (value === 'on' || value === 'enable' || value === 'enabled' || value === 'true' || value === '1' || value === 'yes' || value === 'delete') value = 'delete';
        if (value === 'disable' || value === 'disabled' || value === 'false' || value === '0' || value === 'no' || value === 'stop') value = 'off';
        const validModes = ["off", "warn", "kick", "delete"];

        if (validModes.includes(value)) {
            const currentMode = String(groupSettings.antilink || "off").toLowerCase();
            if (currentMode === value) {
                await client.sendMessage(m.chat, { react: { text: '⚠️', key: m.reactKey } }).catch(() => {});
                return await client.sendMessage(m.chat, { text: fmt(`Antilink is already set to *${value.toUpperCase()}*. Pay attention.`) });
            }
            await updateGroupSetting(m.chat, 'antilink', value);
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
            const desc =
                value === 'off' ? "Links are now allowed. Hope you know what you're doing." :
                value === 'warn' ? `Links will be deleted and sender warned.
At the warn limit they're KICKED.` :
                value === 'delete' ? "Links will be deleted only. No warn or kick." :
                'Links = Instant kick. No second chances.';
            return await client.sendMessage(m.chat, { text: fmt(`Antilink set to *${value.toUpperCase()}*.
${desc}`) });
        }

        const currentMode = String(groupSettings.antilink || "off").toUpperCase();
        const warnLimit = await getWarnLimit(m.chat);
        const bodyText = fmt(`Current mode: *${currentMode}*
Warn limit: *${warnLimit}* warns before kick

Usage: ${prefix}antilink off | on | delete | warn | kick

off — Allow links
on / delete — Delete link only
warn — Delete link + warn the sender. After *${warnLimit}* warns they're auto-kicked.
kick — Delete link + instant kick

To allow a specific link use: ${prefix}trustlink <link>
This current group link is excluded always and will not be flagged by antilink!

Change warn limit: ${prefix}setwarncount <number>
Example: ${prefix}setwarncount 5`);

        await client.sendMessage(m.chat, { react: { text: '📋', key: m.reactKey } });
        return await client.sendMessage(m.chat, { text: bodyText });
    } catch (error) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        console.error("Antilink command error:", error);
        await client.sendMessage(m.chat, { text: fmt('Something broke. Try again.') });
    }
};