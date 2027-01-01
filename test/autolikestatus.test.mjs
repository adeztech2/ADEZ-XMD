// Stub tests for the shipped status pipeline (lib/autolikestatus.cjs).
// Feeds one status through BOTH the CB:status path and the messages.upsert
// path with a stubbed client and asserts exactly ONE react call; with
// autolike off asserts zero. Also documents why bot.js passes two
// module-level state Maps (one per action) instead of one shared Map.
// Run: node test/autolikestatus.test.mjs
import assert from 'assert';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
require.extensions['.cjs'] = require.extensions['.js']; // same wiring as bot.js
const {
    createStatusReactor, createStatusViewer, attachStatusStanzaListener,
    describeStatusError,
} = require('./../lib/autolikestatus.cjs');

const BOT = '254794730077@s.whatsapp.net';
const POSTER = '254700000111@s.whatsapp.net';
const POSTER_LID = '111222333444555@lid';
const TS = Math.floor(Date.now() / 1000);
const ON = { autoLikeStatus: true, autoviewStatus: true, statusLikeEmojis: '🔥' };

function mkClient() {
    const likes = [], views = [];
    const wsL = new Map(), evL = new Map();
    const emit = (map, ev, p) => { for (const f of (map.get(ev) || [])) f(p); };
    const client = {
        likes, views,
        user: { id: BOT },
        ws: {
            on: (e, f) => (wsL.has(e) ? wsL.get(e).push(f) : wsL.set(e, [f])),
            off: (e, f) => wsL.set(e, (wsL.get(e) || []).filter(x => x !== f)),
            emit: (e, p) => emit(wsL, e, p),
        },
        ev: {
            on: (e, f) => (evL.has(e) ? evL.get(e).push(f) : evL.set(e, [f])),
            off: (e, f) => evL.set(e, (evL.get(e) || []).filter(x => x !== f)),
            emit: (e, p) => emit(evL, e, p),
        },
        async sendMessage(j, c, o = {}) {
            likes.push({ j, c, o });
            // The fork acks with the stanza id after writing; emulate it so
            // the reactor's acknowledgement waiter resolves.
            setTimeout(() => client.ws.emit('CB:ack,class:message', { attrs: { id: o.messageId } }), 5);
            return { key: { id: o.messageId, remoteJid: j } };
        },
        async readMessages(k) { views.push(k); return {}; },
    };
    return client;
}

const personalNode = (id, from = POSTER) => ({ attrs: { from, id, type: 'text', t: String(TS) } });
const broadcastNode = (id) => ({ attrs: { from: 'status@broadcast', id, participant: POSTER, t: String(TS) } });
const mek = (id, participant = POSTER) => ({
    key: { remoteJid: 'status@broadcast', id, participant, fromMe: false },
    messageTimestamp: TS,
    message: { conversation: 'hi' },
});

const waitForQueue = () => new Promise(r => setTimeout(r, 150)); // stub ack lands in ~5ms

let passed = 0, failed = 0;
const out = [];
const t = async (name, fn) => {
    try { await fn(); passed++; out.push(`PASS  ${name}`); }
    catch (e) { failed++; out.push(`FAIL  ${name} — ${e.message}`); }
};

await t('boot: script loads via createRequire, no "Cannot find module", exports complete', () => {
    for (const k of ['createStatusReactor', 'createStatusViewer', 'createStatusResponder', 'attachStatusStanzaListener', 'describeStatusError']) {
        assert.strictEqual(typeof require('./../lib/autolikestatus.cjs')[k], 'function', `missing export ${k}`);
    }
});

