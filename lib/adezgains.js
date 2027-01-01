// ADEZGAINS SMM API client for the .boost command.
// Key comes from env ADEZGAINS_API_KEY (Arnold sets it on the host —
// copy it from ADEZGAINS > API page). Never hard-code the key here.
const base = () => String(process.env.ADEZGAINS_API_URL || 'https://adezhost.indevs.in').replace(/\/+$/, '');
const key = () => String(process.env.ADEZGAINS_API_KEY || '').trim();

export const adezgainsConfigured = () => !!key();

async function api(path, { method = 'GET', body } = {}) {
  if (!key()) throw new Error('ADEZGAINS_API_KEY is not set. Copy your key from ADEZGAINS > API and set it in the bot env, then redeploy.');
  let res;
  try {
    res = await fetch(base() + path, {
      method,
      headers: { 'X-API-Key': key(), 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(30000),
    });
  } catch (e) {
    throw new Error('Could not reach ADEZGAINS. Try again in a moment.');
  }
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j?.error) {
    throw new Error(j?.error || `ADEZGAINS API error (${res.status})`);
  }
  return j;
}

export const boostBalance = () => api('/api/v1/balance');

export async function boostServices(search = '') {
  const j = await api('/api/v1/smm/services');
  const list = Array.isArray(j) ? j : (j.services || []);
  const q = String(search || '').trim().toLowerCase();
  const filtered = q
    ? list.filter(s => `${s.name} ${s.category}`.toLowerCase().includes(q))
    : list;
  return filtered;
}

export const boostOrder = (service, quantity, link) =>
  api('/api/v1/smm/order', { method: 'POST', body: { service: String(service), quantity: Number(quantity), link } });

export const boostStatus = (id) => api(`/api/v1/smm/status/${encodeURIComponent(id)}`, { method: 'POST', body: {} });

export const boostOrders = () => api('/api/v1/smm/orders');

export const fmtKsh = (cents) => `KSh ${(Number(cents || 0) / 100).toFixed(2)}`;
