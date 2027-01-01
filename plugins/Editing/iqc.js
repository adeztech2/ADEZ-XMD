import axios from 'axios';
import { promises as fs } from 'fs';
import path from 'path';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default {
    name: 'iqc',
    aliases: ['iphonechat', 'fakechat', 'chatmock'],
    description: 'Generates a fake iPhone chat screenshot',
    run: async (context) => {
        const { client, m, prefix } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

        let text = m.body.replace(new RegExp(`^${prefix}(iqc|iphonechat|fakechat|chatmock)\\s*`, 'i'), '').trim();
        const invoked = (m.body.trim().split(/\s+/)[0] || '').replace(prefix, '').toLowerCase() || 'iqc';

        if (!text) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });
            return sendInteractive(client, m, `${legacyCard(`IQC`, `What am i, a mind reader?
@`)}` + m.sender.split('@')[0] + '! you forgot the text, genius.\nExample: ' + prefix + invoked + ' Hello ADEZ XMD', { mentions: [m.sender] });
        }

        try {
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

            const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const apiUrl = `https://api.deline.web.id/maker/iqc?text=${encodeURIComponent(text)}&chatTime=${encodeURIComponent(currentTime)}&statusBarTime=${encodeURIComponent(currentTime)}`;

            const imageResponse = await axios.get(apiUrl, {
                responseType: 'arraybuffer',
                headers: {
                    'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
                    'Accept': 'image/webp,image/png,image/*,*/*',
                    'Referer': 'https://api.deline.web.id/'
                }
            });

            if (!imageResponse.data || imageResponse.data.length < 1000) {
                throw new Error('API returned empty image');
            }

            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });

            await client.sendMessage(m.chat, {
                image: imageResponse.data,
                caption: `${legacyCard(`IPHONE CHAT`, `There's your fake chat screenshot.
Now you can pretend someone actually
talks to you.

Text: "${text}"
Time: ${currentTime}

_Don't use this to catfish people,
you weirdo._`)}`
            });

        } catch (error) {
            console.error('IQC command error:', error);

            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });

            let errorMessage = 'Fake chat generation failed.';

            if (error.message.includes('status')) {
                errorMessage = 'API error. Try again later.';
            } else if (error.message.includes('Network')) {
                errorMessage = 'Network error. Check the connection.';
            } else if (error.message.includes('empty')) {
                errorMessage = 'API returned an empty image. Try different text.';
            } else {
                errorMessage = 'Failed to process. Try again later.';
            }

            await sendInteractive(client, m, `${legacyCard(`FAILED`, `iPhone chat generation failed.
${errorMessage}`)}`);
        }
    }
};