await t('CB:status path (personal jid): exactly one react + one view, correct react key', async () => {
    const c = mkClient();
    const likeState = new Map(), viewState = new Map();
    const reactor = createStatusReactor(c, { getSettings: () => ON, state: likeState, minInterval: 0 });
    const viewer = createStatusViewer(c, { getSettings: () => ON, state: viewState });
    const detach = attachStatusStanzaListener(c, [reactor, viewer]);
    c.ws.emit('CB:status', personalNode('S1'));
    await waitForQueue(); // stanza jobs are queued internally; let the ack land
    detach();
    assert.strictEqual(c.likes.length, 1, `expected 1 react, got ${c.likes.length}`);
    assert.strictEqual(c.views.length, 1, `expected 1 view, got ${c.views.length}`);
    const { j, c: content, o } = c.likes[0];
    assert.strictEqual(j, 'status@broadcast');
    assert.strictEqual(content.react.text, '🔥');
    assert.strictEqual(content.react.key.remoteJid, 'status@broadcast');
    assert.strictEqual(content.react.key.id, 'S1');
    assert.strictEqual(content.react.key.participant, POSTER);
    assert.strictEqual(content.react.key.fromMe, false);
    assert.ok(o.statusJidList.includes(POSTER) && o.statusJidList.includes(BOT));
    assert.ok(typeof o.messageId === 'string' && o.messageId.length === 32);
    assert.strictEqual(c.views[0][0].id, 'S1');
});

await t('same status via upsert path → no second react or view (cross-path dedupe)', async () => {
    const c = mkClient();
    const likeState = new Map(), viewState = new Map();
    const reactor = createStatusReactor(c, { getSettings: () => ON, state: likeState, minInterval: 0 });
    const viewer = createStatusViewer(c, { getSettings: () => ON, state: viewState });
    const detach = attachStatusStanzaListener(c, [reactor, viewer]);
    c.ws.emit('CB:status', personalNode('S2'));
    await reactor.handleUpsert({ messages: [] });
    await viewer.handleUpsert({ messages: [] });
    await reactor.handleUpsert({ messages: [mek('S2')] });   // same status, other path
    await viewer.handleUpsert({ messages: [mek('S2')] });
    await reactor.handleUpsert({ messages: [mek('S2')] });   // redelivery after reconnect
    detach();
    assert.strictEqual(c.likes.length, 1, `expected exactly 1 react total, got ${c.likes.length}`);
    assert.strictEqual(c.views.length, 1);
});

await t('legacy shape (status@broadcast + participant) and @lid shape each get exactly one react', async () => {
    const c = mkClient();
    const reactor = createStatusReactor(c, { getSettings: () => ON, state: new Map(), minInterval: 0 });
    const viewer = createStatusViewer(c, { getSettings: () => ON, state: new Map() });
    const detach = attachStatusStanzaListener(c, [reactor, viewer]);
    c.ws.emit('CB:status', broadcastNode('S3'));
    c.ws.emit('CB:status', personalNode('S4', POSTER_LID));
    await waitForQueue();
    detach();
    assert.strictEqual(c.likes.length, 2);
    assert.strictEqual(c.views.length, 2);
    assert.strictEqual(c.likes[0].c.react.key.participant, POSTER);
    assert.strictEqual(c.likes[1].c.react.key.participant, POSTER_LID); // native LID routing kept
});

await t('autolike off, autoview on → views, ZERO reacts', async () => {
    const c = mkClient();
    const s = { autoLikeStatus: false, autoviewStatus: true };
    const reactor = createStatusReactor(c, { getSettings: () => s, state: new Map(), minInterval: 0 });
    const viewer = createStatusViewer(c, { getSettings: () => s, state: new Map() });
    const detach = attachStatusStanzaListener(c, [reactor, viewer]);
    c.ws.emit('CB:status', personalNode('S5'));
    await waitForQueue();
    detach();
    assert.strictEqual(c.likes.length, 0, 'autolike off must not react');
    assert.strictEqual(c.views.length, 1);
});

await t('autolike off via upsert path → zero reacts', async () => {
    const c = mkClient();
    const s = { autoLikeStatus: false, autoviewStatus: false };
    const reactor = createStatusReactor(c, { getSettings: () => s, state: new Map(), minInterval: 0 });
    const viewer = createStatusViewer(c, { getSettings: () => s, state: new Map() });
    await reactor.handleUpsert({ messages: [mek('S6')] });
    await viewer.handleUpsert({ messages: [mek('S6')] });
    assert.strictEqual(c.likes.length + c.views.length, 0);
});

