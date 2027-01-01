// Calculators: 50 distinct real-formula calculators.
const nums = (args) => args.map(Number);
const need = (args, n, usage) => {
  const values = nums(args);
  if (values.length < n || values.slice(0, n).some((v) => !Number.isFinite(v))) {
    throw new Error(`usage: ${usage}`);
  }
  return values;
};
const list = (args, usage) => {
  const values = nums(args);
  if (!values.length || values.some((v) => !Number.isFinite(v))) throw new Error(`usage: ${usage}`);
  return values;
};
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const fmt = (n) => Number(n.toFixed(4)).toLocaleString('en-US');

const defs = [
  ['bodymass','BMI (.bodymass kg metres)',(a)=>{const[w,h]=need(a,2,'.bodymass 70 1.75');const bmi=w/(h*h);return `BMI: *${fmt(bmi)}* (${bmi<18.5?'underweight':bmi<25?'healthy':bmi<30?'overweight':'obese'})`;}],
  ['loanemi','Loan EMI (.loanemi principal annual% months)',(a)=>{const[p,r,n]=need(a,3,'.loanemi 100000 12 24');const i=r/1200;const emi=i?p*i*Math.pow(1+i,n)/(Math.pow(1+i,n)-1):p/n;return `Monthly payment: *${fmt(emi)}*\nTotal: ${fmt(emi*n)} | Interest: ${fmt(emi*n-p)}`;}],
  ['mortgage','Mortgage (.mortgage price deposit annual% years)',(a)=>{const[price,dep,r,y]=need(a,4,'.mortgage 5000000 1000000 12 20');const p=price-dep,i=r/1200,n=y*12;const m=p*i*Math.pow(1+i,n)/(Math.pow(1+i,n)-1);return `Loan: ${fmt(p)}\nMonthly: *${fmt(m)}*\nTotal interest: ${fmt(m*n-p)}`;}],
  ['simpleinterest','Simple interest (.simpleinterest principal % years)',(a)=>{const[p,r,t]=need(a,3,'.simpleinterest 10000 10 2');return `Interest: *${fmt(p*r*t/100)}*\nTotal: ${fmt(p+p*r*t/100)}`;}],
  ['compoundinterest','Compound interest (.compoundinterest principal % years)',(a)=>{const[p,r,t]=need(a,3,'.compoundinterest 10000 10 2');const total=p*Math.pow(1+r/100,t);return `Total: *${fmt(total)}*\nInterest: ${fmt(total-p)}`;}],
  ['taxcalc','Tax amount (.taxcalc amount %)',(a)=>{const[amt,r]=need(a,2,'.taxcalc 50000 16');return `Tax (${r}%): *${fmt(amt*r/100)}*\nAfter tax: ${fmt(amt-amt*r/100)}`;}],
  ['tipcalc','Tip + split (.tipcalc bill tip% people)',(a)=>{const[bill,tip,people]=need(a,3,'.tipcalc 2000 10 4');const total=bill*(1+tip/100);return `Tip: ${fmt(bill*tip/100)}\nTotal: *${fmt(total)}*\nPer person: ${fmt(total/people)}`;}],
  ['discountcalc','Discount price (.discountcalc price %off)',(a)=>{const[p,d]=need(a,2,'.discountcalc 1000 20');return `You save: ${fmt(p*d/100)}\nPay: *${fmt(p*(1-d/100))}*`;}],
  ['percentchange','Percent change (.percentchange old new)',(a)=>{const[o,n]=need(a,2,'.percentchange 100 120');return `Change: *${fmt((n-o)/o*100)}%*`;}],
  ['percentof','Percent of number (.percentof % number)',(a)=>{const[p,n]=need(a,2,'.percentof 20 500');return `${p}% of ${n} = *${fmt(p*n/100)}*`;}],
  ['averagecalc','Average of numbers',(a)=>{const v=list(a,'.averagecalc 10 20 30');return `Average: *${fmt(v.reduce((x,y)=>x+y,0)/v.length)}*`;}],
  ['mediancalc','Median of numbers',(a)=>{const v=list(a,'.mediancalc 1 5 3').sort((x,y)=>x-y);const m=v.length%2?v[(v.length-1)/2]:(v[v.length/2-1]+v[v.length/2])/2;return `Median: *${fmt(m)}*`;}],
  ['modecalc','Mode of numbers',(a)=>{const v=list(a,'.modecalc 1 2 2 3');const counts={};v.forEach((x)=>counts[x]=(counts[x]||0)+1);const max=Math.max(...Object.values(counts));return `Mode: *${Object.keys(counts).filter((k)=>counts[k]===max).join(', ')}* (${max} times)`;}],
  ['sumcalc','Sum of numbers',(a)=>{const v=list(a,'.sumcalc 1 2 3');return `Sum: *${fmt(v.reduce((x,y)=>x+y,0))}*`;}],
  ['productcalc','Product of numbers',(a)=>{const v=list(a,'.productcalc 2 3 4');return `Product: *${fmt(v.reduce((x,y)=>x*y,1))}*`;}],
  ['sqrtcalc','Square root',(a)=>{const[v]=need(a,1,'.sqrtcalc 144');if(v<0)throw new Error('no real square root for negative');return `√${v} = *${fmt(Math.sqrt(v))}*`;}],
  ['squarecalc','Square a number',(a)=>{const[v]=need(a,1,'.squarecalc 12');return `${v}² = *${fmt(v*v)}*`;}],
  ['cubecalc','Cube a number',(a)=>{const[v]=need(a,1,'.cubecalc 5');return `${v}³ = *${fmt(v**3)}*`;}],
  ['powercalc','Power (.powercalc base exponent)',(a)=>{const[b,e]=need(a,2,'.powercalc 2 10');return `${b}^${e} = *${fmt(Math.pow(b,e))}*`;}],
  ['logcalc','Logarithm (.logcalc number [base])',(a)=>{const[v,b=10]=need(a,1,'.logcalc 1000');if(v<=0||b<=0||b===1)throw new Error('invalid log values');return `log${b}(${v}) = *${fmt(Math.log(v)/Math.log(b))}*`;}],
  ['factorialcalc','Factorial',(a)=>{const[v]=need(a,1,'.factorialcalc 6');if(v<0||v>170||!Number.isInteger(v))throw new Error('integer 0-170');let r=1;for(let i=2;i<=v;i++)r*=i;return `${v}! = *${r.toLocaleString()}*`;}],
  ['fibonaccicalc','Fibonacci number',(a)=>{const[v]=need(a,1,'.fibonaccicalc 10');if(v<0||v>500||!Number.isInteger(v))throw new Error('integer 0-500');let x=0n,y=1n;for(let i=0;i<v;i++)[x,y]=[y,x+y];return `Fibonacci(${v}) = *${x}*`;}],
  ['primecheck','Check prime number',(a)=>{const[v]=need(a,1,'.primecheck 97');const prime=v>1&&Array.from({length:Math.floor(Math.sqrt(v))-1},(_,i)=>i+2).every((d)=>v%d!==0);return `${v} is *${prime?'prime ✅':'not prime ❌'}*`;}],
  ['gcdcalc','Greatest common divisor',(a)=>{const v=list(a,'.gcdcalc 12 18');return `GCD: *${v.reduce((x,y)=>gcd(x,y))}*`;}],
  ['lcmcalc','Least common multiple',(a)=>{const v=list(a,'.lcmcalc 4 6');return `LCM: *${v.reduce((x,y)=>x*y/gcd(x,y))}*`;}],
  ['fractioncalc','Simplify fraction (.fractioncalc num den)',(a)=>{const[n,d]=need(a,2,'.fractioncalc 6 8');if(!d)throw new Error('denominator cannot be 0');const g=gcd(n,d);return `${n}/${d} = *${n/g}/${d/g}* = ${fmt(n/d)}`;}],
  ['ratiocalc','Simplify ratio (.ratiocalc a b)',(a)=>{const[x,y]=need(a,2,'.ratiocalc 10 15');const g=gcd(x,y);return `${x}:${y} = *${x/g}:${y/g}*`;}],
  ['proportioncalc','Proportion (.proportioncalc a b c = d)',(a)=>{const[x,y,z]=need(a,3,'.proportioncalc 2 4 3');if(!x)throw new Error('first value cannot be 0');return `${x}:${y} = ${z}:*${fmt(y*z/x)}*`;}],
  ['areacircle','Area of circle (radius)',(a)=>{const[r]=need(a,1,'.areacircle 7');return `Area: *${fmt(Math.PI*r*r)}*`;}],
  ['arearectangle','Area of rectangle (.arearectangle l w)',(a)=>{const[l,w]=need(a,2,'.arearectangle 10 5');return `Area: *${fmt(l*w)}*`;}],
  ['areatriangle','Area of triangle (.areatriangle base height)',(a)=>{const[b,h]=need(a,2,'.areatriangle 10 6');return `Area: *${fmt(b*h/2)}*`;}],
  ['volumecube','Volume of cube (side)',(a)=>{const[s]=need(a,1,'.volumecube 4');return `Volume: *${fmt(s**3)}*`;}],
  ['volumesphere','Volume of sphere (radius)',(a)=>{const[r]=need(a,1,'.volumesphere 7');return `Volume: *${fmt(4/3*Math.PI*r**3)}*`;}],
  ['volumecylinder','Volume of cylinder (.volumecylinder r h)',(a)=>{const[r,h]=need(a,2,'.volumecylinder 7 10');return `Volume: *${fmt(Math.PI*r*r*h)}*`;}],
  ['perimeterrect','Perimeter rectangle (.perimeterrect l w)',(a)=>{const[l,w]=need(a,2,'.perimeterrect 10 5');return `Perimeter: *${fmt(2*(l+w))}*`;}],
  ['circumcircle','Circumference (radius)',(a)=>{const[r]=need(a,1,'.circumcircle 7');return `Circumference: *${fmt(2*Math.PI*r)}*`;}],
  ['pythagoras','Hypotenuse (.pythagoras a b)',(a)=>{const[x,y]=need(a,2,'.pythagoras 3 4');return `Hypotenuse: *${fmt(Math.hypot(x,y))}*`;}],
  ['distancecalc','Distance (.distancecalc speed time)',(a)=>{const[s,t]=need(a,2,'.distancecalc 60 2.5');return `Distance: *${fmt(s*t)}* (same units)`;}],
  ['speedcalc','Speed (.speedcalc distance time)',(a)=>{const[d,t]=need(a,2,'.speedcalc 150 2.5');if(!t)throw new Error('time cannot be 0');return `Speed: *${fmt(d/t)}* per time unit`;}],
  ['timecalc','Time (.timecalc distance speed)',(a)=>{const[d,s]=need(a,2,'.timecalc 150 60');if(!s)throw new Error('speed cannot be 0');return `Time: *${fmt(d/s)}* time units`;}],
  ['fuelcalc','Fuel cost (.fuelcalc km kmPerLitre pricePerLitre)',(a)=>{const[km,kpl,price]=need(a,3,'.fuelcalc 300 15 180');const litres=km/kpl;return `Fuel: ${fmt(litres)} litres\nCost: *${fmt(litres*price)}*`;}],
  ['electricitycalc','Electricity cost (.electricitycalc watts hours pricePerKwh)',(a)=>{const[w,h,p]=need(a,3,'.electricitycalc 1000 5 30');const kwh=w*h/1000;return `Usage: ${fmt(kwh)} kWh\nCost: *${fmt(kwh*p)}*`;}],
  ['salarycalc','Net salary (.salarycalc gross deductions%)',(a)=>{const[g,d]=need(a,2,'.salarycalc 100000 30');return `Deductions: ${fmt(g*d/100)}\nNet: *${fmt(g*(1-d/100))}*`;}],
  ['overtimecalc','Overtime pay (.overtimecalc hours rate multiplier)',(a)=>{const[h,r,m=1.5]=need(a,2,'.overtimecalc 10 500 1.5');return `Overtime pay: *${fmt(h*r*m)}*`;}],
  ['ageyears','Age from birth year',(a)=>{const[y]=need(a,1,'.ageyears 2000');const age=new Date().getFullYear()-y;if(age<0||age>150)throw new Error('invalid birth year');return `Age: about *${age} years* (depends on birthday)`;}],
  ['dateadd','Add days to date (.dateadd YYYY-MM-DD days)',(a,args)=>{const d=new Date(args[0]);const days=Number(args[1]);if(Number.isNaN(d.getTime())||!Number.isFinite(days))throw new Error('usage: .dateadd 2026-01-01 30');d.setDate(d.getDate()+days);return `New date: *${d.toISOString().slice(0,10)}*`;}],
  ['datediff','Days between dates (.datediff date1 date2)',(a,args)=>{const d1=new Date(args[0]),d2=new Date(args[1]);if(Number.isNaN(d1.getTime())||Number.isNaN(d2.getTime()))throw new Error('usage: .datediff 2026-01-01 2026-02-01');return `Difference: *${Math.abs(Math.round((d2-d1)/86400000))} days*`;}],
  ['countdowncalc','Days until date (.countdowncalc YYYY-MM-DD)',(a,args)=>{const d=new Date(args[0]);if(Number.isNaN(d.getTime()))throw new Error('usage: .countdowncalc 2026-12-25');const days=Math.ceil((d-Date.now())/86400000);return days>=0?`*${days} days* to go`:`That date was ${-days} days ago`;}],
  ['gradeperc','Grade percent (.gradeperc scored total)',(a)=>{const[s,t]=need(a,2,'.gradeperc 45 50');if(!t)throw new Error('total cannot be 0');const p=s/t*100;return `Score: *${fmt(p)}%* (${p>=80?'A':p>=70?'B':p>=60?'C':p>=50?'D':'E'})`;}],
  ['cgpa','CGPA from grade points list',(a)=>{const v=list(a,'.cgpa 4 3.7 3.3');return `CGPA: *${fmt(v.reduce((x,y)=>x+y,0)/v.length)}*`;}],
];

export default defs.map(([name, description, fn]) => ({
  name, category: 'Calculators', permission: 'user', description,
  async execute({ args, reply }) {
    try { await reply(`🧮 ${fn(args, args)}`); }
    catch (e) { await reply(`❌ ${name}: ${e.message}`); }
  },
}));
