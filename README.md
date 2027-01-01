<div align="center">

<img src="assets/malonex-logo.png" alt="ADEZ XMD" width="100%" />

# ADEZ XMD

**ADEZ XMD — Fast, powerful WhatsApp bot.**

By **Arnold Adez** · Adez Tech Nexus · +254111783552

<a href="https://www.adezxmd.nx.kg/">
  <img src="https://img.shields.io/badge/PAIRING%20SITE-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="Pairing Site" height="48" />
</a>
<a href="https://heroku.com/deploy?template=https://github.com/adeztech2/ADEZ-XMD">
  <img src="https://img.shields.io/badge/DEPLOY%20ON%20HEROKU-6762A6?style=for-the-badge&logo=heroku&logoColor=white" alt="Deploy on Heroku" height="48" />
</a>

**Deploy repo:** https://github.com/adeztech2/ADEZ-XMD
**Official pair site:** https://www.adezxmd.nx.kg
**Official channel:** https://whatsapp.com/channel/0029VbEd5oaFcowAOEmPku1R

</div>

---

## ⚠️ Warning first

This bot uses an unofficial WhatsApp connection (Baileys). **Test on a spare number first** — your number can be restricted or banned. Never share your `SESSION_ID` with anyone.

## Step 1: Fork and star

1. Open https://github.com/adeztech2/ADEZ-XMD
2. Tap **Star** ⭐, then **Fork** to copy the deploy repo to your own GitHub account.
3. Deploy from your fork, so updates and your settings stay under your control.

## Step 2: Get your SESSION_ID

1. Open the only official pairing site: https://www.adezxmd.nx.kg
2. Open the **Pairing Code** tab and enter your WhatsApp number with country code, no `+` (e.g. `2547XXXXXXXX`).
3. Tap **Get Pairing Code**. On WhatsApp go to **Settings → Linked devices → Link a device → Link with phone number instead** and enter the code.
4. Your `SESSION_ID` is sent to your own WhatsApp. Copy it — you will paste it into your host's environment variables. Never share it.

## Step 3: Deploy

### Option A: Heroku

1. Click **Deploy on Heroku** above (it uses https://github.com/adeztech2/ADEZ-XMD), or deploy your fork from the Heroku dashboard.
2. Fill in `SESSION_ID` (from Step 2) and `OWNER_NUMBER` (your number with country code, e.g. `2547XXXXXXXX`).
3. Click **Deploy App**, then under **Resources** turn on the **web** dyno.
4. Send `.menu` on WhatsApp to test.

### Option B: Render

1. Go to [render.com](https://render.com) → **New → Web Service** → connect your fork of `adeztech2/ADEZ-XMD`.
2. Runtime: **Node**, build command `npm install`, start command `npm start` (the included `render.yaml` sets this up for you).
3. Add environment variables `SESSION_ID` and `OWNER_NUMBER` (see table below).
4. Click **Deploy**. When the logs show the bot connected, send `.menu` on WhatsApp.

### Option C: Railway

1. Go to [railway.app](https://railway.app) → **New Project → Deploy from GitHub repo** → select your fork of `adeztech2/ADEZ-XMD`.
2. Add variables `SESSION_ID` and `OWNER_NUMBER`. The included `railway.json` sets the start command.
3. Deploy, then send `.menu` on WhatsApp to test.

### Option D: Docker

```bash
git clone https://github.com/adeztech2/ADEZ-XMD.git
cd baylies
docker build -t adez-xmd .
docker run -d --name adez-xmd \
  -e SESSION_ID="your-session-id" \
  -e OWNER_NUMBER="2547XXXXXXXX" \
  -p 3000:3000 adez-xmd
```

### Option E: Local / VPS

Requires **Node.js 22**.

```bash
git clone https://github.com/adeztech2/ADEZ-XMD.git
cd baylies
npm install
cp .env.example .env   # then edit .env and paste your SESSION_ID
npm start
```

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `SESSION_ID` | ✅ | Session ID from https://www.adezxmd.nx.kg (sent to your own WhatsApp). `SESSION` is also accepted. |
| `OWNER_NUMBER` | ✅ | Owner number(s) with country code, comma-separated, e.g. `254111783552` |
| `PREFIX` | ❌ | Command prefix (default: `.`) |
| `MODE` | ❌ | `public` or `private` (default: `private`) |
| `BOT_NAME` | ❌ | Bot name (default: `ADEZ XMD`) |
| `OWNER_NAME` | ❌ | Owner display name (default: `Arnold Adez`) |
| `BRAND` | ❌ | Brand name (default: `Adez Tech Nexus`) |
| `WEBSITE_URL` | ❌ | Pair/website link shown by the bot (default: `https://www.adezxmd.nx.kg/`) |
| `KEEP_ALIVE_INTERVAL_MINUTES` | ❌ | Self-ping interval for free hosts (default: `10`) |
| `ADEZGAINS_API_KEY` | ❌ | Only for the owner `.boost` SMM command — copy your key from ADEZGAINS → API |

## Updating

- Send `.update` on WhatsApp to check for a newer version from https://github.com/adeztech2/ADEZ-XMD, then redeploy on your host.
- On Render/Railway/Heroku, sync your fork with `adeztech2/ADEZ-XMD` and redeploy.

## Support

- Official channel: https://whatsapp.com/channel/0029VbEd5oaFcowAOEmPku1R
- Developer: **Arnold Adez** — +254111783552
- Pair site: https://www.adezxmd.nx.kg

> ADEZ XMD — Fast, powerful WhatsApp bot. Use at your own risk; test on a spare number first.
