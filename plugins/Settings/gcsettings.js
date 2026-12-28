import { getGroupSettings } from '../../database/config.js';
import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    await ownerMiddleware(context, async () => {
        const { client, m } = context;

        const jid = m.chat;

        if (!jid.endsWith('@g.us')) {
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return await sendInteractive(client, m, `${legacyCard(`GCSETTINGS`, `This command is for groups only.`)}`);
        }

        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });
        let groupSettings = await getGroupSettings(jid);

        if (!groupSettings) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return await sendInteractive(client, m, `${legacyCard(`GCSETTINGS`, `No group settings found. Configure something first!`)}`);
        }

        const on = (v) => (v ? '✅ ON' : '❌ OFF');
        const mode = (v) => (!v || v === 'off' ? '❌ OFF' : `✅ ${String(v).toUpperCase()}`);
        let response = `${legacyCard(`GROUP SETTINGS`, ``)}`;
        response += `Antilink: ${mode(groupSettings.antilink)}
`;
        response += `Antidelete: ${on(groupSettings.antidelete)}
`;
        response += `Events: ${on(groupSettings.events)}
`;
        response += `Antitag: ${on(groupSettings.antitag)}
`;
        response += `GCPresence: ${on(groupSettings.gcpresence)}
`;
        response += `Antiforeign: ${on(groupSettings.antiforeign)}
`;
        response += `Antidemote: ${on(groupSettings.antidemote)}
`;
        response += `Antipromote: ${on(groupSettings.antipromote)}
`;
        response += `Welcome: ${on(groupSettings.welcome)}
`;
        response += `Goodbye: ${on(groupSettings.goodbye)}
`;
        response += `Antibadword: ${mode(groupSettings.antibadword)}
`;
        response += `Antigroupstatus: ${mode(groupSettings.antigroupstatus)}
`;
        response += `━━━━━━━━━━`;

        await sendInteractive(client, m, response);
        await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
    });
};
