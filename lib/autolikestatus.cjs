const { randomBytes } = require('node:crypto');
const { accountJid, phoneJid } = require('./authorization');

const STATUS_JID = 'status@broadcast';
const DAY = 24 * 60 * 60 * 1000;
const enabled = value => value === true || value === 'true' || value === 'on';

function describeStatusError(error) {
    const code = error?.output?.statusCode || error?.statusCode || error?.code || 'SEND_FAILED';
    const message = error?.message || (typeof error === 'string' ? error : 'Unknown send error');
    const location = typeof error?.stack === 'string' ? error.stack.split('\n')[1]?.trim() : '';
    return `${code}: ${message}${location ? ` (${location})` : ''}`
        .replace(/https?:\/\/[^\s)]+/gi, '[url]')
        .replace(/\b\d+(?::\d+)?@(?:s\.whatsapp\.net|c\.us|lid)\b/g, '[account]')
        .replace(/\b\d{5,}\b/g, '[number]')
        .replace(/[\r\n]+/g, ' ')
        .slice(0, 300);
}

function statusPayload(message) {
    for (let depth = 0; message && depth < 5; depth++) {
        const wrapped = message.ephemeralMessage || message.viewOnceMessage || message.viewOnceMessageV2;
        if (!wrapped) break;
        message = wrapped.message;
    }
    const control = new Set(['protocolMessage', 'reactionMessage', 'senderKeyDistributionMessage', 'messageContextInfo']);
    return message && Object.entries(message).some(([type, value]) => value != null && !control.has(type));
}

// A status receipt/reaction references its key, not its decrypted media.
// New contacts may arrive as CIPHERTEXT (Baileys StubType 2) until a direct
// chat establishes a Signal session. Never require that chat to use the key.
function statusEntry(msg, client, now = Date.now()) {
    if (msg?.key?.remoteJid !== STATUS_JID || msg.key.fromMe || !msg.key.id) return null;
    if (!statusPayload(msg.message) &&
        !(!msg.message && [2, 'CIPHERTEXT'].includes(msg.messageStubType))) return null;
    const rawAuthor = msg.key.participant || msg.participant || msg.key.participantLid ||
        msg.key.participantPn;
    const author = accountJid(rawAuthor);
    if (!author) return null;
    const own = [client.user?.id, client.user?.lid].map(accountJid).filter(Boolean);
    const aliases = [author, msg.key.participantAlt, msg.key.participantLid,
        msg.key.participantPn, msg.key.remoteJidAlt, msg.key.senderPn].map(accountJid).filter(Boolean);
    if (aliases.some(jid => own.includes(jid))) return null;
    const timestamp = Number(msg.messageTimestamp || 0) * 1000;
    const expires = timestamp > 0 ? timestamp + DAY : now + DAY;
    if (expires <= now) return null;
    const key = { ...msg.key, participant: msg.key.participant || rawAuthor };
    return { author, key, expires, id: JSON.stringify([author, key.id]), aliases };
}

function statusMessageFromStanza(node) {
    const attrs = node?.attrs || {};
    const rawAuthor = attrs.from === STATUS_JID ? attrs.participant : attrs.from;
    if (!attrs.id || !accountJid(rawAuthor)) return null;
    const key = {
        remoteJid: STATUS_JID,
        id: String(attrs.id),
        fromMe: false,
        participant: rawAuthor
    };
    const optionalKeys = {
        participantPn: attrs.participant_pn || attrs.participantPn,
        participantLid: attrs.participant_lid || attrs.participantLid,
        participantAlt: attrs.participant_alt || attrs.participantAlt,
        remoteJidAlt: attrs.remote_jid_alt || attrs.remoteJidAlt,
        senderPn: attrs.sender_pn || attrs.senderPn
    };
    for (const [keyName, value] of Object.entries(optionalKeys)) {
        if (accountJid(value)) key[keyName] = value;
    }
    const timestamp = Number(attrs.t);
    return {
        key,
        messageStubType: 'CIPHERTEXT',
        messageTimestamp: Number.isFinite(timestamp) ? timestamp : 0
    };
}

