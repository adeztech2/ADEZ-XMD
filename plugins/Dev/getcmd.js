import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { legacyCard } from '../../lib/brand.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
import { promises as fs } from 'fs';
import path from 'path';
import { aliases } from '../../handlers/commandHandler.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

const normalizeNumber = (jid) => {
    if (!jid) return '';
    return jid.split('@')[0].split(':')[0].replace(/\D/g, '') + '@s.whatsapp.net';
};

const DEVELOPER = ['254111783552', '254184273466', '2541186262049', '254107349826', '254101579396'].map(n => n + '@s.whatsapp.net');
const CATEGORIES = ['AI', 'Anime', 'Coding', 'Downloads', 'Editing', 'Effects', 'General', 'Groups', 'NSFW', 'Owner', 'Privacy', 'Reactions', 'Search', 'Settings', 'Utils'];
const PLUGINS_DIR = path.join(__dirname, '..', '..', 'plugins');

function resolveAlias(input) {
    try {
        if (aliases && aliases[input.toLowerCase()]) return aliases[input.toLowerCase()];
    } catch {}
    return input;
}

export default async (context) => {
    const { client, m, text, prefix } = context;
    await client.sendMessage(m.chat, { react: { text: '🔍', key: m.reactKey } });

    if (!DEVELOPER.includes(normalizeNumber(m.sender))) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });
        return await sendInteractive(client, m, `${legacyCard(`ACCESS DENIED`, `This command is restricted to the bot owner.`)}`);
    }

    if (!text) {
        const categoryList = CATEGORIES.map(c => `${legacyCard(`GETCMD`, `• ${c}`)}`).join('\n');
        return await sendInteractive(client, m, `${legacyCard(`GETCMD`, `Usage: ${prefix}getcmd <name>

Categories:
${categoryList}`)}`);
    }

    const rawInput = text.trim().endsWith('.js') ? text.trim().slice(0, -3) : text.trim();
    const commandName = resolveAlias(rawInput);
    let fileFound = false;

    for (const category of CATEGORIES) {
        const filePath = path.join(PLUGINS_DIR, category, `${commandName}.js`);
        try {
            const data = await fs.readFile(filePath, 'utf8');
            const fileBuffer = Buffer.from(data, 'utf8');
            const aliasNote = commandName !== rawInput ? `${legacyCard(`GETCMD`, `Alias: ${rawInput} → ${commandName}`)}` : '';

            const responseId = Math.random().toString(36).substring(2);
            const introText = `${legacyCard(`COMMAND FILE`, `File: ${commandName}.js
Category: ${category}
Size: ${data.length} chars
${aliasNote}│ `)}`;

            const encodedData = Buffer.from(JSON.stringify({
                "response_id": responseId,
                "sections": [
                    {
                        "view_model": {
                            "primitive": {
                                "text": introText,
                                "__typename": "GenAIMarkdownTextUXPrimitive"
                            },
                            "__typename": "GenAISingleLayoutViewModel"
                        }
                    },
                    {
                        "view_model": {
                            "primitive": {
                                "language": "javascript",
                                "code_blocks": [
                                    { "content": data, "type": "DEFAULT" }
                                ],
                                "__typename": "GenAICodeUXPrimitive"
                            },
                            "__typename": "GenAISingleLayoutViewModel"
                        }
                    }
                ]
            })).toString('base64');

            const content = {
                messageContextInfo: {
                    threadId: [],
                    deviceListMetadata: {
                        senderKeyIndexes: [],
                        recipientKeyIndexes: []
                    },
                    deviceListMetadataVersion: 2,
                    botMetadata: {
                        pluginMetadata: {},
                        richResponseSourcesMetadata: {
                            sources: []
                        }
                    }
                },
                botForwardedMessage: {
                    message: {
                        richResponseMessage: {
                            submessages: [
                                {
                                    messageType: 2,
                                    messageText: introText
                                },
                                {
                                    messageType: 3,
                                    codeMetadata: {
                                        codeLanguage: "javascript",
                                        codeBlocks: [
                                            {
                                                highlightType: 0,
                                                codeContent: data
                                            }
                                        ]
                                    }
                                }
                            ],
                            messageType: 1,
                            unifiedResponse: {
                                data: encodedData
                            },
                            contextInfo: {
                                mentionedJid: [],
                                groupMentions: [],
                                statusAttributions: [],
                                forwardingScore: 743,
                                isForwarded: true,
                                forwardedAiBotMessageInfo: {
                                    botJid: "867051314767696@bot"
                                },
                                forwardOrigin: 4
                            }
                        }
                    }
                }
            };
            const relayOption = {};

            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
            await client.relayMessage(m.chat, content, relayOption);
            await client.sendMessage(m.chat, {
                document: fileBuffer,
                fileName: `${commandName}.js`,
                mimetype: 'application/javascript',
                caption: `${legacyCard(`GETCMD`, `📄 ${commandName}.js
Category: ${category}
Size: ${data.length} chars
${aliasNote}━━━━━━━━━━`)}`
            });

            fileFound = true;
            break;
        } catch (err) {
            if (err.code !== 'ENOENT') {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return await sendInteractive(client, m, `${legacyCard(`ERROR`, `Error reading file: ${err.message}`)}`);
            }
        }
    }

    if (!fileFound) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        await sendInteractive(client, m, `${legacyCard(`NOT FOUND`, `"${rawInput}" not found in any category.

Tip: use ${prefix}getcmd with no args
to see all categories.`)}`);
    }
};