import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { legacyCard } from '../../lib/brand.js';

export default async (context) => {

    await ownerMiddleware(context, async () => {

    const { client, m } = context;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

const Myself = await client.decodeJid(client.user.id);

    const {
                readreceipts,
                profile,
                status,
                online,
                last,
                groupadd,
                calladd
        } = await client.fetchPrivacySettings(true);

        const fnn = `${legacyCard(`PRIVACY SETTINGS`, `Name: ${client.user.name}
Online: ${online}
Profile Picture: ${profile}
Last Seen: ${last}
Read Receipt: ${readreceipts}
Group Add: ${groupadd}
Status: ${status}
Call Add: ${calladd}`)}`;

const avatar = await client.profilePictureUrl(Myself, 'image').catch(_ => 'https://telegra.ph/file/b34645ca1e3a34f1b3978.jpg');

await client.sendMessage(m.chat, { image: { url: avatar}, caption: fnn})

})

}

