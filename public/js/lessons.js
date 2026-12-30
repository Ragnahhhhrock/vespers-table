import { w } from './look.js';
// What the game teaches, in both voices. Each lesson is a script run with the helpers in `p` (see main.js).
export const LESSONS = [
  { id: 'one-card', spread: 'one-card', name: 'One card', about: 'Shuffle, draw, read. The whole craft in miniature.', run: oneCard },
  { id: 'three-card', spread: 'three-card', name: 'Three cards', about: 'Past, present, next. Where position starts to matter.', run: threeCards },
];

async function oneCard(p, spread) {
  await p.say(w('Sit. I am Vesper. The cat is Omen, and he has already decided about you.', 'This lesson takes about three minutes. You will ask a question, lay one tarot card and read it.'));
  await p.say(w('A spread is a layout where every position asks a question. The smallest spread has one position, so you cannot get the order wrong. We will start there.', 'A tarot spread is a layout where every position asks a question. The smallest spread has one position, so it is a good place to start.'));
  await p.ask('First you need something to ask. Which of these suits a single card?', [
    { text: 'What should I keep in mind today?', right: true },
    { text: 'Will I be happy?', no: w('A card cannot answer yes or no, and that is a lot to put on a piece of paper. Pick the open one.', 'A single card does not answer yes or no well. Choose the open question.') },
  ]);
  await p.say(w('Good. Open questions give the card room to be useful. Hold that one in your head.', 'Yes. An open question gives the card room to be useful. Keep that one in mind.'));
  await p.shuffle(w('Now shuffle. Tap the deck. There is no correct number of times, whatever the internet told you.', 'Tap the deck to shuffle. There is no correct number of times.'));
  p.layOut(spread, true);
  const [c] = await p.draw(1);
  await p.place(c, 0, 'Take the top card and lay it face down on the mark. Drag it there, or tap the mark.');
  await p.turn(c, 'Turn it over. Tap the card.');
  await p.say('Before you reach for a meaning, look at the picture. Who is in it, and what are they doing? Most of the meaning is already drawn there.', { hold: c });
  await p.read(c, spread.positions[0]);
  await p.say(`Now put it against your question. What should you keep in mind today? Something about ${c.card.keywords[0]}, perhaps. Say it in one sentence, in your own words.`, { button: 'I have my sentence' });
  await p.lay(c);
  await p.keywordQuiz(c);
  await p.say(w('That is a reading. Question, shuffle, one card, one honest sentence. Do it every morning and you will know the deck by autumn.', 'That is a full reading: a question, a shuffle, one card and one honest sentence. One card a day is a steady way to learn the deck.'), { button: 'Finish the lesson' });
}

async function threeCards(p, spread) {
  await p.say(w('Three cards now. The same card says different things depending on where it lands, so the order matters. Watch me first.', 'Now three cards. The same card says different things in different places, so the order matters. Watch the layout first.'));
  p.layOut(spread, true);
  await p.demo(spread, [
    'First card, on the left. The past: what shaped the situation.',
    'Second card, in the middle. The present: where things stand now.',
    w('Third card, on the right. Next: a direction, if things carry on as they are. I do not say future. I am not a weather service.', 'Third card, on the right. Next: a direction, if things carry on as they are. It is not a prediction.'),
  ]);
  await p.say(w('Left to right, like a sentence. Your turn, and I am taking the numbers away.', 'Left to right, like a sentence. Your turn, this time without the numbers.'));
  await p.shuffle('Shuffle first. Tap the deck.');
  p.layOut(spread, false);
  const cs = await p.draw(3), where = ['the past', 'the present', 'what comes next'];
  for (let i = 0; i < 3; i++) await p.place(cs[i], i, `Lay the card for ${where[i]}.`, { wrong: j => `That is the place for ${where[j]}. You are holding the card for ${where[i]}.` });
  await p.say(w('All three down, in order. Omen looks almost interested.', 'All three are down, in order.'));
  for (let i = 0; i < 3; i++) {
    await p.turn(cs[i], i ? 'Next card. Keep going left to right.' : 'Turn them one at a time, starting with the past.');
    await p.read(cs[i], spread.positions[i]);
    await p.lay(cs[i]);
  }
  await p.ask('Quick check. The middle card is asking about which of these?', [
    { text: 'What shaped the situation', no: w('That is the left card, the past. The middle is closer to home.', 'That is the left card, the past. The middle is about now.') },
    { text: 'Where things stand now', right: true },
    { text: 'Where it may be heading', no: 'That is the right card. The middle one is about today.' },
  ]);
  await p.say(p.pattern(cs));
  await p.say(`Now tell it as one line. I came from ${cs[0].card.keywords[0]}, I am in ${cs[1].card.keywords[0]}, and this may be heading towards ${cs[2].card.keywords[0]}. If your own version comes easily, the reading is hanging together.`, { button: 'I have my line' });
  await p.positionQuiz(spread);
  await p.say(w('Not bad. You laid it, turned it and made it say something. Three cards will carry most of the questions people bring you.', 'You laid it, turned it and read it. Three cards are enough for most questions.'), { button: 'Finish the lesson' });
}

// Unguided reading with any spread
export async function practice(p, spread) {
  await p.shuffle(`${spread.name}. Think of an open question, then shuffle.`);
  p.layOut(spread, false);
  const cs = await p.draw(spread.positions.length);
  for (const [i, c] of cs.entries()) await p.place(c, i, `Lay the card for "${spread.positions[i].label}".`, { wrong: j => `That is the place for "${spread.positions[j].label}". Try again.` });
  for (const [i, c] of cs.entries()) { await p.turn(c, `Turn "${spread.positions[i].label}".`); await p.read(c, spread.positions[i]); await p.lay(c); }
  if (cs.length > 1) await p.say(p.pattern(cs));
  await p.say(w('Sum it up in one sentence of your own. If you cannot, go back to the card that confuses you.', 'Sum it up in one sentence of your own. If that is hard, go back to the card that is least clear.'), { button: 'Clear the table' });
}
