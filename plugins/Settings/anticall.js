import { generateWAMessageFromContent } from '@whiskeysockets/baileys';
import { getSettings, updateSetting } from '../../database/config.js';
import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { getDeviceMode } from '../../lib/deviceMode.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
  await ownerMiddleware(context, async () => {
    const { client, m, args, prefix } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

    const formatStylishReply = (title, message) => {
      return `${legacyCard(`${title}`, `${message}`)}`;
    };

    try {
      const settings = await getSettings();

      const value = args.join(" ").toLowerCase();
      const isEnabled = settings.anticall === true;

      const _ON  = new Set(['on','enable','enabled','activate','activated','true','1','yes','start']);
          const _OFF = new Set(['off','disable','disabled','deactivate','deactivated','false','0','no','stop']);
        if (_ON.has(value) || _OFF.has(value)) {
        const action = _ON.has(value);
        if (isEnabled === action) {
          await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});

          return await client.sendMessage(
            m.chat,
            { text: formatStylishReply("ANTICALL", `Anticall is already ${action ? 'ON' : 'OFF'}.

📌 Usage: ${prefix}anticall on | ${prefix}anticall off`) },
            { ad: true }
          );
        }

        await updateSetting('anticall', action);
        await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
        return await client.sendMessage(
          m.chat,
          { text: formatStylishReply("ANTICALL", `Anticall ${action ? 'ON' : 'OFF'}! ${action ? 'Calls will be rejected automatically.' : 'Calls will ring through normally.'}

📌 Usage: ${prefix}anticall on | ${prefix}anticall off`) },
          { ad: true }
        );
      }

          await client.sendMessage(m.chat, { react: { text: '📋', key: m.reactKey } });
          await sendInteractive(client, m, `${legacyCard(`ANTICALL`, `Status: ${settings.anticall ? 'ON ✅' : 'OFF ❌'}

Options:
${prefix}anticall on
${prefix}anticall off`)}`);

    } catch (error) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      await client.sendMessage(
        m.chat,
        { text: formatStylishReply("ANTICALL", "Couldn't update anticall — database error. Try again later.") },
        { ad: true }
      );
    }
  });
};
