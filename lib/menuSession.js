// ADEZ XMD interactive menu-session engine.
//
// One hardened implementation for ALL reply-driven interactions (numbered
// menus, category pickers, wizard flows). Fixes the class of bugs where the
// bot showed a numbered menu but never reacted to the reply:
//   • raw `messages.upsert` jids (@lid) were compared against smsg-normalized
//     chat jids (@s.whatsapp.net) — now matched by exact jid, resolved LID↔PN
//     pairs and digit-core fallback, resolved AT MESSAGE TIME;
//   • only messages[0] of an upsert batch was examined — now every message;
//   • duplicate upserts could double-fire — now deduped by message id;
//   • errors were swallowed silently — now logged and answered with a text
//     fallback so the user always gets a response.
import { BRAND, rule, footer as brandFooter } from './brand.js';
import { botThumbnail } from './buttons.js';

export function unwrapContent(rawMsg) {
    let content = rawMsg?.message;
    while (content) {
        if (content.deviceSentMessage?.message) { content = content.deviceSentMessage.message; continue; }
        if (content.ephemeralMessage?.message) { content = content.ephemeralMessage.message; continue; }
        if (content.viewOnceMessage?.message) { content = content.viewOnceMessage.message; continue; }
        if (content.viewOnceMessageV2?.message) { content = content.viewOnceMessageV2.message; continue; }
        if (content.viewOnceMessageV2Extension?.message) { content = content.viewOnceMessageV2Extension.message; continue; }
        break;
    }
    return content;
}

// Visible text of a raw (non-smsg-normalized) message.
export function rawText(content) {
    if (!content) return '';
    return content.conversation
        || content.extendedTextMessage?.text
        || content.imageMessage?.caption
        || content.videoMessage?.caption
        || content.documentMessage?.caption
        || '';
}

const jidCore = (jid) => String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '');

// "  𝟏 \u200b" → "1"; non-numeric → null
export function normalizeChoice(text) {
    const s = String(text || '')
        .replace(/[\u200b\u200c\u200d\u2060\ufe00-\ufe0f]/g, '')
        .replace(/[\s\u00a0\u202a-\u202e]/g, '')
        .trim();
    return /^\d{1,3}$/.test(s) ? s : null;
}

// Does this raw jid refer to the same identity as any registered id?
// Resolves LID↔PN at message time (registration-time resolution misses
// replies that arrive in the other jid space).
async function idMatches(client, ids, jid) {
    if (!jid) return false;
    if (ids.has(jid)) return true;
    const core = jidCore(jid);
    if (core) {
        for (const id of ids) {
            if (jidCore(id) === core) return true;
        }
    }
    if (String(jid).endsWith('@lid')) {
        let pn = null;
        try {
            const lm = client?.signalRepository?.lidMapping;
            if (lm?.getPNForLID) pn = await lm.getPNForLID(jid);
        } catch {}
        if (!pn && globalThis.resolvePhoneFromLid) {
            try { pn = globalThis.resolvePhoneFromLid(jid); } catch {}
        }
        if (pn) return idMatches(client, ids, String(pn).split('@')[0].split(':')[0] + '@s.whatsapp.net');
    }
    return false;
}

async function chatMatches(client, registeredIds, incomingJid) {
    return idMatches(client, registeredIds, incomingJid);
}

const sessions = new Map(); // "chat|sender" → session record
const SESSION_TTL_MS = 10 * 60 * 1000;

function sweepExpired() {
    const now = Date.now();
    for (const [key, sess] of sessions) {
        if (sess.expiresAt <= now) {
            try { sess.client.ev.off('messages.upsert', sess.handler); } catch {}
            sessions.delete(key);
        }
    }
}

