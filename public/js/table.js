// The deck on the table: shuffling, dealing, dragging, turning and holding cards up.
import * as T from 'three';
import { TOP, paint, image, still } from './stage.js';

const CW = 0.15, CH = 0.26, THICK = 0.0025, SNAP = 0.13;
const NEAR = -0.41, FAR = -0.6, MID_Z = 0.06;   // deck position for small and large spreads
const AREA = { x: 0.08, z: -0.06, w: 1.08, h: 0.9 };                // where large spreads are fitted
const ease = k => k < 0.5 ? 4 * k ** 3 : 1 - ((-2 * k + 2) ** 3) / 2;

export function makeTable(stage) {
  const { scene, cam } = stage, geo = new T.BoxGeometry(CW, THICK, CH), edge = new T.MeshLambertMaterial({ color: '#efe6d2' });
  const backMap = paint(350, 607, (g, w, h) => { g.fillStyle = '#F6ECDA'; g.fillRect(0, 0, w, h); g.fillStyle = '#8E1B2F'; g.fillRect(20, 20, w - 40, h - 40); g.fillStyle = '#F6ECDA';
    for (let y = 0; y < 9; y++) for (let x = 0; x < 5; x++) { const a = 55 + x * 60, b = 63 + y * 60; g.beginPath(); g.moveTo(a, b - 22); g.lineTo(a + 15, b); g.lineTo(a, b + 22); g.lineTo(a - 15, b); g.fill(); } });
  const back = new T.MeshLambertMaterial({ map: backMap }), blank = new T.MeshLambertMaterial({ color: '#F6ECDA' });
  const tweens = new Set(), faces = new Map();
  const DECK = { x: NEAR, z: 0.06 };
  let slots = [], cards = [], size = 1, snap = SNAP, hidden = false, want = null, drag = null, glowDeck = false, carried = false;

  const pile = Array.from({ length: 16 }, (_, i) => { const m = new T.Mesh(geo, [edge, edge, back, back, edge, edge]); m.castShadow = m.receiveShadow = true; m.userData.home = { get x() { return DECK.x + (i % 3) * 0.001; }, y: TOP + 0.002 + i * 0.0026, z: DECK.z, r: 0.06 + (i % 4) * 0.012 }; scene.add(m); return m; });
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
  const named = card => new T.MeshLambertMaterial({ map: paint(350, 607, (g, w, h) => { g.fillStyle = '#F6ECDA'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8E1B2F'; g.lineWidth = 8; g.strokeRect(20, 20, w - 40, h - 40); g.fillStyle = '#2A1420'; g.font = '34px Ultra, serif'; g.textAlign = 'center'; card.name.split(' ').forEach((t, i) => g.fillText(t, w / 2, 240 + i * 46)); }) });

  function slotMap(label, hot, crossed) {
    return paint(300, 520, (g, w, h) => { g.strokeStyle = hot ? '#8E1B2F' : '#B79A8C'; g.lineWidth = hot ? 12 : 7; g.setLineDash([26, 16]); g.strokeRect(12, 12, w - 24, h - 24); if (hot) { g.fillStyle = 'rgba(142,27,47,.12)'; g.fillRect(12, 12, w - 24, h - 24); }
      if (label) { g.fillStyle = hot ? '#8E1B2F' : '#8A6A6A'; g.textAlign = 'center'; g.font = '130px Ultra, serif'; if (crossed) { g.translate(w / 2, h * 0.14); g.rotate(-Math.PI / 2); g.font = '100px Ultra, serif'; g.fillText(label, 0, 36); } else g.fillText(label, w / 2, h / 2 + 46); } });
  }
  function clearSlots() { slots.forEach(s => { scene.remove(s.mesh); s.maps.forEach(m => m.dispose()); s.mesh.material.dispose(); }); slots = []; }

  const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), -(TOP + 0.05)), v2 = new T.Vector2(), hitAt = new T.Vector3();
  function aim(e) { const r = e.target.getBoundingClientRect(); v2.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(v2, cam); }
  const hits = list => ray.intersectObjects(list)[0]?.object;
  const nearest = p => slots.map((s, i) => ({ i, d: Math.hypot(s.x - p.x, s.z - p.z) })).sort((a, b) => a.d - b.d)[0];

  const api = {
    cards: () => cards,
    // outlines for a spread; numbered or not
    layOut(spread, numbered, fit = false, blind = false) {
      clearSlots(); hidden = blind; DECK.x = fit ? FAR : NEAR; settlePile();
      const xs = spread.positions.map(p => p.x), ys = spread.positions.map(p => p.y), mid = a => (Math.min(...a) + Math.max(...a)) / 2, span = a => Math.max(...a) - Math.min(...a);
      size = fit ? Math.min(1, AREA.w / ((span(xs) + 1.15) * CW), AREA.h / ((span(ys) + 1.85) * CW)) : 1; snap = fit ? CW * size * 0.8 : SNAP;
      const spot = p => fit ? { x: AREA.x + (p.x - mid(xs)) * CW * size, z: AREA.z - (p.y - mid(ys)) * CW * size } : { x: p.x * CW, z: MID_Z - p.y * CW };
      slots = spread.positions.map((p, i) => { const { x, z } = spot(p), maps = [false, true].map(hot => slotMap(numbered ? String(i + 1) : '', hot, !!p.rot));
        const mesh = new T.Mesh(new T.PlaneGeometry(CW * 1.06, CH * 1.04), new T.MeshBasicMaterial({ map: maps[0], transparent: true, depthWrite: false })); mesh.rotation.set(-Math.PI / 2, 0, p.rot * Math.PI / 180); mesh.position.set(x, TOP + 0.0012 + i * 0.0001, z); mesh.scale.setScalar(size); mesh.visible = !blind; scene.add(mesh); return { x, z, rot: p.rot * Math.PI / 180, mesh, maps }; });
    },
    light(i) { slots.forEach((s, j) => { s.mesh.material.map = s.maps[j === i ? 1 : 0]; }); },
    async shuffle(sound) {
      for (let n = 0; n < 2; n++) { sound(); await tween(620, k => pile.forEach((m, i) => { const h = m.userData.home, s = Math.sin(k * Math.PI), side = i % 2 ? 1 : -1; m.position.set(h.x + side * s * 0.09, h.y + s * (0.02 + i * 0.004), h.z); m.rotation.set(0, h.r + side * s * 0.25, side * s * -0.25); })); }
      settlePile();
    },
    // bring the next card out of the deck, face down
    async ready(card) {
      const m = new T.Mesh(geo, [edge, edge, blank, back, edge, edge]); m.castShadow = m.receiveShadow = true; const d = deckTop(); m.position.set(d.x, d.y, d.z); m.rotation.set(0, 0.06, Math.PI); scene.add(m);
      const c = { card, mesh: m, slot: -1, up: false }; cards.push(c); m.material[2] = await faceOf(card); return c;
    },
    // a face-down card with no picture, for the race
    readyPlain() { const m = new T.Mesh(geo, [edge, edge, blank, back, edge, edge]), d = deckTop(); m.castShadow = m.receiveShadow = true; m.position.set(d.x, d.y, d.z); m.rotation.set(0, 0.06, Math.PI); m.scale.setScalar(size); scene.add(m); const c = { card: null, mesh: m, slot: -1, up: false }; cards.push(c); return c; },
    // hold one card up for the memory game, then slide it back into the deck
    async show(card) { const c = await api.ready(card); c.up = true; await api.hold(c); },
    async putAway() { const c = cards.at(-1); if (!c) return; await move(c.mesh, { ...deckTop(), rot: [0, 0.06, Math.PI] }, 300, 0); scene.remove(c.mesh); cards = cards.filter(x => x !== c); },
    // show the numbered answer after a lost race
    reveal(spread) { cards.forEach(c => scene.remove(c.mesh)); cards = []; const s = size < 1 || DECK.x === FAR; api.layOut(spread, true, s); },
    async place(c, i, ms) { const s = slots[i]; c.slot = i; await move(c.mesh, { x: s.x, y: TOP + 0.003 + (s.rot ? 0.003 : 0), z: s.z, rot: [0, s.rot, c.up ? 0 : Math.PI], size }, ms, 0.12 * size); },
    home(c) { const d = deckTop(); return move(c.mesh, { ...d, rot: [0, 0.06, Math.PI] }, 380, 0.05); },
    async turn(c) { c.up = true; await move(c.mesh, { x: c.mesh.position.x, y: c.mesh.position.y, z: c.mesh.position.z, rot: [0, c.mesh.rotation.y, 0] }, 520, 0.12); },
    // hold a card up to the player, then lay it back
    hold(c) { const tall = cam.aspect < 0.85; return move(c.mesh, { x: 0, y: tall ? 1.449 : 1.41, z: tall ? 0.5 : 0.445, rot: [0.977, 0, 0] }, 560, 0); },
    lay(c) { const s = slots[c.slot]; return move(c.mesh, { x: s.x, y: TOP + 0.003 + (s.rot ? 0.003 : 0), z: s.z, rot: [0, s.rot, 0] }, 460, 0); },
    async gather() { await Promise.all(cards.map((c, i) => move(c.mesh, { ...deckTop(), rot: [0, 0.06, Math.PI] }, 420 + i * 60, 0.08))); api.clear(); },
    clear() { drag = null; want = null; tweens.clear(); cards.forEach(c => scene.remove(c.mesh)); cards = []; clearSlots(); size = 1; hidden = false; DECK.x = NEAR; settlePile(); glowDeck = false; },

    // what the player may do next: {type:'deck'} | {type:'place', card, index, done, wrong} | {type:'turn', card}
    expect(w) { want = w; carried = false; glowDeck = w?.type === 'deck' || w?.type === 'place'; },
    down(e) {
      aim(e); if (!want) return false;
      if (want.type === 'deck' && hits(pile)) { want.done(); return true; }
      if (want.type === 'turn' && hits(cards.filter(c => !c.up).map(c => c.mesh))) { const m = hits(cards.map(c => c.mesh)); m === want.card.mesh ? want.done() : want.wrong(); return true; }
      if (want.type === 'place') {
        if (hits([want.card.mesh, ...pile])) { drag = { c: want.card, moved: false }; return true; }
        const s = !hidden && hits(slots.map(s => s.mesh)); if (s) { land(want.card, s.position); return true; }
        if (hidden && ray.ray.intersectPlane(plane, hitAt) && Math.abs(hitAt.x) < 0.82 && hitAt.z > -0.66 && hitAt.z < 0.5) { land(want.card, hitAt); return true; }
      }
      return false;
    },
    drag(e) { if (!drag) return; aim(e); if (ray.ray.intersectPlane(plane, hitAt)) { drag.moved = true; drag.c.mesh.position.set(T.MathUtils.clamp(hitAt.x, -0.8, 0.8), TOP + 0.05, T.MathUtils.clamp(hitAt.z, -0.6, 0.45)); drag.c.mesh.rotation.set(0, 0, Math.PI); } },
    up() { if (!drag) return; const { c, moved } = drag; drag = null; if (!moved || !want) return; land(c, c.mesh.position, true); },
    // keyboard: arrows slide the card, Enter lays it
    key(k) { if (want?.type !== 'place') return false; const m = want.card.mesh, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k]; if (d) { carried = true; m.position.set(T.MathUtils.clamp(m.position.x + d[0] * 0.03, -0.8, 0.8), TOP + 0.05, T.MathUtils.clamp(m.position.z + d[1] * 0.03, -0.6, 0.45)); return true; } if (k === 'Enter' && carried) { land(want.card, m.position); return true; } return false; },
    hot(e) { aim(e); if (!want) return false; const l = want.type === 'deck' ? pile : want.type === 'turn' ? [want.card.mesh] : [want.card.mesh, ...pile, ...slots.map(s => s.mesh)]; return !!hits(l); },
    dragging: () => !!drag,
    frame(t) {
      const now = performance.now(), held = drag || carried;
      for (const w of [...tweens]) { const k = Math.min(1, (now - w.t0) / w.ms); w.step(k); if (k === 1) { tweens.delete(w); w.done(); } }
      const lift = glowDeck && !still && !tweens.size ? (Math.sin(t * 3.4) + 1) * 0.004 : 0, m = want?.type === 'place' && !held ? want.card.mesh : pile.at(-1);
      if (glowDeck && !tweens.size && !held) m.position.y = (m === pile.at(-1) ? m.userData.home.y : deckTop().y) + lift;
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
