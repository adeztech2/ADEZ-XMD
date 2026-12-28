export default {
    name: 'pair',
    aliases: ['getcode', 'paircode', 'pairingcode', 'connect'],
    description: 'Generate a WhatsApp pairing code',
    run: async (context) => {
        const { client, m, text, prefix } = context;
        const number = String(text || '').replace(/[^0-9]/g, '').replace(/^00/, '');
        if (number.length < 10 || number.length > 15) {
            return client.sendMessage(m.chat, {
                text: `❌ Usage: ${prefix}pair 254712345678\nUse full number with country code.`
            }, { quoted: m });
        }
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
        try {
            const res = await fetch('https://www.adezxmd.nx.kg/api/pair', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone: number }),
                signal: AbortSignal.timeout(60000)
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.pairingCode) {
                throw new Error(data.error || `pair site error ${res.status}`);
            }
            const code = data.pairingCode;
            // Plain code first so long-press > Copy gets exactly the code
            await client.sendMessage(m.chat, { text: code }, { quoted: m });
            // Copy Code button (best effort)
            try {
                await client.sendMessage(m.chat, {
                    text: `🔐 Pairing code for +${number}\n\nWhatsApp > Settings > Linked Devices > Link a Device > Link with phone number, then enter the code above.\nYour SESSION_ID will be sent to your own WhatsApp.`,
                    footer: '',
                    interactiveButtons: [{
                        name: 'cta_copy',
                        buttonParamsJson: JSON.stringify({
                            display_text: 'Copy Code',
                            copy_code: code
                        })
                    }]
                }, { quoted: m });
            } catch {
                await client.sendMessage(m.chat, {
                    text: `🔐 Enter code ${code} in WhatsApp > Linked Devices > Link with phone number. SESSION_ID will be sent to your own WhatsApp.`
                }, { quoted: m });
            }
        } catch (e) {
            await client.sendMessage(m.chat, {
                text: `❌ Pair failed: ${e.message}\nTry again or use https://www.adezxmd.nx.kg`
            }, { quoted: m });
        }
    }
};
