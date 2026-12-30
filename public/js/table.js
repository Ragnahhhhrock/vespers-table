// The deck on the table: shuffling, dealing, dragging, turning and holding cards up.
import * as T from 'three';
import { TOP, paint, image, still, tall } from './kit.js';
import { LOOK } from './look.js';

const CW = 0.15, CH = 0.26, THICK = 0.0025;
// Where the deck sits and where a spread is fitted. Upright, the deck is under your thumb and cards are as large as the table allows.
const ROOM = {
  tall: { near: { deck: [0, 0.46], x: 0, z: -0.08, w: 0.98, h: 0.6, max: 1.5 }, far: { deck: [0, 0.46], x: 0, z: -0.16, w: 1, h: 0.88, max: 1.3 } },
  wide: { near: { deck: [-0.41, 0.06], x: 0, z: 0.06, w: 9, h: 9, max: 1 }, far: { deck: [-0.6, 0.06], x: 0.08, z: -0.06, w: 1.08, h: 0.9, max: 1 } },
};
const room = far => ROOM[tall() ? 'tall' : 'wide'][far ? 'far' : 'near'];
const ease = k => k < 0.5 ? 4 * k ** 3 : 1 - ((-2 * k + 2) ** 3) / 2;

export async function makeTable(stage) {
  const { scene, cam } = stage, geo = new T.BoxGeometry(CW, THICK, CH), edge = new T.MeshLambertMaterial({ color: LOOK.edge });
  const art = LOOK.back && await image(LOOK.back);
  const backMap = paint(350, 607, (g, w, h) => { if (art) { g.fillStyle = '#141a38'; g.fillRect(0, 0, w, h); g.drawImage(art, 0, 0, w, h); return; } g.fillStyle = '#F6ECDA'; g.fillRect(0, 0, w, h); g.fillStyle = '#8E1B2F'; g.fillRect(20, 20, w - 40, h - 40); g.fillStyle = '#F6ECDA';
    for (let y = 0; y < 9; y++) for (let x = 0; x < 5; x++) { const a = 55 + x * 60, b = 63 + y * 60; g.beginPath(); g.moveTo(a, b - 22); g.lineTo(a + 15, b); g.lineTo(a, b + 22); g.lineTo(a - 15, b); g.fill(); } });
  const back = new T.MeshLambertMaterial({ map: backMap }), blank = new T.MeshLambertMaterial({ color: LOOK.card });
  const tweens = new Set(), faces = new Map();
  const DECK = { x: 0, z: 0 }, seat = far => { [DECK.x, DECK.z] = room(far).deck; }; seat(false);
  let slots = [], cards = [], size = 1, snap = 0.12, plan = null, hidden = false, want = null, drag = null, glowDeck = false, carried = false;

  const pile = Array.from({ length: 16 }, (_, i) => { const m = new T.Mesh(geo, [edge, edge, back, back, edge, edge]); m.castShadow = m.receiveShadow = true; m.userData.home = { get x() { return DECK.x + (i % 3) * 0.001; }, y: TOP + 0.002 + i * 0.0026, get z() { return DECK.z; }, r: 0.06 + (i % 4) * 0.012 }; scene.add(m); return m; });
  const settlePile = () => pile.forEach(m => { const h = m.userData.home; m.position.set(h.x, h.y, h.z); m.rotation.set(0, h.r, 0); }); settlePile();
  const deckTop = () => ({ x: DECK.x, y: TOP + 0.048, z: DECK.z });

  function tween(ms, step) {
    if (still) { step(1); return Promise.resolve(); }
    return new Promise(done => { tweens.add({ t0: performance.now(), ms, step, done }); });
  }
  function move(m, to, ms = 520, lift = 0.12) {
    const p = m.position.clone(), s = m.scale.x, big = to.size ?? s, r = [m.rotation.x, m.rotation.y, m.rotation.z], q = to.rot ?? r;
    return tween(ms, k => { const e = ease(k); m.position.set(p.x + (to.x - p.x) * e, p.y + (to.y - p.y) * e + Math.sin(k * Math.PI) * lift, p.z + (to.z - p.z) * e); m.scale.setScalar(s + (big - s) * e); m.rotation.set(r[0] + (q[0] - r[0]) * e, r[1] + (q[1] - r[1]) * e, r[2] + (q[2] - r[2]) * e); });
  }
  async function faceOf(card) {
    if (!faces.has(card.id)) faces.set(card.id, image(`assets/cards/${card.id}.jpg`).then(img => new T.MeshLambertMaterial({ map: paint(520, 901, (g, w, h) => { g.fillStyle = '#F3EAD6'; g.fillRect(0, 0, w, h); g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 26); g.clip(); g.drawImage(img, 0, 0, w, h); }), emissive: '#ffffff', emissiveIntensity: 0.04 })).catch(() => { faces.delete(card.id); return named(card); }));
    return faces.get(card.id);
  }
  // if a scan fails to load the lesson still works with a lettered card
  const named = card => new T.MeshLambertMaterial({ map: paint(350, 607, (g, w, h) => { g.fillStyle = LOOK.card; g.fillRect(0, 0, w, h); g.strokeStyle = LOOK.accent; g.lineWidth = 8; g.strokeRect(20, 20, w - 40, h - 40); g.fillStyle = LOOK.ink; g.font = LOOK.font(34); g.textAlign = 'center'; card.name.split(' ').forEach((t, i) => g.fillText(t, w / 2, 240 + i * 46)); }) });

  function slotMap(label, hot, crossed) {
    return paint(300, 520, (g, w, h) => { g.strokeStyle = hot ? LOOK.accent : LOOK.slot; g.lineWidth = hot ? 12 : 7; g.setLineDash([26, 16]); g.strokeRect(12, 12, w - 24, h - 24); if (hot) { g.fillStyle = LOOK.wash; g.fillRect(12, 12, w - 24, h - 24); }
      if (label) { g.fillStyle = hot ? LOOK.accent : LOOK.label; g.textAlign = 'center'; g.font = LOOK.font(130); if (crossed) { g.translate(w / 2, h * 0.14); g.rotate(-Math.PI / 2); g.font = LOOK.font(100); g.fillText(label, 0, 36); } else g.fillText(label, w / 2, h / 2 + 46); } });
  }
  function clearSlots() { slots.forEach(s => { scene.remove(s.mesh); s.maps.forEach(m => m.dispose()); s.mesh.material.dispose(); }); slots = []; }

  const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), -(TOP + 0.05)), v2 = new T.Vector2(), hitAt = new T.Vector3();
  function aim(e) { const r = e.target.getBoundingClientRect(); v2.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(v2, cam); }
  const hits = list => ray.intersectObjects(list)[0]?.object;
  const nearest = p => slots.map((s, i) => ({ i, d: Math.hypot(s.x - p.x, s.z - p.z) })).sort((a, b) => a.d - b.d)[0];

  // size the cards to the room and return where each position lands
  function fitting(spread, fit) {
    const a = room(fit), xs = spread.positions.map(p => p.x), ys = spread.positions.map(p => p.y), mid = v => (Math.min(...v) + Math.max(...v)) / 2, span = v => Math.max(...v) - Math.min(...v);
    size = Math.min(a.max, a.w / ((span(xs) + 1.15) * CW), a.h / ((span(ys) + 1.85) * CW)); snap = CW * size * 0.8;
    return p => ({ x: a.x + (p.x - mid(xs)) * CW * size, z: a.z - (p.y - mid(ys)) * CW * size });
  }

  // a reversed card is held up reversed
  const held = c => { const p = stage.holdPose(); return { ...p, rot: [p.rot[0], c.spin, 0] }; };

  const api = {
    cards: () => cards,
    // outlines for a spread; numbered or not
    layOut(spread, numbered, fit = false, blind = false) {
      clearSlots(); hidden = blind; plan = { spread, fit }; seat(fit); settlePile();
      const spot = fitting(spread, fit);
      slots = spread.positions.map((p, i) => { const { x, z } = spot(p), maps = [false, true].map(hot => slotMap(numbered ? String(i + 1) : '', hot, !!p.rot));
        const mesh = new T.Mesh(new T.PlaneGeometry(CW * 1.06, CH * 1.04), new T.MeshBasicMaterial({ map: maps[0], transparent: true, depthWrite: false })); mesh.rotation.set(-Math.PI / 2, 0, p.rot * Math.PI / 180); mesh.position.set(x, TOP + 0.0012 + i * 0.0001, z); mesh.scale.setScalar(size); mesh.visible = !blind; scene.add(mesh); return { x, z, rot: p.rot * Math.PI / 180, mesh, maps }; });
    },
    // the phone was turned: move everything to the new layout
    relayout() {
      seat(!!plan?.fit); settlePile(); if (!plan) return; const spot = fitting(plan.spread, plan.fit);
      slots.forEach((s, i) => { Object.assign(s, spot(plan.spread.positions[i])); s.mesh.position.x = s.x; s.mesh.position.z = s.z; s.mesh.scale.setScalar(size); });
      cards.forEach(c => { const s = slots[c.slot], p = c.held ? held(c) : null; if (p) { c.mesh.position.set(p.x, p.y, p.z); c.mesh.rotation.set(...p.rot); } else if (s) { c.mesh.position.set(s.x, TOP + (s.rot ? 0.006 : 0.003), s.z); c.mesh.scale.setScalar(size); } else { const d = deckTop(); c.mesh.position.set(d.x, d.y, d.z); } });
    },
    light(i) { slots.forEach((s, j) => { s.mesh.material.map = s.maps[j === i ? 1 : 0]; }); },
    async shuffle(sound) {
      for (let n = 0; n < 2; n++) { sound(); await tween(620, k => pile.forEach((m, i) => { const h = m.userData.home, s = Math.sin(k * Math.PI), side = i % 2 ? 1 : -1; m.position.set(h.x + side * s * 0.09, h.y + s * (0.02 + i * 0.004), h.z); m.rotation.set(0, h.r + side * s * 0.25, side * s * -0.25); })); }
      settlePile();
    },
    // bring the next card out of the deck, face down
    async ready(card, reversed = false) {
      const m = new T.Mesh(geo, [edge, edge, blank, back, edge, edge]); m.castShadow = m.receiveShadow = true; const d = deckTop(); m.position.set(d.x, d.y, d.z); m.rotation.set(0, 0.06, Math.PI); scene.add(m);
      const c = { card, mesh: m, slot: -1, up: false, spin: reversed ? Math.PI : 0 }; cards.push(c); m.material[2] = await faceOf(card); return c;
    },
    // a face-down card with no picture, for the race
    readyPlain() { const m = new T.Mesh(geo, [edge, edge, blank, back, edge, edge]), d = deckTop(); m.castShadow = m.receiveShadow = true; m.position.set(d.x, d.y, d.z); m.rotation.set(0, 0.06, Math.PI); scene.add(m); m.scale.setScalar(Math.min(1, size)); const c = { card: null, mesh: m, slot: -1, up: false, spin: 0 }; cards.push(c); return c; },
    // hold one card up for the memory game, then slide it back into the deck
    async show(card) { const c = await api.ready(card); c.up = true; await api.hold(c); },
    async putAway() { const c = cards.at(-1); if (!c) return; await move(c.mesh, { ...deckTop(), rot: [0, 0.06, Math.PI] }, 300, 0); scene.remove(c.mesh); cards = cards.filter(x => x !== c); },
    // show the numbered answer after a lost race
    reveal(spread) { cards.forEach(c => scene.remove(c.mesh)); cards = []; api.layOut(spread, true, plan.fit); },
    async place(c, i, ms) { const s = slots[i]; c.slot = i; await move(c.mesh, { x: s.x, y: TOP + 0.003 + (s.rot ? 0.003 : 0), z: s.z, rot: [0, s.rot + c.spin, c.up ? 0 : Math.PI], size }, ms, 0.12 * size); },
    home(c) { const d = deckTop(); return move(c.mesh, { ...d, rot: [0, 0.06, Math.PI] }, 300, 0.05); },
    async turn(c) { c.up = true; await move(c.mesh, { x: c.mesh.position.x, y: c.mesh.position.y, z: c.mesh.position.z, rot: [0, c.mesh.rotation.y, 0] }, 520, 0.12); },
    // hold a card up to the player, then lay it back
    hold(c) { c.held = true; return move(c.mesh, held(c), 560, 0); },
    lay(c) { const s = slots[c.slot]; c.held = false; return move(c.mesh, { x: s.x, y: TOP + 0.003 + (s.rot ? 0.003 : 0), z: s.z, rot: [0, s.rot + c.spin, 0], size }, 460, 0); },
    async gather() { await Promise.all(cards.map((c, i) => move(c.mesh, { ...deckTop(), rot: [0, 0.06, Math.PI], size: 1 }, 420 + i * 60, 0.08))); api.clear(); },
    clear() { drag = null; want = null; tweens.clear(); cards.forEach(c => scene.remove(c.mesh)); cards = []; clearSlots(); size = 1; plan = null; hidden = false; seat(false); settlePile(); glowDeck = false; },

    // what the player may do next: {type:'deck'} | {type:'place', card, index, done, wrong} | {type:'turn', card}
    expect(w) { want = w; carried = false; glowDeck = w?.type === 'deck' || w?.type === 'place'; },
    down(e) {
      aim(e); if (!want) return false;
      if (want.type === 'deck' && hits(pile)) { want.done(); return true; }
      if (want.type === 'turn' && hits(cards.filter(c => !c.up).map(c => c.mesh))) { const m = hits(cards.map(c => c.mesh)); m === want.card.mesh ? want.done() : want.wrong(); return true; }
      if (want.type === 'place') {
        if (hits([want.card.mesh, ...pile])) { drag = { c: want.card, moved: false, lift: e.pointerType === 'touch' ? 0.11 : 0 }; return true; }
        const s = !hidden && hits(slots.map(s => s.mesh)); if (s) { land(want.card, s.position); return true; }
        // near misses count: small outlines are hard to hit with a thumb
        if (!hidden && ray.ray.intersectPlane(plane, hitAt)) { const n = nearest(hitAt); if (n && n.d < snap * 1.4) { land(want.card, slots[n.i]); return true; } }
        if (hidden && ray.ray.intersectPlane(plane, hitAt) && Math.abs(hitAt.x) < 0.82 && hitAt.z > -0.66 && hitAt.z < 0.5) { land(want.card, hitAt); return true; }
      }
      return false;
    },
    drag(e) { if (!drag) return; aim(e); if (ray.ray.intersectPlane(plane, hitAt)) { drag.moved = true; drag.c.mesh.scale.setScalar(size); drag.c.mesh.position.set(T.MathUtils.clamp(hitAt.x, -0.8, 0.8), TOP + 0.05, T.MathUtils.clamp(hitAt.z - drag.lift, -0.62, 0.5));  /* a finger would hide the card, so it floats just above */ drag.c.mesh.rotation.set(0, 0, Math.PI); } },
    up() { if (!drag) return; const { c, moved } = drag; drag = null; if (!moved || !want) return; land(c, c.mesh.position, true); },
    // keyboard: arrows slide the card, Enter lays it
    key(k) { if (want?.type !== 'place') return false; const m = want.card.mesh, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k]; if (d) { carried = true; m.position.set(T.MathUtils.clamp(m.position.x + d[0] * 0.03, -0.8, 0.8), TOP + 0.05, T.MathUtils.clamp(m.position.z + d[1] * 0.03, -0.6, 0.45)); return true; } if (k === 'Enter' && carried) { land(want.card, m.position); return true; } return false; },
    hot(e) { aim(e); if (!want) return false; const l = want.type === 'deck' ? pile : want.type === 'turn' ? [want.card.mesh] : [want.card.mesh, ...pile, ...slots.map(s => s.mesh)]; return !!hits(l); },
    dragging: () => !!drag,
    frame(t) {
      const now = performance.now(), busy = drag || carried;
      // the view changes size with the words below it, so a held card keeps up
      if (!tweens.size) for (const c of cards) if (c.held) { const p = held(c); c.mesh.position.set(p.x, p.y, p.z); c.mesh.rotation.set(...p.rot); }
      for (const w of [...tweens]) { const k = Math.min(1, (now - w.t0) / w.ms); w.step(k); if (k === 1) { tweens.delete(w); w.done(); } }
      const lift = glowDeck && !still && !tweens.size ? (Math.sin(t * 3.4) + 1) * 0.004 : 0, m = want?.type === 'place' && !busy ? want.card.mesh : pile.at(-1);
      if (glowDeck && !tweens.size && !busy) m.position.y = (m === pile.at(-1) ? m.userData.home.y : deckTop().y) + lift;
    },
    // screen position of a table point, for tests
    screen(what) { const v = what === 'deck' ? new T.Vector3(DECK.x, TOP + 0.05, DECK.z) : new T.Vector3(slots[what].x, TOP, slots[what].z); v.project(cam); const r = document.getElementById('c').getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; },
  };
  // decide where a card was laid. Two places can share a spot (the Celtic Cross), so the expected one wins a tie.
  function land(c, at, soft) {
    const w = want, d = s => Math.hypot(s.x - at.x, s.z - at.z), aim = d(slots[w.index]), n = nearest(at); carried = false;
    if (aim < snap && aim <= n.d + 1e-6) { w.done(); return; }
    api.home(c); if (n.d < snap) w.wrong(n.i); else if (!soft || hidden) { if (Math.hypot(at.x - DECK.x, at.z - DECK.z) > 0.12) w.wrong(-1); }
  }
  return api;
}
