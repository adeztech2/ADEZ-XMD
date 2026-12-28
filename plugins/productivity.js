import { settings } from '../lib/settings.js';
const cmd = (name, description, execute) => ({
  name, category: 'Productivity', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
const key = (ctx, kind) => `prod:${kind}:${ctx.sender.split('@')[0]}`;
const getList = (ctx, kind) => settings.get(key(ctx, kind), []) || [];
const timers = new Map();

export default [
  cmd('todo', 'Add/list todos (.todo add text)', async (ctx) => {
    const list = getList(ctx, 'todos');
    if (ctx.args[0] === 'add' && ctx.args.length > 1) {
      list.push({ text: ctx.args.slice(1).join(' '), done: false });
      await settings.set(key(ctx, 'todos'), list);
      return ctx.reply(`✅ Todo added (${list.length} total)`);
    }
    if (!list.length) return ctx.reply('📋 No todos. Use .todo add [task]');
    await ctx.reply(`📋 *Todos*\n${list.map((t, i) => `${i + 1}. ${t.done ? '✅' : '⬜'} ${t.text}`).join('\n')}`);
  }),
  cmd('donetodo', 'Mark todo done (.donetodo 1)', async (ctx) => {
    const list = getList(ctx, 'todos');
    const i = Number(ctx.args[0]) - 1;
    if (!list[i]) return ctx.reply('❌ Usage: .donetodo [number]');
    list[i].done = true;
    await settings.set(key(ctx, 'todos'), list);
    await ctx.reply(`✅ Done: ${list[i].text}`);
  }),
  cmd('deltodo', 'Delete todo (.deltodo 1)', async (ctx) => {
    const list = getList(ctx, 'todos');
    const i = Number(ctx.args[0]) - 1;
    if (!list[i]) return ctx.reply('❌ Usage: .deltodo [number]');
    const [removed] = list.splice(i, 1);
    await settings.set(key(ctx, 'todos'), list);
    await ctx.reply(`🗑️ Deleted: ${removed.text}`);
  }),
  cmd('listnotes', 'List your notes', async (ctx) => {
    const notes = settings.get(`notes:${ctx.sender.split('@')[0]}`, []) || [];
    if (!notes.length) return ctx.reply('📝 No notes. Use .note add [text]');
    await ctx.reply(`📝 *Notes*\n${notes.map((n, i) => `${i + 1}. ${n}`).join('\n')}`);
  }),
  cmd('delnote', 'Delete note (.delnote 1)', async (ctx) => {
    const notes = settings.get(`notes:${ctx.sender.split('@')[0]}`, []) || [];
    const i = Number(ctx.args[0]) - 1;
    if (!notes[i]) return ctx.reply('❌ Usage: .delnote [number]');
    const [removed] = notes.splice(i, 1);
    await settings.set(`notes:${ctx.sender.split('@')[0]}`, notes);
    await ctx.reply(`🗑️ Deleted note: ${removed}`);
  }),
  cmd('reminders', 'List reminders', async (ctx) => {
    const list = getList(ctx, 'reminders');
    if (!list.length) return ctx.reply('⏰ No reminders. Use .remind 10m [text]');
    await ctx.reply(`⏰ *Reminders*\n${list.map((r, i) => `${i + 1}. ${r}`).join('\n')}`);
  }),
  cmd('delreminder', 'Delete reminder (.delreminder 1)', async (ctx) => {
    const list = getList(ctx, 'reminders');
    const i = Number(ctx.args[0]) - 1;
    if (!list[i]) return ctx.reply('❌ Usage: .delreminder [number]');
    const [removed] = list.splice(i, 1);
    await settings.set(key(ctx, 'reminders'), list);
    await ctx.reply(`🗑️ Deleted reminder: ${removed}`);
  }),
  cmd('alarm', 'Alarm in minutes (.alarm 30 Wake up)', async (ctx) => {
    const minutes = Number(ctx.args[0]);
    const text = ctx.args.slice(1).join(' ') || 'Alarm!';
    if (!minutes || minutes <= 0 || minutes > 1440) return ctx.reply('❌ Usage: .alarm 30 Wake up');
    setTimeout(() => {
      ctx.sock.sendMessage(ctx.jid, { text: `⏰ *Alarm:* ${text}` }).catch(() => {});
    }, minutes * 60000).unref?.();
    await ctx.reply(`✅ Alarm set in ${minutes} minute(s): ${text}`);
  }),
  cmd('timer', 'Timer (.timer 60s or 5m)', async (ctx) => {
    const match = (ctx.args[0] || '').match(/^(\d+)(s|m|h)$/);
    if (!match) return ctx.reply('❌ Usage: .timer 60s');
    const ms = Number(match[1]) * { s: 1000, m: 60000, h: 3600000 }[match[2]];
    if (ms > 24 * 3600000) throw new Error('max timer 24h');
    setTimeout(() => {
      ctx.sock.sendMessage(ctx.jid, { text: `⏱️ Timer done (${ctx.args[0]})!` }).catch(() => {});
    }, ms).unref?.();
    await ctx.reply(`✅ Timer started: ${ctx.args[0]}`);
  }),
  cmd('stopwatch', 'Stopwatch start/stop', async (ctx) => {
    const id = ctx.sender;
    if (timers.has(id)) {
      const elapsed = ((Date.now() - timers.get(id)) / 1000).toFixed(1);
      timers.delete(id);
      return ctx.reply(`⏱️ Stopwatch stopped: *${elapsed}s*`);
    }
    timers.set(id, Date.now());
    await ctx.reply('⏱️ Stopwatch started. Send .stopwatch again to stop.');
  }),
  cmd('calendar', 'Month calendar (.calendar 2026 1)', async (ctx) => {
    const now = new Date();
    const year = Number(ctx.args[0]) || now.getFullYear();
    const month = (Number(ctx.args[1]) || now.getMonth() + 1) - 1;
    const first = new Date(year, month, 1);
    const days = new Date(year, month + 1, 0).getDate();
    const name = first.toLocaleString('en-GB', { month: 'long' });
    let out = `📅 *${name} ${year}*\nSu Mo Tu We Th Fr Sa\n`;
    let row = '   '.repeat(first.getDay());
    for (let d = 1; d <= days; d++) {
      row += String(d).padStart(2, ' ') + ' ';
      if ((first.getDay() + d) % 7 === 0) { out += row.trimEnd() + '\n'; row = ''; }
    }
    if (row.trim()) out += row.trimEnd();
    await ctx.reply(out);
  }),
  cmd('age', 'Age calculator (.age 2000-05-01)', async (ctx) => {
    const birth = new Date(ctx.args[0]);
    if (Number.isNaN(birth.getTime())) return ctx.reply('❌ Usage: .age 2000-05-01');
    const now = new Date();
    let years = now.getFullYear() - birth.getFullYear();
    const m = now.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) years--;
    const days = Math.floor((now - birth) / 86400000);
    await ctx.reply(`🎂 Age: *${years} years* (${days.toLocaleString()} days)`);
  }),
  cmd('daysuntil', 'Days until date (.daysuntil 2026-12-25)', async (ctx) => {
    const target = new Date(ctx.args[0]);
    if (Number.isNaN(target.getTime())) return ctx.reply('❌ Usage: .daysuntil 2026-12-25');
    const days = Math.ceil((target - new Date()) / 86400000);
    await ctx.reply(days >= 0
      ? `📅 *${days} day(s)* until ${ctx.args[0]}`
      : `📅 ${ctx.args[0]} was *${Math.abs(days)} day(s)* ago`);
  }),
  cmd('worldclock', 'World clock', async ({ reply }) => {
    const zones = ['Africa/Nairobi', 'Europe/London', 'America/New_York', 'Asia/Dubai', 'Asia/Tokyo', 'Australia/Sydney'];
    const lines = zones.map((tz) => `${tz}: ${new Date().toLocaleTimeString('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' })}`);
    await reply(`🌍 *World clock*\n${lines.join('\n')}`);
  }),
  cmd('habit', 'Habit tracker (.habit add gym / .habit gym)', async (ctx) => {
    const habits = settings.get(key(ctx, 'habits'), {}) || {};
    if (ctx.args[0] === 'add' && ctx.args[1]) {
      habits[ctx.args.slice(1).join(' ')] = habits[ctx.args.slice(1).join(' ')] || 0;
      await settings.set(key(ctx, 'habits'), habits);
      return ctx.reply(`✅ Habit added: ${ctx.args.slice(1).join(' ')}`);
    }
    if (ctx.query && habits[ctx.query] !== undefined) {
      habits[ctx.query]++;
      await settings.set(key(ctx, 'habits'), habits);
      return ctx.reply(`🔥 *${ctx.query}* streak count: ${habits[ctx.query]}`);
    }
    const entries = Object.entries(habits);
    await ctx.reply(entries.length
      ? `🔥 *Habits*\n${entries.map(([h, c]) => `${h}: ${c}`).join('\n')}\nUse .habit [name] to check in`
      : '🔥 No habits. Use .habit add gym');
  }),
  cmd('bookmark', 'Save bookmark (.bookmark link)', async (ctx) => {
    if (!ctx.query) return ctx.reply('❌ Usage: .bookmark https://example.com');
    const list = getList(ctx, 'bookmarks');
    list.push(ctx.query);
    await settings.set(key(ctx, 'bookmarks'), list.slice(-100));
    await ctx.reply(`🔖 Bookmark saved (${list.length} total)`);
  }),
  cmd('save', 'Save text/link (.save anything)', async (ctx) => {
    if (!ctx.query) return ctx.reply('❌ Usage: .save [text or link]');
    const list = getList(ctx, 'saved');
    list.push(ctx.query);
    await settings.set(key(ctx, 'saved'), list.slice(-100));
    await ctx.reply(`💾 Saved (${list.length} total). Use .getsaved`);
  }),
  cmd('getsaved', 'List saved items/bookmarks', async (ctx) => {
    const saved = getList(ctx, 'saved');
    const bookmarks = getList(ctx, 'bookmarks');
    const all = [...saved, ...bookmarks];
    if (!all.length) return ctx.reply('💾 Nothing saved yet. Use .save [text]');
    await ctx.reply(`💾 *Saved*\n${all.slice(-20).map((s, i) => `${i + 1}. ${s}`).join('\n')}`);
  }),
  cmd('journal', 'Journal entry (.journal today I...)', async (ctx) => {
    const list = getList(ctx, 'journal');
    if (!ctx.query) {
      if (!list.length) return ctx.reply('📓 No journal entries. Use .journal [text]');
      return ctx.reply(`📓 *Journal*\n${list.slice(-10).map((e) => `${e.date}: ${e.text}`).join('\n')}`);
    }
    list.push({ date: new Date().toISOString().slice(0, 10), text: ctx.query });
    await settings.set(key(ctx, 'journal'), list.slice(-200));
    await ctx.reply('✅ Journal entry saved');
  }),
  cmd('meeting', 'Meeting reminder (.meeting 30 Team call)', async (ctx) => {
    const minutes = Number(ctx.args[0]);
    const title = ctx.args.slice(1).join(' ') || 'Meeting';
    if (!minutes || minutes <= 0 || minutes > 10080) return ctx.reply('❌ Usage: .meeting 30 Team call');
    const when = new Date(Date.now() + minutes * 60000);
    setTimeout(() => {
      ctx.sock.sendMessage(ctx.jid, { text: `🤝 *Meeting now:* ${title}` }).catch(() => {});
    }, minutes * 60000).unref?.();
    await ctx.reply(`✅ Meeting "${title}" in ${minutes} min (${when.toLocaleTimeString('en-GB', { timeZone: 'Africa/Nairobi' })} EAT)`);
  }),
];
