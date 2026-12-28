import dns from 'node:dns/promises';
import net from 'node:net';

const isPrivateIp = (ip) => {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 169 && b === 254) || a >= 224;
  }
  const lower = ip.toLowerCase();
  return lower === '::1' || lower.startsWith('fe80') || lower.startsWith('fc') || lower.startsWith('fd');
};

export async function assertPublicUrl(raw) {
  const url = new URL(raw);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('only http/https links allowed');
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('private/local addresses are blocked');
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error('private/local addresses are blocked');
    return url;
  }
  const records = await dns.lookup(host, { all: true });
  if (!records.length || records.some((r) => isPrivateIp(r.address))) {
    throw new Error('private/local addresses are blocked');
  }
  return url;
}

export async function fetchPublic(raw, options = {}, maxBytes = 50 * 1024 * 1024) {
  let url = await assertPublicUrl(raw);
  for (let hop = 0; hop < 5; hop++) {
    const res = await fetch(url, {
      ...options, redirect: 'manual',
      headers: { 'User-Agent': 'Mozilla/5.0 ADEZ-XMD', ...(options.headers || {}) },
      signal: AbortSignal.timeout(options.timeout || 60000),
    });
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const location = res.headers.get('location');
      if (!location) throw new Error(`redirect ${res.status} with no location`);
      url = await assertPublicUrl(new URL(location, url).href);
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const length = Number(res.headers.get('content-length') || 0);
    if (length > maxBytes) throw new Error(`file too big (limit ${Math.round(maxBytes / 1048576)}MB)`);
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length > maxBytes) throw new Error(`file too big (limit ${Math.round(maxBytes / 1048576)}MB)`);
    if (!buffer.length) throw new Error('empty response');
    return { buffer, url: url.href, type: res.headers.get('content-type') || '' };
  }
  throw new Error('too many redirects');
}
