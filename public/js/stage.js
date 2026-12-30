// The toy theatre: scenery, camera, Vesper, Omen and the front curtain.
import * as T from 'three';

export const TOP = 0.76;                 // table height
// A phone held upright is the main layout; everything else is the wide one.
const tallQuery = matchMedia('(max-aspect-ratio: 4/5)');
export const tall = () => tallQuery.matches;
export const onTurn = f => tallQuery.addEventListener('change', f);
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const INK = '#2A1420', OX = '#8E1B2F', DEEP = '#6d1122', BONE = '#F6ECDA', ROSE = '#D98C94', PLUM = '#5B3A5E', GILT = '#C4A265';

export function paint(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
export const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Could not load ' + src)); i.src = src; });
const paper = (color, o = {}) => new T.MeshLambertMaterial({ color, side: T.DoubleSide, ...o });

function ogive(w, h) {
  const s = new T.Shape(), r = w / 2, k = h * 0.52;
  s.moveTo(-r, 0); s.lineTo(-r, k); s.quadraticCurveTo(-r, h * 0.82, 0, h); s.quadraticCurveTo(r, h * 0.82, r, k); s.lineTo(r, 0); s.closePath();
  return s;
}
// a drawn figure as a paper cut-out with a pale border
function cutTexture(img) {
  const pad = 40, W = 800, H = Math.round(W * img.height / img.width), w = W + pad * 2, h = H + pad * 2;
  return paint(w, h, g => {
    for (let a = 0; a < 32; a++) g.drawImage(img, pad + Math.cos(a / 16 * Math.PI) * 13, pad + Math.sin(a / 16 * Math.PI) * 13, W, H);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = BONE; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over'; g.drawImage(img, pad, pad, W, H);
  });
}
function figure(tex, height) {
  const { width, height: h } = tex.image;
  const m = new T.Mesh(new T.PlaneGeometry(height * width / h, height), new T.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.4, side: T.DoubleSide }));
  m.castShadow = true;
  return m;
}

