// Nyx APIs — https://apis.nyxtechs.net
export const NYX_BASE = 'https://apis.nyxtechs.net';
export const NYX_API_KEY = process.env.NYX_API_KEY || 'nyxapis';

export async function nyx(path, params = {}, timeout = 60000) {
  const qs = new URLSearchParams({ ...params, apikey: NYX_API_KEY });
  const res = await fetch(`${NYX_BASE}${path}?${qs}`, {
    headers: { 'User-Agent': 'ADEZ-XMD' },
    signal: AbortSignal.timeout(timeout)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) throw new Error(data.error || `Nyx API error ${res.status}`);
  return data;
}

export async function nyxAI(prompt) {
  const data = await nyx('/api/ai/text', { prompt });
  return data.response || data.result || '';
}
