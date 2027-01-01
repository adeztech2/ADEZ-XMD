import { legacyCard } from '../../lib/brand.js';

export default async (context, next) => {
    const { m, isBotAdmin } = context;

    if (!m.isGroup) {
        return m.reply(legacyCard('GROUP ONLY', 'This command only works in groups!\nUse it in a group chat.'));
    }

    if (!isBotAdmin) {
        return m.reply(legacyCard('ADMIN REQUIRED', 'I need admin rights to get the group link!\nMake me admin first.'));
    }

    await next();
};
