import { getGroupSettings, updateGroupSetting, getGroupSettingsFresh, getKnownBots, addKnownBot, removeKnownBot } from '../../database/config.js';
import { sendInteractive } from '../../lib/sendInteractive.js';
import { computeBotScore } from '../../lib/botSignature.js';

import { legacyCard } from '../../lib/brand.js';

const fmt = (msg) => `${legacyCard(`ANTIBOT`, `${msg}`)}`;

const _CHECK = new Set(['check', 'debug', 'test', 'scan']);
const _MARK = new Set(['markbot', 'mark']);
const _UNMARK = new Set(['unmarkbot', 'unmark']);
const _num = (jid) => (jid || '').split('@')[0].split(':')[0].replace(/\D/g, '');

export default {
    name: 'antibot',
    aliases: ['nobot', 'blockbot', 'botblock', 'antibots', 'removebots'],
    description: 'Toggle anti-bot protection. Usage: .antibot warn|remove|off',
    run: async (context) => {
        const { client, m, args, prefix } = context;
        if (!m.chat?.endsWith('@g.us')) {
            return sendInteractive(client, m, fmt('This command is for groups only.'));
        }
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

        const val = (args[0] || '').toLowerCase();
        const gs = await getGroupSettings(m.chat);
        const current = gs?.antibot || 'off';

        if (_CHECK.has(val)) {
            if (!m.quoted) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m, fmt(`Reply to a suspected bot's message with
*${prefix}antibot check* to see what
ANTIBOT sees for that message.`));
            }
            const qId = m.quoted.id || '';
            const qSender = m.quoted.sender || '';
            const qText = m.quoted.text || '';
            const { score, signals } = computeBotScore({ id: qId, rawKeyJid: m.msg?.contextInfo?.participant || '', resolvedSender: qSender, text: qText, isBurst: false });
            await client.sendMessage(m.chat, { react: { text: '🔍', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, fmt(`Message ID: ${qId || '(none)'}
Sender: @${(qSender || '').split('@')[0]}

non-standard message ID: ${signals.baileysId ? 'YES' : 'no'}
fake sender ID: ${signals.lidOversized ? 'YES' : 'no'}
spammy stylized text: ${signals.styledFont ? 'YES' : 'no'}
message flooding: ${signals.burst ? 'YES' : 'no'}

Score: ${score}/4 (kicks at 2, warns at 1)`), { mentions: [qSender].filter(Boolean) });
        }

        if (_MARK.has(val) || _UNMARK.has(val)) {
            if (!m.quoted) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m, fmt(`Reply to the bot's message with
*${prefix}antibot markbot* to permanently
flag that sender as a bot everywhere.`));
            }
            const qSender = m.quoted.sender || m.msg?.contextInfo?.participant || '';
            const qNum = _num(qSender);
            if (!qNum) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m, fmt('Could not resolve a sender number from that message.'));
            }
            if (_MARK.has(val)) {
                await addKnownBot(qNum);
                await client.sendMessage(m.chat, { react: { text: '🤖', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m, fmt(`@${qNum} is now permanently flagged as a
known bot. Every message from this
number in any group with ANTIBOT ON
will be auto-kicked, no scoring needed.`), { mentions: [qSender].filter(Boolean) });
            }
            await removeKnownBot(qNum);
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, fmt(`@${qNum} removed from the known-bots list.`), { mentions: [qSender].filter(Boolean) });
        }

        if (val === 'botlist') {
            const bots = await getKnownBots();
            await client.sendMessage(m.chat, { react: { text: '📋', key: m.reactKey } }).catch(() => {});
            if (!bots.length) return sendInteractive(client, m, fmt('No numbers are flagged as known bots yet.'));
            return sendInteractive(client, m, fmt(`Known bots:
${bots.map(n => '@' + n).join('\n│ ')}`), { mentions: bots.map(n => n + '@s.whatsapp.net') });
        }

        const modeLabel =
            current === 'warn'   ? 'WARN ⚠️'   :
            current === 'remove' ? 'REMOVE 🚫' : 'OFF ❌';

        if (!val) {
            await client.sendMessage(m.chat, { react: { text: '📋', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, fmt(
                `Status: *${modeLabel}*

Detects bot-style message IDs, fake
sender IDs, stylized spam text, and
message flooding (10+ msgs/3s).

Usage:
*${prefix}antibot warn*   → warn first, kick on repeat
*${prefix}antibot remove* → kick instantly, no warning
*${prefix}antibot off*   → disable

*${prefix}antibot check* (reply to a msg) → debug score
*${prefix}antibot markbot* (reply) → force-flag as bot
*${prefix}antibot unmarkbot* (reply) → unflag
*${prefix}antibot botlist* → show flagged numbers`
            ));
        }

        const normalised =
            val === 'on' || val === 'enable' || val === 'enabled' || val === 'activate' ? 'warn' :
            val === 'disable' || val === 'disabled' || val === 'deactivate' || val === 'false' || val === '0' || val === 'no' || val === 'stop' ? 'off' :
            val;

        const validModes = ['off', 'warn', 'remove'];
        if (!validModes.includes(normalised)) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, fmt(`Invalid option: *${val}*
Use: *warn*, *remove*, or *off*`));
        }

        if (current === normalised) {
            await client.sendMessage(m.chat, { react: { text: '⚠️', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, fmt(`Antibot is already *${normalised.toUpperCase()}*. Pay attention.`));
        }

        await updateGroupSetting(m.chat, 'antibot', normalised);
        await getGroupSettingsFresh(m.chat);
        await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});

        const desc =
            normalised === 'off'    ? 'Anti-Bot *DISABLED ❌*\nBots are now allowed in this group.' :
            normalised === 'warn'   ? 'Anti-Bot set to *WARN ⚠️*\nFirst offence → warning.\nRepeat → kicked. 🤖❌' :
                                     'Anti-Bot set to *REMOVE 🚫*\nAny bot detected is kicked instantly.\nNo second chances. 😈';
        return sendInteractive(client, m, fmt(desc));
    }
};
