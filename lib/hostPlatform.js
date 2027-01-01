import { getCachedSettings } from './settingsCache.js';
import { updateSetting } from '../database/config.js';

export async function isToxicHosting() {
    const settings = await getCachedSettings();
    if (settings?.hostplatform === 'toxichosting') return true;

    const marker = (process.env.TOXICHOSTING || '').toLowerCase().trim();
    const detected = marker === '1' || marker === 'true';

    if (detected) {
        try { await updateSetting('hostplatform', 'toxichosting'); } catch {}
        return true;
    }

    return false;
}

export async function detectHostingPlatform(fallbackLabel) {
    const hosted = await isToxicHosting();
    return hosted ? 'ADEZ-XMD-Hosting 🟣' : fallbackLabel;
}
