import { nyx } from '../../lib/nyx.js';
export default { name:'nyxweather', aliases:[], description:'Weather via Nyx APIs',
 run: async ({client,m,text,prefix})=>{
  if(!text) return client.sendMessage(m.chat,{text:`❌ Usage: ${prefix}nyxweather Nairobi`},{quoted:m});
  try{ const d=await nyx('/api/weather',{city:text}); const w=d.weather||{};
   await client.sendMessage(m.chat,{text:`🌦️ *${d.location?.city}, ${d.location?.country}*\n🌡️ ${w.temp_c}°C (feels ${w.feels_like_c}°C)\n💧 Humidity ${w.humidity}%\n💨 Wind ${w.wind_speed_kmph} km/h ${w.wind_dir}\n☀️ UV ${w.uv_index}`},{quoted:m});
  }catch(e){ await client.sendMessage(m.chat,{text:`❌ ${e.message}`},{quoted:m}); } } };