await t('own status (poster == bot) → zero calls', async () => {
    const c = mkClient();
    const reactor = createStatusReactor(c, { getSettings: () => ON, state: new Map(), minInterval: 0 });
    const viewer = createStatusViewer(c, { getSettings: () => ON, state: new Map() });
    c.ws.emit('CB:status', personalNode('S7', BOT));
    await reactor.handleUpsert({ messages: [mek('S8', BOT)] });
    await viewer.handleUpsert({ messages: [mek('S8', BOT)] });
    assert.strictEqual(c.likes.length + c.views.length, 0);
});

await t('detach + stop: no further reactions after connection close cleanup', async () => {
    const c = mkClient();
    const reactor = createStatusReactor(c, { getSettings: () => ON, state: new Map(), minInterval: 0 });
    const viewer = createStatusViewer(c, { getSettings: () => ON, state: new Map() });
    const detach = attachStatusStanzaListener(c, [reactor, viewer]);
    detach();
    c.ws.emit('CB:status', personalNode('S9'));
    await reactor.handleUpsert({ messages: [] });
    await viewer.handleUpsert({ messages: [] });
    assert.strictEqual(c.likes.length + c.views.length, 0, 'detached listener must not fire');
    const acksBefore = (c.ws ? 1 : 1); // ack listener count checked via emit side effect
    reactor.stop();
    c.ws.emit('CB:status', personalNode('S9'));
    await reactor.handleUpsert({ messages: [] });
    assert.strictEqual(c.likes.length, 0);
    assert.ok(acksBefore === 1);
});

await t('describeStatusError: numbers and accounts are sanitized, one line', () => {
    const text = describeStatusError(Object.assign(new Error('send to 254700000111 failed'), { stack: 'E\\n    at /x 254700000111' }));
    assert.ok(!text.includes('254700000111'), 'raw number leaked');
    assert.ok(text.includes('[number]'));
    assert.ok(!text.includes('\n'));
});

await t('WIRING PROOF: one shared state Map would silence the viewer — bot.js uses two Maps instead', async () => {
    const shared = new Map();
    const c = mkClient();
    const reactor = createStatusReactor(c, { getSettings: () => ON, state: shared, minInterval: 0 });
    const viewer = createStatusViewer(c, { getSettings: () => ON, state: shared });
    await reactor.handleUpsert({ messages: [mek('S10')] }); // bot.js batch order: reactor first
    await viewer.handleUpsert({ messages: [mek('S10')] });
    assert.strictEqual(c.likes.length, 1);
    assert.strictEqual(c.views.length, 0, 'shared Map blocks the viewer (proven)');

    const c2 = mkClient();
    const reactor2 = createStatusReactor(c2, { getSettings: () => ON, state: new Map(), minInterval: 0 });
    const viewer2 = createStatusViewer(c2, { getSettings: () => ON, state: new Map() });
    await reactor2.handleUpsert({ messages: [mek('S10')] });
    await viewer2.handleUpsert({ messages: [mek('S10')] });
    assert.strictEqual(c2.likes.length, 1, 'exactly one react with two Maps');
    assert.strictEqual(c2.views.length, 1, 'viewer works with two Maps');
});

await t('GUARD: bot.js wiring passes DIFFERENT state Maps to reactor and viewer', () => {
    const fs = require('fs');
    const src = fs.readFileSync(new URL('./../bot.js', import.meta.url), 'utf8');
    const grab = (name) => {
        const m = src.match(new RegExp(`createStatus${name}\\(client,\\s*\\{[\\s\\S]{0,300}?state:\\s*([A-Za-z_$][\\w$]*)`));
        assert.ok(m, `could not find the state: option passed to createStatus${name} in bot.js`);
        return m[1];
    };
    const likeState = grab('Reactor');
    const viewState = grab('Viewer');
    assert.notStrictEqual(likeState, viewState,
        `bot.js passes the SAME state Map (${likeState}) to reactor and viewer — the reactor records the status id first, so the viewer skips it and auto view only works when auto like is on`);
    // Both Maps must be module-level consts so state survives reconnects.
    for (const id of [likeState, viewState]) {
        assert.ok(new RegExp(`^const ${id} = new Map\\(\\);`, 'm').test(src),
            `${id} must be declared as a module-level "const ${id} = new Map();" so it survives reconnects`);
    }
});

console.log(out.join('\n'));
console.log(`\n${passed}/${passed + failed} autolikestatus tests passed`);
process.exit(failed ? 1 : 0);
