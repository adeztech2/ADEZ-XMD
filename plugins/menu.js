import { sendMenu } from '../lib/buttons.js';
export default {
  name: 'menu', aliases: ['commands', 'buttons'], category: 'Main',
  description: 'Show button menu', permission: 'user',
  async execute({ sock, jid, msg, commands, args }) {
    await sendMenu(sock, jid, msg, commands, args);
  },
};
