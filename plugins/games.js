// Playable games with per-chat state; scores saved in settings.
import { settings } from '../lib/settings.js';

const cmd = (name, description, execute) => ({
  name, category: 'Games', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
const state = new Map(); // `${game}:${jid}:${sender}` -> game state
const key = (game, ctx) => `${game}:${ctx.jid}:${ctx.sender}`;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
async function addScore(ctx, points) {
  const scores = settings.get('gameScores', {}) || {};
  const id = ctx.sender.split('@')[0];
  scores[id] = (scores[id] || 0) + points;
  await settings.set('gameScores', scores);
}
const WORDS = ['planet', 'giraffe', 'computer', 'banana', 'library', 'mountain', 'elephant', 'keyboard', 'rainbow', 'football'];
const TRIVIA = [
  ['What is the capital of France?', 'paris'], ['How many days are in a leap year?', '366'],
  ['What is H2O commonly called?', 'water'], ['Which planet is the Red Planet?', 'mars'],
  ['How many continents are there?', '7'],
];
const FLAGS = [['🇰🇪', 'kenya'], ['🇳🇬', 'nigeria'], ['🇬🇭', 'ghana'], ['🇿🇦', 'south africa'], ['🇯🇵', 'japan'], ['🇧🇷', 'brazil'], ['🇫🇷', 'france'], ['🇮🇳', 'india']];
const CAPITALS = [['Kenya', 'nairobi'], ['Nigeria', 'abuja'], ['Ghana', 'accra'], ['Japan', 'tokyo'], ['France', 'paris'], ['Brazil', 'brasilia'], ['Egypt', 'cairo'], ['India', 'new delhi']];
const SENTENCES = ['the quick brown fox jumps over the lazy dog', 'practice makes perfect every single day', 'whatsapp bots are fun to build and use'];

function winner(board) {
  const lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  for (const [a, b, c] of lines) if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
  return board.every(Boolean) ? 'draw' : null;
}
const drawBoard = (b) => [0, 3, 6].map((r) => b.slice(r, r + 3).map((c, i) => c || String(r + i + 1)).join(' | ')).join('\n');

export default [
  cmd('tictactoe', 'Play vs bot (.tictactoe start, .tictactoe 5)', async (ctx) => {
    const k = key('ttt', ctx);
    if (!state.has(k) || ctx.args[0] === 'start') {
      state.set(k, Array(9).fill(''));
      return ctx.reply(`❌⭕ Tic-tac-toe! You are X. Pick 1-9:\n${drawBoard(state.get(k))}`);
    }
    const board = state.get(k);
    const pos = Number(ctx.args[0]) - 1;
    if (!(pos >= 0 && pos < 9) || board[pos]) return ctx.reply('❌ Pick an empty square 1-9');
    board[pos] = 'X';
    let result = winner(board);
    if (!result) {
      const empty = board.map((c, i) => (c ? null : i)).filter((i) => i !== null);
      board[pick(empty)] = 'O';
      result = winner(board);
    }
    if (result) {
      state.delete(k);
      if (result === 'X') await addScore(ctx, 10);
      return ctx.reply(`${drawBoard(board)}\n${result === 'draw' ? '🤝 Draw!' : result === 'X' ? '🎉 You win! +10' : '🤖 Bot wins!'}`);
    }
    await ctx.reply(`${drawBoard(board)}\nYour move (1-9):`);
  }),
  cmd('hangman', 'Hangman (.hangman start, .hangman a)', async (ctx) => {
    const k = key('hangman', ctx);
    if (!state.has(k) || ctx.args[0] === 'start') {
      state.set(k, { word: pick(WORDS), guessed: [], wrong: 0 });
      return ctx.reply(`🪢 Hangman! Word: ${'_ '.repeat(state.get(k).word.length)}\nGuess a letter: .hangman a`);
    }
    const game = state.get(k);
    const letter = (ctx.args[0] || '').toLowerCase();
    if (!/^[a-z]$/.test(letter)) return ctx.reply('❌ Guess one letter: .hangman a');
    if (!game.guessed.includes(letter)) {
      game.guessed.push(letter);
      if (!game.word.includes(letter)) game.wrong++;
    }
    const shown = [...game.word].map((c) => (game.guessed.includes(c) ? c : '_')).join(' ');
    if (!shown.includes('_')) { state.delete(k); await addScore(ctx, 15); return ctx.reply(`🎉 You got it: *${game.word}* +15`); }
    if (game.wrong >= 6) { state.delete(k); return ctx.reply(`💀 Out of tries! Word was *${game.word}*`); }
    await ctx.reply(`🪢 ${shown}\nWrong: ${game.wrong}/6 | Guessed: ${game.guessed.join(', ')}`);
  }),
  cmd('wordle', 'Wordle (.wordle start, .wordle planet)', async (ctx) => {
    const k = key('wordle', ctx);
    const words = WORDS.filter((w) => w.length === 6);
    if (!state.has(k) || ctx.args[0] === 'start') {
      state.set(k, { word: pick(words), tries: 0 });
      return ctx.reply('🟩 Wordle! Guess the 6-letter word: .wordle planet (6 tries)');
    }
    const game = state.get(k);
    const guess = (ctx.args[0] || '').toLowerCase();
    if (!/^[a-z]{6}$/.test(guess)) return ctx.reply('❌ Guess a 6-letter word');
    game.tries++;
    const marks = [...guess].map((c, i) => (c === game.word[i] ? '🟩' : game.word.includes(c) ? '🟨' : '⬛')).join('');
    if (guess === game.word) { state.delete(k); await addScore(ctx, 20); return ctx.reply(`${marks}\n🎉 Correct in ${game.tries} tries! +20`); }
    if (game.tries >= 6) { state.delete(k); return ctx.reply(`${marks}\n💀 Word was *${game.word}*`); }
    await ctx.reply(`${marks} ${guess}\nTry ${game.tries}/6`);
  }),
  cmd('trivia', 'Trivia question (.trivia, .trivia paris)', async (ctx) => {
    const k = key('trivia', ctx);
    if (!state.has(k) || !ctx.query) {
      const [q, a] = pick(TRIVIA);
      state.set(k, a);
      return ctx.reply(`❓ ${q}\nAnswer: .trivia [answer]`);
    }
    const correct = ctx.query.trim().toLowerCase() === state.get(k);
    state.delete(k);
    if (correct) await addScore(ctx, 10);
    await ctx.reply(correct ? '✅ Correct! +10' : '❌ Wrong answer. Try .trivia for a new question.');
  }),
  cmd('guess', 'Guess number 1-100 (.guess start, .guess 50)', async (ctx) => {
    const k = key('guess', ctx);
    if (!state.has(k) || ctx.args[0] === 'start') {
      state.set(k, { num: Math.floor(Math.random() * 100) + 1, tries: 0 });
      return ctx.reply('🔢 I picked 1-100. Guess: .guess 50');
    }
    const game = state.get(k);
    const guess = Number(ctx.args[0]);
    if (!guess) return ctx.reply('❌ Guess a number 1-100');
    game.tries++;
    if (guess === game.num) { state.delete(k); await addScore(ctx, 10); return ctx.reply(`🎉 Correct in ${game.tries} tries! +10`); }
    await ctx.reply(guess < game.num ? '⬆️ Higher!' : '⬇️ Lower!');
  }),
  cmd('mathgame', 'Math quiz (.mathgame, .mathgame 42)', async (ctx) => {
    const k = key('math', ctx);
    if (!state.has(k) || !ctx.query) {
      const a = Math.floor(Math.random() * 50) + 2;
      const b = Math.floor(Math.random() * 50) + 2;
      const op = pick(['+', '-', '*']);
      const answer = op === '+' ? a + b : op === '-' ? a - b : a * b;
      state.set(k, answer);
      return ctx.reply(`🧮 What is ${a} ${op} ${b}? Answer: .mathgame [number]`);
    }
    const correct = Number(ctx.query) === state.get(k);
    state.delete(k);
    if (correct) await addScore(ctx, 10);
    await ctx.reply(correct ? '✅ Correct! +10' : '❌ Wrong. Try .mathgame again.');
  }),
  cmd('rps', 'Rock paper scissors', async (ctx) => {
    const choice = (ctx.args[0] || '').toLowerCase();
    if (!['rock', 'paper', 'scissors'].includes(choice)) return ctx.reply('❌ Usage: .rps rock');
    const bot = pick(['rock', 'paper', 'scissors']);
    const beats = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
    if (choice === bot) return ctx.reply(`🤝 Both picked ${bot}. Draw!`);
    const win = beats[choice] === bot;
    if (win) await addScore(ctx, 5);
    await ctx.reply(win ? `🎉 You win! ${choice} beats ${bot} +5` : `🤖 Bot wins: ${bot} beats ${choice}`);
  }),
  cmd('dice', 'Roll a dice', async ({ reply }) => reply(`🎲 You rolled *${Math.floor(Math.random() * 6) + 1}*`)),
  cmd('coin', 'Flip a coin', async ({ reply }) => reply(`🪙 ${Math.random() < 0.5 ? 'Heads' : 'Tails'}`)),
  cmd('slot', 'Slot machine', async (ctx) => {
    const symbols = ['🍒', '🍋', '🔔', '⭐', '💎'];
    const reels = [pick(symbols), pick(symbols), pick(symbols)];
    const win = reels.every((s) => s === reels[0]);
    if (win) await addScore(ctx, 50);
    await ctx.reply(`🎰 ${reels.join(' | ')}\n${win ? '🎉 JACKPOT! +50' : 'No win, try again.'}`);
  }),
  cmd('scramble', 'Unscramble the word', async (ctx) => {
    const k = key('scramble', ctx);
    if (!state.has(k) || !ctx.query) {
      const word = pick(WORDS);
      state.set(k, word);
      const scrambled = [...word].sort(() => Math.random() - 0.5).join('');
      return ctx.reply(`🔀 Unscramble: *${scrambled}*\nAnswer: .scramble [word]`);
    }
    const correct = ctx.query.trim().toLowerCase() === state.get(k);
    state.delete(k);
    if (correct) await addScore(ctx, 10);
    await ctx.reply(correct ? '✅ Correct! +10' : '❌ Wrong word. Try .scramble again.');
  }),
  cmd('connect4', 'Connect 4 vs bot (.connect4 start, .connect4 4)', async (ctx) => {
    const k = key('c4', ctx);
    const render = (b) => b.map((row) => row.map((c) => c || '⚪').join('')).join('\n') + '\n1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣7️⃣';
    const drop = (b, col, disc) => {
      for (let r = 5; r >= 0; r--) if (!b[r][col]) { b[r][col] = disc; return true; }
      return false;
    };
    const won = (b, disc) => {
      for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {
        for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
          let ok = true;
          for (let i = 0; i < 4; i++) {
            const rr = r + dr * i; const cc = c + dc * i;
            if (rr < 0 || rr > 5 || cc < 0 || cc > 6 || b[rr][cc] !== disc) { ok = false; break; }
          }
          if (ok) return true;
        }
      }
      return false;
    };
    if (!state.has(k) || ctx.args[0] === 'start') {
      state.set(k, Array.from({ length: 6 }, () => Array(7).fill('')));
      return ctx.reply(`🔴 Connect 4! You are 🔴. Pick column 1-7:\n${render(state.get(k))}`);
    }
    const board = state.get(k);
    const col = Number(ctx.args[0]) - 1;
    if (!(col >= 0 && col < 7) || !drop(board, col, '🔴')) return ctx.reply('❌ Pick a column 1-7 that is not full');
    if (won(board, '🔴')) { state.delete(k); await addScore(ctx, 25); return ctx.reply(`${render(board)}\n🎉 You win! +25`); }
    const open = [0, 1, 2, 3, 4, 5, 6].filter((c) => !board[0][c]);
    if (open.length) drop(board, pick(open), '🟡');
    if (won(board, '🟡')) { state.delete(k); return ctx.reply(`${render(board)}\n🤖 Bot wins!`); }
    await ctx.reply(`${render(board)}\nYour move (1-7):`);
  }),
  cmd('chess', 'Chess puzzle: find checkmate move', async (ctx) => {
    const k = key('chess', ctx);
    const puzzles = [
      ['White: King g1, Queen d1, Rook e1. Black: King g8, pawns f7 g7 h7. Mate in 1?', 'qe8'],
      ['White: Queen h5, Bishop c4. Black: King e8, pawn f7. Scholar mate move?', 'qxf7'],
    ];
    if (!state.has(k) || !ctx.query) {
      const [q, a] = pick(puzzles);
      state.set(k, a);
      return ctx.reply(`♟️ ${q}\nAnswer like: .chess Qe8`);
    }
    const correct = ctx.query.trim().toLowerCase().replace('#', '') === state.get(k);
    state.delete(k);
    if (correct) await addScore(ctx, 20);
    await ctx.reply(correct ? '✅ Checkmate! +20' : '❌ Not mate. Try .chess for another puzzle.');
  }),
  cmd('snake', 'Snake: eat apples (.snake start, .snake up/down/left/right)', async (ctx) => {
    const k = key('snake', ctx);
    const render = (g) => {
      let out = '';
      for (let y = 0; y < 6; y++) {
        for (let x = 0; x < 6; x++) {
          out += g.snake.some(([sx, sy]) => sx === x && sy === y) ? '🟩' : (g.apple[0] === x && g.apple[1] === y ? '🍎' : '⬛');
        }
        out += '\n';
      }
      return out;
    };
    if (!state.has(k) || ctx.args[0] === 'start') {
      state.set(k, { snake: [[2, 2]], apple: [4, 2], score: 0 });
      return ctx.reply(`🐍 Move with .snake up/down/left/right\n${render(state.get(k))}`);
    }
    const game = state.get(k);
    const dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    const dir = dirs[(ctx.args[0] || '').toLowerCase()];
    if (!dir) return ctx.reply('❌ Move: .snake up/down/left/right');
    const head = [game.snake[0][0] + dir[0], game.snake[0][1] + dir[1]];
    if (head[0] < 0 || head[0] > 5 || head[1] < 0 || head[1] > 5 ||
        game.snake.some(([x, y]) => x === head[0] && y === head[1])) {
      state.delete(k);
      return ctx.reply(`💀 Game over! Score: ${game.score}`);
    }
    game.snake.unshift(head);
    if (head[0] === game.apple[0] && head[1] === game.apple[1]) {
      game.score += 10;
      await addScore(ctx, 10);
      game.apple = [Math.floor(Math.random() * 6), Math.floor(Math.random() * 6)];
    } else game.snake.pop();
    await ctx.reply(`${render(game)}Score: ${game.score}`);
  }),
  cmd('blackjack', 'Blackjack (.blackjack start/hit/stand)', async (ctx) => {
    const k = key('bj', ctx);
    const draw = () => Math.min(10, Math.floor(Math.random() * 13) + 1);
    const total = (hand) => hand.reduce((a, b) => a + b, 0);
    if (!state.has(k) || ctx.args[0] === 'start') {
      state.set(k, { player: [draw(), draw()], dealer: [draw(), draw()] });
      const g = state.get(k);
      return ctx.reply(`🃏 Your hand: ${g.player.join('+')} = ${total(g.player)}\nDealer shows: ${g.dealer[0]}\n.blackjack hit or .blackjack stand`);
    }
    const game = state.get(k);
    if (ctx.args[0] === 'hit') {
      game.player.push(draw());
      if (total(game.player) > 21) { state.delete(k); return ctx.reply(`💥 Bust with ${total(game.player)}! Dealer wins.`); }
      return ctx.reply(`🃏 Your hand: ${game.player.join('+')} = ${total(game.player)}\n.blackjack hit or .blackjack stand`);
    }
    if (ctx.args[0] === 'stand') {
      while (total(game.dealer) < 17) game.dealer.push(draw());
      const p = total(game.player); const d = total(game.dealer);
      state.delete(k);
      if (d > 21 || p > d) { await addScore(ctx, 20); return ctx.reply(`🎉 You win ${p} vs dealer ${d}! +20`); }
      return ctx.reply(p === d ? `🤝 Push at ${p}` : `🤖 Dealer wins ${d} vs your ${p}`);
    }
    await ctx.reply('❌ Usage: .blackjack start/hit/stand');
  }),
  cmd('flagquiz', 'Guess the flag country', async (ctx) => {
    const k = key('flag', ctx);
    if (!state.has(k) || !ctx.query) {
      const [flag, answer] = pick(FLAGS);
      state.set(k, answer);
      return ctx.reply(`🏳️ Which country is this flag? ${flag}\nAnswer: .flagquiz [country]`);
    }
    const correct = ctx.query.trim().toLowerCase() === state.get(k);
    state.delete(k);
    if (correct) await addScore(ctx, 10);
    await ctx.reply(correct ? '✅ Correct! +10' : '❌ Wrong country. Try .flagquiz again.');
  }),
  cmd('capitalquiz', 'Guess the capital city', async (ctx) => {
    const k = key('capital', ctx);
    if (!state.has(k) || !ctx.query) {
      const [country, answer] = pick(CAPITALS);
      state.set(k, answer);
      return ctx.reply(`🏙️ What is the capital of ${country}?\nAnswer: .capitalquiz [city]`);
    }
    const correct = ctx.query.trim().toLowerCase() === state.get(k);
    state.delete(k);
    if (correct) await addScore(ctx, 10);
    await ctx.reply(correct ? '✅ Correct! +10' : '❌ Wrong city. Try .capitalquiz again.');
  }),
  cmd('wordchain', 'Word chain: next word starts with last letter', async (ctx) => {
    const k = key('chain', ctx);
    if (!state.has(k) || ctx.args[0] === 'start') {
      const word = pick(WORDS);
      state.set(k, word);
      return ctx.reply(`🔗 Word chain! Start: *${word}*\nReply with a word starting with "${word.at(-1)}": .wordchain [word]`);
    }
    const word = (ctx.args[0] || '').toLowerCase();
    const last = state.get(k);
    if (!/^[a-z]{3,}$/.test(word)) return ctx.reply('❌ Give a word of 3+ letters');
    if (word[0] !== last.at(-1)) return ctx.reply(`❌ Word must start with "${last.at(-1)}"`);
    state.set(k, word);
    await addScore(ctx, 2);
    await ctx.reply(`✅ *${word}* +2\nNext word must start with "${word.at(-1)}"`);
  }),
  cmd('typing', 'Typing speed test', async (ctx) => {
    const k = key('typing', ctx);
    if (!state.has(k) || ctx.args[0] === 'start') {
      const sentence = pick(SENTENCES);
      state.set(k, { sentence, at: Date.now() });
      return ctx.reply(`⌨️ Type this exactly:\n*${sentence}*\nThen send: .typing [the sentence]`);
    }
    const game = state.get(k);
    const typed = ctx.query.trim().toLowerCase();
    if (typed !== game.sentence) return ctx.reply('❌ Not exact. Try again or .typing start');
    const seconds = (Date.now() - game.at) / 1000;
    const wpm = Math.round((game.sentence.split(' ').length / seconds) * 60);
    state.delete(k);
    await addScore(ctx, 10);
    await ctx.reply(`🎉 Done in ${seconds.toFixed(1)}s — *${wpm} WPM* +10`);
  }),
  cmd('leaderboard', 'Game scores leaderboard', async ({ reply }) => {
    const scores = settings.get('gameScores', {}) || {};
    const rows = Object.entries(scores).sort((a, b) => b[1] - a[1]).slice(0, 10);
    if (!rows.length) return reply('🏆 No scores yet. Play a game first!');
    await reply(`🏆 *Leaderboard*\n${rows.map(([id, score], i) => `${i + 1}. ${id} — ${score} pts`).join('\n')}`);
  }),
];
