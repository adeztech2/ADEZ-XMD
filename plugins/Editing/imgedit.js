import { getSettings } from '../../database/config.js';
  import { uploadToUrl } from '../../lib/toUrl.js';
  import { makePhotoEdit } from '../../lib/toxicApi.js';
import { sendInteractive } from '../../lib/sendInteractive.js';
import { legacyCard, ICON } from '../../lib/brand.js';

  export default {
      name: 'imgedit',
      aliases: ['photoedit', 'aiedit'],
      description: 'AI photo editor',
      category: 'Editing',
      run: async (context) => {
          const { client, m } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
          const settings = await getSettings();
          const prefix = settings.prefix || '.';

          const quoted = m.quoted ? m.quoted : null;
          const mime = quoted?.mimetype || '';
          const prompt = (m.text || '').replace(/^\S+\s*/, '').trim();

          if (!quoted || !/image/.test(mime)) {
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });
              await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
              return sendInteractive(client, m, legacyCard(`ERROR`, `Reply to an image with a prompt.\n> \`${prefix}imgedit make it look like night\``, { icon: ICON.error }));
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
          }

          if (!prompt) {
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });
              return sendInteractive(client, m, legacyCard(`ERROR`, `Add a prompt.\n> \`${prefix}imgedit make it look like night\``, { icon: ICON.error }));
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
          }

          await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

          try {
              const media = await quoted.download();
              const imgUrl = await uploadToUrl(media);
              const resultUrl = await makePhotoEdit(imgUrl, prompt);

              await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
              await client.sendMessage(m.chat, {
                  image: { url: resultUrl },
                  caption: legacyCard(`AI EDIT`, `Prompt: ${prompt}`, { icon: '🖼️' })
              });
          } catch {
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });
              await sendInteractive(client, m, legacyCard(`FAILED`, `AI edit failed. Try again.`, { icon: ICON.error }));
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
          }
      }
  };
