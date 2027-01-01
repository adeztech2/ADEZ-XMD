import { getCommandCategories } from '../../lib/menuCommands.js';
import { openMenuSession, invalidChoiceHint, quotedContextOf } from '../../lib/menuSession.js';
import { BRAND, rule, sectionRaw, footer, menuHead, timeGreeting, ICON, roundedBox } from '../../lib/brand.js';

const getCategoryText = (category, prefix = '.') => {
    const cmds = category.commands || [];
    if (!cmds.length) return null;
    return roundedBox(category.name, cmds.map(cmd => `${prefix || '.'}${cmd}`));
};

export default {
    name: 'menu3',
    description: 'Interactive category-based menu (reply with number)',
    run: async (context) => {
        const { client, m, pict, prefix, mode } = context;

        await client.sendMessage(m.chat, { react: { text: '👑', key: m.reactKey || m.key } }).catch(() => {});

        const { categories, total } = await getCommandCategories();

        const senderName = m.pushName || m.sender.split('@')[0].split(':')[0];
        const renderMenu = () => ({
            image: pict,
            caption:
                rule() + '\n' +
                `*${BRAND.name.toUpperCase()}* — _${BRAND.tagline}_\n` +
                menuHead({ senderName, prefix, mode, totalCommands: total }).join('\n') + '\n' +
                rule() + '\n' +
                sectionRaw('Categories — reply with a number') + '\n' +
                categories.map((cat, i) => `• *${i + 1}.* ${cat.name} (${cat.commands.length})`).join('\n') + '\n' +
                `> Reply with a number to open a category. Send *0* to return here.\n` +
                rule() + '\n' +
                footer(BRAND.taglines.menu)
        });

        // Initial panel — image if available, guaranteed text fallback.
        const panel = renderMenu();
        let sentMessage;
        const qctx = quotedContextOf(m.pushName);
        if (pict) {
            try {
                sentMessage = await client.sendMessage(m.chat, {
                    image: pict,
                    caption: panel.caption,
                    mentions: [m.sender],
                    contextInfo: qctx
                });
            } catch (e) {
                console.log('⚠️ [menu3] image panel failed, sending text:', e?.message?.split('\n')[0]);
            }
        }
        if (!sentMessage) {
            sentMessage = await client.sendMessage(m.chat, { text: panel.caption, mentions: [m.sender] });
        }

        await openMenuSession(client, m, {
            render: renderMenu,
            ttlMs: 10 * 60 * 1000,
            onPick: async (n) => {
                const category = categories[n - 1];
                const caption = category ? getCategoryText(category, prefix) : null;
                if (!caption) {
                    // out-of-range number → graceful branded hint
                    return client.sendMessage(m.chat, { text: invalidChoiceHint(categories.length), mentions: [m.sender] }).catch(() => null);
                }
                // Category menus are text only — no bot pic (main panel keeps logo).
                return client.sendMessage(m.chat, { text: caption, mentions: [m.sender] });
            },
            onInvalid: async () => {
                await client.sendMessage(m.chat, { text: invalidChoiceHint(categories.length), mentions: [m.sender] }).catch(() => {});
            }
        });
    }
};
