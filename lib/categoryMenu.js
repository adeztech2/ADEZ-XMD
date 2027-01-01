// Shared renderer for ADEZ XMD category menus — ONE formatting pipeline for all
// "xxmenu" plugins, replacing the 18 copies of the fancy-font box wall.
// The mockup's downloader panel (grouped rows with counts, usage hint, footer)
// is the reference layout for every category card.
import { getCommandCategories } from './menuCommands.js';
import { BRAND, rule, sectionRaw, row, footer, timeGreeting, note, commandList, roundedBox } from './brand.js';

// getCommandCategories imports every plugin module — cache per dir so repeated
// menu renders stay fast; the first call fills all categories at once.
const catCache = new Map();
async function commandsFor(dir) {
    const wanted = String(dir || '').toUpperCase();
    if (catCache.has(wanted)) return catCache.get(wanted);
    const { categories } = await getCommandCategories();
    for (const c of categories) catCache.set(c.name, c.commands);
    return catCache.get(wanted) || [];
}

function titleCase(s) {
    return s.charAt(0) + s.slice(1).toLowerCase();
}

async function resolveSections({ dir, fixedCommands, groups, restrict }) {
    if (fixedCommands) return { sections: [['COMMANDS', fixedCommands]], count: fixedCommands.length };
    let commands = await commandsFor(dir);
    if (restrict) commands = commands.filter(c => restrict.includes(c));
    if (!commands.length) return { sections: [], count: 0 };
    if (groups) {
        const sections = [];
        const used = new Set();
        for (const [label, list] of groups) {
            const items = list.filter(c => commands.includes(c));
            if (!items.length) continue;
            sections.push([`${label} (${items.length})`, items]);
            items.forEach(c => used.add(c));
        }
        const rest = commands.filter(c => !used.has(c));
        if (rest.length) sections.push([`Others (${rest.length})`, rest]);
        return { sections, count: commands.length };
    }
    return { sections: [[`${titleCase(dir.toLowerCase())} (${commands.length})`, commands]], count: commands.length };
}

export function makeCategoryMenu({ name, aliases = [], description, dir, display, icon = '📦', tagline = '', usage = '', groups = null, fixedCommands = null, restrict = null }) {
    return {
        name,
        aliases,
        description,
        run: async (context) => {
            const { client, m, prefix, pict } = context;
            await client.sendMessage(m.chat, { react: { text: '👑', key: m.reactKey } }).catch(() => {});

            const { sections, count } = await resolveSections({ dir, fixedCommands, groups, restrict });
            if (!sections.length) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return client.sendMessage(m.chat, {
                    text: `No commands found in this category.`
                });
            }

            const senderName = m.pushName || m.sender.split('@')[0].split(':')[0];
            const parts = [
                `Hello, *${senderName}* — ${timeGreeting().toLowerCase()}.`,
                row('Commands', String(count), '📦'),
                row('Prefix', prefix || '.', '⌨️')
            ];
            if (usage) parts.push(note(usage));
            for (const [label, list] of sections) {
                parts.push(roundedBox(label, list.map(cmd => `${prefix || '.'}${cmd}`)));
                parts.push('');
            }

            await client.sendMessage(m.chat, {
                text: parts.join('\n')
            });
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
        }
    };
}
