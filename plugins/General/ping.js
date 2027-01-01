import { sendInteractive } from '../../lib/sendInteractive.js';

export default {
    name: 'ping',
    aliases: ['p', 'speed', 'latency', 'response', 'pong'],
    description: 'Checks the bot response time',
    run: async (context) => {
        const { client, m } = context;
        try {
            await client.sendMessage(m.chat, { react: { text: '⚡', key: m.reactKey } });

            // Real round-trip latency: how long ago WhatsApp delivered this
            // command to us, i.e. the delivery leg the sender actually waits for.
            const msgTs = Number(m.messageTimestamp) || 0;
            const latency = msgTs > 0 ? Math.max(0, Date.now() - msgTs * 1000) : 0;

            await sendInteractive(client, m, `*ADEZ XMD:* ${latency} ms`);
        } catch (error) {
            await sendInteractive(client, m, `❌ Ping failed: ${error.message}`);
        }
    }
};
