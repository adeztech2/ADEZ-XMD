import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
import { generateWAMessageFromContent, proto } from '@whiskeysockets/baileys';
import { randomUUID } from 'crypto';
import { getDeviceMode } from '../../lib/deviceMode.js';
import { sendInteractive } from '../../lib/sendInteractive.js';
import { ButtonV2 } from '@whiskeysockets/baileys';
import { getGreeting } from '../../lib/language.js';
import { getCommandCategories } from '../../lib/menuCommands.js';
import { openMenuSession } from '../../lib/menuSession.js';
import { BRAND, timeGreeting, row, rule, footer, menuHead, note, ICON, roundedBox } from '../../lib/brand.js';
import { getRandomMenuPict } from '../../lib/menuImage.js';
import { botPicture, botThumbnail } from '../../lib/buttons.js';

const getTimeGreeting = () => {
    try { return getGreeting(); } catch {
        return timeGreeting();
    }
};

// Menu header/image links to ADEZCLOUD.
const HOSTING_URL = 'https://adezcloud.sryze.cc/';

const registerCategoryHandler = async (client, m, categories, prefix = '.') => {
    // Interactive category picker routed through the hardened menu-session
    // engine (batch-safe, LID-aware, deduped, expiring, never silently fails).
    await openMenuSession(client, m, {
        ttlMs: 600000,
        render: () => ({}),
        onSelect: async (selectedId, ctx) => {
            if (!selectedId?.startsWith('menu_cat_')) return null;
            const catName = selectedId.replace('menu_cat_', '');
            const cat = categories.find(c => c.name === catName);
            if (!cat) return null;
            const text = roundedBox(cat.name, cat.commands.map(c => `${prefix || '.'}${c}`));
            // Category menus are text only — no bot pic (main menu keeps logo).
            return client.sendMessage(m.chat, { text, mentions: [m.sender] });
        }
    });
};

