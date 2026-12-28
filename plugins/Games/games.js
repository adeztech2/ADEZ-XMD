import { legacyCard } from '../../lib/brand.js';

export default {
  name: 'games',
  aliases: ['gameslist', 'arcade'],
  description: 'List available live mini-app games',
  run: async (context) => {
    const { client, m, prefix } = context;
    const text = `${legacyCard(`ARCADE`, `❌⭕ ${prefix}ttt — Tic Tac Toe vs an unbeatable bot
🏃 ${prefix}runner — Endless runner, tap to jump`)}`;
    await client.sendMessage(m.chat, { text });
  }
};
