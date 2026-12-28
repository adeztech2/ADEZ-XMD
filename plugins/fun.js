// Fun commands: free APIs with local fallback lists. No fake replies.
import { fetchPublic } from '../lib/net.js';

const cmd = (name, description, execute) => ({
  name, category: 'Fun', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
async function getJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'ADEZ-XMD' }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json();
}

const JOKES = [
  'Why do programmers prefer dark mode? Because light attracts bugs.',
  'I told my computer I needed a break, and now it will not stop sending me KitKat ads.',
  'Why did the scarecrow win an award? He was outstanding in his field.',
  'Parallel lines have so much in common. Shame they will never meet.',
];
const QUOTES = [
  'The best way to predict the future is to invent it. — Alan Kay',
  'Simplicity is the soul of efficiency. — Austin Freeman',
  'Whether you think you can or you think you cannot, you are right. — Henry Ford',
];
const FACTS = [
  'Honey never spoils; archaeologists found edible honey in ancient Egyptian tombs.',
  'Octopuses have three hearts.',
  'Bananas are berries, but strawberries are not.',
  'The first oranges were green, not orange.',
];
const RIDDLES = [
  ['I speak without a mouth and hear without ears. What am I?', 'An echo'],
  ['The more of me you take, the more you leave behind. What am I?', 'Footsteps'],
  ['What has keys but cannot open a lock?', 'A piano'],
  ['What gets wetter the more it dries?', 'A towel'],
];
const TRUTHS = ['What is the most embarrassing song on your playlist?', 'What is a skill you wish you had?', 'What is the last thing you searched online?', 'What is your biggest irrational fear?'];
const DARES = ['Send a voice note singing your favourite song for 10 seconds.', 'Change your profile picture to a funny face for 1 hour.', 'Text a friend a random compliment right now.', 'Do 20 push-ups and report back.'];
const COMPLIMENTS = ['You have great energy — people notice it.', 'Your smile could fix a bad day.', 'You are smarter than you give yourself credit for.', 'The group is better because you are in it.'];
const ROASTS = ['Your code has more bugs than a rainforest.', 'You bring everyone so much joy — when you leave the chat.', 'Your Wi-Fi signal is stronger than your arguments.', 'Even autocorrect has given up on you.'];
const PICKUPS = ['Are you Wi-Fi? Because I am really feeling the connection.', 'Do you have a map? I keep getting lost in your eyes.', 'Is your name Google? You have everything I have been searching for.'];
const FORTUNES = ['A pleasant surprise is coming your way this week.', 'Your hard work will pay off sooner than you expect.', 'Beware of a small expense that grows.', 'An old friend will bring good news.'];
const WYR = ['Would you rather always whisper or always shout?', 'Would you rather live without music or without movies?', 'Would you rather fly or be invisible?', 'Would you rather fight one horse-sized duck or 100 duck-sized horses?'];
const NHIE = ['Never have I ever fallen asleep in class.', 'Never have I ever eaten a whole pizza alone.', 'Never have I ever sent a text to the wrong person.', 'Never have I ever stayed up all night gaming.'];
const BALL = ['Yes, definitely.', 'It is certain.', 'Ask again later.', 'Better not tell you now.', 'My reply is no.', 'Outlook not so good.', 'Signs point to yes.', 'Very doubtful.'];

