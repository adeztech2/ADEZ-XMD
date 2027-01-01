import { legacyCard } from '../lib/brand.js';

export function buildMsg(title, lines = []) {
    const body = lines.map(l => `${l}`).join('\n');
    return legacyCard(`${title}`, `${body}`);
}

export function buildLine(msg) {
    return `${msg}
━━━━━━━━━━
> ${footer}`;
}

export function buildError(title, err) {
    const msg = err instanceof Error ? err.message : String(err);
    return legacyCard(`${title} ERROR`, `${msg}`);
}

export function buildList(title, items = []) {
    const body = items.map((item, i) => `${i + 1}. ${item}`).join('\n');
    return legacyCard(`${title}`, `${body}`);
}

export function buildField(title, fields = {}) {
    const body = Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join('\n');
    return legacyCard(`${title}`, `${body}`);
}

export function buildUsage(cmd, usage, example) {
    return `${legacyCard(`${cmd.toUpperCase()}`, `Usage: ${usage}
Example: ${example}`)}> ${footer}`;
}
