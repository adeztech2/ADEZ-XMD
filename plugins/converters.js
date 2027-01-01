// Converters: 50 distinct unit/data converters, real formulas.
const linear = [
  ['kmtomi','km','miles',0.621371],['mitokm','miles','km',1.60934],
  ['kgtolb','kg','lb',2.20462],['lbtokg','lb','kg',0.453592],
  ['mtokm','m','km',0.001],
  ['cmtom','cm','m',0.01],
  ['mmtocm','mm','cm',0.1],['intocm','inches','cm',2.54],
  ['cmtoin','cm','inches',0.393701],['fttoin','feet','inches',12],
  ['intom','inches','m',0.0254],['ydtoft','yards','feet',3],
  ['litretoml','litres','ml',1000],['mltolitre','ml','litres',0.001],
  ['gallonstolitre','gallons','litres',3.78541],['litretogallon','litres','gallons',0.264172],
  ['mbtogb','MB','GB',1/1024],['gbtomb','GB','MB',1024],
  ['kbtomb','KB','MB',1/1024],['tbtogb','TB','GB',1024],
  ['hourstomin','hours','minutes',60],['minutestohour','minutes','hours',1/60],
  ['daystohours','days','hours',24],['weekstodays','weeks','days',7],
  ['monthstodays','months','days (avg)',30.44],['yearstodays','years','days',365.25],
  ['kmhtomph','km/h','mph',0.621371],['mphtokmh','mph','km/h',1.60934],
  ['knotstokmh','knots','km/h',1.852],
  ['acrestom2','acres','m²',4046.86],
  ['m2toacres','m²','acres',0.000247105],
];
const special = [
  ['ctof','°C','°F',(v)=>v*9/5+32],['ftoc','°F','°C',(v)=>(v-32)*5/9],
  ['ctok','°C','K',(v)=>v+273.15],['ktoc','K','°C',(v)=>v-273.15],
  ['wattstokw','W','kW',(v)=>v/1000],['kwtohp','kW','hp',(v)=>v*1.34102],
  ['hptokw','hp','kW',(v)=>v*0.7457],
  ['pascaltoatm','Pa','atm',(v)=>v/101325],['atmtopascal','atm','Pa',(v)=>v*101325],
  ['degtorad','degrees','radians',(v)=>v*Math.PI/180],['radtodeg','radians','degrees',(v)=>v*180/Math.PI],
  ['percenttofrac','%','fraction',(v)=>v/100],['fractopercent','fraction','%',(v)=>v*100],
];
const base = [
  ['decimaltohex','decimal','hex',(v)=>Math.trunc(v).toString(16).toUpperCase()],
  ['hextodecimal','hex','decimal',(s)=>parseInt(s,16)],
  ['decimaltobin','decimal','binary',(v)=>Math.trunc(v).toString(2)],
  ['bintodecimal','binary','decimal',(s)=>parseInt(s,2)],
];

const make = (name, from, to, fn, raw=false) => ({
  name, category: 'Converters', permission: 'user',
  description: `Convert ${from} to ${to}`,
  async execute({ args, reply }) {
    const input = args[0];
    if (input === undefined) return reply(`❌ Usage: .${name} [value in ${from}]`);
    try {
      let result;
      if (raw) {
        result = fn(input);
        if (Number.isNaN(result)) throw new Error('invalid value');
      } else {
        const value = Number(input);
        if (!Number.isFinite(value)) throw new Error('enter a number');
        result = fn(value);
        result = typeof result === 'number' ? Number(result.toFixed(6)) : result;
      }
      await reply(`🔄 ${input} ${from} = *${result} ${to}*`);
    } catch (e) { await reply(`❌ ${name} failed: ${e.message}`); }
  },
});

export default [
  ...linear.map(([n,f,t,factor]) => make(n,f,t,(v)=>v*factor)),
  ...special.map(([n,f,t,fn]) => make(n,f,t,fn)),
  ...base.map(([n,f,t,fn]) => make(n,f,t,fn,true)),
  {
    name: 'voltstoamps', category: 'Converters', permission: 'user',
    description: 'Amps from volts and watts (.voltstoamps watts volts)',
    async execute({ args, reply }) {
      const [watts, volts] = args.map(Number);
      if (!watts || !volts) return reply('❌ Usage: .voltstoamps [watts] [volts]');
      await reply(`⚡ ${watts}W at ${volts}V = *${(watts/volts).toFixed(4)} A*`);
    },
  },
  {
    name: 'ohmstowatts', category: 'Converters', permission: 'user',
    description: 'Watts from volts and ohms (.ohmstowatts volts ohms)',
    async execute({ args, reply }) {
      const [volts, ohms] = args.map(Number);
      if (!volts || !ohms) return reply('❌ Usage: .ohmstowatts [volts] [ohms]');
      await reply(`⚡ ${volts}V across ${ohms}Ω = *${(volts*volts/ohms).toFixed(4)} W*`);
    },
  },
];
