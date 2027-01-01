import { getSettings, getSudoUsers, getBannedUsers } from '../../database/config.js';
import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { sendInteractive } from '../../lib/sendInteractive.js';
import { BRAND, card, rule, section, row, footer, note, statusText, onOff } from '../../lib/brand.js';

export default {
  name: 'settings',
  aliases: ['config', 'botsettings', 'mysettings', 'set'],
  description: 'Displays all bot settings with descriptions',
  run: async (context) => {
    await ownerMiddleware(context, async () => {
      const { client, m, prefix } = context;
      await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
      await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });

      const settings = await getSettings();
      const sudoUsers = await getSudoUsers();
      const bannedUsers = await getBannedUsers();
      let groupCount = 0;
      try { groupCount = Object.keys(await client.groupFetchAllParticipating()).length; } catch (e) {}

      // One compact block per setting: name, what it does, status, how to change.
      const block = (name, desc, status, cmd, args) =>
        `*${name}*
` +
        note(desc) + '\n' +
        `${status}  ·  \`${cmd}\`` + '\n';

      const truthy = (v) => v === true || v === 'true';
      const onoff = (v) => statusText(v);

      const body = [
        section('Bot Info'),
        row('Bot', BRAND.name, '🤖'),
        row('Sudo Users', String(sudoUsers.length), '👤'),
        row('Banned Users', String(bannedUsers.length), '🚫'),
        row('Total Groups', String(groupCount), '👥'),
        '',
        section('Automation'),
        block('Auto-Like Status', 'Reacts to contact status updates automatically.', onoff(settings.autolike), `${prefix}autolike on/off`),
        block('Auto-View Status', 'Opens contact status stories so they see your view.', onoff(settings.autoview), `${prefix}autoview on/off`),
        block('Auto-Read Messages', 'Reads incoming messages and shows blue ticks.', onoff(settings.autoread), `${prefix}autoread on/off`),
        block('Auto-React', 'Reacts to messages with rotating emojis.', settings.autoreact === 'dm' ? '✅ DM only' : settings.autoreact === 'gc' ? '✅ GC only' : onOff(settings.autoreact), `${prefix}autoreact on/dm/gc/off`),
        block('Auto-Bio Update', 'Updates the WhatsApp bio with uptime info.', onoff(settings.autobio), `${prefix}autobio on/off`),
        block('Auto AI', 'AI-replies to DMs and @mentions.', onoff(settings.autoai), `${prefix}autoai on/off`),
        block('Chatbot PM', 'AI chatbot replies to private messages.', onoff(settings.chatbotpm), `${prefix}chatbotpm on/off`),
        '',
        section('Protection'),
        block('Auto-Answer Call', 'Answers calls with a greeting voice.', onoff(settings.autocall), `${prefix}callon / ${prefix}calloff`),
        block('Anti-Call', 'Rejects and blocks users who call the bot.', onoff(settings.anticall), `${prefix}anticall on/off`),
        block('Anti-Delete', 'Forwards deleted messages to your DM.', onoff(settings.antidelete), `${prefix}antidelete on/off`),
        block('Anti-Edit', 'Reports edited messages with the original text.', onoff(settings.antiedit), `${prefix}antiedit on/off`),
        block('Anti-View-Once', 'Saves view-once media so it never disappears.', onoff(settings.antiviewonce), `${prefix}antiviewonce on/off`),
        block('Stealth Mode', 'Auto-deletes commands and replies after 8s.', onoff(settings.stealth), `${prefix}stealth on/off`),
        '',
        section('Bot Control'),
        block('Mode', 'Public = everyone; Private = owner/sudo only.', `⚙️ ${settings.mode || 'private'}`, `${prefix}mode public/private`),
        block('Prefix', 'The symbol before commands.', `⚙️ ${settings.prefix || '.'}`, `${prefix}prefix <symbol>`),
        block('Multi-Prefix', 'Accepts any prefix symbol ( . ! # / … ).', onoff(settings.multiprefix), `${prefix}multiprefix on/off`),
        block('Presence', 'What others see: online, typing or recording.', `⚙️ ${settings.presence || 'online'}`, `${prefix}presence online/typing/recording`),
        block('Reaction Emoji', 'Emoji used when auto-liking statuses.', `⚙️ ${settings.autolikeemoji || '❤️'}`, `${prefix}reaction <emoji>`),
        block('Sticker Pack', 'Pack name shown on stickers the bot makes.', `⚙️ ${settings.packname || BRAND.name}`, `${prefix}stickerwm <name>`),
        block('Device Mode', 'Button style: android (buttons) or ios (text).', `⚙️ ${settings.device || process.env.DEVICE || 'default'}`, `${prefix}device android/ios`),
        block('Start Message', 'Welcome note when the bot connects.', onoff(settings.startmessage), `${prefix}startmessage on/off`),
        '',
        note(`Only owner/sudo can change settings — they save instantly.`)
      ];

      const message = card({ module: 'SETTINGS', body, tagline: BRAND.taglines.settings });
      await sendInteractive(client, m, message);
    });
  }
};
