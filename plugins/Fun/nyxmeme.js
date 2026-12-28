import { nyx } from '../../lib/nyx.js';
export default { name:'nyxmeme', aliases:[], description:'Meme via Nyx APIs',
 run: async ({client,m})=>{
  try{ const d=await nyx('/api/meme');
   await client.sendMessage(m.chat,{image:{url:d.image_url},caption:`🐸 ${d.title}`},{quoted:m});
  }catch(e){ await client.sendMessage(m.chat,{text:`❌ ${e.message}`},{quoted:m}); } } };
