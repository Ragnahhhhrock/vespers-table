// The camera and renderer. The scenery comes from the look in use.
import * as T from 'three';
import { TOP, still, tall } from './kit.js';
import { night } from './look.js';

export async function makeStage(canvas) {
  const R = new T.WebGLRenderer({ canvas, antialias: true });
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  R.setPixelRatio(Math.min(devicePixelRatio, 2));
  const S = new T.Scene(), cam = new T.PerspectiveCamera(56, 1, 0.05, 30);
  const set = night ? await (await import('./scene-night.js')).nightSet(S) : await (await import('./scene-theatre.js')).theatreSet(S);

  let yaw = 0, pitch = 0, close = 0, closeTo = 0, above = 0, aboveTo = 0;
  // camera poses: height, distance back, tilt down in radians
  const POSES = { tall: { base: [1.62, 1.12, 0.42], lean: [1.7, 0.95, 0.54] }, wide: { base: [1.55, 1, 0.33], lean: [1.65, 0.8, 0.6], over: [1.97, 0.6, 1.075] } };
  const pose = { base: null, lean: null, over: null };
  // back away just far enough that a whole upright table fits across the screen
  function pickPoses() {
    const p = tall() ? POSES.tall : POSES.wide; Object.assign(pose, p);
    if (tall()) { const v = 2 * Math.tan(T.MathUtils.degToRad(cam.fov / 2)), d = Math.max(1.13 / (v * cam.aspect), 1.44 / v) * 1.03, tilt = 1.25; pose.over = [TOP + Math.sin(tilt) * d, Math.cos(tilt) * d - 0.09, tilt]; }
  }
  const size = () => { const { clientWidth: w, clientHeight: h } = canvas.parentElement; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.fov = tall() ? 70 : w / h < 1.2 ? 62 : 56; cam.updateProjectionMatrix(); pickPoses(); };
  const watchSize = new ResizeObserver(size); watchSize.observe(canvas.parentElement); size();

  return {
    scene: S, cam, curtain: set.curtain, talk: set.talk,
    lean(v) { closeTo = v; },
    // where a card held up to the player goes, filling about two thirds of the view
    holdPose() { const [y, z, tilt] = aboveTo ? pose.over : pose.lean, d = 0.27 / (2 * Math.tan(T.MathUtils.degToRad(cam.fov / 2)) * (tall() ? 0.74 : 0.6)); return { x: 0, y: y - Math.sin(tilt) * d, z: z - Math.cos(tilt) * d, rot: [Math.PI / 2 - tilt, 0, 0], size: 1 }; },
    // look down on the whole table, for large spreads
    over(v) { aboveTo = v; },
    look(dx, dy) { yaw = T.MathUtils.clamp(yaw + dx, -0.6, 0.6); pitch = T.MathUtils.clamp(pitch + dy, -0.4, 0.3); },
    settle() { yaw = pitch = 0; },
    frame(t, dt) {
      close = still ? closeTo : T.MathUtils.damp(close, closeTo, 5, dt); above = still ? aboveTo : T.MathUtils.damp(above, aboveTo, 4, dt);
      set.frame(t, { dt, above });
      const mixed = i => T.MathUtils.lerp(T.MathUtils.lerp(pose.base[i], pose.lean[i], close), pose.over[i], above), free = 1 - above;
      cam.position.set(0, mixed(0), mixed(1)); cam.rotation.set(-mixed(2) + pitch * free, yaw * free, 0, 'YXZ'); cam.updateMatrixWorld();
      R.render(S, cam);
    },
  };
}
