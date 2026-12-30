// An open reading: a question, a spread, the cards on the table, then the whole reading as one page. Used by the readmyspread look.
import { startMusic, stopMusic } from './music.js';
const QUESTIONS = ['What should I focus on this month?', 'What am I not seeing?', 'What do I need to let go of?', 'What\'s holding me back?', 'What should I do next?', 'What does my love life need?', 'Which way should my career go?', 'What\'s coming up for me?'];
const SPREADS = ['one-card', 'three-card', 'situation-action-outcome', 'mind-body-spirit', 'two-path', 'relationship', 'horseshoe', 'celtic-cross'];
const REVERSED = 0.25, $ = id => document.getElementById(id);
const THEME = { cups: 'feelings and relationships', wands: 'energy and ambition', swords: 'thought and communication', pentacles: 'work and practical matters' };
// readmyspread's reader writes the reading. Anywhere else (a preview) it is put together from the card meanings.
const API = location.hostname === 'table.readmyspread.com' ? 'https://readmyspread.com/api/read' : location.hostname === 'localhost' ? '/api/read' : null;
const WAIT = 70000, FROM_MEANINGS = 'This reading is put together from readmyspread\'s card meanings.';
const cap = s => s.replace(/^./, x => x.toUpperCase());
const meaning = c => c.reversed ? c.card.reversed : c.card.upright;
const title = c => c.card.name + (c.reversed ? ', reversed' : '');

export const music = on => { if (on) startMusic(); else stopMusic(); };
export function closeReading() { const s = $('sheet'); if (s) s.hidden = true; stopMusic(); }

export function readMenu(g) {
  g.panel({ head: 'Ask a question', line: 'Tap the one closest to what is on your mind.', acts: [...QUESTIONS, 'No question, just read'].map(q => ({ text: q, main: false, go: () => spreadMenu(g, q === 'No question, just read' ? '' : q) })).concat({ text: 'Back', main: false, go: () => g.menu() }) });
}
function spreadMenu(g, question) {
  const list = SPREADS.map(id => g.spreads.find(s => s.id === id));
  g.panel({ head: 'Choose a tarot spread', line: question || 'No question, just a reading.', acts: [...list.map(s => ({ text: `${s.name}${s.positions.length > 1 ? ` (${s.positions.length})` : ''}`, main: false, go: () => g.begin(s.name, h => reading(g, h, s, question), () => null) })), { text: 'Back', main: false, go: () => readMenu(g) }] });
}

// ask for the written reading; resolves to it, or to a reason it could not be had
async function ask(spread, question, cards) {
  if (!API) return { failed: 'preview' };
  try {
    const res = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(WAIT), body: JSON.stringify({ spread: spread.name, question, cards: cards.map((c, i) => ({ name: c.card.name, position: spread.positions[i].label, orientation: c.reversed ? 'reversed' : 'upright' })) }) });
    if (!res.ok) return { failed: res.status === 429 ? 'limit' : 'server' };
    const data = await res.json();
    return data.status === 'ok' && data.verdict ? data : { failed: 'server' };
  } catch { return { failed: 'server' }; }
}

