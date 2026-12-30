// The two tests: a card memory game and laying spreads against the clock.
import { w } from './look.js';
const ROUND = 10, KNOWN = 2;             // cards per round; correct answers in a row before a card counts as known
const SETS = [
  ['major', 'Major arcana', c => c.arcana === 'major'], ['wands', 'Wands', c => c.suit === 'wands'], ['cups', 'Cups', c => c.suit === 'cups'],
  ['swords', 'Swords', c => c.suit === 'swords'], ['pentacles', 'Pentacles', c => c.suit === 'pentacles'], ['all', 'Whole deck', () => true],
];
const cap = s => s.replace(/^./, x => x.toUpperCase());
const overlap = (a, b) => a.keywords.some(k => b.keywords.includes(k));

// ---------- memory game ----------
export function memoryMenu(g) {
  const known = g.store.read().known ?? {};
  g.panel({ line: w('I hold up a card, you tell me what it means. Miss one and it comes back. Pick a set.', 'See a card and choose what it means. A missed card comes back in the same round.'), acts: [
    ...SETS.map(([id, name, test]) => { const cs = g.deck.filter(test), n = cs.filter(c => (known[c.id] ?? 0) >= KNOWN).length; return { text: `${name}: ${n} of ${cs.length} known`, go: () => g.begin(name, h => memory(g, h, id, cs), () => null) }; }),
    { text: 'Back', go: () => g.menu() }] });
}
// weakest cards first, shuffled within each strength
export function pickCards(cards, known, n, mix) { return mix(cards).sort((a, b) => (known[a.id] ?? 0) - (known[b.id] ?? 0)).slice(0, n); }
// three wrong meanings that share no keyword with the card or each other, from the same set when possible
export function wrongOnes(card, deck, mix) {
  const near = c => (c.suit ?? 'major') === (card.suit ?? 'major') ? 0 : 1, out = [];
  for (const c of mix(deck).sort((a, b) => near(a) - near(b))) { if (c.id !== card.id && !overlap(c, card) && !out.some(o => overlap(o, c))) out.push(c); if (out.length === 3) break; }
  return out;
}
async function memory(g, h, set, cards) {
  const queue = pickCards(cards, g.store.read().known ?? {}, ROUND, g.mix).map(card => ({ card, first: true })), total = queue.length;
  let right = 0, streak = 0, best = 0; const missed = [];
  g.stage.lean(1);
  while (queue.length) {
    const { card, first } = queue.shift(), means = c => cap(c.keywords.slice(0, 3).join(', '));
    await h.live(g.table.show(card)); g.sound.flick();
    const options = g.mix([card, ...wrongOnes(card, g.deck, g.mix)]);
    const answer = await h.step(ok => g.panel({ line: first ? `Card ${total - queue.filter(q => q.first).length} of ${total}. What does it mean?` : 'This one again. What does it mean?', acts: options.map(o => ({ text: means(o), main: false, go: () => ok(o) })) }));
    const good = answer === card, known = { ...(g.store.read().known ?? {}) };
    if (good) { g.sound.good(); if (first) { right++; known[card.id] = Math.min(5, (known[card.id] ?? 0) + 1); } best = Math.max(best, ++streak); }
    else { g.sound.no(); streak = 0; known[card.id] = 0; if (first) missed.push(card); queue.splice(Math.min(3, queue.length), 0, { card, first: false }); }
    g.store.write({ known });
    if (good) { g.panel({ head: card.name, line: streak > 2 ? `Right. ${streak} in a row.` : 'Right.', acts: [] }); await h.live(g.wait(1100)); }
    else await h.step(ok => g.panel({ head: card.name, keys: card.keywords.join(', '), line: `You said ${answer.keywords.slice(0, 2).join(' and ')}. That is ${answer.name}.\n${card.upright}`, acts: [{ text: 'Go on', go: ok }] }));
    await h.live(g.table.putAway());
  }
  g.stage.lean(0);
  const bests = { ...(g.store.read().memoryBest ?? {}) }, record = right > (bests[set] ?? 0); if (record) { bests[set] = right; g.store.write({ memoryBest: bests }); }
  const verdict = right === total ? w('All of them. Omen blinked, which is applause.', 'All of them right.') : right >= total * 0.7 ? w('Respectable. The ones you missed will be back.', 'Most of them right. The ones you missed will come back.') : 'A start. The cards you missed come up first next time.';
  await h.step(ok => g.panel({ head: `${right} of ${total}`, keys: record ? 'Your best round on this set' : `Best on this set: ${bests[set] ?? 0}`, line: `${verdict}${missed.length ? ` Look again at ${missed.slice(0, 4).map(c => c.name).join(', ')}.` : ''}`, acts: [{ text: 'Another round', main: true, go: () => g.begin(SETS.find(s => s[0] === set)[1], x => memory(g, x, set, cards), () => null) }, { text: 'Back to the sets', main: false, go: () => { ok(); g.leaveTo(() => memoryMenu(g)); } }] }));
}

// ---------- layout race ----------
export const limit = (spread, blind) => Math.round(6 + spread.positions.length * (blind ? 5 : 4));
const PENALTY = 3, secs = t => `${t.toFixed(1)} s`;
const raceable = g => g.spreads.filter(s => s.positions.length > 1);
export function openLevel(spreads, race) { let l = 1; while (l < 5 && spreads.some(s => s.level === l && race[s.id])) l++; return l; }

