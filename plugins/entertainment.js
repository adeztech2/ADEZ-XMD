// Entertainment: curated local recommendations, facts and generators. No fake replies.
const DATA = {
 "movierec": [
  "The Shawshank Redemption (1994) — hope and friendship in prison; widely rated among the greatest films.",
  "Spirited Away (2001) — Studio Ghibli fantasy about a girl in a bathhouse for spirits.",
  "Parasite (2019) — Korean thriller mixing class satire and suspense.",
  "The Dark Knight (2008) — Batman faces the Joker in a crime epic.",
  "Coco (2017) — Pixar story about family, music and the Day of the Dead.",
  "Whiplash (2014) — intense drama about a drummer and a ruthless teacher."
 ],
 "seriesrec": [
  "Breaking Bad — a chemistry teacher turns to crime; 5 seasons.",
  "The Last of Us — post-apocalyptic drama based on the game.",
  "Money Heist — Spanish heist thriller with the Professor.",
  "Dark — German time-travel mystery; pay close attention.",
  "Fleabag — sharp British comedy-drama, 2 short seasons.",
  "True Detective (Season 1) — atmospheric crime investigation."
 ],
 "animerec": [
  "Fullmetal Alchemist: Brotherhood — alchemy, sacrifice and a complete story.",
  "Attack on Titan — humanity vs Titans, big twists.",
  "Death Note — a notebook that kills; cat-and-mouse thriller.",
  "One Piece — long-running pirate adventure.",
  "Cowboy Bebop — stylish space bounty hunters, great jazz.",
  "Frieren: Beyond Journey's End — gentle fantasy about time and memory."
 ],
 "mangarec": [
  "Berserk by Kentaro Miura — dark fantasy masterpiece.",
  "One Piece by Eiichiro Oda — adventure and world-building.",
  "Vagabond by Takehiko Inoue — samurai life of Miyamoto Musashi.",
  "Monster by Naoki Urasawa — psychological thriller.",
  "Chainsaw Man by Tatsuki Fujimoto — wild, funny and brutal.",
  "Yotsuba&! by Kiyohiko Azuma — wholesome slice of life."
 ],
 "bookrec": [
  "Atomic Habits by James Clear — building good habits.",
  "Sapiens by Yuval Noah Harari — history of humankind.",
  "The Alchemist by Paulo Coelho — following your dreams.",
  "Educated by Tara Westover — memoir of self-education.",
  "Dune by Frank Herbert — epic science fiction.",
  "The Name of the Wind by Patrick Rothfuss — lyrical fantasy."
 ],
 "songrec": [
  "'Blinding Lights' — The Weeknd (2020), synth-pop.",
  "'Levitating' — Dua Lipa (2020), disco-pop.",
  "'As It Was' — Harry Styles (2022), pop.",
  "'Sauti Sol — Suzanna' (2020), Kenyan afro-pop.",
  "'Essence' — Wizkid ft. Tems (2020), afrobeats.",
  "'Bohemian Rhapsody' — Queen (1975), rock classic."
 ],
 "albumrec": [
  "'Midnights' — Taylor Swift (2022).",
  "'To Pimp a Butterfly' — Kendrick Lamar (2015).",
  "'Random Access Memories' — Daft Punk (2013).",
  "'Midnight Marauders' — A Tribe Called Quest (1993).",
  "'Kind of Blue' — Miles Davis (1959), jazz essential.",
  "'Renaissance' — Beyoncé (2022), dance."
 ],
 "artistrec": [
  "Sauti Sol — Kenyan afro-pop band, start with 'Suzanna'.",
  "Tems — Nigerian singer, start with 'Free Mind'.",
  "Billie Eilish — alt-pop, start with 'Bad Guy'.",
  "Kendrick Lamar — hip-hop, start with 'HUMBLE.'.",
  "Daft Punk — electronic duo, start with 'Get Lucky'.",
  "Adele — soul-pop vocals, start with 'Hello'."
 ],
 "gamerec": [
  "The Witcher 3 — huge open-world RPG.",
  "Stardew Valley — relaxing farming and life sim.",
  "Hades — fast roguelike with great story.",
  "Portal 2 — clever puzzle game with humour.",
  "Elden Ring — challenging open-world action RPG.",
  "Minecraft — build and survive sandbox."
 ],
 "podcastrec": [
  "The Diary of a CEO — business and life interviews.",
  "Huberman Lab — science and health protocols.",
  "How I Built This — founder stories.",
  "The Daily — news in about 20 minutes.",
  "99% Invisible — design stories.",
  "Darknet Diaries — hacking and internet stories."
 ],
 "comedyrec": [
  "Superbad (2007) — teen comedy classic.",
  "The Grand Budapest Hotel (2014) — Wes Anderson comedy.",
  "Palm Springs (2020) — time-loop rom-com.",
  "Brooklyn Nine-Nine — workplace sitcom.",
  "The Office (US) — mockumentary sitcom.",
  "Dumb and Dumber (1994) — slapstick classic."
 ],
 "dramarec": [
  "The Godfather (1972) — mafia family epic.",
  "Forrest Gump (1994) — life story across decades.",
  "12 Years a Slave (2013) — powerful historical drama.",
  "Moonlight (2016) — coming-of-age in three chapters.",
  "The Pursuit of Happyness (2006) — father-son perseverance.",
  "A Separation (2011) — Iranian family drama."
 ],
 "horrorrec": [
  "Get Out (2017) — social horror thriller.",
  "A Quiet Place (2018) — silence or death.",
  "The Conjuring (2013) — haunted house done well.",
  "Hereditary (2018) — disturbing family horror.",
  "It Follows (2014) — slow-burn dread.",
  "Train to Busan (2016) — Korean zombie thriller."
 ],
 "actionrec": [
  "Mad Max: Fury Road (2015) — non-stop chase.",
  "John Wick: Chapter 4 (2023) — stylish gun-fu.",
  "Mission: Impossible – Fallout (2018) — top stunts.",
  "The Raid (2011) — Indonesian martial-arts intensity.",
  "Top Gun: Maverick (2022) — aerial action.",
  "Die Hard (1988) — action classic."
 ],
 "romancerec": [
  "Pride & Prejudice (2005) — Austen adaptation.",
  "La La Land (2016) — musical romance in LA.",
  "The Notebook (2004) — tearjerker classic.",
  "Before Sunrise (1995) — one night in Vienna.",
  "Crazy Rich Asians (2018) — glamorous rom-com.",
  "Portrait of a Lady on Fire (2019) — quiet, beautiful."
 ],
 "scifirec": [
  "Interstellar (2014) — space, time and gravity.",
  "Arrival (2016) — first contact through language.",
  "Blade Runner 2049 (2017) — neo-noir sequel.",
  "Dune: Part Two (2024) — desert epic.",
  "The Matrix (1999) — simulation classic.",
  "Ex Machina (2014) — AI and consciousness."
 ],
 "fantasyrec": [
  "The Lord of the Rings trilogy — the fantasy benchmark.",
  "Pan's Labyrinth (2006) — dark fairy tale.",
  "Harry Potter and the Prisoner of Azkaban (2004).",
  "The Princess Bride (1987) — quotable adventure.",
  "Stardust (2007) — charming quest romance.",
  "Howl's Moving Castle (2004) — Ghibli magic."
 ],
 "thrillerrec": [
  "Se7en (1995) — grim detective thriller.",
  "Gone Girl (2014) — marriage mystery twists.",
  "Shutter Island (2010) — island asylum mystery.",
  "Prisoners (2013) — missing children, moral tension.",
  "Knives Out (2019) — modern whodunit.",
  "Zodiac (2007) — true-crime obsession."
 ],
 "documentaryrec": [
  "Free Solo (2018) — climbing El Capitan without ropes.",
  "13th (2016) — race and the US justice system.",
  "My Octopus Teacher (2020) — man and octopus bond.",
  "The Social Dilemma (2020) — social media effects.",
  "Planet Earth II (2016) — nature filming peak.",
  "Won't You Be My Neighbor? (2018) — Mister Rogers."
 ],
 "cartoonrec": [
  "Avatar: The Last Airbender — complete animated epic.",
  "Spider-Man: Into the Spider-Verse (2018) — comic art come alive.",
  "Gravity Falls — mystery comedy for all ages.",
  "Adventure Time — surreal and heartfelt.",
  "The Mitchells vs. the Machines (2021) — family vs robots.",
  "Klaus (2019) — beautiful Christmas origin story."
 ],
 "superhero": [
  "Superman debuted in Action Comics #1 (1938).",
  "Spider-Man was created by Stan Lee and Steve Ditko (1962).",
  "Wonder Woman debuted in All Star Comics #8 (1941).",
  "Black Panther debuted in Fantastic Four #52 (1966).",
  "Batman debuted in Detective Comics #27 (1939).",
  "Storm of the X-Men can control weather and debuted in 1975."
 ],
 "villain": [
  "The Joker first appeared in Batman #1 (1940).",
  "Darth Vader is the father of Luke Skywalker — revealed in The Empire Strikes Back.",
  "Thanos collects Infinity Stones in Marvel comics and films.",
  "Voldemort split his soul into Horcruxes in Harry Potter.",
  "Magneto believes mutants should rule to survive.",
  "Hannibal Lecter is a psychiatrist and cannibal in The Silence of the Lambs."
 ],
 "wizard": [
  "Merlin is the legendary wizard of King Arthur's court.",
  "Gandalf is a Maia (angelic being) in Tolkien's world.",
  "In folklore, wizards often study for decades before mastering spells.",
  "The word 'wizard' comes from 'wise' + '-ard' (one who is wise).",
  "Dumbledore's full name includes Percival Wulfric Brian.",
  "In D&D, wizards prepare spells from a spellbook each day."
 ],
 "dragon": [
  "Dragons appear in myths from China, Wales, Greece and Scandinavia.",
  "Chinese dragons are usually benevolent water and rain spirits.",
  "The Welsh flag features a red dragon (Y Ddraig Goch).",
  "Komodo dragons are the largest living lizards.",
  "In Norse myth, Fafnir turned into a dragon guarding gold.",
  "Smaug in The Hobbit hoards the treasure of Erebor."
 ],
 "unicorn": [
  "Unicorns are Scotland's national animal.",
  "Medieval tapestries like 'The Lady and the Unicorn' date to c.1500.",
  "The narwhal's tusk was once sold as unicorn horn.",
  "Unicorn horns were believed to purify water and cure poison.",
  "A group of unicorns is sometimes called a blessing.",
  "Marco Polo described 'unicorns' that were probably rhinos."
 ],
 "mermaid": [
  "Mermaid tales exist in cultures from Greece to West Africa (Mami Wata).",
  "Hans Christian Andersen wrote The Little Mermaid (1837).",
  "Sailors' mermaid sightings may have been manatees or dugongs.",
  "In some folklore mermaids grant wishes or foretell storms.",
  "The Starbucks logo is based on a twin-tailed siren.",
  "Atargatis is an ancient Syrian goddess linked to mermaid myths."
 ],
 "vampire": [
  "Bram Stoker's Dracula was published in 1897.",
  "Vampire folklore exists across Eastern Europe, Asia and Africa.",
  "Garlic, sunlight and stakes are classic vampire weaknesses in fiction.",
  "The word 'vampire' entered English in the 1730s.",
  "Real vampire bats live in Central and South America and lap blood.",
  "Countess Elizabeth Báthory inspired some vampire legends."
 ],
 "werewolf": [
  "Werewolf myths link transformation to the full moon.",
  "The word 'lycanthropy' comes from Greek lykos (wolf) + anthropos (man).",
  "Silver bullets are a later addition to werewolf folklore.",
  "Norse berserkers were said to take on animal spirits in battle.",
  "The Beast of Gévaudan terrorised France in the 1760s.",
  "Clinical lycanthropy is a rare psychiatric delusion."
 ],
 "zombie": [
  "Zombie folklore originates in Haitian Vodou tradition.",
  "George Romero's Night of the Living Dead (1968) defined modern zombies.",
  "The word 'zombie' may come from Kongo 'nzambi' (spirit).",
  "Zombie ants are real: a fungus controls carpenter ants.",
  "World War Z popularised fast zombies in film.",
  "In games, zombies often symbolise mindless crowds."
 ],
 "ghost": [
  "Ghost stories exist in nearly every culture.",
  "Japan has yūrei — spirits with unfinished business.",
  "The Tower of London is famous for ghost legends.",
  "'Ghost' comes from Old English 'gāst' meaning spirit.",
  "Poltergeist means 'noisy ghost' in German.",
  "Many cultures honour ancestors during festivals like Día de los Muertos."
 ],
 "alien": [
  "The Drake Equation estimates communicative civilisations in the Milky Way.",
  "SETI searches for radio signals from other civilisations.",
  "Over 5,500 exoplanets have been confirmed since 1992.",
  "The 'Wow! signal' (1977) remains unexplained.",
  "Mars rovers search for signs of past microbial life.",
  "Fermi's paradox asks: if aliens are common, where are they?"
 ],
 "magicspell": [
  "✨ Lumos Maxima — a burst of bright light to reveal hidden paths.",
  "✨ Ventus Shield — swirling wind that deflects projectiles.",
  "✨ Aqua Vitae — conjures clean drinking water.",
  "✨ Terra Step — hardens mud into a safe path.",
  "✨ Echo Call — sends your voice to a distant friend.",
  "✨ Starfall — a shower of harmless sparkling lights."
 ],
 "potion": [
  "🧪 Potion of Focus — mint, honey and strong tea; sharpens attention for an hour (in stories).",
  "🧪 Healing Draught — warm ginger and turmeric broth; restores stamina.",
  "🧪 Invisibility Tonic — in tales, made from moonpetal and mist.",
  "🧪 Luck Elixir — a drop of golden syrup; fortune favours the bold.",
  "🧪 Sleep Potion — chamomile and lavender; deep rest.",
  "🧪 Courage Cordial — chilli and cocoa; fiery bravery."
 ],
 "brainteaser": [
  "I speak without a mouth and hear without ears. What am I? ||An echo||",
  "What has keys but can't open a lock? ||A piano||",
  "The more of me you take, the more you leave behind. What am I? ||Footsteps||",
  "What runs but never walks, has a mouth but never talks? ||A river||",
  "What has a head and a tail but no body? ||A coin||",
  "What gets wetter the more it dries? ||A towel||"
 ],
 "puzzle": [
  "🧩 Move one matchstick: VI = VII. Answer: take one from VI to make V = VII? Classic: move one to make VI ≠ VII... try: √1 = 1 using matches.",
  "🧩 A farmer has 17 sheep, all but 9 run away. How many remain? ||9||",
  "🧩 What number comes next: 2, 6, 12, 20, 30? ||42 (differences +4,+6,+8,+10,+12)||",
  "🧩 If 3 cats catch 3 mice in 3 minutes, how long for 100 cats to catch 100 mice? ||3 minutes||",
  "🧩 Rearrange NEW DOOR to one word: ||ONE WORD||",
  "🧩 A clock shows 3:15. Angle between hands? ||7.5 degrees||"
 ],
 "crossword": [
  "Clue: Capital of Kenya (7) ||NAIROBI||",
  "Clue: Largest planet (7) ||JUPITER||",
  "Clue: Chemical symbol Au (4) ||GOLD||",
  "Clue: Author of Romeo and Juliet (11) ||SHAKESPEARE||",
  "Clue: Fastest land animal (7) ||CHEETAH||",
  "Clue: H2O commonly (5) ||WATER||"
 ],
 "pun": [
  "I used to hate facial hair, but then it grew on me.",
  "I'm reading a book about anti-gravity — it's impossible to put down.",
  "The math book looked sad because it had too many problems.",
  "I told my computer I needed a break; now it won't stop sending Kit Kat ads.",
  "Why did the scarecrow win an award? He was outstanding in his field.",
  "Time flies like an arrow; fruit flies like a banana."
 ],
 "oneliner": [
  "Less but better.",
  "Stay hungry, stay foolish. — Steve Jobs",
  "Simplicity is the ultimate sophistication.",
  "Done is better than perfect.",
  "What we achieve inwardly will change outer reality. — Plutarch",
  "Be yourself; everyone else is already taken. — Oscar Wilde"
 ],
 "catchphrase": [
  "'May the Force be with you.' — Star Wars",
  "'I'll be back.' — The Terminator",
  "'To infinity and beyond!' — Toy Story",
  "'Why so serious?' — The Dark Knight",
  "'Elementary, my dear Watson.' — Sherlock Holmes adaptations",
  "'Just keep swimming.' — Finding Nemo"
 ],
 "moviequote": [
  "'Here's looking at you, kid.' — Casablanca (1942)",
  "'You can't handle the truth!' — A Few Good Men (1992)",
  "'Life is like a box of chocolates.' — Forrest Gump (1994)",
  "'I'm the king of the world!' — Titanic (1997)",
  "'Keep your friends close, but your enemies closer.' — The Godfather Part II",
  "'There's no place like home.' — The Wizard of Oz (1939)"
 ],
 "songlyric": [
  "🎵 'Imagine' — John Lennon (1971), soft rock; a plea for peace. (Song info only, no lyrics.)",
  "🎵 'Africa' — Toto (1982), pop rock; famous keyboard riff.",
  "🎵 'Hallelujah' — Leonard Cohen (1984), folk; covered by many artists.",
  "🎵 'Sauti Sol — Suzanna' (2020), Kenyan afro-pop hit.",
  "🎵 'One Love' — Bob Marley (1977), reggae anthem.",
  "🎵 'Shape of You' — Ed Sheeran (2017), pop; marimba-style loop."
 ]
};
const GEN = {
 "robotgen": [
  [
   "Bolt",
   "Circuit",
   "Nova",
   "Pixel",
   "Echo",
   "Turbo",
   "Orbit",
   "Quantum",
   "Servo",
   "Neon"
  ],
  [
   "-X",
   "-9",
   " Prime",
   " MK2",
   "-Bot",
   " Rex",
   "-3000",
   " Unit",
   "-Z",
   " Prime"
  ]
 ],
 "heroname": [
  [
   "Captain",
   "Doctor",
   "Shadow",
   "Iron",
   "Storm",
   "Night",
   "Solar",
   "Crimson",
   "Silent",
   "Golden"
  ],
  [
   "Falcon",
   "Guardian",
   "Viper",
   "Shield",
   "Arrow",
   "Wolf",
   "Phoenix",
   "Blade",
   "Comet",
   "Titan"
  ]
 ],
 "villainname": [
  [
   "Lord",
   "Doctor",
   "Baron",
   "Madame",
   "General",
   "Professor",
   "King",
   "Queen",
   "Master",
   "Count"
  ],
  [
   "Doom",
   "Venom",
   "Chaos",
   "Dread",
   "Ruin",
   "Malice",
   "Gloom",
   "Havoc",
   "Sorrow",
   "Oblivion"
  ]
 ],
 "quest": [
  [
   "Recover the lost",
   "Escort the merchant to",
   "Defeat the guardian of",
   "Find the hidden",
   "Deliver the sealed letter to",
   "Map the uncharted"
  ],
  [
   "Crystal of Dawn",
   "Ember Village",
   "Sunken Temple",
   "Whispering Forest",
   "Floating Market",
   "Ashen Peaks"
  ]
 ],
 "adventure": [
  [
   "Sail to a floating island",
   "Explore a crystal cave",
   "Race across the savanna at dawn",
   "Climb a waterfall to a sky temple",
   "Follow a river to a lost city",
   "Cross a desert following the stars"
  ],
  [
   "with only a compass and a loyal dog.",
   "where time moves backwards.",
   "before the festival begins.",
   "guided by an old map.",
   "with a crew of unlikely friends.",
   "while a storm gathers behind you."
  ]
 ],
 "treasure": [
  [
   "A chest of gold coins",
   "A map to a diamond mine",
   "A crown from a lost kingdom",
   "A chest of ancient scrolls",
   "A bag of glowing gems",
   "A key to a vault of rare books"
  ],
  [
   "buried beneath the oldest baobab tree.",
   "hidden behind a waterfall.",
   "guarded by riddles carved in stone.",
   "sunk in a quiet lagoon.",
   "locked in a tower with no stairs.",
   "marked by three standing stones."
  ]
 ]
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const cmd = (name, description, execute) => ({ name, category: 'Entertainment', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } } });

