import { getGroupSettings, updateGroupSetting, getWarnLimit } from '../../database/config.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    const { client, m, args, isAdmin, isBotAdmin } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

    const fmt = (msg) => `${legacyCard(`ANTISTATUSMENTION`, `${msg}`)}`;

    if (!m.isGroup) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return await client.sendMessage(m.chat, { text: fmt('Groups only, genius. 😤') });
    }

    if (!isAdmin) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return await client.sendMessage(m.chat, { text: fmt("Admins only. You're not special enough. 😒") });
    }

    if (!isBotAdmin) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return await client.sendMessage(m.chat, { text: fmt("Make me admin first. I can't delete messages without power. 🙄") });
    }

    try {
        const groupSettings = await getGroupSettings(m.chat);
        const value = args.join(" ").toLowerCase();
        const validModes = ["off", "warn", "kick"];

        if (validModes.includes(value)) {
            const currentMode = String(groupSettings.antistatusmention || "off").toLowerCase();
            if (currentMode === value) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return await client.sendMessage(m.chat, { text: fmt(`AntiStatusMention is already *${value.toUpperCase()}*. Pay attention. 😒`) });
            }
            await updateGroupSetting(m.chat, 'antistatusmention', value);
            const desc =
                value === 'off' ? 'Status mentions are now allowed. Hope that\'s intentional. 🙄' :
                value === 'warn' ? `Status mentions deleted + user warned.
Hit the warn limit and they\'re KICKED. 😈` :
                'Status mention = Instant kick. Zero tolerance. 😈';
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return await client.sendMessage(m.chat, { text: fmt(`✅ AntiStatusMention set to *${value.toUpperCase()}*.
${desc}`) });
        }

        const currentMode = String(groupSettings.antistatusmention || "off").toUpperCase();
        const warnLimit = await getWarnLimit(m.chat);

        await client.sendMessage(m.chat, {
            text: fmt(`Current mode: *${currentMode}*
Warn limit: *${warnLimit}* (set with .setwarncount)

📖 *How to use:*
.antistatusmention off — Allow status mentions
.antistatusmention warn — Delete + warn user
.antistatusmention kick — Delete + instant kick

In warn mode, hitting the limit
= auto kick. 😈

Aliases: .antimention`)
        });
    } catch (error) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        console.error("AntiStatusMention command error:", error);
        await client.sendMessage(m.chat, { text: fmt('Something broke. Try again. 😤') });
    }
};
