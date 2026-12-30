import { makeStage } from './stage.js';
import { onTurn } from './kit.js';
import { night, w, LOOK } from './look.js';
import { readMenu, closeReading, music } from './reading.js';
import { makeTable } from './table.js';
import { LESSONS, practice } from './lessons.js';
import { memoryMenu, raceMenu } from './games.js';
import * as sound from './sound.js';

const $ = id => document.getElementById(id), KEY = 'tarot-trainer';
const store = { read() { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } }, write(o) { try { localStorage.setItem(KEY, JSON.stringify({ ...store.read(), ...o })); } catch { /* private mode: progress lasts for this visit */ } } };
let done = new Set(store.read().done ?? []), run = 0, stage, table, deck, spreads;
sound.set(store.read().sound !== false);

// ---------- panel ----------
function panel({ head, keys, line, acts, quiet }) {
  $('head').hidden = !head; $('head').textContent = head ?? ''; $('keys').hidden = !keys; $('keys').textContent = keys ?? '';
  $('line').textContent = line; if (!quiet) stage.talk(Math.min(3200, 500 + line.length * 28));
  $('acts').className = acts.length > 4 ? 'many' : acts.length > 1 ? 'few' : ''; $('panel').classList.toggle('slim', !!quiet);
  $('acts').replaceChildren(...acts.map(a => { const b = document.createElement('button'); b.textContent = a.text; b.onclick = a.go; if (a.main ?? acts.length === 1) b.className = 'main'; return b; }));
  $('panel').scrollTop = 0;
  if (!quiet && (!document.activeElement || document.activeElement === document.body)) $('acts').firstChild?.focus({ preventScroll: true });
}
const pick = a => a[Math.floor(Math.random() * a.length)];
const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- helpers the lessons use; a lesson that was left never resumes ----------
function helpers(id) {
  const live = pr => new Promise((ok, no) => pr.then(v => { if (id === run) ok(v); }, e => { if (id === run) no(e); }));
  const step = f => live(new Promise(f));
  const p = {
    live, step, alive: () => id === run,
    say: async (line, { button = 'Go on', hold, head, keys } = {}) => { if (hold) { stage.lean(1); await live(table.hold(hold)); } await step(ok => panel({ head, keys, line, acts: [{ text: button, go: ok }] })); },
    ask: (line, options) => step(ok => {
      const show = (text, left) => panel({ line: text, acts: left.map(o => ({ text: o.text, main: false, go: () => { if (o.right) { sound.good(); ok(); } else { sound.no(); show(o.no, left.filter(x => x !== o)); } } })) });
      show(line, mix(options));
    }),
    layOut: (s, numbered) => table.layOut(s, numbered),
    shuffle: async line => { await step(ok => { const go = () => { table.expect(null); ok(); }; panel({ line, acts: [{ text: 'Shuffle the deck', go }] }); table.expect({ type: 'deck', done: go }); }); $('acts').replaceChildren(); await live(table.shuffle(sound.riffle)); },
    draw: async n => mix(deck).slice(0, n).map(card => ({ card })),
    place: async (c, index, line, { wrong } = {}) => {
      Object.assign(c, await live(table.ready(c.card))); const real = table.cards().at(-1);
      const only = !wrong; if (only) table.light(index);
      await step(ok => { const go = () => { table.expect(null); ok(); };
        const show = text => panel({ line: text, acts: [{ text: 'Place it for me', main: false, go }] });
        show(line); table.expect({ type: 'place', card: real, index, done: go, wrong: j => { sound.no(); show(wrong ? wrong(j) : line); } }); });
      sound.flick(); await live(table.place(real, index, 360)); table.light(-1); c.ref = real;
    },
    turn: async (c, line) => { stage.lean(0); await step(ok => { const go = () => { table.expect(null); ok(); }; panel({ line, acts: [{ text: 'Turn the card', go }] }); table.expect({ type: 'turn', card: c.ref, done: go, wrong: () => { sound.no(); $('line').textContent = 'Not that one yet. ' + line; } }); }); sound.flick(); await live(table.turn(c.ref)); },
    read: async (c, pos) => { stage.lean(1); await live(table.hold(c.ref)); await step(ok => panel({ head: pos.label === 'The question' ? c.card.name : `${pos.label}: ${c.card.name}`, keys: c.card.keywords.join(', '), line: `${pos.label === 'The question' ? 'You asked' : 'This place asks'}: ${pos.asks.replace(/[.?]$/, '').replace(/^./, x => x.toLowerCase())}.\n${c.card.upright}`, acts: [{ text: 'Go on', go: ok }] })); },
    lay: async c => { stage.lean(0); sound.flick(); await live(table.lay(c.ref)); },
    demo: async (spread, lines) => {
      const cs = mix(deck).slice(0, lines.length);
      for (const [i, line] of lines.entries()) { const c = await live(table.ready(cs[i])); table.light(i); sound.flick(); await live(table.place(c, i, 700)); await p.say(line); }
      table.light(-1); await live(table.gather());
    },
    keywordQuiz: c => {
      const mine = new Set(c.card.keywords), others = [];
      for (const o of mix(deck)) { if (others.length === 2) break; if (!o.keywords.some(k => mine.has(k) || others.some(x => x.keywords.includes(k)))) others.push(o); }
      const say = k => k.keywords.slice(0, 2).join(', ').replace(/^./, x => x.toUpperCase());
      return p.ask(w('Let us see if it stuck. What does this card speak about?', 'A quick check. What does this card speak about?'), [{ text: say(c.card), right: true }, ...others.map(o => ({ text: say(o), no: `That is ${o.name}. Look at the picture again and have another go.` }))]);
    },
    positionQuiz: spread => { const q = pick(spread.positions), rest = spread.positions.filter(x => x !== q), at = ['left', 'middle', 'right'];
      return p.ask(`Last one, from memory. Which card do you read for "${q.label.toLowerCase()}"?`, [{ text: `The ${at[q.order - 1]} card`, right: true }, ...rest.map(r => ({ text: `The ${at[r.order - 1]} card`, no: `The ${at[r.order - 1]} card is "${r.label.toLowerCase()}". Go left to right.` }))]); },
    pattern: cs => {
      const n = {}, k = cs.map(c => c.card); k.forEach(c => { if (c.suit) n[c.suit] = (n[c.suit] ?? 0) + 1; });
      const major = k.filter(c => c.arcana === 'major').length, [suit, count] = Object.entries(n).sort((a, b) => b[1] - a[1])[0] ?? [];
      const theme = { cups: 'feelings and relationships', wands: 'energy and ambition', swords: 'thought and communication', pentacles: 'work and practical matters' };
      if (major >= 2) return `Now look at them together. ${major} of these are major arcana, the big-theme cards. That often points to something that feels significant to the person asking.`;
      if (count >= 2) return `Now look at them together. ${count} of these are ${suit}, the suit of ${theme[suit]}. When a suit repeats, that part of life is carrying the question.`;
      return w('Now look at them together. No suit repeats, so the question touches several parts of life at once. Look for where the mood changes from one card to the next.', 'Now look at them together. No suit repeats, so the question touches several parts of life at once. Notice where the mood changes from one card to the next.');
    },
  };
  return p;
}

