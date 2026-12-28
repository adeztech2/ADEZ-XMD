import { uploadToUrl } from '../../lib/toUrl.js';
import { sendInteractive } from '../../lib/sendInteractive.js';
import { enhanceImage } from '../../lib/toxicApi.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    const { client, m } = context;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

    const quoted = m.quoted ? m.quoted : m;
    const mime = quoted.mimetype || m.mimetype || '';

    if (!/image/.test(mime)) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return sendInteractive(client, m, `${legacyCard(`MIssING IMAGE`, `Give me an image first
Reply to an image with .remini`)}`);
    }

    try {
        const media = await quoted.download();
        const imgUrl = await uploadToUrl(media);
        const enhancedUrl = await enhanceImage(imgUrl);

        await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
        await client.sendMessage(m.chat, {
            image: { url: enhancedUrl },
            caption: `${legacyCard(`ENHANCED IMAGE`, `Your image is now HD.`)}`
        });
    } catch (e) {
        console.error('remini error:', e);
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });
        await sendInteractive(client, m, `${legacyCard(`FAILED`, `Enhancement failed. Try again.`)}`);
    }
};
