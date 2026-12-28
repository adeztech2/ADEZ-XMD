// ADEZ XMD credential store.
// The reference project shipped this file obfuscated with hardcoded tokens;
// they have been removed. Add your own credentials here OR set the
// environment variables GITHUB_TOKEN / GROQ_API_KEY / GROQ_API_KEYS.
// Every consumer falls back to those environment variables automatically.

const GITHUB_TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';

const GROQ_API_KEYS = (process.env.GROQ_API_KEYS ||
    process.env.GROQ_API_KEY || process.env.GROQ_KEY_1 || '')
    .split(',').map(k => k.trim()).filter(Boolean);

const GROQ_API_KEY = GROQ_API_KEYS[0] || '';

let _idx = 0;
function getNextGroqKey() {
    if (!GROQ_API_KEYS.length) return '';
    const k = GROQ_API_KEYS[_idx % GROQ_API_KEYS.length];
    _idx++;
    return k;
}
function markKeyFailed(key) { void key; }

export { GITHUB_TOKEN, GROQ_API_KEY, GROQ_API_KEYS, getNextGroqKey, markKeyFailed };
