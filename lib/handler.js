// Command handler: loads plugins/, enforces permissions + anti-spam.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { config } from '../config.js';
import { getInteractiveResponse } from '@whiskeysockets/baileys';
import { MENU_OPTIONS } from './buttons.js';
import { maybeChatbotReply } from './chatbot.js';
import { settings } from './settings.js';

const pluginsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugins');

export async function loadPlugins() {
  const commands = new Map();
  for (const file of fs.readdirSync(pluginsDir).filter((f) => f.endsWith('.js'))) {
    const mod = await import(pathToFileURL(path.join(pluginsDir, file)).href);
    const plugins = Array.isArray(mod.default) ? mod.default : [mod.default];
    for (const plugin of plugins) {
      if (!plugin?.name || typeof plugin.execute !== 'function') continue;
      commands.set(plugin.name, plugin);
      for (const alias of plugin.aliases || []) commands.set(alias, plugin);
    }
  }
  return commands;
}

export function parseCommand(text, prefix = config.prefix, commands = null) {
  if (!text) return null;
  let body = null;
  let noPrefix = false;
  if (!prefix || prefix === 'none') {
    body = text.trim().replace(/^\./, '');
    noPrefix = !text.trim().startsWith('.');
  } else if (text.startsWith(prefix)) {
    body = text.slice(prefix.length).trim();
  } else if (prefix !== '.' && text.startsWith('.')) {
    body = text.slice(1).trim(); // dot always works as fallback
  }
  if (!body) return null;
  const [name, ...args] = body.split(/\s+/);
  const lower = name.toLowerCase();
  if (noPrefix && commands && !commands.has(lower)) return null;
  return { name: lower, args, query: args.join(' '), noPrefix };
}

// --- Anti-spam: per-sender cooldown + per-minute cap (owner exempt) ---
const hits = new Map(); // sender -> { last: number, times: number[], warned: boolean }
export function checkSpam(sender, isOwner) {
  if (isOwner) return { ok: true };
  const now = Date.now();
  const entry = hits.get(sender) || { last: 0, times: [], warned: false };
  entry.times = entry.times.filter((t) => now - t < 60_000);
  if (now - entry.last < config.cooldownMs) return { ok: false, reason: 'cooldown', entry };
  if (entry.times.length >= config.maxCommandsPerMinute) return { ok: false, reason: 'rate', entry };
  entry.last = now;
  entry.times.push(now);
  entry.warned = false;
  hits.set(sender, entry);
  return { ok: true, entry };
}

const digits = (jid = '') => String(jid).split('@')[0].split(':')[0].replace(/\D/g, '');

// A participant matches a sender by id, lid, or phoneNumber (Baileys 7 LIDs).
function sameUser(participant, senderJid) {
  if (!participant) return false;
  const ids = [participant.id, participant.lid, participant.phoneNumber].filter(Boolean);
  return ids.some((id) => id === senderJid || digits(id) === digits(senderJid));
}

export async function getPermissions(sock, msg, jid, sender) {
  const isGroup = jid.endsWith('@g.us');
  const isOwner = Boolean(msg.key.fromMe) || (config.ownerNumbers || [config.ownerNumber]).includes(digits(sender));
  const sudoList = settings.get('sudo', []) || [];
  const isSudo = isOwner || sudoList.includes(digits(sender));
  let isAdmin = false;
  let isBotAdmin = false;
  let groupMetadata = null;
  if (isGroup) {
    groupMetadata = await sock.groupMetadata(jid);
    const me = groupMetadata.participants.find(
      (p) => sameUser(p, sock.user?.id) || sameUser(p, sock.user?.lid)
    );
    const them = groupMetadata.participants.find((p) => sameUser(p, sender));
    isBotAdmin = Boolean(me?.admin || me?.isAdmin || me?.isSuperAdmin);
    isAdmin = Boolean(them?.admin || them?.isAdmin || them?.isSuperAdmin);
  }
  return { isGroup, isOwner, isSudo, isAdmin: isAdmin || isOwner || isSudo, isBotAdmin, groupMetadata };
}

