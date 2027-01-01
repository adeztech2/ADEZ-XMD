import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    await ownerMiddleware(context, async () => {
        const { client, m, text, args, Owner, botname } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

        if (!botname) {
            console.error(`Join-Error: botname missing in context.`);
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m,
                `${legacyCard(`JOINGC`, `
Missing botname in context.
Contact the developer.`)}`
            );
        }

        if (!Owner) {
            console.error(`Join-Error: Owner missing in context.`);
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m,
                `${legacyCard(`JOINGC`, `
Missing owner in context.
Contact the developer.`)}`
            );
        }

        let raw = (text && text.trim()) || (m.quoted && ((m.quoted.text) || (m.quoted && m.quoted.caption))) || "";
        raw = String(raw || "").trim();

        if (!raw) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m,
                `${legacyCard(`USAGE`, `Provide a real group invite link
or reply to one.
Example: *${args && args[0] ? args[0] : '.join https://chat.whatsapp.com/abcdef..'}*`)}`
            );
        }

        const urlRegex = /(?:https?:\/\/)?chat\.whatsapp\.com\/([A-Za-z0-9_-]+)/i;
        const match = raw.match(urlRegex);
        let inviteCode = match ? match[1] : null;

        if (!inviteCode) {
            const token = raw.split(/\s+/)[0];
            if (/^[A-Za-z0-9_-]{8 }$/.test(token)) {
                inviteCode = token;
            }
        }

        if (!inviteCode) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m,
                `${legacyCard(`JOINGC`, `
That ain't a valid link or invite
code. Don't waste my time.`)}`
            );
        }

        inviteCode = inviteCode.replace(/\?.*$/, '').trim();

        try {
            const info = await client.groupGetInviteInfo(inviteCode);
            const subject = info?.subject || info?.groupMetadata?.subject || "Unknown Group";

            await client.groupAcceptInvite(inviteCode);
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
            return sendInteractive(client, m,
                `${legacyCard(`JOINED`, `Joined: *${subject}*
Don't spam, or I'll ghost you.
— ${botname}`)}`
            );
        } catch (error) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            console.error(`[JOIN-ERROR] invite=${inviteCode}`, error && (error.stack || error));

            const status =
                (error && error.output && error.output.statusCode) ||
                error?.statusCode ||
                error?.status ||
                (error?.data && (error.data.status || error.data)) ||
                (error?.response && error.response.status) ||
                null;

            if (status === 400 || status === 404) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m,
                    `${legacyCard(`JOINGC`, `
Group does not exist or the link
is invalid. Check the link and try again.`)}`
                );
            }
            if (status === 401) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m,
                    `${legacyCard(`JOINGC`, `
I was previously removed from that
group. I can't rejoin using this link.`)}`
                );
            }
            if (status === 409) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m,
                    `${legacyCard(`JOINGC`, `
I'm already in that group, genius.
You trying to confuse me?`)}`
                );
            }
            if (status === 410) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m,
                    `${legacyCard(`JOINGC`, `
That invite link was reset. Get a
fresh one and try again.`)}`
                );
            }
            if (status === 403) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m,
                    `${legacyCard(`JOINGC`, `
I don't have permission to join
that group. Maybe it's private.`)}`
                );
            }
            if (status === 500) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m,
                    `${legacyCard(`JOINGC`, `
That group is full or server error.
Try later or check the link.`)}`
                );
            }

            const shortMsg = (error && (error.message || (typeof error === 'string' ? error : 'Unknown error'))) || 'Unknown error';
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m,
                `${legacyCard(`FAILED`, `Failed to join: ${shortMsg}
Check the link or try again.`)}`
            );
        }
    });
};
