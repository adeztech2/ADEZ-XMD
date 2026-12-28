import fetch from 'node-fetch';
import * as cheerio from 'cheerio';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    const { client, m, text } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

    if (!text) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return sendInteractive(client, m, `${legacyCard(`USAGE`, `Provide a valid web link to inspect.
Bot will crawl HTML, CSS, JS, and media.`)}`);
    }

    if (!/^https?:\/\//i.test(text)) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return sendInteractive(client, m, `${legacyCard(`INSPECTWEB`, `URL must start with http:// or https://, genius.`)}`);
    }

    try {
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
        const response = await fetch(text);
        const html = await response.text();
        const $ = cheerio.load(html);

        const mediaFiles = [];
        $('img[src], video[src], audio[src]').each((i, element) => {
            let src = $(element).attr('src');
            if (src) {
                mediaFiles.push(src);
            }
        });

        const cssFiles = [];
        $('link[rel="stylesheet"]').each((i, element) => {
            let href = $(element).attr('href');
            if (href) {
                cssFiles.push(href);
            }
        });

        const jsFiles = [];
        $('script[src]').each((i, element) => {
            let src = $(element).attr('src');
            if (src) {
                jsFiles.push(src);
            }
        });

        await sendInteractive(client, m, `${legacyCard(`HTML CONTENT`, `${html}`)}`);

        if (cssFiles.length > 0) {
            for (const cssFile of cssFiles) {
                const cssResponse = await fetch(new URL(cssFile, text));
                const cssContent = await cssResponse.text();
                await sendInteractive(client, m, `${legacyCard(`CSS FILE`, `${cssContent}`)}`);
            }
        } else {
            await sendInteractive(client, m, `${legacyCard(`INSPECTWEB`, `No external CSS files found.`)}`);
        }

        if (jsFiles.length > 0) {
            for (const jsFile of jsFiles) {
                const jsResponse = await fetch(new URL(jsFile, text));
                const jsContent = await jsResponse.text();
                await sendInteractive(client, m, `${legacyCard(`JS FILE`, `${jsContent}`)}`);
            }
        } else {
            await sendInteractive(client, m, `${legacyCard(`INSPECTWEB`, `No external JavaScript files found.`)}`);
        }

        if (mediaFiles.length > 0) {
            await sendInteractive(client, m, `${legacyCard(`MEDIA FILES`, `${mediaFiles.map(f => `│ ${f}`).join('\n')}`)}`);
        } else {
            await sendInteractive(client, m, `${legacyCard(`INSPECTWEB`, `No media files found. Empty site, empty soul.`)}`);
        }

    } catch (error) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        console.error(error);
        return sendInteractive(client, m, `${legacyCard(`ERROR`, `Error fetching website content. Try again later.`)}`);
    }
};
