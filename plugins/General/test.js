import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { sendInteractive } from '../../lib/sendInteractive.js';
import { legacyCard } from '../../lib/brand.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export default {
  name: 'test',
  aliases: ['tst', 'testcmd'],
  description: 'Sends a test voice note to check if you\'re worthy',
  run: async (context) => {
    const { client, m, botname, text } = context;

    if (text) {
      await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
      return client.sendMessage(m.chat, { text: `${legacyCard(`ERROR`, `@${m.sender.split('@')[0].split(':')[0]}, extra input detected.
Just use .test.`)}` }, { mentions: [m.sender] });
    }

    try {
      const possibleAudioPaths = [
        path.join(__dirname, 'ADEZ XMD', 'test.mp3'),
        path.join(process.cwd(), 'ADEZ XMD', 'test.mp3'),
        path.join(__dirname, '..', 'ADEZ XMD', 'test.mp3'),
      ];

      let audioPath = null;
      for (const possiblePath of possibleAudioPaths) {
        if (fs.existsSync(possiblePath)) {
          audioPath = possiblePath;
          break;
        }
      }

      if (audioPath) {
        console.log(`✅ Found audio file at: ${audioPath}`);
        await client.sendMessage(m.chat, {
          audio: { url: audioPath },
          ptt: true,
          mimetype: 'audio/mpeg',
          fileName: 'test.mp3'
        });
      } else {
        console.error('❌ Audio file not found at any of the following paths:', possibleAudioPaths);
        await sendInteractive(client, m, `${legacyCard(`FAILED`, `Couldn't find test.mp3 in
the ADEZ XMD directory.`)}`);
      }
    } catch (error) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      console.error('Error in test command:', error);
      await sendInteractive(client, m, `${legacyCard(`ERROR`, `Something went wrong with the
test audio. Try again later.`)}`);
    }
  }
};
