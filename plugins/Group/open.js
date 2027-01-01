import middleware from '../../utils/botUtil/middleware.js';
import { parseDelay, scheduleAction, cancelScheduled } from '../../lib/groupTimers.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    await middleware(context, async () => {
        const { client, m, args } = context;
        const delayMs = parseDelay(args?.[0]);
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

        if (delayMs !== null) {
            const label = args[0];
            cancelScheduled(m.chat, 'open');
            scheduleAction(m.chat, 'open', delayMs, async () => {
                try {
                    await client.groupSettingUpdate(m.chat, 'not_announcement');
                    await sendInteractive(client, m, `${legacyCard(`OPENED`, `⏰ Scheduled open executed!
Group is now open.`)}`);
                } catch {}
            });
            await client.sendMessage(m.chat, { react: { text: '⏰', key: m.reactKey } });
            return m.reply(`${legacyCard(`TIMER SET`, `⏰ Group will open in *${label}*.
Use .open to cancel & open now.`)}`);
        }

        try {
            cancelScheduled(m.chat, 'open');
            await client.groupSettingUpdate(m.chat, 'not_announcement');
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
            m.reply(`${legacyCard(`OPENED`, `Group opened. Everyone can send messages.`)}`);
        } catch (e) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            m.reply(`Failed to open group: ${e.message?.slice(0, 60)}`);
        }
    });
};