export async function makeStage(canvas) {
  const R = new T.WebGLRenderer({ canvas, antialias: true });
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  R.setPixelRatio(Math.min(devicePixelRatio, 2));
  const S = new T.Scene(), cam = new T.PerspectiveCamera(56, 1, 0.05, 30);
  S.background = new T.Color('#EADCC3');
  S.add(new T.HemisphereLight('#fff6e6', '#d8b8a0', 2.1));
  const sun = new T.DirectionalLight('#fff1d8', 2.3); sun.position.set(-1.2, 3, 3.4); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2 }); sun.shadow.mapSize.setScalar(tall() ? 1024 : 2048); sun.shadow.normalBias = 0.012; sun.shadow.bias = -0.0004;
  S.add(sun);

  const add = (parent, geo, material, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const sheet = (shape, color, x, y, z) => add(S, new T.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false, curveSegments: 40 }), paper(color), x, y, z);

  // sky, moon disc, hills, chapels
  const rays = paint(1024, 540, (g, w, h) => { g.fillStyle = '#E9B7A4'; g.fillRect(0, 0, w, h); g.fillStyle = '#F2CDB6'; for (let i = 0; i < 18; i++) { g.beginPath(); g.moveTo(w / 2, h * 0.52); g.arc(w / 2, h * 0.52, 900, i * Math.PI / 9, (i + 0.5) * Math.PI / 9); g.fill(); } });
  add(S, new T.PlaneGeometry(9.5, 5), paper('#ffffff', { map: rays }), 0, 1.8, -2.6);
  add(S, new T.CylinderGeometry(0.72, 0.72, 0.02, 64), paper(BONE), 0, 1.62, -2.45).rotation.x = Math.PI / 2;
  const hill = (a, b, c) => { const s = new T.Shape(); s.moveTo(-3, -1); s.lineTo(-3, a); s.bezierCurveTo(-1.6, b, -0.6, a - 0.3, 0, a - 0.12); s.bezierCurveTo(1, c, 2, b, 3, a); s.lineTo(3, -1); return s; };
  sheet(hill(1.15, 1.6, 0.9), ROSE, 0, 0, -2.2).scale.x = 1.7; sheet(hill(0.95, 1.1, 1.25), PLUM, 0, 0, -1.95).scale.x = 1.7;
  for (const [x, h] of [[-1.42, 1], [-1.12, 0.72], [1.2, 0.85], [1.5, 1.1]]) { sheet(ogive(0.24, h), INK, x, 0.85, -1.8); sheet(ogive(0.07, 0.18), '#F2C58E', x, 0.85 + h * 0.4, -1.78); }

  // clouds and stars on strings
  const cloud = new T.Shape(); cloud.moveTo(-0.3, 0); cloud.absarc(-0.17, 0.02, 0.11, Math.PI, 0.3, true); cloud.absarc(0.03, 0.08, 0.14, Math.PI * 0.8, 0.2, true); cloud.absarc(0.22, 0.02, 0.09, Math.PI * 0.7, 0, true); cloud.closePath();
  const star = new T.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.032 : 0.08, a = i * Math.PI / 5 + Math.PI / 2; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } star.closePath();
  const hung = [[cloud, BONE, -0.85, 1.8, -1.5], [cloud, BONE, 0.9, 1.7, -1.6], [star, OX, -0.5, 1.72, -1.3], [star, OX, 0.56, 1.8, -1.3], [star, GILT, 1.1, 1.5, -1.2], [star, GILT, -1.02, 1.42, -1.2]].map(([sh, c, x, y, z]) => {
    const g = new T.Group(); g.position.set(x, 3.2, z); S.add(g);
    add(g, new T.ExtrudeGeometry(sh, { depth: 0.01, bevelEnabled: false }), paper(c), 0, y - 3.2, 0); add(g, new T.BoxGeometry(0.004, 3.2 - y, 0.004), paper(INK), 0, (y - 3.2) / 2, 0);
    return g;
  });

  // side drapes and pelmet
  for (const d of [-1, 1]) {
    const s = new T.Shape(); s.moveTo(0, 2.7); s.lineTo(1.1, 2.7); s.lineTo(1.1, 0); s.lineTo(0.62, 0); s.bezierCurveTo(0.7, 0.6, 0.75, 0.9, 0.7, 1.15); s.bezierCurveTo(0.55, 1.7, 0.2, 2.1, 0, 2.7);
    sheet(s, OX, d * 0.95, 0.1, -0.85).scale.x = d;
    for (let i = 0; i < 4; i++) { const f = new T.Shape(), x = 0.35 + i * 0.2; f.moveTo(x, 2.7); f.quadraticCurveTo(x + 0.1, 1.9, 0.82 + i * 0.07, 1.2); f.lineTo(0.84 + i * 0.07, 1.2); f.quadraticCurveTo(x + 0.14, 1.9, x + 0.05, 2.7); sheet(f, DEEP, d * 0.95, 0.1, -0.835).scale.x = d; }
    add(S, new T.BoxGeometry(0.42, 0.06, 0.03), paper(GILT), d * 1.83, 1.27, -0.82);
  }
  const pel = new T.Shape(); pel.moveTo(-2.4, 0.6); pel.lineTo(2.4, 0.6); pel.lineTo(2.4, 0); for (let i = 0; i < 12; i++) { const x = 2.4 - i * 0.4; pel.quadraticCurveTo(x - 0.2, -0.24, x - 0.4, 0); } pel.closePath();
  sheet(pel, OX, 0, 1.98, -0.8); sheet(pel, BONE, 0, 1.93, -0.825);

  // table
  const topFor = (w0, h0) => paint(w0, h0, (g, w, h) => { g.fillStyle = BONE; g.fillRect(0, 0, w, h); g.strokeStyle = OX; g.lineWidth = 14; g.strokeRect(34, 34, w - 68, h - 68); g.lineWidth = 4; g.strokeRect(58, 58, w - 116, h - 116);
    g.fillStyle = OX; for (const [x, y] of [[96, 96], [w - 96, 96], [96, h - 96], [w - 96, h - 96]]) { g.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 10 : 26, a = i * Math.PI / 8; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); } });
  const b = paper(BONE), board = (w, d, z, tex) => add(S, new T.BoxGeometry(w, 0.02, d), [b, b, paper('#ffffff', { map: tex }), b, b, b], 0, TOP - 0.01, z);
  const wide = board(1.7, 1.2, -0.08, topFor(1024, 724)), narrow = board(1.06, 1.28, -0.02, topFor(848, 1024));
  add(S, new T.PlaneGeometry(8, 6), paper('#C99F86'), 0, 0, -1).rotation.x = -Math.PI / 2;

  // Vesper and Omen
  const [idle, blink, talk, cat] = (await Promise.all(['vesper', 'vesper-blink', 'vesper-talk', 'omen'].map(n => image(`assets/${n}.svg`)))).map(cutTexture);
  const vesper = figure(idle, 1.2); vesper.position.set(0, 1.12, -0.9); S.add(vesper);
  const omen = figure(cat, 0.37); omen.position.set(0.52, TOP + 0.17, -0.52); S.add(omen);

  // front curtain, two paper panels that slide apart
  const folds = paint(512, 512, g => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? OX : DEEP; g.fillRect(i * 32, 0, 32, 512); } g.fillStyle = GILT; g.fillRect(0, 440, 512, 14); });
  const curtain = [-1, 1].map(d => { const m = new T.Mesh(new T.PlaneGeometry(1.5, 1.6), new T.MeshBasicMaterial({ map: folds })); m.position.set(d * 0.75, 1.3, 0.56); m.rotation.x = -0.3; S.add(m); return m; });

  let openTo = 0, open = 0, talkUntil = 0, yaw = 0, pitch = 0, close = 0, closeTo = 0, above = 0, aboveTo = 0;
  // camera poses: height, distance back, tilt down in radians
  const POSES = { tall: { base: [1.62, 1.12, 0.42], lean: [1.7, 0.95, 0.54] }, wide: { base: [1.55, 1, 0.33], lean: [1.65, 0.8, 0.6], over: [1.97, 0.6, 1.075] } };
  const pose = { base: null, lean: null, over: null };
  // back away just far enough that a whole upright table fits across the screen
  function pickPoses() {
    const p = tall() ? POSES.tall : POSES.wide; Object.assign(pose, p);
    if (tall()) { const v = 2 * Math.tan(T.MathUtils.degToRad(cam.fov / 2)), d = Math.max(1.13 / (v * cam.aspect), 1.44 / v) * 1.03, tilt = 1.25; pose.over = [TOP + Math.sin(tilt) * d, Math.cos(tilt) * d - 0.09, tilt]; }
    wide.visible = !tall(); narrow.visible = tall();
  }
  const size = () => { const { clientWidth: w, clientHeight: h } = canvas.parentElement; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.fov = tall() ? 70 : w / h < 1.2 ? 62 : 56; cam.updateProjectionMatrix(); pickPoses(); };
  const watchSize = new ResizeObserver(size); watchSize.observe(canvas.parentElement); size();

  return {
    scene: S, cam, omen, vesper,
    curtain(o) { openTo = o ? 1 : 0; if (still) open = openTo; },
    talk(ms) { talkUntil = performance.now() + ms; },
    lean(v) { closeTo = v; },
    // where a card held up to the player goes, filling about two thirds of the view
    holdPose() { const [y, z, tilt] = pose.lean, d = 0.27 / (2 * Math.tan(T.MathUtils.degToRad(cam.fov / 2)) * (tall() ? 0.74 : 0.6)); return { x: 0, y: y - Math.sin(tilt) * d, z: z - Math.cos(tilt) * d, rot: [Math.PI / 2 - tilt, 0, 0], size: 1 }; },
    // look down on the whole table, for large spreads
    over(v) { aboveTo = v; },
    look(dx, dy) { yaw = T.MathUtils.clamp(yaw + dx, -0.6, 0.6); pitch = T.MathUtils.clamp(pitch + dy, -0.4, 0.3); },
    settle() { yaw = pitch = 0; },
    frame(t, dt) {
      open = T.MathUtils.damp(open, openTo, 2.6, dt); close = still ? closeTo : T.MathUtils.damp(close, closeTo, 5, dt); above = still ? aboveTo : T.MathUtils.damp(above, aboveTo, 4, dt);
      omen.position.x = tall() ? 0.37 + above * 0.4 : 0.52 + above * 0.27;
      curtain.forEach((m, i) => { m.position.x = (i ? 1 : -1) * (0.75 + open * 1.6); m.visible = open < 0.985; });
      const speaking = performance.now() < talkUntil && !still && Math.floor(t * 8) % 2 === 0;
      const map = speaking ? talk : !still && t % 4.7 < 0.14 ? blink : idle;
      if (vesper.material.map !== map) vesper.material.map = map;
      if (!still) { hung.forEach((g, i) => { g.rotation.z = Math.sin(t * 0.7 + i * 1.7) * 0.02; }); vesper.rotation.z = Math.sin(t * 0.8) * 0.008; }
      const mixed = i => T.MathUtils.lerp(T.MathUtils.lerp(pose.base[i], pose.lean[i], close), pose.over[i], above), free = 1 - above;
      cam.position.set(0, mixed(0), mixed(1)); cam.rotation.set(-mixed(2) + pitch * free, yaw * free, 0, 'YXZ'); cam.updateMatrixWorld();
      R.render(S, cam);
    },
  };
}
