// Generators: 50 distinct local generators (wordlists/templates).
import crypto from 'node:crypto';
const pick = (arr) => arr[crypto.randomInt(arr.length)];
const num = (min, max) => crypto.randomInt(min, max + 1);
const cap = (s) => s[0].toUpperCase() + s.slice(1);

const adj = ['swift','brave','golden','neon','royal','prime','urban','solar','lunar','velvet','crimson','azure','rapid','silent','mighty','clever','happy','bold','grand','elite'];
const noun = ['falcon','tiger','wave','peak','star','bridge','harbor','storm','garden','rocket','diamond','river','forest','eagle','lion','cloud','spark','crown','voyage','horizon'];
const tech = ['byte','pixel','nova','quantum','cyber','digital','cloud','data','smart','hyper'];
const kenya = ['safari','savanna','acacia','rift','mombasa','nairobi','kisumu','nakuru','eldoret','tsavo'];
const first = ['Amina','Brian','Cynthia','David','Esther','Felix','Grace','Henry','Irene','James','Kevin','Lucy','Mary','Njeri','Otieno','Peter','Ruth','Samuel','Wanjiru','Zawadi'];
const genName = () => `${cap(pick(adj))} ${cap(pick(noun))}`;
const genBrand = () => `${cap(pick(tech))}${cap(pick(noun))}`;

