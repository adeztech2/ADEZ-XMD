import { nyx } from '../../lib/nyx.js';
export default { name:'nyximagine', aliases:['nyximg'], description:'AI image via Nyx APIs',
 run: async ({client,m,text,prefix})=>{
  if(!text) return client.sendMessage(m.chat,{text:`❌ Usage: ${prefix}nyximagine a cat in Nairobi`},{quoted:m});
  try{ const d=await nyx('/api/ai/image',{prompt:text});
   await client.sendMessage(m.chat,{image:{url:d.image_url},caption:`🖼️ ${text}\nADEZ XMD`},{quoted:m});
  }catch(e){ await client.sendMessage(m.chat,{text:`❌ ${e.message}`},{quoted:m}); } } };