// Send with graceful degradation: try image+caption when an image is given;
// if that fails for any reason, fall back to plain text so a reply ALWAYS lands.
async function sendPanel(client, chat, { image, caption, text, mentions, quotedContext }) {
    const payload = { mentions };
    if (image) {
        try {
            return await client.sendMessage(chat, { ...payload, image, caption: caption || text, ...(quotedContext ? { contextInfo: quotedContext } : {}) });
        } catch (e) {
            console.log('⚠️ [menuSession] image send failed, falling back to text:', e?.message?.split('\n')[0]);
        }
    }
    return client.sendMessage(chat, { ...payload, text: text || caption });
}

export function quotedContextOf(pushName) {
    return {
        quotedMessage: {
            locationMessage: { name: `Hi ${pushName || 'User'}`, jpegThumbnail: botThumbnail() || '' }
        },
        participant: '0@s.whatsapp.net',
        stanzaId: 'status@broadcast'
    };
}

// Interactive-button selection id (single_select / native flow responses).
export function interactiveSelection(content) {
    let id = null;
    try {
        const pj = content?.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson;
        const params = typeof pj === 'string' ? JSON.parse(pj || '{}') : (pj || {});
        id = params.id || params.selectedId || null;
    } catch {}
    if (!id) id = content?.templateButtonReplyMessage?.selectedId || content?.listResponseMessage?.singleSelectReply?.selectedRowId || null;
    return id || null;
}

/**
 * Register a reply-driven menu session.
 * @param {object} opts
 *   render()          → string|{image,caption,text}: re-show the main panel ("0" / re-entry)
 *   onPick(n, ctx)    → handle a valid number; return the sent message (or null)
 *   onSelect(id, ctx) → handle an interactive-button selection id (optional)
 *   onInvalid(n)      → optional; out-of-range / non-session input (omit to ignore)
 *   accepts(msg, {text,stanzaId,content}) → optional extra gate
 *   ttlMs             → session lifetime (default 10 min)
 */
