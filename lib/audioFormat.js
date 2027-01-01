// lib/audioFormat.js — correct WhatsApp audio formats.
//
// WhatsApp voice notes (ptt:true) must be OGG/Opus with
// mimetype 'audio/ogg; codecs=opus'. Sending MP3/M4A as ptt with
// mimetype 'audio/mpeg' shows a broken/unplayable voice note.
// Regular audio files keep their real format (MP3 = 'audio/mpeg',
// ptt:false).
import fs from 'fs';
import { spawn } from 'child_process';
import { ensureFfmpeg } from './binaries.js';

export const VOICE_NOTE_MIMETYPE = 'audio/ogg; codecs=opus';
export const MP3_MIMETYPE = 'audio/mpeg';

const isOgg = (buf) => buf?.length > 4 && buf.subarray(0, 4).toString('ascii') === 'OggS';

async function runFfmpeg(args, input) {
    const bin = await ensureFfmpeg();
    return new Promise((resolve, reject) => {
        const p = spawn(bin, args);
        const out = [];
        let err = '';
        const timer = setTimeout(() => { p.kill('SIGKILL'); reject(new Error('ffmpeg timeout')); }, 60000);
        p.stdout.on('data', (d) => out.push(d));
        p.stderr.on('data', (d) => { err += d; });
        p.on('error', (e) => { clearTimeout(timer); reject(e); });
        p.on('close', (code) => {
            clearTimeout(timer);
            if (code !== 0) return reject(new Error(err.slice(-300) || `ffmpeg exited ${code}`));
            resolve(Buffer.concat(out));
        });
        p.stdin.on('error', () => {});
        p.stdin.end(input);
    });
}

// Any audio buffer -> { audio, mimetype, ptt } ready for sendMessage.
// Converts to OGG/Opus voice note; if ffmpeg is unavailable, falls back
// to the original MP3 as regular (non-ptt) audio so it still plays.
export async function voiceNoteMessage(input) {
    const buf = Buffer.isBuffer(input) ? input : fs.readFileSync(input);
    if (isOgg(buf)) return { audio: buf, mimetype: VOICE_NOTE_MIMETYPE, ptt: true };
    try {
        const opus = await runFfmpeg([
            '-v', 'error', '-i', 'pipe:0', '-vn', '-map_metadata', '-1',
            '-c:a', 'libopus', '-b:a', '32k', '-ar', '48000', '-ac', '1',
            '-f', 'ogg', 'pipe:1',
        ], buf);
        if (!opus.length || !isOgg(opus)) throw new Error('ffmpeg produced no ogg');
        return { audio: opus, mimetype: VOICE_NOTE_MIMETYPE, ptt: true };
    } catch {
        return { audio: buf, mimetype: MP3_MIMETYPE, ptt: false };
    }
}