// ---------- moving between menu, lessons and games ----------
function reset() { run++; closeReading(); table.clear(); stage.lean(0); stage.over(0); clock(null); }
function clock(t) { $('clock').hidden = t === null; if (t !== null) { $('clock').textContent = t.toFixed(1); $('clock').classList.toggle('low', t < 5); } }
// everything the games need
const games = { panel, store, mix, clock, sound, menu, begin: (name, go, end) => begin(name, id => go(helpers(id)), end), wait: ms => new Promise(r => setTimeout(r, ms)), leaveTo(go) { reset(); $('where').textContent = 'The table'; $('b-leave').hidden = true; go(); }, get table() { return table; }, get stage() { return stage; }, get deck() { return deck; }, get spreads() { return spreads; } };
function menu(line) {
  reset(); stage.settle(); $('where').textContent = 'The table'; $('b-leave').hidden = true;
  const acts = LESSONS.map((l, i) => ({ text: `Lesson ${i + 1}: ${l.name}${done.has(l.id) ? ' (done)' : ''}`, main: !done.has(l.id) && LESSONS.slice(0, i).every(x => done.has(x.id)), go: () => start(l) }));
  acts.push({ text: 'Memory game', go: () => memoryMenu(games) }, { text: 'Layout race', go: () => raceMenu(games) });
  if (night) { acts.forEach(a => { a.main = false; }); acts.unshift({ text: 'Read my cards', main: true, go: () => readMenu(games) }); }
  else if (done.has('three-card')) acts.push({ text: 'Practise a spread', go: choose });
  panel({ line: line ?? w(done.size ? 'Back again. Pick up where you like.' : 'Evening. Begin with one card. Everyone wants to begin with ten.', 'Lay a tarot spread and have it read, or learn to read one yourself.'), acts });
}
function choose() { panel({ line: 'No script this time. Pick a spread and read it yourself.', acts: [...spreads.filter(s => s.level <= 2).map(s => ({ text: s.name, go: () => begin(s.name, id => practice(helpers(id), s), () => w('Table cleared. Again, or something else?', 'Table cleared. What would you like to do next?')) })), { text: 'Back', go: () => menu() }] }); }
function start(l) { begin(l.name, id => l.run(helpers(id), spreads.find(s => s.id === l.spread)), () => { done.add(l.id); store.write({ done: [...done] }); return done.size === LESSONS.length ? w('Both lessons done. You may now practise without me hovering. I will still hover.', 'Both lessons done. Lay a spread of your own when you are ready.') : w('One down. The next lesson is where it gets interesting.', 'Lesson one done. The next one adds position.'); }); }
async function begin(name, go, end) {
  reset(); const id = run; $('where').textContent = name; $('b-leave').hidden = false;
  try { await go(id); if (id === run) { const line = end(); if (line !== null) menu(line); } } catch (e) { console.error(e); if (id === run) menu(w('Something slipped off the table. Let us try that again.', 'Something went wrong with that one. Try it again.')); }
}

