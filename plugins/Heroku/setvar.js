import axios from 'axios';
import { herokuAppName, getHerokuApiKey } from '../../config/settings.js';
import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    await ownerMiddleware(context, async () => {
        const herokuApiKey = getHerokuApiKey();
        const { client, m, text, Owner, prefix } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

        if (!herokuAppName || !herokuApiKey) {
            await sendInteractive(client, m, legacyCard(`SETVAR`, `Heroku app name or API key not set.
Set HEROKU_APP_NAME and HEROKU_API_KEY first.`));
            return;
        }

        if (!text) {
            await sendInteractive(client, m, `${legacyCard(`SETVAR`, `Provide a variable and value.
Format: ${prefix}setvar VAR_NAME=VALUE
Example: ${prefix}setvar MYCODE=254`)}`);
            return;
        }

        async function setHerokuConfigVar(varName, value) {
            try {
                const response = await axios.patch(
                    `https://api.heroku.com/apps/${herokuAppName}/config-vars`,
                    {
                        [varName]: value
                    },
                    {
                        headers: {
                            Authorization: `Bearer ${herokuApiKey}`,
                            Accept: "application/vnd.heroku+json; version=3" } }
                );

                if (response.status === 200) {
                    await sendInteractive(client, m, `${legacyCard(`SETVAR`, `${varName} updated to "${value}"
Wait 2min for bot to restart, be patient.`)}`);
                } else {
                    await sendInteractive(client, m, "Failed to update the config variable. Try again.");
                }
            } catch (error) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                const errorMessage = error.response?.data || error.message;
                await sendInteractive(client, m, `${legacyCard(`HEROKU ERROR`, `Failed to set config var.
${errorMessage}`)}`);
                console.error("Error updating config var:", errorMessage);
            }
        }

        const parts = text.split("=");
        if (parts.length !== 2) {
            await sendInteractive(client, m, `${legacyCard(`SETVAR`, `Invalid format.
Use: ${prefix}setvar VAR_NAME=VALUE
Example: ${prefix}setvar MYCODE=254`)}`);
            return;
        }

        const varName = parts[0].trim();
        const value = parts[1].trim();

        await setHerokuConfigVar(varName, value);
    });
};
