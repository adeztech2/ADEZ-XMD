import { sendInteractive } from '../../lib/sendInteractive.js';
    import { node } from 'compile-run';
import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    const { m, text } = context;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

    let code = text;

    if (m.quoted && m.quoted.text) {
        code = m.quoted.text;
    }

    if (!code) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return sendInteractive(client, m, `${legacyCard(`JS COMPILER`, `Provide JavaScript code or quote one.
Example: .runjs console.log("hello")`)}`);
    }

    try {
        let result = await node.runSource(code);
        console.log(result);

        let output = result.stdout || 'No output';
        let error = result.stderr ? `stderr: ${result.stderr}
` : '';

        sendInteractive(client, m, `${legacyCard(`JS OUTPUT`, `${output}
${error}━━━━━━━━━━`)}`);

    } catch (err) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        console.log(err);
        sendInteractive(client, m, `${legacyCard(`JS ERROR`, `${err.stderr || err.message}`)}`);
    }
};