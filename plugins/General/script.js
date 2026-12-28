import { generateWAMessageFromContent, proto } from '@whiskeysockets/baileys';

import { legacyCard } from '../../lib/brand.js';

const REPO_URL = 'https://github.com/adeztech2/atd-xmd-v3';
const PAIRING_URL = 'https://www.adezxmd.nx.kg/';
const API_URL = 'https://api.github.com/repos/adeztech2/atd-xmd-v3';
const CACHE_TTL = 10 * 60 * 1000;

let repoCache = null; // { at: number, data: { stars, forks, createdAt, updatedAt, owner, htmlUrl } }

async function fetchRepoData() {
  if (repoCache && Date.now() - repoCache.at < CACHE_TTL) return repoCache.data;
  const headers = {
    'User-Agent': 'ADEZ-XMD-Bot',
    'Accept': 'application/vnd.github+json'
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const response = await fetch(API_URL, { headers, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`GitHub API responded ${response.status}`);
  const repoData = await response.json();
  const data = {
    stars: repoData.stargazers_count,
    forks: repoData.forks_count,
    createdAt: repoData.created_at,
    updatedAt: repoData.updated_at,
    owner: repoData.owner?.login,
    htmlUrl: repoData.html_url || REPO_URL
  };
  repoCache = { at: Date.now(), data };
  return data;
}

function buildCard(repoInfo) {
  const lines = [
    legacyCard(`Repository`, ``),
    '🔗 GitHub:',
    `${REPO_URL}`,
    '',
    '🌐 Official Pairing Site:',
    `${PAIRING_URL}`
  ];
  if (repoInfo) {
    lines.push(
      '',
      `⭐ Stars : ${repoInfo.stars}`,
      `🍴 Forks : ${repoInfo.forks}`,
      `📅 Created : ${new Date(repoInfo.createdAt).toLocaleDateString('en-GB')}`,
      `🔄 Last Update : ${new Date(repoInfo.updatedAt).toLocaleDateString('en-GB')}`,
      `👤 Owner : ${repoInfo.owner}`
    );
  }
  lines.push('', `> ${FOOTER}`);
  return lines.join('\n');
}

export default {
  name: 'script',
  aliases: ['repo', 'source', 'git', 'gh', 'src', 'code', 'sourcecode'],
  description: 'Show GitHub repository info for ADEZ XMD',
  run: async (context) => {
    const { client, m, botname, pict } = context;
    client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});

    let repoInfo = null;
    try {
      repoInfo = await fetchRepoData();
    } catch {
      repoInfo = repoCache ? repoCache.data : null;
    }

    const cardText = buildCard(repoInfo);
    client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});

    const externalAdReply = {
      title: `${botname}`,
      body: 'Smart • Fast • Reliable',
      mediaType: 1,
      mediaUrl: '',
      showAdAttribution: false,
      renderLargerThumbnail: true,
      sourceUrl: REPO_URL
    };
    if (pict?.length) externalAdReply.thumbnail = pict;

    try {
      const msg = generateWAMessageFromContent(m.chat, proto.Message.fromObject({
        interactiveMessage: {
          body: { text: cardText },
          footer: { text: FOOTER },
          header: { hasMediaAttachment: false },
          contextInfo: { externalAdReply },
          nativeFlowMessage: {
            messageVersion: 1,
            buttons: [
              {
                name: 'cta_url',
                buttonParamsJson: JSON.stringify({
                  display_text: 'GitHub Repo',
                  url: REPO_URL,
                  merchant_url: REPO_URL
                })
              },
              {
                name: 'cta_url',
                buttonParamsJson: JSON.stringify({
                  display_text: 'Official Pairing Site',
                  url: PAIRING_URL,
                  merchant_url: PAIRING_URL
                })
              }
            ]
          }
        }
      }), { userJid: client.user.id });
      if (!msg?.key?.id) throw new Error('interactive message failed');
      await client.relayMessage(m.chat, msg.message, { messageId: msg.key.id });
    } catch {
      if (pict?.length) {
        await client.sendMessage(m.chat, { image: pict, caption: cardText }).catch(() => {});
      } else {
        await client.sendMessage(m.chat, { text: cardText, contextInfo: { externalAdReply } }).catch(() => {});
      }
    }
  }
};