export default {
    name: 'menu',
    aliases: ['commands', 'list', 'cmds', 'm', 'cmd', 'commandlist', 'allcmds'],
    description: 'Displays the ADEZ XMD command menu',
    run: async (context) => {
        const { client, m, mode, pict, botname, prefix, totalCommands } = context;

        // Menu image rotation: one approved brand image per .menu execution,
        // never repeating the immediately previous one (see lib/menuImage.js).
        // The permanent bot logo (context.pict) stays untouched everywhere else.
        const menuPict = botPicture() || (pict?.length ? pict : null); // ADEZ XMD logo

        await client.sendMessage(m.chat, { react: { text: '👑', key: m.key } });

        const bodyText = m.body || '';
        const cleanText = bodyText.trimStart().slice(prefix.length).trimStart();
        const firstWord = cleanText.split(' ')[0].toLowerCase();

        if (cleanText !== '' && !['menu', 'commands', 'list', 'cmds', 'm', 'help', 'cmd', 'commandlist', 'allcmds'].includes(firstWord)) {
            const commandName = cleanText.split(' ')[0];
            return sendInteractive(client, m,
                `*❌ UNEXPECTED TEXT*

Text after "${commandName}" was ignored.
` +
                note(`Use ${prefix}menu on its own.`));
        }

        const senderName = m.pushName || 'there';
        // Greeting tags the user who typed .menu: "HEY @2547..." with a
        // real mention (LID senders resolved to their phone JID first).
        let displayJid = m.sender;
        if (displayJid && String(displayJid).endsWith('@lid')) {
            try {
                if (globalThis.resolvePhoneFromLid) {
                    const ph = globalThis.resolvePhoneFromLid(displayJid);
                    if (ph && !String(ph).endsWith('@lid')) {
                        const n = String(ph).replace(/\D/g, '');
                        if (n && n.length >= 7 && n.length <= 15) displayJid = n + '@s.whatsapp.net';
                    }
                }
                if (String(displayJid).endsWith('@lid') && client?.signalRepository?.lidMapping?.getPNForLID) {
                    const pn = await client.signalRepository.lidMapping.getPNForLID(displayJid).catch(() => null);
                    if (pn && typeof pn === 'string' && String(pn).includes('@s.whatsapp.net')) {
                        const n = pn.split('@')[0].replace(/\D/g, '');
                        if (n && n.length >= 7 && n.length <= 15) displayJid = n + '@s.whatsapp.net';
                    }
                }
                if (String(displayJid).endsWith('@lid') && m.key) {
                    const alt = m.key.participantAlt || m.key.remoteJidAlt;
                    if (alt && String(alt).endsWith('@s.whatsapp.net')) displayJid = alt;
                }
            } catch {}
        }
        const userTag = '@' + String(displayJid || '').split('@')[0].split(':')[0].replace(/\D/g, '');
        const menuCaption =
            `HEY ${userTag}\n\n` +
            `╭───〔 *${(botname || BRAND.name).toUpperCase()}* 〕──────┈\n` +
            `│✷│▸ *TOTAL COMMANDS*: ${totalCommands}\n` +
            `│✷│▸ *PREFIX*:${prefix}\n` +
            `╰──────────────────┈⊷\n\n` +
            `> Tap *TAP HERE* to choose a category`;
        const menuText = menuCaption;

        const sections = [
            {
                title: '⌜ 𝘾𝙤𝙧𝙚 𝘾𝙤𝙢𝙢𝙖𝙣𝙙𝙨 ⌟',
                highlight_label: '© 丨几匚',
                rows: [
                    { title: '𝐅𝐮𝐥𝐥𝐌𝐞𝐧𝐮', description: 'Display all commands', id: `${prefix}fullmenu` },
                    { title: '𝐃𝐞𝐯', description: 'Send developer contact', id: `${prefix}dev` },
                ] },
            {
                title: '𝙄𝙣𝙛𝙤 𝘽𝙤𝙩',
                highlight_label: '© 丨几匚',
                rows: [
                    { title: '𝐏𝐢𝐧𝐠', description: 'Check bot speed', id: `${prefix}ping` },
                    { title: '𝐒𝐞𝐭𝐭𝐢𝐧𝐠𝐬', description: 'Show bot settings', id: `${prefix}settings` },
                    { title: '𝐌𝐨𝐝𝐞', description: 'Toggle bot mode', id: `${prefix}mode` },
                    { title: '𝐔𝐩𝐭𝐢𝐦𝐞', description: 'Check how long bot has been running', id: `${prefix}uptime` },
                ] },
            {
                title: '𝘾𝙖𝙩𝙚𝙜𝙤𝙧𝙮 𝙈𝙚𝙣𝙪𝙨',
                highlight_label: '© 丨几匚',
                rows: [
                    { title: '𝐆𝐞𝐧𝐞𝐫𝐚𝐥𝐌𝐞𝐧𝐮', description: 'General commands', id: `${prefix}generalmenu` },
                    { title: '𝐒𝐞𝐭𝐭𝐢𝐧𝐠𝐬𝐌𝐞𝐧𝐮', description: 'Bot settings commands', id: `${prefix}settingsmenu` },
                    { title: '𝐎𝐰𝐧𝐞𝐫𝐌𝐞𝐧𝐮', description: 'Owner only commands', id: `${prefix}ownermenu` },
                    { title: '𝐆𝐫𝐨𝐮𝐩𝐌𝐞𝐧𝐮', description: 'Group management', id: `${prefix}groupmenu` },
                    { title: '𝐀𝐈𝐌𝐞𝐧𝐮', description: 'AI & chat commands', id: `${prefix}aimenu` },
                    { title: '𝐃𝐨𝐰𝐧𝐥𝐨𝐚𝐝𝐌𝐞𝐧𝐮', description: 'Media downloaders', id: `${prefix}downloadmenu` },
                    { title: '𝐄𝐝𝐢𝐭𝐢𝐧𝐠𝐌𝐞𝐧𝐮', description: 'Media editing tools', id: `${prefix}editingmenu` },
                    { title: '𝐄𝐟𝐟𝐞𝐜𝐭𝐬𝐌𝐞𝐧𝐮', description: 'Text effect commands', id: `${prefix}effectsmenu` },
                    { title: '𝐔𝐭𝐢𝐥𝐬𝐌𝐞𝐧𝐮', description: 'Utility commands', id: `${prefix}utilsmenu` },
                    { title: '𝐏𝐫𝐢𝐯𝐚𝐜𝐲𝐌𝐞𝐧𝐮', description: 'Privacy commands', id: `${prefix}privacymenu` },
                ] },
        ];

        const device = await getDeviceMode();

        if (device === 'ios') {
            const iosMenuText =
                `HEY ${userTag}\n\n` +
                `*${BRAND.name.toUpperCase()}* — _${BRAND.tagline}_
` +
                menuHead({ senderName, prefix, mode, totalCommands }).join('\n') + '\n' +
                `*▸ CORE*
` +
                `• ${prefix}fullmenu — all commands
` +
                `• ${prefix}dev — developer contact
` +
                `• ${prefix}bug — report a bug

` +
                `*▸ INFO*
` +
                `• ${prefix}ping — bot speed
` +
                `• ${prefix}settings — bot settings
` +
                `• ${prefix}mode — toggle mode
` +
                `• ${prefix}uptime — bot uptime

` +
                `*▸ CATEGORIES*
` +
                `• ${prefix}generalmenu · ${prefix}settingsmenu · ${prefix}ownermenu
` +
                `• ${prefix}groupmenu · ${prefix}aimenu · ${prefix}downloadmenu
` +
                `• ${prefix}editingmenu · ${prefix}effectsmenu · ${prefix}utilsmenu
` +
                `• ${prefix}privacymenu
` + rule() + '\n' + footer(BRAND.taglines.menu);
            await client.sendMessage(m.chat, {
                text: iosMenuText, mentions: [displayJid],
                contextInfo: { externalAdReply: {
                    title: botname || BRAND.name, body: BRAND.tagline,
                    mediaType: 1, mediaUrl: '', thumbnail: menuPict,
                    sourceUrl: HOSTING_URL, showAdAttribution: false,
                    renderLargerThumbnail: true } }
            });
            return;
        }

        let sentFancy = false;
        try {
            // Big bot pic exactly like the connected alert: location-message
            // jpegThumbnail header (ButtonV2 setThumbnail mechanism in
            // connectionHandler). Thumbnail only, no image message, nothing
            // downloads to gallery/phone space. externalAdReply does not
            // render inside interactiveMessage, so do not use it here.
            const { categories } = await getCommandCategories();
            const catSections = categories.map(cat => ({
                rows: [
                    {
                        title: cat.name,
                        description: `${cat.commands.length} commands`,
                        id: `menu_cat_${cat.name}`
                    }
                ]
            }));
            const payload = {
                interactiveMessage: {
                    header: {
                        // No title/subtitle here: the pic card (location
                        // name/address below) already shows ADEZ XMD /
                        // tagline; a header title duplicates it above HEY.
                        hasMediaAttachment: true,
                        locationMessage: {
                            degreesLatitude: 0,
                            degreesLongitude: 0,
                            name: botname || BRAND.name,
                            address: BRAND.tagline,
                            jpegThumbnail: botThumbnail() || menuPict
                        }
                    },
                    body: { text: menuCaption },
                    footer: {
                        text: `${footer(BRAND.taglines.menu)}
> ${prefix}menu2 (full list) · ${prefix}menu3 (numbered)`
                    },
                    nativeFlowMessage: {
                        // Single button only: tapping "Tap Here!" opens the
                        // category list popup directly (no bottom sheet /
                        // Select Menu step in between).
                        buttons: [
                            {
                                name: 'single_select',
                                buttonParamsJson: JSON.stringify({
                                    title: 'Tap Here!',
                                    sections: catSections
                                })
                            }
                        ],
                    },
                    contextInfo: {
                        mentionedJid: [displayJid],
                        groupMentions: [],
                        statusAttributions: []
                    }
                }
            };
            await client.relayMessage(m.chat, payload, {
                messageId: randomUUID()
            });
            await registerCategoryHandler(client, m, categories, prefix);
            sentFancy = true;
        } catch (e) {
            sentFancy = false;
        }

        if (!sentFancy) {
        try {
            const btnV2 = new ButtonV2(client);
            if (menuPict) btnV2.setThumbnail(menuPict);
            btnV2.setTitle(botname || BRAND.name);
            btnV2.setBody(menuText)
                              .addButton('𝐅𝐮𝐥𝐥𝐌𝐞𝐧𝐮', `${prefix}fullmenu`)
               .addButton('𝐒𝐞𝐭𝐭𝐢𝐧𝐠𝐬', `${prefix}settings`)
               .addButton('𝐃𝐞𝐯𝐞𝐥𝐨𝐩𝐞𝐫', `${prefix}dev`)
            await btnV2.send(m.chat, { userJid: client.user.id, mentions: [displayJid] });
        } catch {
            try {
                const msg = generateWAMessageFromContent(m.chat, proto.Message.fromObject({
                    interactiveMessage: {
                        body: { text: menuText },
                        footer: { text: '' },
                        header: { hasMediaAttachment: false },
                        contextInfo: { mentionedJid: [displayJid] },
                        nativeFlowMessage: {
                            messageVersion: 1,
                            buttons: [
                                {
                                    name: 'cta_url',
                                    buttonParamsJson: JSON.stringify({
                                        display_text: 'GitHub Repo',
                                        url: BRAND.repo,
                                        merchant_url: BRAND.repo
                                    })
                                },
                                {
                                    name: 'single_select',
                                    buttonParamsJson: JSON.stringify({
                                        title: 'TAP HERE',
                                        sections: sections
                                    })
                                }
                            ]
                        }
                    }
                }), { userJid: client.user.id });
                if (!msg?.key?.id) throw new Error('null key');
                await client.relayMessage(m.chat, msg.message, { messageId: msg.key.id });
            } catch {
                await client.sendMessage(m.chat, {
                    text: menuText,
                    mentions: [displayJid],
                    contextInfo: {
                        externalAdReply: {
                            title: botname || BRAND.name,
                            body: BRAND.tagline,
                            mediaType: 1,
                            thumbnail: menuPict,
                            mediaUrl: '',
                            sourceUrl: HOSTING_URL,
                            showAdAttribution: false,
                            renderLargerThumbnail: true }
                    }
                });
                await client.sendMessage(m.chat, {
                    listMessage: {
                        title: 'VIEW OPTIONS',
                        description: 'Select a category to view its commands.',
                        buttonText: 'Browse Commands',
                        listType: 1,
                        sections: sections.map(s => ({
                            title: s.title,
                            rows: s.rows.map(r => ({ title: r.title, description: r.description, rowId: r.id }))
                        })),
                        footer: BRAND.name } });
            }
        }
        }

        const adezXmdPaths = [
            path.join(__dirname, 'ADEZ XMD'),
            path.join(process.cwd(), 'ADEZ XMD'),
            path.join(__dirname, '..', 'ADEZ XMD')
        ];
        let audioFolder = null;
        for (const folderPath of adezXmdPaths) {
            if (fs.existsSync(folderPath)) { audioFolder = folderPath; break; }
        }
        if (!audioFolder) return;
        const menuFiles = ['menu1.mp3', 'menu2.mp3', 'menu3.mp3', 'menu4.mp3'];
        const possibleFiles = menuFiles.map(f => path.join(audioFolder, f)).filter(f => fs.existsSync(f));
        if (possibleFiles.length === 0) return;
        const randomFile = possibleFiles[Math.floor(Math.random() * possibleFiles.length)];
        await new Promise(resolve => setTimeout(resolve, 500));
        try {
            const audioBuffer = fs.readFileSync(randomFile);
            await client.sendMessage(m.chat, { audio: audioBuffer, ptt: true, mimetype: 'audio/mpeg', fileName: 'adez-xmd-menu.m4a' });
        } catch {
            await client.sendMessage(m.chat, { audio: { url: randomFile }, ptt: true, mimetype: 'audio/mpeg', fileName: 'adez-xmd-menu.m4a' });
        }
    } };