export function raceMenu(g, line) {
  const race = g.store.read().race ?? {}, open = openLevel(raceable(g), race), list = raceable(g).filter(s => s.level <= open).sort((a, b) => b.level - a.level);   // newest first, so they are in reach on a phone
  g.panel({ line: line ?? (open < 5 ? w('I show you a layout and its order. Then you lay it, against the clock. Finish one of the hardest here to open bigger ones.', 'Learn a layout and its order, then lay it against the clock. Finish one from the top set to open larger spreads.') : w('Every layout is open. Show off.', 'Every layout is open.')), acts: [
    ...list.map(s => ({ text: `${s.name}${race[s.id] ? `: ${secs(Math.min(...Object.values(race[s.id])))}` : ''}`, main: s.level === open && !race[s.id], go: () => study(g, s) })), { text: 'Back', go: () => g.menu() }] });
}
function study(g, spread) {
  g.begin(spread.name, async h => {
    g.stage.over(1); g.table.layOut(spread, true, true); let i = 0, n = spread.positions.length;
    const tick = setInterval(() => { if (!h.alive()) { clearInterval(tick); return; } g.table.light(i++ % (n + 1)); }, 700);
    const blind = await h.step(ok => { const had = (g.store.read().race ?? {})[spread.id];
      g.panel({ line: `Learn the order.\n${spread.positions.map(p => `${p.order} ${p.label}`).join(', ')}.`, acts: [{ text: `Lay it on the outlines, ${limit(spread, false)} seconds`, main: !had, go: () => ok(false) }, { text: `Lay it from memory, ${limit(spread, true)} seconds`, main: !!had, go: () => ok(true) }, { text: 'Back', main: false, go: () => g.leaveTo(() => raceMenu(g)) }] }); });
    clearInterval(tick); await race(g, h, spread, blind);
  }, () => null);
}
async function race(g, h, spread, blind) {
  const n = spread.positions.length, max = limit(spread, blind);
  g.table.layOut(spread, false, true, blind); g.table.light(-1);
  // with no outlines the first card is laid for you, so there is something to measure from
  let start = 0; if (blind) { const c = g.table.readyPlain(); g.sound.flick(); await h.live(g.table.place(c, 0, 420)); start = 1; }
  for (const word of ['Ready', 'Steady']) { g.panel({ head: word, line: blind ? 'Card 1 is down. Drag or tap to place the rest where they belong.' : 'Drag each card, or tap the outline it belongs on.', acts: [] }); await h.live(g.wait(750)); }
  let mistakes = 0, over = false; const t0 = performance.now(), used = () => (performance.now() - t0) / 1000 + mistakes * PENALTY;
  const finished = await h.step(ok => {
    const clock = setInterval(() => { if (!h.alive() || over) { clearInterval(clock); return; } const left = max - used(); g.clock(Math.max(0, left)); if (left <= 0) { over = true; g.table.expect(null); ok(false); } }, 100);
    const next = i => {
      if (over) return; if (i === n) { over = true; ok(true); return; }
      const c = g.table.readyPlain(), p = spread.positions[i];
      const show = extra => g.panel({ quiet: true, head: `${i + 1} of ${n}: ${p.label}`, line: extra ?? p.asks, acts: [{ text: 'Give up', main: false, go: () => { if (!over) { over = true; g.table.expect(null); ok(false); } } }] });
      show(); g.table.expect({ type: 'place', card: c, index: i, done: () => { g.table.expect(null); g.sound.flick(); g.table.place(c, i, 200); next(i + 1); }, wrong: j => { mistakes++; g.sound.no(); show(j < 0 ? `Nothing goes there. ${PENALTY} seconds gone.` : `That is the place for "${spread.positions[j].label}". ${PENALTY} seconds gone.`); } });
    };
    next(start);
  });
  const time = Math.min(max, used()); g.clock(null); g.table.expect(null);
  const all = { ...(g.store.read().race ?? {}) }, mode = blind ? 'memory' : 'outlines', old = all[spread.id]?.[mode], record = finished && (old === undefined || time < old), before = openLevel(raceable(g), all);
  if (record) { all[spread.id] = { ...all[spread.id], [mode]: Math.round(time * 10) / 10 }; g.store.write({ race: all }); }
  if (finished) { g.sound.good(); await h.live(g.wait(400)); }
  else { g.sound.no(); g.table.reveal(spread); }
  const opened = openLevel(raceable(g), all) > before;
  const line = !finished ? w('The clock wins this one. The right order is on the table, so have a look before you go again.', 'Time ran out. The right order is on the table, so have a look before you go again.') : `${mistakes ? `${mistakes === 1 ? 'One slip' : `${mistakes} slips`}, already counted in the time.` : 'No slips.'} ${opened ? 'That opens the next set of layouts.' : blind ? w('From memory, too. I am almost impressed.', 'Laid from memory.') : 'Now try it from memory.'}`;
  await h.step(ok => g.panel({ head: finished ? secs(time) : 'Out of time', keys: finished ? (record ? `Your best ${blind ? 'from memory' : 'on the outlines'}` : `Best: ${secs(old)}`) : '', line, acts: [{ text: 'Go again', main: true, go: () => study(g, spread) }, { text: 'Choose a layout', main: false, go: () => { ok(); g.leaveTo(() => raceMenu(g)); } }] }));
}
