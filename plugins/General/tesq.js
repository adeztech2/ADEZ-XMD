import { randomUUID } from 'crypto';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default {
    name: 'tesq',
    alias: ['fakeai', 'metaai'],
    // NOTE: 'aicode' was removed from this alias list — it shadowed the real
    // plugins/AI/aicode.js command (aliases win over command names), leaving
    // the Groq-powered aicode generator unreachable.
    description: 'Send a fake Meta AI styled message with code block',
    run: async (context) => {
        const { client, m, text, sendJson } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
        const msgText = text || 'HACKED BY ADEZ XMD 💀';
        const intro = `*ADEZ XMD AI*
Here's what I found:

`;
        const unifiedData = Buffer.from(JSON.stringify({
            response_id: randomUUID(),
            sections: [
                {
                    view_model: {
                        primitive: {
                            text: intro,
                            __typename: 'GenAIMarkdownTextUXPrimitive'
                        },
                        __typename: 'GenAISingleLayoutViewModel'
                    }
                },
                {
                    view_model: {
                        primitive: {
                            language: 'javascript',
                            code_blocks: [
                                { content: 'console.log(', type: 'DEFAULT' },
                                { content: `"${msgText}"`, type: 'STR' },
                                { content: ');', type: 'DEFAULT' }
                            ],
                            __typename: 'GenAICodeUXPrimitive'
                        },
                        __typename: 'GenAISingleLayoutViewModel'
                    }
                }
            ]
        })).toString('base64');

        const msgContent = {
            messageContextInfo: {
                botMetadata: {
                    modelMetadata: {},
                    progressIndicatorMetadata: {},
                    imagineMetadata: {},
                    memoryMetadata: {},
                    richResponseSourcesMetadata: {},
                    botAgeCollectionMetadata: {},
                    unifiedResponseMutation: {}
                }
            },
            botForwardedMessage: {
                message: {
                    richResponseMessage: {
                        messageType: 'AI_RICH_RESPONSE_TYPE_STANDARD',
                        submessages: [
                            {
                                messageType: 'AI_RICH_RESPONSE_TEXT',
                                messageText: intro
                            },
                            {
                                messageType: 'AI_RICH_RESPONSE_CODE',
                                codeMetadata: {
                                    codeLanguage: 'javascript',
                                    codeBlocks: [
                                        { highlightType: 'AI_RICH_RESPONSE_CODE_HIGHLIGHT_DEFAULT', codeContent: 'console.log(' },
                                        { highlightType: 'AI_RICH_RESPONSE_CODE_HIGHLIGHT_STRING', codeContent: `"${msgText}"` },
                                        { highlightType: 'AI_RICH_RESPONSE_CODE_HIGHLIGHT_DEFAULT', codeContent: ');' }
                                    ]
                                }
                            }
                        ],
                        unifiedResponse: { data: unifiedData },
                        contextInfo: {
                            forwardingScore: 743,
                            isForwarded: true,
                            forwardedAiBotMessageInfo: { botJid: '867051314767696@bot' },
                            pairedMediaType: 'NOT_PAIRED_MEDIA',
                            forwardOrigin: 'META_AI',
                            botMessageSharingInfo: {
                                botEntryPointOrigin: 'FAVICON',
                                forwardScore: 743
                            }
                        }
                    }
                }
            }
        };

        try {
            await sendJson(client, m.chat, msgContent);
        } catch (err) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            console.error('tesq error:', err?.message);
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
            await sendInteractive(client, m, `${legacyCard(`MALONE AI`, `${msgText}`)}`);
        }
    }
};