export default [
  cmd('joke', 'Random joke', async ({ reply }) => {
    try {
      const data = await getJson('https://v2.jokeapi.dev/joke/Any?safe-mode&type=single,twopart');
      const text = data.joke || `${data.setup}\n${data.delivery}`;
      if (!text) throw new Error('empty');
      await reply(`😂 ${text}`);
    } catch { await reply(`😂 ${pick(JOKES)}`); }
  }),
  cmd('meme', 'Random meme image', async (ctx) => {
    const data = await getJson('https://meme-api.com/gimme');
    if (!data.url) throw new Error('meme API returned no image');
    const image = await fetchPublic(data.url, {}, 15 * 1024 * 1024);
    await ctx.sock.sendMessage(ctx.jid, { image: image.buffer, caption: `😂 ${data.title || 'Meme'}` }, { quoted: ctx.msg });
  }),
  cmd('quote', 'Random quote', async ({ reply }) => {
    try {
      const data = await getJson('https://zenquotes.io/api/random');
      const q = data[0];
      if (!q?.q) throw new Error('empty');
      await reply(`💬 "${q.q}" — ${q.a}`);
    } catch { await reply(`💬 ${pick(QUOTES)}`); }
  }),
  cmd('fact', 'Random fact', async ({ reply }) => {
    try {
      const data = await getJson('https://uselessfacts.jsph.pl/api/v2/facts/random?language=en');
      if (!data.text) throw new Error('empty');
      await reply(`🧠 ${data.text}`);
    } catch { await reply(`🧠 ${pick(FACTS)}`); }
  }),
  cmd('riddle', 'Random riddle', async ({ reply }) => {
    const [q, a] = pick(RIDDLES);
    await reply(`🤔 ${q}\n\n||Answer: ${a}||`);
  }),
  cmd('truth', 'Truth question', async ({ reply }) => reply(`🗣️ Truth: ${pick(TRUTHS)}`)),
  cmd('dare', 'Dare challenge', async ({ reply }) => reply(`🔥 Dare: ${pick(DARES)}`)),
  cmd('8ball', 'Magic 8-ball', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .8ball [question]');
    await reply(`🎱 ${pick(BALL)}`);
  }),
  cmd('ship', 'Ship two people (.ship @a @b)', async ({ mentioned, args, reply }) => {
    const names = mentioned?.length >= 2
      ? mentioned.slice(0, 2).map((m) => `@${m.split('@')[0]}`)
      : args.slice(0, 2);
    if (names.length < 2) return reply('❌ Usage: .ship @user1 @user2');
    const score = Math.floor(Math.random() * 101);
    await reply(`💘 ${names[0]} ❤️ ${names[1]}: *${score}%* compatible ${score > 70 ? '🔥' : score > 40 ? '😊' : '💔'}`);
  }),
  cmd('compliment', 'Random compliment', async ({ mentioned, reply }) => {
    const who = mentioned?.[0] ? `@${mentioned[0].split('@')[0]} ` : '';
    await reply(`🌟 ${who}${pick(COMPLIMENTS)}`);
  }),
  cmd('roast', 'Friendly roast', async ({ mentioned, reply }) => {
    const who = mentioned?.[0] ? `@${mentioned[0].split('@')[0]} ` : '';
    await reply(`🔥 ${who}${pick(ROASTS)}`);
  }),
  cmd('pickup', 'Pickup line', async ({ reply }) => reply(`😉 ${pick(PICKUPS)}`)),
  cmd('advice', 'Random advice', async ({ reply }) => {
    try {
      const data = await getJson('https://api.adviceslip.com/advice');
      if (!data.slip?.advice) throw new Error('empty');
      await reply(`💡 ${data.slip.advice}`);
    } catch { await reply('💡 Start before you feel ready; momentum beats motivation.'); }
  }),
  cmd('fortune', 'Fortune cookie', async ({ reply }) => reply(`🥠 ${pick(FORTUNES)}`)),
  cmd('rate', 'Rate something 0-100', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .rate [thing]');
    let hash = 0;
    for (const ch of query.toLowerCase()) hash = (hash * 31 + ch.charCodeAt(0)) % 101;
    await reply(`⭐ ${query}: *${hash}/100*`);
  }),
  cmd('mock', 'Mocking text', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .mock [text]');
    await reply(query.split('').map((c, i) => (i % 2 ? c.toUpperCase() : c.toLowerCase())).join(''));
  }),
  cmd('reverse', 'Reverse text', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .reverse [text]');
    await reply([...query].reverse().join(''));
  }),
  cmd('emojimix', 'Mix two emojis (.emojimix 😀+🔥)', async (ctx) => {
    const emojis = ctx.query.match(/\p{Extended_Pictographic}/gu) || [];
    if (emojis.length < 2) return ctx.reply('❌ Usage: .emojimix 😀+🔥');
    const code = (e) => [...e].map((c) => c.codePointAt(0).toString(16)).join('-');
    let image = null;
    for (const date of ['20201001', '20210218', '20231113', '20240530', '20240610']) {
      for (const [a, b] of [[emojis[0], emojis[1]], [emojis[1], emojis[0]]]) {
        const url = `https://www.gstatic.com/android/keyboard/emojikitchen/${date}/u${code(a)}/u${code(a)}_u${code(b)}.png`;
        image = await fetchPublic(url, {}, 5 * 1024 * 1024).catch(() => null);
        if (image) break;
      }
      if (image) break;
    }
    if (!image) throw new Error('that emoji combination is not available in Emoji Kitchen, try 😀+🔥');
    await ctx.sock.sendMessage(ctx.jid, { image: image.buffer, caption: `${emojis[0]}+${emojis[1]}` }, { quoted: ctx.msg });
  }),
  cmd('wyr', 'Would you rather', async ({ reply }) => reply(`🤷 ${pick(WYR)}`)),
  cmd('neverhaveiever', 'Never have I ever', async ({ reply }) => reply(`🙊 ${pick(NHIE)}`)),
];
