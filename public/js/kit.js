// Small helpers shared by the stage, the scenery and the table.
import * as T from 'three';

export const TOP = 0.76;                 // table height
// A phone held upright is the main layout; everything else is the wide one.
const tallQuery = matchMedia('(max-aspect-ratio: 4/5)');
export const tall = () => tallQuery.matches;
export const onTurn = f => tallQuery.addEventListener('change', f);
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function paint(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
export const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Could not load ' + src)); i.src = src; });
