import { c, cpp, node, python, java } from 'compile-run';
import { sendInteractive } from '../../lib/sendInteractive.js';
import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    const { m } = context;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

    if (m.quoted && m.quoted.text) {
        const code = m.quoted.text;

async function runCode() {
  try {
    let result = await java.runSource(code);
    console.log(result);
    sendInteractive(client, m, `${legacyCard(`JAVA OUTPUT`, `${result.stdout || 'No output'}
${result.stderr ? '│ stderr: ' + result.stderr : ''}`)}`);
  } catch (err) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    console.log(err);
    sendInteractive(client, m, `${legacyCard(`JAVA ERROR`, `${err.stderr || err.message}`)}`);
  }
}

runCode();

} else {

sendInteractive(client, m, `${legacyCard(`JAVA COMPILER`, `Quote a valid and short Java code
to compile, you absolute walnut.`)}`)

}

}