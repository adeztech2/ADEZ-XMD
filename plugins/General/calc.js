import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

const ALLOWED = /^[0-9+\-*/.()%^ ]+$/;

export default {
    name: 'calc',
    aliases: ['calculate', 'math', 'solve'],
    description: 'Evaluate a mathematical expression',
    run: async (context) => {
        const { client, m, text } = context;
        const expr = (text || '').trim();
        if (!expr) {
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
            return sendInteractive(client, m, `${legacyCard(`CALCULATOR`, `
Give me an expression. Usage: .calc 2+2`)}`);
        }
        if (!ALLOWED.test(expr)) {
            return sendInteractive(client, m, `${legacyCard(`CALCULATOR`, `
Only numbers and operators please. No tricks.`)}`);
        }
        try {
            const result = Function('"use strict"; return (' + expr + ')')();
            if (result === undefined || result === null || !isFinite(result)) throw new Error('invalid result');
            return sendInteractive(client, m, `${legacyCard(`CALCULATOR`, `
🔢 ${expr}
= ${result}`)}`);
        } catch (e) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, `${legacyCard(`CALCULATOR`, `
That expression is broken. Fix your math.`)}`);
        }
    }
};
