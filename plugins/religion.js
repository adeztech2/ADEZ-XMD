// Religion commands: curated local public-domain texts/data (KJV excerpts,
// widely known summaries). Respectful, informational only.
const cmd = (name, description, execute) => ({
  name, category: 'Religion', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const textCmd = (name, description, texts) => cmd(name, description, async ({ reply }) => {
  await reply(pick(texts));
});
const infoCmd = (name, description, text) => cmd(name, description, async ({ reply }) => {
  await reply(text);
});

const VERSES = [
  '📖 "The Lord is my shepherd; I shall not want." — Psalm 23:1 (KJV)',
  '📖 "For God so loved the world, that he gave his only begotten Son..." — John 3:16 (KJV)',
  '📖 "I can do all things through Christ which strengtheneth me." — Philippians 4:13 (KJV)',
  '📖 "Be still, and know that I am God." — Psalm 46:10 (KJV)',
  '📖 "Trust in the Lord with all thine heart; and lean not unto thine own understanding." — Proverbs 3:5 (KJV)',
  '📖 "Love thy neighbour as thyself." — Matthew 22:39 (KJV)',
];
const PRAYERS = [
  '🙏 Lord, thank You for this day. Guide my steps, calm my heart, and help me love others well. Amen.',
  '🙏 God of mercy, grant strength to the weary, comfort to the grieving, and peace to our homes. Amen.',
  '🙏 Father, forgive my mistakes, renew my mind, and lead me in wisdom today. Amen.',
];
const DUAS = [
  '🤲 "Our Lord, give us good in this world and good in the Hereafter, and shield us from the punishment of the Fire." — Qur\'an 2:201 (summary translation)',
  '🤲 "My Lord, increase me in knowledge." — Qur\'an 20:114 (summary translation)',
  '🤲 "Allah is with the patient." — Qur\'an 2:153 (summary translation)',
];
const HYMNS = [
  '🎵 Amazing Grace (1779) — "Amazing grace! how sweet the sound, that saved a wretch like me."',
  '🎵 How Great Thou Art — a beloved hymn of praise for God\'s creation and majesty.',
  '🎵 Abide With Me (1847) — "Abide with me; fast falls the eventide."',
];

export default [
  textCmd('bibleverse', 'Random Bible verse (KJV)', VERSES),
  infoCmd('biblechapter', 'Bible chapter summary (.biblechapter psalm 23)', '📖 Try: Psalm 23 — God as shepherd; Genesis 1 — creation; John 1 — the Word; 1 Corinthians 13 — love. Send a chapter name for a summary in chat with .ai.'),
  textCmd('psalm', 'A psalm excerpt', [
    '📖 Psalm 23: "The Lord is my shepherd; I shall not want. He maketh me to lie down in green pastures..." (KJV)',
    '📖 Psalm 121: "I will lift up mine eyes unto the hills, from whence cometh my help." (KJV)',
    '📖 Psalm 100: "Make a joyful noise unto the Lord, all ye lands." (KJV)',
  ]),
  textCmd('proverb', 'A proverb from Proverbs', [
    '📖 "A soft answer turneth away wrath: but grievous words stir up anger." — Proverbs 15:1 (KJV)',
    '📖 "Pride goeth before destruction, and an haughty spirit before a fall." — Proverbs 16:18 (KJV)',
    '📖 "A friend loveth at all times, and a brother is born for adversity." — Proverbs 17:17 (KJV)',
  ]),
  textCmd('prayer', 'A short prayer', PRAYERS),
  textCmd('hymn', 'Classic hymn', HYMNS),
  textCmd('quranverse', 'Qur\'an verse (summary translation)', DUAS),
  infoCmd('surah', 'Surah info', '📗 The Qur\'an has 114 surahs. Al-Fatiha (1) is the opening chapter recited in prayer; Al-Baqarah (2) is the longest; Ya-Sin (36) is often called the heart of the Qur\'an.'),
  textCmd('hadith', 'A well-known hadith summary', [
    '📗 "Actions are but by intentions." — Sahih al-Bukhari 1 (summary)',
    '📗 "The best among you are those who learn the Qur\'an and teach it." — Sahih al-Bukhari (summary)',
    '📗 "Make things easy and do not make them difficult; give glad tidings and do not repel people." — Sahih al-Bukhari (summary)',
  ]),
  textCmd('dua', 'A dua (supplication)', DUAS),
  infoCmd('prophet', 'Prophets info', '🕊️ In Islam, prophets include Adam, Noah, Abraham, Moses, Jesus and Muhammad (peace be upon them). In Christianity, prophets include Moses, Elijah, Isaiah and John the Baptist.'),
  infoCmd('mosque', 'Mosque info', '🕌 A mosque (masjid) is a Muslim place of worship for the five daily prayers, Friday Jumu\'ah prayer, learning and community. Features often include a mihrab, minbar and minaret.'),
  infoCmd('church', 'Church info', '⛪ A church is a Christian place of worship and community, centred on prayer, scripture, singing and fellowship, especially on Sundays.'),
  infoCmd('fasting', 'Fasting info', '🌙 Fasting is abstaining from food/drink for spiritual discipline: Muslims fast dawn-to-sunset in Ramadan; Christians fast in Lent and other seasons; Jews fast on Yom Kippur. Consult a doctor if unwell.'),
  infoCmd('ramadan', 'Ramadan info', '🌙 Ramadan is the ninth month of the Islamic calendar: fasting from dawn to sunset, prayer, charity and reflection, ending with Eid al-Fitr. Dates shift each year with the lunar calendar.'),
  infoCmd('eid', 'Eid info', '🌙 Eid al-Fitr marks the end of Ramadan; Eid al-Adha marks the Festival of Sacrifice during Hajj. Both feature prayer, charity, family meals and greetings of "Eid Mubarak".'),
  infoCmd('christmas', 'Christmas info', '🎄 Christmas (25 December) celebrates the birth of Jesus Christ, with church services, carols, giving and family gatherings.'),
  infoCmd('easter', 'Easter info', '✝️ Easter celebrates the resurrection of Jesus Christ, following Good Friday. Dates vary each year; it is the central festival of Christianity.'),
  infoCmd('saint', 'Saint info', '🕊️ Saints are people recognised for holiness and service, e.g. St Francis of Assisi (care for creation), St Teresa of Calcutta (service to the poor), St Augustine.'),
  infoCmd('angel', 'Angel info', '👼 Angels are messengers of God in Christianity, Islam and Judaism; named angels include Gabriel/Jibril, Michael/Mikail and Raphael/Israfil.'),
  textCmd('parable', 'A parable summary', [
    '📖 The Good Samaritan (Luke 10): love your neighbour, even across boundaries — mercy in action.',
    '📖 The Prodigal Son (Luke 15): a father welcomes home his lost son — grace and forgiveness.',
    '📖 The Mustard Seed (Matthew 13): small beginnings can grow into something great.',
  ]),
  infoCmd('commandments', 'Ten Commandments summary', '📜 Ten Commandments (summary): worship God alone; no idols; honour God\'s name; keep the Sabbath; honour parents; do not murder; do not commit adultery; do not steal; do not lie; do not covet. (Exodus 20)'),
  infoCmd('beatitudes', 'Beatitudes summary', '📖 Beatitudes (Matthew 5): Blessed are the poor in spirit, those who mourn, the meek, those who hunger for righteousness, the merciful, the pure in heart, the peacemakers, and the persecuted.'),
  infoCmd('rosary', 'Rosary info', '📿 The Rosary is a Catholic prayer devotion meditating on mysteries of Christ\'s life, using beads to count Hail Marys, Our Fathers and Glory Bes.'),
  infoCmd('novena', 'Novena info', '🙏 A novena is nine days of prayer for a particular intention, common in Catholic tradition, often before a feast day.'),
  textCmd('meditation', 'Short guided meditation', [
    '🧘 Sit comfortably. Breathe in slowly for 4 counts, hold 4, out for 6. Repeat for 2 minutes, letting thoughts pass like clouds.',
    '🧘 Close your eyes. Notice sounds near and far without judging. Return gently to your breath each time the mind wanders.',
  ]),
  textCmd('mindfulness', 'Mindfulness exercise', [
    '🌿 5-4-3-2-1 grounding: name 5 things you see, 4 you can touch, 3 you hear, 2 you smell, 1 you taste.',
    '🌿 Eat/drink slowly: notice colour, smell, texture and taste of each bite/sip, phone away.',
  ]),
  textCmd('gratitude', 'Gratitude prompt', [
    '🙏 Name three good things from today, however small, and one person who helped you. Send them thanks.',
    '🙏 Gratitude jar: write one blessing per day this week and read them on Sunday.',
  ]),
  textCmd('blessing', 'A blessing', [
    '🕊️ "The Lord bless thee, and keep thee: the Lord make his face shine upon thee, and be gracious unto thee." — Numbers 6:24-25 (KJV)',
    '🕊️ May your home be filled with peace, your work with purpose, and your heart with gratitude today.',
  ]),
  textCmd('devotion', 'Daily devotion', [
    '🌅 Devotion: Read Psalm 23 slowly. Reflect: where do you need God\'s guidance today? Pray for one person by name.',
    '🌅 Devotion: Read 1 Corinthians 13. Reflect: which quality of love will you practise today? Act on it before sunset.',
  ]),
];
