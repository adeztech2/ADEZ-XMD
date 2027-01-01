import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { sendInteractive } from '../../lib/sendInteractive.js';
import { legacyCard } from '../../lib/brand.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const normalizeNumber = (jid) => {
    if (!jid) return '';
    return jid.split('@')[0].split(':')[0].replace(/\D/g, '') + '@s.whatsapp.net';
};

const DEVELOPER = ['254111783552', '254184273466', '2541186262049', '254107349826', '254101579396'].map(n => n + '@s.whatsapp.net');
const FEATURES_DIR = path.join(__dirname, '..', '..', 'features');

export default async (context) => {
    const { client, m, text, prefix } = context;
    await client.sendMessage(m.chat, { react: { text: '🔍', key: m.reactKey } });

    if (!DEVELOPER.includes(normalizeNumber(m.sender))) {
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
        await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
        return await sendInteractive(client, m, `${legacyCard(`ACCESS DENIED`, `
This command is restricted to the bot owner.`)}`);
    }

    if (!text) {
        let files = [];
        try { const entries = await fs.readdir(FEATURES_DIR); files = entries.filter(f => f.endsWith('.js')); } catch {}
        const fileList = files.map(f => `${legacyCard(`GETFUNC`, `• ${f.replace('.js', '')}`)}`).join('\n');
        await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
        return await sendInteractive(client, m, `${legacyCard(`GETFUNC`, `
Usage: ${prefix}getfunc <name>

Available features:
${fileList || '│ (none found)'}`)}`);
    }

    const funcName = text.trim().endsWith('.js') ? text.trim().slice(0, -3) : text.trim();
    const filePath = path.join(FEATURES_DIR, `${funcName}.js`);

    try {
        const data = await fs.readFile(filePath, 'utf8');
        const fileBuffer = Buffer.from(data, 'utf8');

        await sendInteractive(client, m, `${legacyCard(`FEATURE FILE`, `File: ${funcName}.js
Size: ${data.length} chars

\\\`\\\`\\\`javascript
${data}
\\\`\\\`\\\``)}`);

        await client.sendMessage(m.chat, {
            document: fileBuffer,
            fileName: `${funcName}.js`,
            mimetype: 'application/javascript',
            caption: `${legacyCard(`GETFUNC`, `📄 ${funcName}.js
Folder: features/
Size: ${data.length} chars`)}`
        });

    } catch (err) {
        if (err.code === 'ENOENT') {
            let files = [];
            try { const entries = await fs.readdir(FEATURES_DIR); files = entries.filter(f => f.endsWith('.js')); } catch {}
            const fileList = files.map(f => `${legacyCard(`GETFUNC`, `• ${f.replace('.js', '')}`)}`).join('\n');
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
            return await sendInteractive(client, m, `${legacyCard(`NOT FOUND`, `
"${funcName}" not found in features/.

Available:
${fileList || '│ (none found)'}`)}`);
        }
        await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
        return await sendInteractive(client, m, `${legacyCard(`ERROR`, `
Error reading file: ${err.message}`)}`);
    }
};