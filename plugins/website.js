import { config } from '../config.js';
export default {
  name: 'website', aliases: ['channel', 'site'], category: 'Main',
  description: 'Website / channel link', permission: 'user',
  async execute({ reply }) {
    await reply(`🌐 ${config.brand}\n${config.websiteUrl}`);
  },
};