const templates = {
  usernamegen: () => `${pick(adj)}_${pick(noun)}${num(10,999)}`,
  businessname: () => `${genName()} ${pick(['Ltd','Group','Solutions','Enterprises','Hub','Works'])}`,
  slogan: () => `${pick(['Built for','Made to','Designed to','Ready to'])} ${pick(['win','shine','grow','deliver','inspire','last'])} — ${genBrand()}`,
  hashtag: (q) => `#${(q || genName()).replace(/[^a-z0-9 ]/gi,'').split(/\s+/).map(cap).join('')} #${cap(pick(adj))}${cap(pick(noun))} #Kenya`,
  captiongen: (q) => `${q || 'New day, new energy'} ✨ ${pick(['Stay focused.','Keep pushing.','Grateful always.','Level up.'])}`,
  biogen: () => `${pick(first)} | ${pick(['Creator','Developer','Entrepreneur','Student','Designer'])} | ${cap(pick(kenya))} 🇰🇪 | ${pick(['Building daily','Dream big','Stay humble'])}`,
  emailgen: () => `example.${pick(adj)}.${pick(noun)}${num(1,99)}@example.com (example only)`,
  phonegen: () => `+254 7${num(10,99)} ${num(100,999)} ${num(100,999)} (example only, not a real assigned number)`,
  addressgen: () => `Example: ${num(1,999)} ${cap(pick(noun))} Street, ${cap(pick(kenya))}, Kenya (fictional example)`,
  companygen: () => `${genBrand()} ${pick(['Technologies','Systems','Labs','Networks','Digital'])}`,
  productname: () => `${genBrand()} ${pick(['Pro','Max','Lite','Plus','Air','Ultra'])}`,
  domainname: () => `${pick(adj)}${pick(noun)}${pick(['hub','labs','tech','ke','online'])}.${pick(['com','co.ke','io','net'])}`,
  strongpass: () => [...crypto.randomBytes(16)].map((b)=>'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%'[b%63]).join(''),
  pingen: () => String(num(0,9999)).padStart(4,'0'),
  otpgen: () => String(num(0,999999)).padStart(6,'0'),
  idgen: () => crypto.randomUUID(),
  invoicegen: () => `INV-${new Date().getFullYear()}-${String(num(1,99999)).padStart(5,'0')}`,
  quotegen: () => `"${pick(['Small steps every day beat big plans someday','Discipline is choosing what you want most','Start where you are, use what you have','Consistency turns effort into results'])}."`,
  poemgen: (q) => `In ${pick(kenya)} light, the ${pick(noun)} gleams,\n${q || 'a quiet heart'} pursues its dreams,\nThrough ${pick(adj)} nights and hopeful days,\nIt finds its path in gentle ways.`,
  storyidea: () => `A ${pick(['young inventor','matatu driver','teacher','fisherman','coder'])} in ${cap(pick(kenya))} discovers ${pick(['a hidden map','an old radio','a talking parrot','a secret garden'])} and must ${pick(['save the town','win a contest','find a lost friend'])}.`,
  charactername: () => `${pick(first)} ${cap(pick(noun))}`,
  petname: () => pick(['Simba','Nala','Zuri','Kito','Milo','Luna','Rocky','Bella','Chui','Tembo']),
  babyname: () => `${pick(first)} (${pick(['means grace','means strength','means light','means joy','means peace'])})`,
  teamname: () => `${cap(pick(kenya))} ${cap(pick(noun))}s`,
  groupname: () => `${genName()} ${pick(['Family','Circle','Squad','Community','Club'])}`,
  channelname: () => `${genBrand()} ${pick(['TV','Media','Studio','Daily','Ke'])}`,
  brandname: () => genBrand(),
  colorpalette: () => Array.from({length:5},()=>`#${crypto.randomBytes(3).toString('hex').toUpperCase()}`).join('  '),
  gradientgen: () => `linear-gradient(90deg, #${crypto.randomBytes(3).toString('hex')}, #${crypto.randomBytes(3).toString('hex')})`,
  fontname: () => pick(['Poppins Bold','Montserrat ExtraBold','Inter','Roboto Slab','Playfair Display','Space Grotesk','DM Sans']),
  emojiart: () => `${pick(['😀','🔥','⭐','🌙','🦁'])}${pick(['✨','💫','🌟'])} ${genName()} ${pick(['✨','💫','🌟'])}${pick(['😀','🔥','⭐','🌙','🦁'])}`,
  asciiart: (q) => `╔══════════════╗\n║ ${(q || 'ADEZ XMD').toUpperCase().slice(0,12).padEnd(12)} ║\n╚══════════════╝`,
  bannertext: (q) => `★ ${(q || genName()).toUpperCase()} ★`,
  nickname: () => `${cap(pick(adj))}${cap(pick(noun))}`,
  gamertag: () => `${cap(pick(adj))}${cap(pick(noun))}${num(1,999)}`,
  clanname: () => `${cap(pick(adj))} ${cap(pick(noun))} Clan`,
  guildname: () => `Guild of the ${cap(pick(adj))} ${cap(pick(noun))}`,
  servername: () => `${genBrand()} Server`,
  wifiname: () => `${genBrand()}_${pick(['5G','Home','Fast','Ke'])}`,
  hotspotname: () => `${cap(pick(kenya))}Hotspot${num(1,99)}`,
  playlistname: () => `${cap(pick(adj))} ${pick(['Vibes','Hits','Mornings','Road Trip','Chill'])}`,
  albumname: () => `${cap(pick(adj))} ${cap(pick(noun))}`,
  songtitle: () => `${pick(['Love in','Dancing in','Echoes of','Heart of','Lights of'])} ${cap(pick(kenya))}`,
  booktitle: () => `The ${cap(pick(adj))} ${cap(pick(noun))}`,
  movietitle: () => `${cap(pick(noun))} of ${cap(pick(kenya))}`,
  recipename: () => `${cap(pick(adj))} ${pick(['Pilau','Ugali Bowl','Chicken Curry','Chapati Wrap','Tilapia Plate'])}`,
  workoutplan: () => `Mon: ${pick(['squats','push-ups','lunges'])} 3×12\nWed: ${pick(['plank','burpees','deadlifts'])} 3×10\nFri: ${pick(['run 3km','cycling','swimming'])} + stretch`,
  mealplan: () => `Breakfast: ${pick(['oats + banana','eggs + toast','porridge'])} | Lunch: ${pick(['rice + beans','ugali + sukuma','pilau'])} | Dinner: ${pick(['fish + vegetables','chicken stew','lentil soup'])}`,
  revisionplan: (q) => `Week plan for ${q || 'your subject'}: Mon notes, Tue practice questions, Wed weak topics, Thu past paper, Fri review mistakes, weekend light recap.`,
  travelplan: (q) => `Trip to ${q || cap(pick(kenya))}: Day 1 arrive + explore town, Day 2 main attraction, Day 3 local food + market, Day 4 sunrise view + return.`,
};

export default Object.entries(templates).map(([name, fn]) => ({
  name, category: 'Generators', permission: 'user',
  description: `Generate ${name.replace(/gen$/, '')}`,
  async execute({ query, reply }) {
    try { await reply(`🎲 ${fn(query)}`); }
    catch (e) { await reply(`❌ ${name} failed: ${e.message}`); }
  },
}));
