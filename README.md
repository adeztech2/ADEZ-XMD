<div align="center">

<img src="assets/malonex-logo.png" alt="ADEZ XMD" width="100%" />

<br/><br/>

<img src="https://readme-typing-svg.herokuapp.com?font=Orbitron&weight=800&size=28&pause=1000&color=00E5FF&center=true&vCenter=true&width=600&lines=ADEZ XMD;POWERFUL+WHATSAPP+BOT" alt="ADEZ XMD" />

<br/>

<img src="https://readme-typing-svg.herokuapp.com?font=Fira+Code&weight=600&size=16&pause=1500&color=FFFFFF&center=true&vCenter=true&width=600&lines=Your+WhatsApp+Assistant;Built+for+Speed" alt="Your WhatsApp Assistant" />

<br/><br/>

<p><b>ADEZ XMD — Fast, powerful WhatsApp bot.</b></p>

<a href="https://heroku.com/deploy?template=https://github.com/adeztech2/baileys">
  <img src="https://img.shields.io/badge/DEPLOY%20ON%20HEROKU-6762A6?style=for-the-badge&logo=heroku&logoColor=white" alt="Deploy on Heroku" height="48" />
</a>

<br/><br/>

<a href="https://www.adezxmd.nx.kg/">
  <img src="https://img.shields.io/badge/PAIRING%20SITE-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="Pairing Site" height="48" />
</a>

</div

---

## 🚀 How to Deploy ADEZ XMD

### Step 1: Get your SESSION ID
1. Open a pairing site: https://adez-pair.vercel.app, https://www.adezxmd.nx.kg or https://pair.stanyxpro.com
2. Enter your WhatsApp number with country code (e.g. `2547XXXXXXXX`)
3. Tap **Get Pairing Code**, then on WhatsApp go to **Settings → Linked Devices → Link a Device → Link with phone number** and enter the code
4. The bot sends your `SESSION_ID` to your own WhatsApp — copy it. Never share it with anyone.

### Step 2A: Deploy on Render (Docker)
1. Go to [render.com](https://render.com) → **New → Web Service** → connect this repo `adeztech2/baileys`
2. Runtime: **Docker** (the included `Dockerfile` uses Node 22)
3. Add Environment Variables:
   - `SESSION` = your SESSION_ID from Step 1
   - `DEVICE` = `default`
   - `BOTNAME` = `ADEZ XMD` (optional)
4. Click **Deploy**. When logs show the bot connected, send `.menu` on WhatsApp.

### Step 2B: Deploy on Heroku
1. Click the **Deploy on Heroku** button at the top of this README
2. Fill in `SESSION` (your SESSION_ID) and `DEVICE=default`
3. Click **Deploy App**, then turn on the **web** dyno under Resources
4. Send `.menu` on WhatsApp to test

### Step 2C: Deploy on Railway
1. Go to [railway.app](https://railway.app) → **New Project → Deploy from GitHub repo** → select this repo
2. Add variables: `SESSION` = your SESSION_ID, `DEVICE` = `default`
3. Railway builds from the `Dockerfile` automatically. Send `.menu` to test.

### Environment Variables
| Variable | Required | Description |
|---|---|---|
| `SESSION` | ✅ | Session ID from the pairing site |
| `DEVICE` | ✅ | `default`, `android`, or `ios` |
| `BOTNAME` | ❌ | Bot name (default: ADEZ XMD) |
| `CODE` | ❌ | Country code (default: 254) |

### ⚠️ Warning
This bot uses an unofficial WhatsApp connection (Baileys). Test on a spare number first — your number can be restricted or banned. Never share your SESSION ID.
