// Text transforms: real unicode conversions, no API needed.
const cmd = (name, description, execute) => ({
  name, category: 'Text', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
const need = (ctx) => {
  if (!ctx.query) throw new Error(`usage: .${ctx.name || 'text'} [text]`);
  return ctx.query;
};
const mapChars = (text, fn) => [...text].map(fn).join('');
const range = (text, upperStart, lowerStart, digitStart) => mapChars(text, (c) => {
  if (c >= 'A' && c <= 'Z') return String.fromCodePoint(upperStart + c.charCodeAt(0) - 65);
  if (c >= 'a' && c <= 'z') return String.fromCodePoint(lowerStart + c.charCodeAt(0) - 97);
  if (digitStart && c >= '0' && c <= '9') return String.fromCodePoint(digitStart + c.charCodeAt(0) - 48);
  return c;
});
const SMALL = { a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ꜰ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ' };
const BUBBLE = (c) => {
  if (c >= 'a' && c <= 'z') return String.fromCodePoint(0x24D0 + c.charCodeAt(0) - 97);
  if (c >= 'A' && c <= 'Z') return String.fromCodePoint(0x24B6 + c.charCodeAt(0) - 65);
  if (c >= '1' && c <= '9') return String.fromCodePoint(0x2460 + c.charCodeAt(0) - 49);
  if (c === '0') return '⓪';
  return c;
};
const FLIP = { a:'ɐ',b:'q',c:'ɔ',d:'p',e:'ǝ',f:'ɟ',g:'ƃ',h:'ɥ',i:'ᴉ',j:'ɾ',k:'ʞ',l:'l',m:'ɯ',n:'u',o:'o',p:'d',q:'b',r:'ɹ',s:'s',t:'ʇ',u:'n',v:'ʌ',w:'ʍ',x:'x',y:'ʎ',z:'z',A:'∀',B:'𐐒',C:'Ɔ',D:'ᗡ',E:'Ǝ',F:'Ⅎ',G:'⅁',H:'H',I:'I',J:'ſ',K:'ʞ',L:'˥',M:'W',N:'N',O:'O',P:'Ԁ',Q:'Ό',R:'ᴚ',S:'S',T:'⊥',U:'∩',V:'Λ',W:'M',X:'X',Y:'⅄',Z:'Z','?':'¿','!':'¡','.':'˙',',':"'","'":',' };
const LEET = { a:'4',e:'3',g:'6',i:'1',l:'1',o:'0',s:'5',t:'7',z:'2' };

export default [
  cmd('fancy', 'Fancy script text', async (ctx) => {
    await ctx.reply(range(need(ctx), 0x1D49C, 0x1D4B6));
  }),
  cmd('smallcaps', 'Small caps text', async (ctx) => {
    await ctx.reply(mapChars(need(ctx).toLowerCase(), (c) => SMALL[c] || c));
  }),
  cmd('bold', 'Bold unicode text', async (ctx) => {
    await ctx.reply(range(need(ctx), 0x1D400, 0x1D41A, 0x1D7CE));
  }),
  cmd('italic', 'Italic unicode text', async (ctx) => {
    await ctx.reply(range(need(ctx), 0x1D434, 0x1D44E));
  }),
  cmd('mono', 'Monospace unicode text', async (ctx) => {
    await ctx.reply(range(need(ctx), 0x1D670, 0x1D68A, 0x1D7F6));
  }),
  cmd('strike', 'Strikethrough text', async (ctx) => {
    await ctx.reply(mapChars(need(ctx), (c) => c + '̶'));
  }),
  cmd('upper', 'UPPERCASE text', async (ctx) => { await ctx.reply(need(ctx).toUpperCase()); }),
  cmd('lower', 'lowercase text', async (ctx) => { await ctx.reply(need(ctx).toLowerCase()); }),
  cmd('titlecase', 'Title Case Text', async (ctx) => {
    await ctx.reply(need(ctx).toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()));
  }),
  cmd('wordcount', 'Count words/chars/sentences', async (ctx) => {
    const text = need(ctx);
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    const sentences = (text.match(/[.!?]+/g) || []).length;
    await ctx.reply(`🔢 Words: ${words}\nCharacters: ${text.length}\nSentences: ${sentences}\nReading time: ~${Math.max(1, Math.round(words / 200))} min`);
  }),
  cmd('replace', 'Replace text (.replace old|new|text)', async (ctx) => {
    const [oldPart, newPart, ...rest] = ctx.query.split('|');
    if (!oldPart || newPart === undefined || !rest.length) {
      return ctx.reply('❌ Usage: .replace old|new|your text here');
    }
    await ctx.reply(rest.join('|').split(oldPart).join(newPart));
  }),
  cmd('sortlines', 'Sort lines alphabetically', async (ctx) => {
    const lines = need(ctx).split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
    await ctx.reply(lines.sort((a, b) => a.localeCompare(b)).join('\n'));
  }),
  cmd('dedupe', 'Remove duplicate words/lines', async (ctx) => {
    const parts = need(ctx).split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
    await ctx.reply([...new Set(parts)].join('\n'));
  }),
  cmd('slug', 'URL slug', async (ctx) => {
    await ctx.reply(need(ctx).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
  }),
  cmd('leet', 'Leet speak', async (ctx) => {
    await ctx.reply(mapChars(need(ctx), (c) => LEET[c.toLowerCase()] || c));
  }),
  cmd('upsidedown', 'Upside down text', async (ctx) => {
    await ctx.reply(mapChars(need(ctx), (c) => FLIP[c] || c).split('').reverse().join(''));
  }),
  cmd('bubble', 'Bubble text', async (ctx) => {
    await ctx.reply(mapChars(need(ctx), BUBBLE));
  }),
  cmd('ascii', 'ASCII codes', async (ctx) => {
    const text = need(ctx);
    await ctx.reply([...text].map((c) => `${c}=${c.codePointAt(0)}`).join(' '));
  }),
  cmd('vaporwave', 'Vaporwave fullwidth text', async (ctx) => {
    await ctx.reply(mapChars(need(ctx), (c) => {
      const code = c.charCodeAt(0);
      if (code === 32) return '　';
      if (code >= 33 && code <= 126) return String.fromCharCode(code + 0xFEE0);
      return c;
    }));
  }),
  cmd('mirror', 'Mirror/reverse text', async (ctx) => {
    await ctx.reply([...need(ctx)].reverse().join(''));
  }),
];