function sudoku() {
  const base = [1,2,3,4,5,6,7,8,9];
  const shuffle = (a) => a.map(v=>[Math.random(),v]).sort((x,y)=>x[0]-y[0]).map(v=>v[1]);
  const rows = shuffle([0,1,2]).flatMap(g => shuffle([0,1,2]).map(r => g*3+r));
  const cols = shuffle([0,1,2]).flatMap(g => shuffle([0,1,2]).map(c => g*3+c));
  const nums = shuffle(base);
  const grid = rows.map(r => cols.map(c => nums[(r*3 + Math.floor(r/3) + c) % 9]));
  const puzzle = grid.map(row => row.map(v => Math.random() < 0.55 ? '·' : v));
  return '🧩 *Sudoku* (fill 1-9 each row, column and box)\n' +
    puzzle.map((row,i) => row.map((v,j) => v + ((j===2||j===5) ? ' |' : '')).join(' ') + ((i===2||i===5) ? '\n------+-------+------' : '')).join('\n');
}
function maze() {
  const W = 15, H = 9, cells = Array.from({length:H}, () => Array(W).fill('#'));
  const stack = [[1,1]]; cells[1][1] = ' ';
  while (stack.length) {
    const [x,y] = stack[stack.length-1];
    const dirs = [[2,0],[-2,0],[0,2],[0,-2]].filter(([dx,dy]) => cells[y+dy]?.[x+dx] === '#');
    if (!dirs.length) { stack.pop(); continue; }
    const [dx,dy] = pick(dirs);
    cells[y+dy/2][x+dx/2] = ' '; cells[y+dy][x+dx] = ' ';
    stack.push([x+dx, y+dy]);
  }
  cells[1][0] = 'S'; cells[H-2][W-1] = 'E';
  return '🧩 *Maze* — go from S to E\n```\n' + cells.map(r => r.join('')).join('\n') + '\n```';
}
const QUIZ = [
  ['Which planet is called the Red Planet?','Mars'],['What is the capital of Japan?','Tokyo'],
  ['How many sides does a hexagon have?','6'],['Who painted the Mona Lisa?','Leonardo da Vinci'],
  ['What is the largest ocean on Earth?','Pacific Ocean'],['In which year did humans first land on the Moon?','1969'],
];

const commands = [];
for (const [name, items] of Object.entries(DATA)) {
  commands.push(cmd(name, name + ' (curated)', async ({ query, reply }) => {
    const q = (query || '').toLowerCase();
    const match = q ? items.filter(i => i.toLowerCase().includes(q)) : items;
    await reply(pick(match.length ? match : items));
  }));
}
for (const [name, [a, b]] of Object.entries(GEN)) {
  commands.push(cmd(name, name + ' generator', async ({ reply }) => {
    await reply(`✨ ${pick(a)}${name === 'quest' || name === 'adventure' || name === 'treasure' ? ' ' : ''}${pick(b)}`);
  }));
}
commands.push(cmd('sudoku', 'Generate a Sudoku puzzle', async ({ reply }) => reply(sudoku())));
commands.push(cmd('maze', 'Generate a maze', async ({ reply }) => reply(maze())));
commands.push(cmd('quizquestion', 'Random quiz question', async ({ reply }) => {
  const [q, a] = pick(QUIZ);
  await reply(`❓ ${q}\nAnswer: ||${a}||`);
}));
export default commands;
