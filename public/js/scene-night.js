// readmyspread's night sky: stars, the faded zodiac wheel, the reader inside a slow ring of card backs, and a gold-edged table.
// Colours match css/tokens.css.
import * as T from 'three';
import { TOP, paint, image, still, tall } from './kit.js';
const NIGHT = '#0b1024', DUSK = '#141a38', NEBULA = '#232b55', GOLD = '#e2c071', DEEP = '#cfa94f', STAR = '#f3efe4', VIOLET = '#b4a8ff';

const flat = (map, o = {}) => new T.MeshBasicMaterial({ map, transparent: true, ...o });
const picture = (img, w, h) => paint(w, h, g => g.drawImage(img, 0, 0, w, h));
const glow = color => paint(256, 256, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, color); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });

function sky(S) {
  S.background = paint(256, 512, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, NIGHT); l.addColorStop(0.45, '#151b3d'); l.addColorStop(1, NIGHT); g.fillStyle = l; g.fillRect(0, 0, w, h); });
  // a full sphere of stars, so there is sky under the table too
  const groups = [[420, 0.028, STAR, 0.75], [120, 0.045, STAR, 0.9], [90, 0.04, VIOLET, 0.7], [40, 0.05, GOLD, 0.8]].map(([n, size, color, opacity]) => {
    const at = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const y = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - y * y), d = 4.5 + Math.random() * 5; at.set([Math.cos(a) * r * d, 1 + y * d, Math.sin(a) * r * d], i * 3); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(at, 3));
    const dot = paint(32, 32, g => { g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 14, 0, 7); g.fill(); });
    const p = new T.Points(geo, new T.PointsMaterial({ size, color, map: dot, transparent: true, opacity, depthWrite: false })); S.add(p); return p;
  });
  for (const [c, x, y, z, s] of [['rgba(90,80,190,.42)', -0.9, 1.5, -3, 4.2], ['rgba(180,168,255,.24)', 1.1, 1.9, -3, 3.4], ['rgba(100,90,200,.34)', 0, 0.2, -0.2, 3.6]]) { const m = new T.Sprite(new T.SpriteMaterial({ map: glow(c), depthWrite: false })); m.position.set(x, y, z); m.scale.setScalar(s); m.renderOrder = -1; S.add(m); }
  return groups;
}

function star4(g, x, y, r) { g.beginPath(); for (let i = 0; i < 8; i++) { const d = i % 2 ? r * 0.28 : r, a = i * Math.PI / 4 - Math.PI / 2; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); g.fill(); }
function table(S, w, d, z) {
  const s = new T.Shape(), r = 0.07, x = w / 2, y = d / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  const px = 1000 / w, W = 1000, H = Math.round(d * px);
  const cloth = paint(W, H, g => {
    g.fillStyle = DUSK; g.fillRect(0, 0, W, H);
    const l = g.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, W * 0.75); l.addColorStop(0, 'rgba(60,72,140,.55)'); l.addColorStop(1, 'rgba(20,26,56,0)'); g.fillStyle = l; g.fillRect(0, 0, W, H);
    g.strokeStyle = GOLD; const ring = (inset, width, alpha) => { g.globalAlpha = alpha; g.lineWidth = width; g.beginPath(); g.roundRect(inset, inset, W - inset * 2, H - inset * 2, Math.max(8, r * px - inset)); g.stroke(); };
    ring(4, 8, 1); ring(24, 3, 0.55); ring(36, 2, 0.35); g.globalAlpha = 0.9; g.fillStyle = GOLD;
    for (const [a, b] of [[74, 74], [W - 74, 74], [74, H - 74], [W - 74, H - 74]]) star4(g, a, b, 20);
  });
  const group = new T.Group(); group.position.set(0, TOP - 0.02, z); group.rotation.x = -Math.PI / 2; S.add(group);
  const body = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.019, bevelEnabled: false, curveSegments: 12 }), new T.MeshLambertMaterial({ color: DEEP })); group.add(body);
  const geo = new T.ShapeGeometry(s, 12), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / d + 0.5);
  const top = new T.Mesh(geo, new T.MeshLambertMaterial({ map: cloth, emissive: '#ffffff', emissiveMap: cloth, emissiveIntensity: 0.35 })); top.position.z = 0.02; top.receiveShadow = true; group.add(top);
  return group;
}

export async function nightSet(S) {
  const [wheelArt, reader, back] = await Promise.all(['zodiac-wheel', 'reader', 'card-back'].map(n => image(`assets/readmyspread/${n}.svg`)));
  S.add(new T.HemisphereLight('#ffffff', '#8f96c8', 2));
  const lamp = new T.DirectionalLight('#fff3dc', 1.7); lamp.position.set(-0.9, 3.2, 1.8); lamp.castShadow = true; Object.assign(lamp.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4 }); lamp.shadow.mapSize.setScalar(tall() ? 1024 : 2048); lamp.shadow.normalBias = 0.008; lamp.shadow.bias = -0.0004; S.add(lamp);
  const stars = sky(S), narrow = table(S, 1.06, 1.28, -0.02), wide = table(S, 1.7, 1.2, -0.08);

  const wheel = new T.Mesh(new T.PlaneGeometry(3.3, 3.3), flat(picture(wheelArt, 1200, 1200), { opacity: 0.4, depthWrite: false })); wheel.position.set(0, 1.46, -2.2); S.add(wheel);
  const middle = new T.Group(); middle.position.set(0, 1.42, -1.05); S.add(middle);
  middle.add(new T.Mesh(new T.CircleGeometry(0.29, 64), flat(picture(reader, 720, 720))));
  const ring = new T.Group(), face = flat(picture(back, 350, 600)); middle.add(ring);
  for (let i = 0; i < 3; i++) { const arm = new T.Group(), c = new T.Mesh(new T.PlaneGeometry(0.14, 0.24), face); c.position.y = 0.44; arm.rotation.z = i * Math.PI * 2 / 3; arm.add(c); ring.add(arm); }

  return {
    talk() {}, curtain() {},
    frame(t, { above }) {
      narrow.visible = tall(); wide.visible = !narrow.visible;
      // from above, the reader would crowd the far edge of the table
      middle.visible = above < 0.6;
      if (still) return;
      ring.rotation.z = -t * 0.09; wheel.rotation.z = t * 0.012; middle.position.y = 1.42 + Math.sin(t * 0.7) * 0.008;
      stars.forEach((p, i) => { p.material.opacity = 0.62 + Math.sin(t * (0.5 + i * 0.23) + i * 2) * 0.22; });
    },
  };
}