export function createHandler(sock, commands) {
  return async function handleMessage(msg) {
    try {
      if (!msg.message || msg.key.remoteJid === 'status@broadcast') return;
      const jid = msg.key.remoteJid;
      const sender = msg.key.participant || msg.key.remoteJid;
      // Button tap: id is a typed command like ".ping"
      const tap = getInteractiveResponse(msg);
      let text = tap?.id ||
        msg.message.conversation ||
        msg.message.extendedTextMessage?.text ||
        msg.message.imageMessage?.caption ||
        msg.message.videoMessage?.caption || '';
      // Numbered fallback: reply 1-4 in DM (or quoting the menu)
      const quotedId = msg.message.extendedTextMessage?.contextInfo?.stanzaId;
      if (/^[1-4]$/.test(text.trim()) && (!jid.endsWith('@g.us') || quotedId)) {
        text = MENU_OPTIONS.find((o) => o.number === text.trim())?.id || text;
      }
      // Auto read / typing / recording (off by default)
      if (!msg.key.fromMe) {
        if (settings.get('autoread', false)) sock.readMessages?.([msg.key]).catch(() => {});
        if (settings.get('autotyping', false)) sock.sendPresenceUpdate?.('composing', jid).catch(() => {});
        if (settings.get('autorecording', false)) sock.sendPresenceUpdate?.('recording', jid).catch(() => {});
      }
      const parsed = parseCommand(text, config.prefix, commands);
      if (!parsed) {
        // Anti-link: delete links from non-admins in enabled groups
        if (jid.endsWith('@g.us') && settings.chatOn('antilink', jid) &&
            /(chat\.whatsapp\.com|https?:\/\/|www\.)/i.test(text) && !msg.key.fromMe) {
          const perms0 = await getPermissions(sock, msg, jid, sender);
          if (!perms0.isAdmin && perms0.isBotAdmin) {
            await sock.sendMessage(jid, { delete: msg.key }).catch(() => {});
            await sock.sendMessage(jid, { text: '🚫 Links are not allowed here (anti-link).' });
            return;
          }
        }
        await maybeChatbotReply(sock, msg, text);
        return;
      }
      const plugin = commands.get(parsed.name);
      if (!plugin) return;
      const senderDigits = digits(sender);
      const banned = settings.get('banned', []) || [];
      if (banned.includes(senderDigits) && !msg.key.fromMe) return;
      const disabled = settings.get('disabledCmds', []) || [];
      if (disabled.includes(parsed.name) && !msg.key.fromMe) {
        return sock.sendMessage(jid, { text: '🚫 That command is disabled.' }, { quoted: msg });
      }
      if (settings.get('maintenance', false) && !msg.key.fromMe &&
          !(settings.get('sudo', []) || []).includes(senderDigits)) {
        return sock.sendMessage(jid, { text: '🛠️ Bot is under maintenance. Try later.' }, { quoted: msg });
      }
      const allowedGroups = settings.get('allowedGroups', []) || [];
      if (jid.endsWith('@g.us') && allowedGroups.length && !allowedGroups.includes(jid) && !msg.key.fromMe) return;
      const stats = settings.get('cmdStats', {}) || {};
      stats[parsed.name] = (stats[parsed.name] || 0) + 1;
      settings.set('cmdStats', stats).catch(() => {});

      const reply = (content) => sock.sendMessage(jid, { text: String(content) }, { quoted: msg });
      const perms = await getPermissions(sock, msg, jid, sender);
      if (config.mode === 'private' && !perms.isSudo) return;
      if (parsed.noPrefix && perms.isGroup && !perms.isSudo) return;

      const spam = checkSpam(sender, perms.isSudo);
      if (!spam.ok) {
        if (spam.entry && !spam.entry.warned) {
          spam.entry.warned = true;
          await reply('⏳ Slow down — too many commands. Wait a few seconds.');
        }
        return;
      }

      if (plugin.groupOnly && !perms.isGroup) return reply('👥 This command works in groups only.');
      if (plugin.permission === 'owner' && !perms.isOwner) return reply('🔒 Owner only.');
      if (plugin.permission === 'sudo' && !perms.isSudo) return reply('🔒 Owner/sudo only.');
      if (plugin.permission === 'admin' && !perms.isAdmin) return reply('🔒 Group admins only.');
      if (plugin.botAdmin && perms.isGroup && !perms.isBotAdmin) {
        return reply('⚠️ Make the bot a group admin first.');
      }

      const contextInfo = msg.message.extendedTextMessage?.contextInfo || {};
      await plugin.execute({
        sock, msg, jid, sender, reply, commands,
        args: parsed.args, query: parsed.query,
        mentioned: contextInfo.mentionedJid || [],
        quotedParticipant: contextInfo.participant || null,
        ...perms,
      });
    } catch (error) {
      console.error('Handler error:', error.message);
      try {
        await sock.sendMessage(msg.key.remoteJid,
          { text: '❌ That command failed. Try again.' }, { quoted: msg });
      } catch { /* ignore */ }
    }
  };
}
