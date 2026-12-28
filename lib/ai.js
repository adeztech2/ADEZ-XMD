// AI providers with fallback. Keys (free tiers): GROQ_API_KEY,
// GEMINI_API_KEY, OPENROUTER_API_KEY, OPENAI_API_KEY / AI_API_KEY.
const PROVIDERS = [
  { name: 'Groq', key: () => process.env.GROQ_API_KEY, url: 'https://api.groq.com/openai/v1/chat/completions', model: () => process.env.GROQ_MODEL || 'llama-3.3-70b-versatile' },
  { name: 'OpenRouter', key: () => process.env.OPENROUTER_API_KEY, url: 'https://openrouter.ai/api/v1/chat/completions', model: () => process.env.OPENROUTER_MODEL || 'meta-llama/llama-3.3-70b-instruct:free' },
  { name: 'OpenAI', key: () => process.env.OPENAI_API_KEY || process.env.AI_API_KEY, url: `${(process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '')}/chat/completions`, model: () => process.env.AI_MODEL || 'gpt-4o-mini' },
];

async function openAiChat(provider, messages, model) {
  const res = await fetch(provider.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${provider.key()}` },
    body: JSON.stringify({ model: model || provider.model(), messages, max_tokens: 800 }),
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw new Error(`${provider.name} ${res.status}`);
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error(`${provider.name} empty reply`);
  return text;
}

async function geminiChat(messages) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY not set');
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: messages.map((m) => m.content).join('\n') }] }] }),
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}`);
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('').trim();
  if (!text) throw new Error('Gemini empty reply');
  return text;
}

// Generic AI: try every configured provider in order.
export async function aiChat(prompt, system = 'You are ADEZ XMD, a helpful assistant. Reply clearly and not too long.') {
  const messages = [{ role: 'system', content: system }, { role: 'user', content: prompt }];
  const errors = [];
  if (process.env.GEMINI_API_KEY) {
    try { return await geminiChat(messages); } catch (e) { errors.push(e.message); }
  }
  for (const provider of PROVIDERS) {
    if (!provider.key()) continue;
    try { return await openAiChat(provider, messages); } catch (e) { errors.push(e.message); }
  }
  // Keyless free fallback (Pollinations) so generic AI works with no key.
  for (const suffix of ['?model=openai&referrer=adez-xmd', '?referrer=adez-xmd']) {
    try {
      const res = await fetch(`https://text.pollinations.ai/${encodeURIComponent(`${system}\n\n${prompt}`)}${suffix}`,
        { signal: AbortSignal.timeout(60000) });
      const body = (await res.text()).trim();
      if (res.ok && body) return body;
      if (/free limit|rate limit/i.test(body)) {
        throw new Error('free AI limit reached (1 reply every 45 seconds). Wait a bit, or add GROQ_API_KEY/GEMINI_API_KEY in Render (free tiers) for unlimited AI');
      }
      errors.push(`Pollinations ${res.status}`);
    } catch (e) { errors.push(e.message); }
  }
  throw new Error(`all AI providers failed: ${errors.join('; ')}. Add GROQ_API_KEY, GEMINI_API_KEY, or OPENROUTER_API_KEY in Render (free tiers) for reliability`);
}

// Named model: must use the model it claims, else say unavailable.
export async function namedAiChat(name, prompt) {
  const messages = [{ role: 'user', content: prompt }];
  if (name === 'gemini') {
    if (!process.env.GEMINI_API_KEY) throw new Error('Gemini unavailable: GEMINI_API_KEY not set in Render');
    return geminiChat(messages);
  }
  if (name === 'llama') {
    const groq = PROVIDERS[0];
    if (groq.key()) return openAiChat(groq, messages, process.env.GROQ_MODEL || 'llama-3.3-70b-versatile');
    const or = PROVIDERS[1];
    if (or.key()) return openAiChat(or, messages, 'meta-llama/llama-3.3-70b-instruct:free');
    throw new Error('Llama unavailable: add GROQ_API_KEY or OPENROUTER_API_KEY in Render');
  }
  if (name === 'gpt') {
    const openai = PROVIDERS[2];
    if (!openai.key()) throw new Error('GPT unavailable: OPENAI_API_KEY not set in Render');
    return openAiChat(openai, messages);
  }
  if (name === 'claude' || name === 'deepseek') {
    const or = PROVIDERS[1];
    if (!or.key()) throw new Error(`${name} unavailable: OPENROUTER_API_KEY not set in Render`);
    const model = name === 'claude'
      ? (process.env.CLAUDE_MODEL || 'anthropic/claude-3.5-sonnet')
      : (process.env.DEEPSEEK_MODEL || 'deepseek/deepseek-chat-v3-0324:free');
    return openAiChat(or, messages, model);
  }
  return aiChat(prompt);
}
