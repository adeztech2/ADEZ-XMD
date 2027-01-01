// .meme / .memes — random meme image (memes supported).
export default {
    name: 'meme',
    aliases: ['memes'],
    description: 'Random meme image. Memes supported: .meme / .memes.',
    run: async ({ client, m }) => {
        try {
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
            const res = await fetch('https://meme-api.com/gimme', {
                headers: { 'User-Agent': 'ADEZ-XMD' },
                signal: AbortSignal.timeout(15000),
            });
            if (!res.ok) throw new Error(`meme API ${res.status}`);
            const data = await res.json();
            if (!data?.url) throw new Error('meme API returned no image');
            await client.sendMessage(m.chat, {
                image: { url: data.url },
                caption: `😂 ${data.title || 'Meme'}`,
            }, { quoted: m });
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
        } catch (e) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            await client.sendMessage(m.chat, { text: `❌ Meme failed: ${e.message}` }, { quoted: m });
        }
    },
};