function createStatusAction(client, {
    getSettings, state = new Map(), now = Date.now, onError = () => {},
    onDiagnostic = () => {}, setting, stage, perform, minInterval = 0,
    sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
}) {
    const pending = new Map();
    let stopped = false;
    let tail = Promise.resolve();
    let lastAction = null;
    const handleUpsert = ({ messages = [] } = {}) => {
        if (stopped) return Promise.resolve();
        const received = messages.filter(msg => msg?.key?.remoteJid === STATUS_JID).length;
        let eligible = 0;
        let queued = 0;
        for (const [id, expires] of state) {
            if (expires <= now() || state.size > 2000) state.delete(id);
        }
        const jobs = [];
        for (const msg of messages) {
            const entry = statusEntry(msg, client, now());
            if (!entry) continue;
            eligible++;
            if (state.has(entry.id)) continue;
            if (pending.has(entry.id)) {
                jobs.push(pending.get(entry.id));
                continue;
            }
            const job = tail.catch(() => {}).then(async () => {
                if (stopped || entry.expires <= now()) return;
                if (lastAction !== null) {
                    const wait = Math.max(0, lastAction + minInterval - now());
                    if (wait) await sleep(wait);
                }
                if (stopped || entry.expires <= now()) return;
                const settings = await getSettings();
                if (stopped) return;
                if (!enabled(settings[setting])) {
                    onDiagnostic(stage, 'disabled');
                    return;
                }
                lastAction = now();
                onDiagnostic(stage, 'attempt');
                const sent = await perform(entry, settings);
                if (!stopped && sent !== false) {
                    state.set(entry.id, entry.expires);
                    onDiagnostic(stage, 'success');
                }
            }).catch(error => onError(error, stage))
                .finally(() => pending.delete(entry.id));
            pending.set(entry.id, job);
            tail = job;
            jobs.push(job);
            queued++;
        }
        if (received) onDiagnostic(stage, 'batch', { received, eligible, queued });
        return Promise.allSettled(jobs);
    };
    const handleStatusStanza = node => {
        const message = statusMessageFromStanza(node);
        return message ? handleUpsert({ messages: [message] }) : Promise.resolve();
    };
    const stop = () => {
        stopped = true;
        client.ev?.off?.('connection.update', onConnection);
    };
    const onConnection = update => { if (update.connection === 'close') stop(); };
    client.ev?.on?.('connection.update', onConnection);
    return { handleUpsert, handleStatusStanza, stop };
}

function createStatusViewer(client, options) {
    return createStatusAction(client, {
        ...options, setting: 'autoviewStatus', stage: 'view',
        perform: entry => client.readMessages([entry.key])
    });
}

function createStatusResponder(client, options) {
    return createStatusAction(client, {
        minInterval: 2000, ...options, setting: 'autoReplyStatus', stage: 'reply',
        perform: async (entry, settings) => {
            const text = settings.statusReplyText;
            if (typeof text !== 'string' || !text.trim()) return false;
            // Native status author/alternate JIDs suffice; no chat cache or
            // PN lookup is needed for username-enabled accounts.
            const recipient = entry.aliases.find(jid => jid.endsWith('@lid')) || entry.author;
            const result = await client.sendMessage(recipient, { text });
            if (!result) throw Object.assign(new Error('Empty status reply send result'), {
                code: 'EMPTY_SEND_RESULT'
            });
        }
    });
}

