import Obf from 'javascript-obfuscator';
import { sendInteractive } from '../../lib/sendInteractive.js';
import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    const { client, m } = context;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

    if (m.quoted && m.quoted.text) {
        const forq = m.quoted.text;

        const obfuscationResult = Obf.obfuscate(forq, {
            compact: true,
            controlFlowFlattening: true,
            controlFlowFlatteningThreshold: 1,
            numbersToExpressions: true,
            simplify: true,
            stringArrayShuffle: true,
            splitStrings: true,
            stringArrayThreshold: 1
        });

        console.log("Successfully encrypted the code");
        sendInteractive(client, m, `${legacyCard(`ENCRYPTED`, `${obfuscationResult.getObfuscatedCode()}`)}`);
    } else {
        sendInteractive(client, m, `${legacyCard(`ENCRYPT`, `Quote a valid JavaScript code message.`)}`);
    }
};