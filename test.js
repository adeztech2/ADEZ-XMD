import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadPlugins, parseCommand, checkSpam, createHandler } from './lib/handler.js';
import { encodeSessionId, decodeSessionId, loadSession } from './lib/session.js';

const commands = await loadPlugins();
for (const name of ['menu', 'ping', 'alive', 'tagall', 'kick', 'promote', 'demote', 'website']) {
  assert(commands.has(name), `missing .${name}`);
}
console.log(`✅ ${commands.size} commands/aliases loaded`);

assert.deepStrictEqual(parseCommand('.kick @2547'), { name: 'kick', args: ['@2547'], query: '@2547', noPrefix: false });
assert.strictEqual(parseCommand('hello'), null);

// Session round-trip (pair site format -> bot)
const fakeCreds = {
  noiseKey: { private: Buffer.from([1, 2, 3]), public: Buffer.from([4, 5, 6]) },
  signedIdentityKey: { private: Buffer.from([7]), public: Buffer.from([8]) },
  registrationId: 42,
};
const id = encodeSessionId(fakeCreds);
assert(id.startsWith('ADEZ~'));
assert.deepStrictEqual(decodeSessionId(id), fakeCreds);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'adez-auth-'));
assert(loadSession(id, tmp).loaded);
assert(fs.existsSync(path.join(tmp, 'creds.json')));
console.log('✅ SESSION_ID round-trip ADEZ~...');

// Anti-spam: second instant command blocked, owner exempt
assert(checkSpam('254700000001@s.whatsapp.net', false).ok);
assert(!checkSpam('254700000001@s.whatsapp.net', false).ok);
assert(checkSpam('254700000001@s.whatsapp.net', true).ok);
console.log('✅ anti-spam cooldown');

// Handler: .ping replies, .kick blocked for non-admin
const sent = [];
const sock = {
  user: { id: '254111783552:1@s.whatsapp.net' },
  sendMessage: async (jid, content) => { sent.push({ jid, content }); },
  groupMetadata: async () => ({ participants: [
    { id: '254111783552@s.whatsapp.net', admin: 'admin' },
    { id: '254700000002@s.whatsapp.net', admin: null },
  ] }),
  groupParticipantsUpdate: async () => {},
};
const handle = createHandler(sock, commands);
const msg = (text, participant) => ({
  key: { remoteJid: '120363@g.us', participant, fromMe: false },
  message: { conversation: text },
});
await handle(msg('.ping', '254700000003@s.whatsapp.net'));
assert(sent.at(-1).content.text.toLowerCase().includes('pong'));
await handle(msg('.kick @254700000002', '254700000004@s.whatsapp.net'));
assert(sent.at(-1).content.text.includes('admins only'));
console.log('✅ handler permissions + .ping');

// Menu: ONE message, picture header + caption + TAP HERE categories
sent.length = 0;
await handle(msg('.menu', '254700000005@s.whatsapp.net'));
assert.strictEqual(sent.length, 1);
const menuMsg = sent[0].content.interactive;
assert(Buffer.isBuffer(menuMsg.header.image) && menuMsg.header.image.length > 1000);
assert(menuMsg.body.includes('TOTAL COMMANDS'));
const tapBtn = menuMsg.nativeFlow.buttons[0];
assert.strictEqual(tapBtn.type, 'single_select');
assert.strictEqual(tapBtn.title, 'TAP HERE');
const rows = tapBtn.sections[0].rows;
assert(rows.some((r) => r.id === '.menu main'));
assert(rows.some((r) => r.id === '.menu group'));
// .menu main -> names-only table with picture caption
sent.length = 0;
await handle(msg('.menu main', '254700000015@s.whatsapp.net'));
assert(sent[0].content.caption.includes('「 MAIN 」'));
assert(sent[0].content.caption.includes('.ping'));
console.log('✅ menu: one picture message + TAP HERE categories + names-only');

// Simulated button tap (templateButtonReplyMessage with id .ping)
sent.length = 0;
await handle({
  key: { remoteJid: '254700000006@s.whatsapp.net', fromMe: false },
  message: { templateButtonReplyMessage: { selectedId: '.ping', selectedDisplayText: '🏓 Ping' } },
});
assert(sent.at(-1).content.text.toLowerCase().includes('pong'));
console.log('✅ button tap runs .ping');

// Numbered fallback in DM: "2" -> .alive
sent.length = 0;
await handle({
  key: { remoteJid: '254700000007@s.whatsapp.net', fromMe: false },
  message: { conversation: '2' },
});
assert((sent.at(-1).content.text || sent.at(-1).content.caption).toLowerCase().includes('online'));
console.log('✅ numbered fallback 2 -> .alive');

console.log('\nAll bot tests passed ✅');