export async function openMenuSession(client, m, opts) {
    const { render, onPick, onInvalid = null, accepts = null, ttlMs = SESSION_TTL_MS } = opts;
    const key = `${m.chat}|${m.sender}`;
    sweepExpired();

    // one active session per chat+user: replace any previous one
    const prev = sessions.get(key);
    if (prev) {
        try { prev.client.ev.off('messages.upsert', prev.handler); } catch {}
        sessions.delete(key);
    }

    const chatIds = new Set([m.chat, m.sender]);
    try {
        const lm = client?.signalRepository?.lidMapping;
        if (lm?.getPNForLID && m.chat.endsWith('@lid')) { const pn = await lm.getPNForLID(m.chat); if (pn) chatIds.add(pn); }
        if (lm?.getLIDForPN && m.chat.endsWith('@s.whatsapp.net')) { const lid = await lm.getLIDForPN(m.chat); if (lid) chatIds.add(lid); }
        if (lm?.getPNForLID && m.sender?.endsWith('@lid')) { const pn = await lm.getPNForLID(m.sender); if (pn) chatIds.add(pn); }
        if (lm?.getLIDForPN && m.sender?.endsWith('@s.whatsapp.net')) { const lid = await lm.getLIDForPN(m.sender); if (lid) chatIds.add(lid); }
    } catch {}

    const seen = new Set();
    const mentions = [m.sender];
    const qctx = quotedContextOf(m.pushName);
    const isGroup = !!m.isGroup;
    // Sender isolation + self-chat support: in groups only the session owner
    // drives the session; in self-chat the bot's own messages are the input.
    const botCore = jidCore(client?.user?.id);
    const isSelfChat = !!botCore && jidCore(m.chat) === botCore;
    const senderIds = new Set([m.sender]);
    try {
        const lm = client?.signalRepository?.lidMapping;
        if (lm?.getPNForLID && m.sender?.endsWith('@lid')) { const pn = await lm.getPNForLID(m.sender); if (pn) senderIds.add(pn); }
        if (lm?.getLIDForPN && m.sender?.endsWith('@s.whatsapp.net')) { const lid = await lm.getLIDForPN(m.sender); if (lid) senderIds.add(lid); }
    } catch {}

    const session = { client, handler: null, expiresAt: Date.now() + ttlMs, lastPanelId: null };

    const send = async (panel) => {
        if (typeof panel === 'string') {
            return client.sendMessage(m.chat, { text: panel, mentions });
        }
        return sendPanel(client, m.chat, { ...panel, mentions, quotedContext: qctx });
    };

    const handler = async (update) => {
        try {
            const list = Array.isArray(update?.messages) ? update.messages : [];
            for (const message of list) {
                try {
                    if (!message?.message) continue;
                    if (message.key?.id && seen.has(message.key.id)) continue; // duplicate upsert guard
                    if (message.key?.id) seen.add(message.key.id);
                    if (seen.size > 500) seen.clear();

                    if (message.key?.fromMe && !isSelfChat) continue;
                    if (isGroup && !(await idMatches(client, senderIds, message.key.participant))) continue;
                    if (!(await chatMatches(client, chatIds, message.key.remoteJid))) continue;

                    const content = unwrapContent(message);
                    const text = rawText(content);
                    const stanzaId = content?.extendedTextMessage?.contextInfo?.stanzaId
                        || content?.imageMessage?.contextInfo?.stanzaId
                        || content?.videoMessage?.contextInfo?.stanzaId
                        || null;
                    const choice = normalizeChoice(text);
                    const selId = interactiveSelection(content);
                    const isReplyToPanel = !!(stanzaId && (stanzaId === session.lastPanelId));

                    if (accepts && !choice && !selId && !isReplyToPanel) {
                        if (await accepts(message, { text, stanzaId, content }) !== true) continue;
                    } else if (!accepts && !choice && !selId && !isReplyToPanel) {
                        continue;
                    }

                    if (selId && typeof opts.onSelect === 'function') {
                        const sent = await opts.onSelect(selId, { message, content, stanzaId });
                        if (sent && sent.key?.id) session.lastPanelId = sent.key.id;
                        session.expiresAt = Date.now() + ttlMs;
                        sessions.set(key, session);
                        return;
                    }

                    if (choice === '0') {
                        session.lastPanelId = (await send(typeof render === 'function' ? await render() : render))?.key?.id || session.lastPanelId;
                        session.expiresAt = Date.now() + ttlMs;
                        sessions.set(key, session);
                        return;
                    }

                    if (choice !== null) {
                        const n = parseInt(choice, 10);
                        const sent = await onPick(n, { message, content, stanzaId, replyToPanel: isReplyToPanel });
                        if (sent && sent.key?.id) session.lastPanelId = sent.key.id;
                        session.expiresAt = Date.now() + ttlMs;
                        sessions.set(key, session);
                        return;
                    }

                    if (isReplyToPanel && onInvalid) {
                        await onInvalid(text, { message, content, stanzaId });
                    }
                } catch (e) {
                    console.log('❌ [menuSession] message handling failed:', e?.stack || e?.message || e);
                    try {
                        await client.sendMessage(m.chat, {
                            text: `That selection could not be opened (${String(e?.message || e).split('\n')[0].slice(0, 120)}).
> Send the menu command to start over.`,
                            mentions: [m.sender]
                        });
                    } catch {}
                }
            }
        } catch (e) {
            console.log('❌ [menuSession] listener error:', e?.stack || e?.message || e);
        }
    };

    session.handler = handler;
    client.ev.on('messages.upsert', handler);
    sessions.set(key, session);

    setTimeout(() => {
        const cur = sessions.get(key);
        if (cur === session) {
            try { client.ev.off('messages.upsert', handler); } catch {}
            sessions.delete(key);
        }
    }, ttlMs);

    return session;
}

export function activeSessionCount() { return sessions.size; }

// Branded hint for invalid selections (used by menu3's onInvalid).
export function invalidChoiceHint(max) {
    return `Invalid selection.
> Reply with a number between *1* and *${max}*, or *0* to go back.`;
}