// One queue per socket. Completed reactions can be shared across reconnects;
// failed sends are never marked complete and may be retried on redelivery.
function createStatusReactor(client, {
    getSettings, state = new Map(),
    now = Date.now, sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
    random = Math.random, onError = () => {}, onDiagnostic = () => {},
    minInterval = 2000, maxPerMinute = 15, maxAttempts = 3, ackTimeout = 15000
}) {
    const pending = new Map();
    const acknowledgements = new Map();
    const sentAt = [];
    let tail = Promise.resolve();
    let stopped = false;
    let lastAttempt = null;

    // Baileys resolves sendMessage after writing the stanza, BEFORE WhatsApp
    // acknowledges it. A returned message alone is not proof of acceptance.
    const canObserveAcks = typeof client.ws?.on === 'function';
    function handleAck({ attrs = {} } = {}) {
        const waiter = acknowledgements.get(attrs.id);
        if (!waiter) return;
        const code = Number(attrs.error || 0);
        if (code) {
            waiter.reject(Object.assign(new Error(`WhatsApp rejected the status reaction (${code})`), {
                code: `STATUS_ACK_${code}`, statusCode: code
            }));
        } else {
            waiter.resolve();
        }
    }
    if (canObserveAcks) client.ws.on('CB:ack,class:message', handleAck);

    function expectAck(id) {
        if (!canObserveAcks) return { promise: Promise.resolve(), cancel() {} };
        let timer;
        const promise = new Promise((resolve, reject) => {
            const finish = fn => value => {
                clearTimeout(timer);
                acknowledgements.delete(id);
                fn(value);
            };
            const waiter = { resolve: finish(resolve), reject: finish(reject) };
            acknowledgements.set(id, waiter);
            timer = setTimeout(() => waiter.reject(Object.assign(
                new Error('WhatsApp did not acknowledge the status reaction in time'),
                { code: 'STATUS_ACK_TIMEOUT' }
            )), ackTimeout);
        });
        // A rejection can arrive before sendMessage itself has returned.
        promise.catch(() => {});
        return { promise, cancel() { clearTimeout(timer); acknowledgements.delete(id); } };
    }

    function prune() {
        for (const [id, record] of state) {
            if (!pending.has(id) && (record.expires <= now() || state.size > 2000)) state.delete(id);
        }
    }

    async function pace() {
        while (!stopped) {
            while (sentAt.length && now() - sentAt[0] >= 60000) sentAt.shift();
            const wait = Math.max(
                0,
                lastAttempt === null ? 0 : lastAttempt + minInterval - now(),
                sentAt.length >= maxPerMinute ? sentAt[0] + 60000 - now() : 0
            );
            if (!wait) return;
            await sleep(wait);
        }
    }

    async function refreshSessions(target, self) {
        if (typeof client.getUSyncDevices !== 'function' || typeof client.assertSessions !== 'function') return;
        // Current Baileys supports LID recipients directly. Keep the namespace
        // returned by device discovery; LID digits are NOT phone numbers.
        const recipients = [...new Set([accountJid(target), accountJid(self)].filter(Boolean))];
        const devices = await client.getUSyncDevices(recipients, false, false);
        const jids = devices.map(device => {
            if (device.jid) {
                return recipients.includes(accountJid(device.jid)) ? device.jid : null;
            }
            const matches = recipients.filter(jid => jid.split('@')[0] === String(device.user));
            const base = device.server
                ? accountJid(`${device.user}@${device.server}`)
                : matches.length === 1 ? matches[0] : null;
            if (!base || !recipients.includes(base)) return null;
            if (device.device != null && (!Number.isSafeInteger(device.device) || device.device < 0)) return null;
            const [user, server] = base.split('@');
            return `${user}${device.device ? `:${device.device}` : ''}@${server}`;
        }).filter(Boolean);
        if (jids.length) await client.assertSessions([...new Set(jids)], true);
    }

    async function routingJid(jid) {
        if (jid.endsWith('@lid')) return jid;
        // Only use Baileys' verified account mapping, never a username or a
        // guessed phone number. A missing mapping leaves normal PN routing.
        const lid = accountJid(await client.signalRepository?.lidMapping?.getLIDForPN?.(jid));
        return lid?.endsWith('@lid') ? lid : jid;
    }

    async function react(key, author, recipient, record) {
        if (stopped || record.done || record.expires <= now()) return;
        let settings;
        try {
            settings = await getSettings();
        } catch (error) {
            onError(error, 'settings');
            return;
        }
        if (!enabled(settings.autoLikeStatus)) {
            onDiagnostic('like', 'disabled');
            return;
        }
        const own = accountJid(client.user?.id) || accountJid(client.user?.lid);
        const ownLid = accountJid(client.user?.lid);
        if (author === own || author === ownLid || recipient === own) return;

        for (let attempt = 1; attempt <= maxAttempts && !stopped; attempt++) {
            let acknowledgement;
            let target = recipient;
            let self = own;
            try {
                await pace();
                if (stopped || record.expires <= now()) return;
                // Turning the setting off also cancels work already queued.
                settings = await getSettings();
                if (!enabled(settings.autoLikeStatus)) {
                    onDiagnostic('like', 'disabled');
                    return;
                }
                self = accountJid(client.user?.lid) || accountJid(client.user?.id);
                if (!self) throw Object.assign(new Error('Bot not ready'), { code: 'BOT_NOT_READY' });
                // Preserve native LID routing for username/phone-private users.
                // Mapping changes delivery only, never the original status key.
                target = await routingJid(target);
                self = await routingJid(self);
                if (target === self) return;
                const emojis = String(settings.statusLikeEmojis || '👍')
                    .split(',').map(emoji => emoji.trim()).filter(Boolean);
                if (!record.emoji) record.emoji = emojis[Math.floor(random() * emojis.length)] || '👍';
                lastAttempt = now();
                sentAt.push(lastAttempt);
                onDiagnostic('like', 'attempt');
                acknowledgement = expectAck(record.messageId);
                const result = await client.sendMessage(STATUS_JID, {
                    react: { key: { ...key }, text: record.emoji }
                }, {
                    statusJidList: [...new Set([target, self])],
                    messageId: record.messageId
                });
                if (!result) throw Object.assign(new Error('Empty send result'), { code: 'EMPTY_SEND_RESULT' });
                await acknowledgement.promise;
                record.done = true;
                onDiagnostic('like', 'success');
                return;
            } catch (error) {
                if (stopped) return;
                // Cancel this attempt's waiter before repairing/retrying.
                acknowledgement?.cancel();
                const code = Number(error.output?.statusCode || error.statusCode);
                if ([400, 401, 403, 404, 405, 410, 422].includes(code) || attempt === maxAttempts) {
                    onError(error, 'reaction');
                    return;
                }
                if (/no (?:open )?sessions?/i.test(error.message || '')) {
                    try {
                        await refreshSessions(target, self);
                    } catch (refreshError) {
                        onError(refreshError, 'session refresh');
                    }
                }
                await sleep(attempt * 1000);
            } finally {
                acknowledgement?.cancel();
            }
        }
    }

    function handleUpsert({ messages = [] } = {}) {
        if (stopped) return Promise.resolve();
        prune();
        const received = messages.filter(msg => msg?.key?.remoteJid === STATUS_JID).length;
        let eligible = 0;
        let queuedCount = 0;
        const jobs = [];
        for (const msg of messages) {
            const entry = statusEntry(msg, client, now());
            if (!entry) continue;
            eligible++;
            const { author, expires, id, key } = entry;
            if (pending.has(id)) {
                jobs.push(pending.get(id));
                continue;
            }
            let record = state.get(id);
            if (record?.done) continue;
            if (!record) {
                record = { expires, done: false, messageId: randomBytes(16).toString('hex').toUpperCase() };
                state.set(id, record);
            }
            // Prefer native LIDs, including when the author key is PN and its
            // alternate carries a LID. PN hints remain usable for PN-only posts.
            const lid = [author, msg.key.participantLid, msg.key.participantAlt, msg.key.remoteJidAlt]
                .map(accountJid).find(jid => jid?.endsWith('@lid'));
            const recipient = lid || phoneJid(msg.key.participantPn) ||
                phoneJid(msg.key.participantAlt) || phoneJid(msg.key.remoteJidAlt) ||
                phoneJid(msg.key.senderPn) || author;
            const job = tail.catch(() => {}).then(() => react(key, author, recipient, record))
                .finally(() => { pending.delete(id); prune(); });
            pending.set(id, job);
            tail = job;
            jobs.push(job);
            queuedCount++;
        }
        if (received) onDiagnostic('like', 'batch', { received, eligible, queued: queuedCount });
        return Promise.allSettled(jobs);
    }

    function handleStatusStanza(node) {
        const message = statusMessageFromStanza(node);
        return message ? handleUpsert({ messages: [message] }) : Promise.resolve();
    }

    return {
        handleUpsert,
        handleStatusStanza,
        stop() {
            stopped = true;
            if (typeof client.ws?.off === 'function') client.ws.off('CB:ack,class:message', handleAck);
            else client.ws?.removeListener?.('CB:ack,class:message', handleAck);
            for (const waiter of [...acknowledgements.values()]) {
                waiter.reject(Object.assign(new Error('Socket disconnected'), { code: 'STATUS_STOPPED' }));
            }
        }
    };
}

function attachStatusStanzaListener(client, handlers = []) {
    if (typeof client.ws?.on !== 'function') return () => {};
    const onStatus = node => {
        for (const handler of handlers) {
            try {
                const result = handler?.handleStatusStanza?.(node);
                result?.catch?.(() => {});
            } catch (_) {}
        }
    };
    client.ws.on('CB:status', onStatus);
    return () => {
        if (typeof client.ws?.off === 'function') client.ws.off('CB:status', onStatus);
        else client.ws?.removeListener?.('CB:status', onStatus);
    };
}

module.exports = {
    createStatusReactor,
    createStatusViewer,
    createStatusResponder,
    attachStatusStanzaListener,
    describeStatusError
};
