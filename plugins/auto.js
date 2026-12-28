import { settings } from '../lib/settings.js';
const LABELS = {
  autoview: 'Auto view', autoreact: 'Auto react', autoread: 'Auto read',
  autotyping: 'Auto typing', autorecording: 'Auto recording',
  alwaysonline: 'Always online', anticall: 'Anti call', chatbot: 'Chatbot',
};
export default Object.entries(LABELS).map(([name, label]) => ({
  name, category: 'Auto', permission: 'sudo', description: `${label} on/off`,
  async execute({ args, reply }) {
    const arg = (args[0] || '').toLowerCase();
    try {
      if (arg === 'on' || arg === 'off') await settings.set(name, arg === 'on');
      else if (arg) return reply(`❌ Usage: .${name} on/off`);
      await reply(`✅ ${label}: ${settings.get(name, false) ? 'ON' : 'OFF'}`);
    } catch (e) { await reply(`❌ ${label} failed: ${e.message}`); }
  },
}));
