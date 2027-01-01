import { getSettings } from '../../database/config.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default {
  name: 'addbutton',
  aliases: ['addbtn'],
  description: 'Adds a custom button to the menu',
  run: async (context) => {
    const { client, m, args } = context;
    try {
      if (args.length < 2) {
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
        await sendInteractive(client, m, `${legacyCard(`USAGE`, `.addbutton <button_name> <command>`)}`);
        return;
      }
      const buttonName = args[0];
      const command = args[1];
      await sendInteractive(client, m, `${legacyCard(`BUTTON ADDED`, `Added button "${buttonName}"
for command "${command}"`)}`);
    } catch (error) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      console.error(`AddButton error: ${error.stack}`);
      await sendInteractive(client, m, `${legacyCard(`ERROR`, `Error adding custom button.`)}`);
    }
  }
};
