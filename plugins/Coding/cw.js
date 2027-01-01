import axios from 'axios';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    const { client, m, text, prefix } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

    if (!text) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return sendInteractive(client, m, `${legacyCard(`WEB2ZIᴩ`, `Downloads entire websites as ZIP files
Example: ${prefix}web2zip https://example.com`)}`);
    }

    try {
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

        let url = text.trim();
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            url = 'https://' + url;
        }

        const apiUrl = `https://api.nexray.web.id/tools/webtozip?url=${encodeURIComponent(url)}`;

        const response = await axios.get(apiUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'application/json'
            },
            timeout: 60000
        });

        if (!response.data || !response.data.status || !response.data.result) {
            throw new Error('API returned empty response. Web2Zip service is probably sleeping.');
        }

        const result = response.data.result;

        if (result.error && result.error.text !== '-') {
            throw new Error(`Service error: ${result.error.text}`);
        }

        await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });

        const caption = `${legacyCard(`WEBsITE ZIᴩ`, `*URL:* ${result.url}
*Files Copied:* ${result.copiedFilesAmount}
*Download Link:*
${result.downloadUrl}

Click the link above to download the ZIP`)}`;

        await client.sendMessage(m.chat, { text: caption });

    } catch (error) {
        console.error("Web2Zip error:", error.response?.status, error.message);

        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });

        let errorMessage = "Failed to create the website ZIP.";

        if (error.response?.status === 400) {
            errorMessage = "Invalid URL.";
        } else if (error.response?.status === 404) {
            errorMessage = "Website not found.";
        } else if (error.response?.status === 429) {
            errorMessage = "Rate limit exceeded. Try again later.";
        } else if (error.message.includes("timeout")) {
            errorMessage = "The website took too long to respond.";
        } else if (error.message.includes("ENOTFOUND")) {
            errorMessage = "Can't reach the website. Is it even real?";
        }

        await sendInteractive(client, m, `${legacyCard(`FAILED`, `${errorMessage}`)}`);
    }
};