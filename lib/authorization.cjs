// Pure JID helpers required by lib/autolikestatus.cjs (loaded via
// require('./authorization'), which resolves this .cjs file).
// accountJid: normalized account JID — device suffix ":N" stripped from the
// user part; @c.us mapped to @s.whatsapp.net; @lid kept as-is. Returns null
// for empty/invalid input, groups (@g.us), broadcast, or newsletter JIDs.
// phoneJid: the normalized JID ONLY when it is @s.whatsapp.net, else null.

const ACCOUNT_SERVERS = new Set(['s.whatsapp.net', 'c.us', 'lid']);

function accountJid(jid) {
    if (typeof jid !== 'string') return null;
    const trimmed = jid.trim().toLowerCase();
    const at = trimmed.lastIndexOf('@');
    if (at <= 0) return null;
    const server = trimmed.slice(at + 1);
    if (!ACCOUNT_SERVERS.has(server)) return null;
    const user = trimmed.slice(0, at).split(':')[0];
    if (!user || !/^\d+$/.test(user)) return null;
    return `${user}@${server === 'c.us' ? 's.whatsapp.net' : server}`;
}

function phoneJid(jid) {
    const account = accountJid(jid);
    return account && account.endsWith('@s.whatsapp.net') ? account : null;
}

module.exports = { accountJid, phoneJid };
