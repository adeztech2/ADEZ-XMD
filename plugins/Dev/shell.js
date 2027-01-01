import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { exec } from 'child_process';
import { promisify } from 'util';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

const execAsync = promisify(exec);

export default async (context) => {
    await ownerMiddleware(context, async () => {
        const { client, m, text } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

        const cmd = (text || (m.quoted && (m.quoted.text || m.quoted.caption)) || '').trim();

        if (!cmd) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });
            return sendInteractive(client, m, `${legacyCard(`EXEC`, `No command provided.
Provide a valid shell command.`)}`);
        }

        try {
            const { stdout, stderr } = await execAsync(cmd, { timeout: 30000 });
            const output = stdout || stderr || '(no output)';
            await client.sendMessage(m.chat, { react: { text: stderr && !stdout ? '❌' : '✅', key: m.reactKey } });
            await sendInteractive(client, m, `${legacyCard(`SHELL OUTPUT`, `${output.split('\n').map(l => `│ ${l}`).join('\n')}`)}`);
        } catch (error) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });
            await sendInteractive(client, m, `${legacyCard(`SHELL ERROR`, `${error.message}`)}`);
        }
    });
};
