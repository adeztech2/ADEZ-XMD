import { nyx } from '../../lib/nyx.js';
export default { name:'nyxjoke', aliases:[], description:'Joke via Nyx APIs',
 run: async ({client,m})=>{
  try{ const d=await nyx('/api/fun/joke');
   await client.sendMessage(m.chat,{text:`😂 ${d.setup}\n\n${d.punchline}`},{quoted:m});
  }catch(e){ await client.sendMessage(m.chat,{text:`❌ ${e.message}`},{quoted:m}); } } };
