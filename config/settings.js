const session = process.env.SESSION || process.env.SESSION_ID || '';
const mycode = process.env.CODE || "254";
const botname = process.env.BOTNAME || 'ADEZ XMD';
const herokuAppName = process.env.HEROKU_APP_NAME || '';

function getHerokuApiKey() {
    return process.env.HEROKU_API_KEY || '';
}

export { session, mycode, botname, herokuAppName, getHerokuApiKey };
