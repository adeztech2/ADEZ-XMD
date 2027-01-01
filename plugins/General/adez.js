import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
const exec = promisify(execFile);

// .adez <prompt> — create any video: AI image scene + animation + voice
async function fetchBuf(url, timeout = 120000) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(timeout) });
  if (!res.ok) throw new Error(`request failed ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function makeVideo(prompt) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'adez-'));
  try {
    const seed = Math.floor(Math.random() * 999999);
    const imgUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt + ', cinematic, ultra detailed')}?width=1280&height=720&seed=${seed}&nologo=true`;
    const img = path.join(dir, 'scene.jpg');
    fs.writeFileSync(img, await fetchBuf(imgUrl));
    // Voice narration of the prompt (chunked free TTS)
    const narration = prompt.length > 20 ? prompt : `This is a video about ${prompt}. Created by A D E Z X M D.`;
    const chunks = narration.match(/.{1,180}(?:\s|$)/g) || [narration];
    const parts = [];
    for (let i = 0; i < chunks.length; i++) {
      const f = path.join(dir, `tts${i}.mp3`);
      fs.writeFileSync(f, await fetchBuf(
        `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=${encodeURIComponent(chunks[i].trim())}`, 30000));
      parts.push(f);
    }
    fs.writeFileSync(path.join(dir, 'audio.txt'), parts.map(f => `file '${f}'`).join('\n'));
    await exec('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'audio.txt'), '-c', 'copy', path.join(dir, 'voice.mp3')]);
    const { stdout } = await exec('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(dir, 'voice.mp3')]);
    const dur = Math.min(Math.max(parseFloat(stdout) + 0.5, 5), 60);
    const frames = Math.round(dur * 30);
    const out = path.join(dir, 'adez.mp4');
    // Animated zoom/pan over the AI scene + title text
    const titleFile = path.join(dir, 'title.txt');
    fs.writeFileSync(titleFile, prompt.slice(0, 60));
    await exec('ffmpeg', ['-y', '-v', 'error', '-loop', '1', '-i', img, '-i', path.join(dir, 'voice.mp3'),
      '-vf', `scale=1280:720,zoompan=z='min(zoom+0.0012,1.25)':d=${frames}:s=1280x720:fps=30,drawtext=textfile='${titleFile}':fontcolor=white:fontsize=36:borderw=2:x=(w-text_w)/2:y=h-70`,
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-t', String(dur), out],
      { timeout: 240000 });
    return fs.readFileSync(out);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

export default {
  name: 'vd',
  aliases: ['adez', 'aivideo', 'makevideo'],
  description: 'Create any video from a prompt: .adez <prompt>',
  run: async (context) => {
    const { client, m, text, prefix } = context;
    const prompt = String(text || '').trim() ||
      'Muse the friendly AI robot talking with Arnold Adez, futuristic neon tech office, both smiling and chatting';
    await client.sendMessage(m.chat, { text: `🎬 Creating video: *${prompt}*\nWait 1-2 minutes...` }, { quoted: m });
    try {
      const video = await makeVideo(prompt);
      await client.sendMessage(m.chat, {
        video,
        caption: `🎬 *${prompt}*`,
        mimetype: 'video/mp4'
      }, { quoted: m });
    } catch (e) {
      await client.sendMessage(m.chat, {
        text: `❌ Video failed: ${e.message}\nTry again: ${prefix}adez a cat dancing in Nairobi`
      }, { quoted: m });
    }
  }
};
