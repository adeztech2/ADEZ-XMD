import { legacyCard } from '../../lib/brand.js';

const Ownermiddleware = async (context, next) => {
    const { m, Owner } = context;

    if (!Owner) {
        return m.reply(legacyCard('ACCESS DENIED', 'This command is restricted to the bot owner.'));
    }

    await next();
};

export default Ownermiddleware;