// ---------- start ----------
async function boot() {
  const get = f => fetch(`data/${f}.json`).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
  [deck, spreads] = await Promise.all([get('cards'), get('spreads')]);
  await Promise.race([Promise.all(LOOK.load.map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]);
  stage = await makeStage($('c')); table = await makeTable(stage);
  let last = 0, look = null;
  const loop = ms => { const t = ms / 1000, dt = Math.min(0.05, t - last); last = t; table.frame(t); stage.frame(t, dt); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  onTurn(() => requestAnimationFrame(() => table.relayout()));

  const cv = $('c');
  cv.onpointerdown = e => { if (!e.isPrimary) return; if (table.down(e)) { if (table.dragging()) cv.setPointerCapture(e.pointerId); return; } look = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (table.dragging()) { table.drag(e); return; } if (look) { stage.look((e.clientX - look[0]) * 0.0022, (e.clientY - look[1]) * 0.0018); look = [e.clientX, e.clientY]; return; } if (e.pointerType === 'mouse') cv.style.cursor = table.hot(e) ? 'pointer' : 'grab'; };
  cv.onpointerup = cv.onpointercancel = () => { table.up(); look = null; };

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const b = $('acts').children[+e.key - 1]; if (/^[1-9]$/.test(e.key) && b && $('acts').children.length > 1) { b.click(); return; }
    if (table.key(e.key)) e.preventDefault();
  });
  const b = $('b-start'); b.disabled = false; b.textContent = w(done.size ? 'Return to the table' : 'Take a seat', 'Start');
  b.onclick = () => { document.body.classList.remove('closed'); $('bar').hidden = false; $('panel').hidden = false; stage.curtain(true); sound.riffle(); menu(); };
  $('b-leave').onclick = () => menu(w('Leaving mid-reading. Bold. Pick something.', 'You left that one early. Nothing was saved.'));
  const label = () => { $('b-sound').classList.toggle('off', !sound.on()); $('b-sound').setAttribute('aria-pressed', sound.on()); };
  $('b-sound').onclick = () => { sound.set(!sound.on()); store.write({ sound: sound.on() }); label(); if (night && (!sound.on() || table.cards().length)) music(sound.on()); }; label();
  window.tarot = { table, spreads, done: () => [...done] };
}
boot().catch(e => { console.error(e); $('b-start').textContent = 'This game needs a browser with 3D graphics (WebGL). Try reloading, or a recent Chrome, Edge, Safari or Firefox.'; });
