import fs from 'fs';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    const { client, m, participants } = context;

    if (!m.isGroup) {
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return sendInteractive(client, m, `${legacyCard(`ERROR`, `Command meant for groups.`)}`);
    }

    try {
        const gcdata = await client.groupMetadata(m.chat);
        const vcard = gcdata.participants
            .map((a, i) => {
                const number = a.id.split('@')[0];
                return `BEGIN:VCARD
VERSION:3.0
FN:[${i}] +${number}
TEL;type=CELL;type=VOICE;waid=${number}:+${number}
END:VCARD`;
            })
            .join('\n');

        const cont = './contacts.vcf';

        await sendInteractive(client, m, `${legacyCard(`VCF`, `A moment, ADEZ XMD is compiling
${gcdata.participants.length} contacts into a VCF...`)}`);

        await fs.promises.writeFile(cont, vcard);
        await sendInteractive(client, m, `${legacyCard(`VCF`, `Import this VCF in a separate
email account to avoid messing
with your contacts...`)}`);

        await client.sendMessage(
            m.chat,
            {
                document: fs.readFileSync(cont),
                mimetype: 'text/vcard',
                fileName: 'Group contacts.vcf',
                caption: `${legacyCard(`VCF`, `VCF for ${gcdata.subject}
${gcdata.participants.length} contacts`)}`
            },
            { ephemeralExpiration: 86400 }
        );

        await fs.promises.unlink(cont);
    } catch (error) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        console.error(`VCF error: ${error.message}`);
        await sendInteractive(client, m, `${legacyCard(`ERROR`, `Failed to generate VCF.
Try again later.`)}`);
    }
};