async function reading(g, h, spread, question) {
  const n = spread.positions.length, big = n > 3, one = n === 1;
  if (g.sound.on()) startMusic();
  await h.shuffle(question ? `${question}\nHold the question in mind and tap the deck to shuffle.` : 'Tap the deck to shuffle.');
  g.stage.over(big ? 1 : 0); g.table.layOut(spread, big, big);
  const cards = (await h.draw(n)).map(c => ({ ...c, reversed: Math.random() < REVERSED }));

  let dealAll = false;
  for (const [i, c] of cards.entries()) {
    c.ref = await h.live(g.table.ready(c.card, c.reversed)); g.table.light(i);
    if (!dealAll) await h.step(ok => {
      const go = () => { g.table.expect(null); ok(); }, line = `Lay the card for "${spread.positions[i].label}". Drag it, or tap the lit place.`;
      const show = text => g.panel({ line: text, acts: [{ text: one ? 'Lay it for me' : 'Deal them for me', main: true, go: () => { dealAll = true; go(); } }] });
      show(line); g.table.expect({ type: 'place', card: c.ref, index: i, done: go, wrong: () => { g.sound.no(); show(`Not that place. ${line}`); } });
    });
    g.sound.flick(); await h.live(g.table.place(c.ref, i, dealAll ? 260 : 340));
  }
  g.table.light(-1);

  // the cards are known now, so the reading is written while they are being turned
  let turnAll = false, written = null, asked = null;
  for (const [i, c] of cards.entries()) {
    const pos = spread.positions[i];
    if (!turnAll) await h.step(ok => {
      const go = () => { g.table.expect(null); ok(); }, line = one ? 'Tap the card to turn it over.' : `Turn "${pos.label}", card ${i + 1} of ${n}.`; g.table.light(i);
      g.panel({ line, acts: [{ text: 'Turn the card', main: true, go }, ...(one || i === n - 1 ? [] : [{ text: 'Turn them all', main: false, go: () => { turnAll = true; go(); } }])] });
      g.table.expect({ type: 'turn', card: c.ref, done: go, wrong: () => { g.sound.no(); $('line').textContent = 'That one comes later. ' + line; } });
    });
    asked ??= ask(spread, question, cards).then(r => { written = r; });
    g.sound.flick(); await h.live(g.table.turn(c.ref));
    if (turnAll) continue;
    if (!big) g.stage.lean(1); await h.live(g.table.hold(c.ref));
    await h.step(ok => g.panel({ head: title(c), keys: one ? c.card.keywords.join(', ') : pos.label, line: meaning(c), acts: [{ text: i === n - 1 ? 'See the full reading' : 'Next card', main: true, go: ok }] }));
    g.stage.lean(0); await h.live(g.table.lay(c.ref));
  }
  g.table.light(-1);
  if (!written) await h.step(ok => {
    asked.then(ok);
    g.panel({ head: 'Reading your tarot spread', line: 'This can take up to a minute.', acts: [{ text: 'Use the card meanings instead', main: false, go: () => { written = { failed: 'skipped' }; ok(); } }] });
  });
  await h.step(() => {
    const table = () => { $('sheet').hidden = true; g.panel({ line: 'Your spread is still on the table.', acts: [{ text: 'Show the reading', main: true, go: open }, { text: 'Read another spread', main: false, go: () => g.leaveTo(() => readMenu(g)) }] }); };
    const open = () => { $('sheet').hidden = false; $('sheet').scrollTop = 0; $('sheet').querySelector('h2').focus({ preventScroll: true }); };
    write(spread, question, cards, written); $('b-again').onclick = () => g.leaveTo(() => readMenu(g)); $('b-table').onclick = table; table(); open();
  });
}

// what stands out across the whole spread
export function verdict(cards) {
  const n = cards.length, [first] = cards;
  if (n === 1) { const k = first.card.keywords; return `${title(first)}. ${first.reversed ? 'The energy here may be blocked or still turning inward.' : `${cap(k[0])}${k[1] ? ` and ${k[1]}` : ''}.`}`; }
  const suits = {}; cards.forEach(c => { if (c.card.suit) suits[c.card.suit] = (suits[c.card.suit] ?? 0) + 1; });
  const major = cards.filter(c => c.card.arcana === 'major').length, turned = cards.filter(c => c.reversed).length, [suit, count] = Object.entries(suits).sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
  const lead = major >= 2 && major * 2 >= n ? 'Mostly major arcana, so this spread is about larger themes more than daily detail.' : count >= 2 && count * 5 >= n * 2 ? `${cap(suit)} lead this spread, which puts ${THEME[suit]} at the centre of it.` : 'No one suit leads, so this touches several parts of life at once.';
  return lead + (turned * 2 >= n ? ' Many of the cards are reversed, which can point to things held back or still working themselves out.' : '');
}
function write(spread, question, cards, r) {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const own = !r.failed, head = el('h2', 'reading__verdict', own ? r.verdict : verdict(cards)); head.tabIndex = -1;
  $('source').textContent = own ? 'Your question and cards were sent to be read. They are not stored.' : r.failed === 'limit' ? `You have had today's written readings. ${FROM_MEANINGS}` : r.failed === 'server' ? `The written reading did not come through. ${FROM_MEANINGS}` : FROM_MEANINGS;
  if (own && r.needs_care) { $('reading').replaceChildren(head, el('p', 'close', 'If you\'re in danger right now, call your local emergency number (000 in Australia). If you want to talk to someone, Lifeline in Australia is 13 11 14, any time.')); stopMusic(); return; }
  // one section per card, in order; if one is missing, that card falls back to its meaning
  const sections = own ? r.sections ?? [] : [], textFor = (c, i) => (sections.length === cards.length ? sections[i] : sections.find(s => s.card.toLowerCase().includes(c.card.name.toLowerCase())))?.text ?? meaning(c);
  const parts = cards.map((c, i) => {
    const s = el('section', 'reading__card'), img = el('img', c.reversed ? 'reversed' : ''), words = el('div'); img.src = `assets/cards/${c.card.id}.jpg`; img.alt = ''; img.width = 70; img.height = 120;
    words.append(el('p', 'where', spread.positions[i].label), el('h3', '', title(c)), el('p', '', textFor(c, i))); s.append(img, words); return s;
  });
  $('reading').replaceChildren(el('p', 'eyebrow', spread.name), ...(question ? [el('p', 'asked', question)] : []), head, ...parts, el('p', 'close', own && r.close ? r.close : cards.length === 1 ? 'What is one small thing this could change about today?' : 'Which card were you hoping to see, and which one did you skip past?'));
}
