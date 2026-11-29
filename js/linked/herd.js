// A linked farm runs cattle, so the paddocks should show cattle and sound like them. This swaps the Merino
// model the 3D world builds for a Droughtmaster, scales the number drawn to a herd, and gives the soundscape a
// low instead of a bleat. Browser only: nothing here is loaded by the standalone game or by the hub's rules.
import * as THREE from 'three';
import { ellipsoid, limb } from '../gfx/fauna.js';
import { mergeGeos } from '../gfx/ground.js';

const flag = (g, v) => { g.setAttribute('aHead', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1)); return g; };

// Built in the same frame as the Merino (feet on the ground, facing +z, head pivot near y 1.15, z 0.85) so the
// grazing animation in the sheep material still dips the head.
export function cattleGeo() {
  const red = '#a35a33', dark = '#7d4226', pale = '#c98a5a', hoof = '#3b2f28', body = [], head = [];
  body.push(ellipsoid(0.52, 0.5, 1.02, 0, 1.12, -0.05, red, 12, 0.03, 1));          // barrel
  body.push(ellipsoid(0.46, 0.46, 0.5, 0, 1.2, 0.62, red, 10, 0.03, 2));            // shoulders
  body.push(ellipsoid(0.2, 0.16, 0.3, 0, 1.6, 0.5, dark, 8));                        // the slight hump
  body.push(ellipsoid(0.44, 0.44, 0.42, 0, 1.12, -0.82, red, 10, 0.03, 3));         // rump
  body.push(ellipsoid(0.16, 0.3, 0.2, 0, 0.82, 0.62, pale, 7));                      // dewlap
  for (const [x, z] of [[-0.3, 0.6], [0.3, 0.6], [-0.3, -0.8], [0.3, -0.8]]) body.push(limb(0.1, 0.07, [x, 0.8, z], [x, 0.06, z + 0.02], dark, 6), ellipsoid(0.08, 0.06, 0.1, x, 0.04, z + 0.04, hoof, 5));
  body.push(limb(0.035, 0.02, [0, 1.38, -1.18], [0, 0.45, -1.3], dark, 5), ellipsoid(0.05, 0.1, 0.05, 0, 0.4, -1.3, hoof, 5)); // tail and switch
  head.push(limb(0.24, 0.17, [0, 1.25, 0.85], [0, 1.4, 1.3], red, 8));               // neck
  head.push(ellipsoid(0.19, 0.2, 0.3, 0, 1.44, 1.5, red, 9), ellipsoid(0.14, 0.13, 0.16, 0, 1.36, 1.78, pale, 7), ellipsoid(0.1, 0.05, 0.05, 0, 1.31, 1.9, hoof, 5));
  for (const s of [-1, 1]) head.push(ellipsoid(0.16, 0.05, 0.09, s * 0.27, 1.5, 1.34, dark, 6));
  const parts = [...body.map(g => flag(g, 0)), ...head.map(g => flag(g, 1))], m = mergeGeos(parts), a = new Float32Array(m.attributes.position.count);
  let o = 0; for (const p of parts) { const n = p.attributes.position.count; a.fill(p.attributes.aHead.array[0], o, o + n); o += n; }
  m.setAttribute('aHead', new THREE.BufferAttribute(a, 1));
  return m;
}

const R = Math.random;
// One beast: a cow's long low "mmm-ooo", or a calf's shorter, higher bawl.
function low(dist = 0.5, pan = 0, calf = false) {
  const c = this.ctx; if (!c) return;
  const t = c.currentTime + 0.05, d = calf ? 0.6 + R() * 0.4 : 1.2 + R() * 0.9, f0 = calf ? 210 + R() * 70 : 92 + R() * 34;
  const o = c.createOscillator(), vib = c.createOscillator(), vg = c.createGain(), g = c.createGain(), f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(), mix = c.createGain(), lp = c.createBiquadFilter();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * 0.82, t); o.frequency.linearRampToValueAtTime(f0 * 1.12, t + d * 0.35); o.frequency.linearRampToValueAtTime(f0 * 0.9, t + d);
  vib.frequency.value = 4 + R() * 2; vg.gain.value = f0 * 0.02; vib.connect(vg).connect(o.frequency);
  // Lips closed on "mm", opening to "oo".
  f1.type = 'bandpass'; f1.Q.value = 3; f1.frequency.setValueAtTime(260, t); f1.frequency.linearRampToValueAtTime(calf ? 620 : 470, t + d * 0.3); f1.frequency.linearRampToValueAtTime(calf ? 520 : 380, t + d);
  f2.type = 'bandpass'; f2.Q.value = 4; f2.frequency.setValueAtTime(700, t); f2.frequency.linearRampToValueAtTime(calf ? 1300 : 980, t + d * 0.3);
  lp.type = 'lowpass'; lp.frequency.value = calf ? 2400 : 1500; mix.gain.value = 1;
  this.env(g, t, calf ? 0.016 : 0.024, 0.12, d);
  o.connect(f1).connect(mix); o.connect(f2).connect(mix); mix.connect(lp).connect(g);
  this.place(g, dist, pan); o.start(t); vib.start(t); o.stop(t + d + 0.3); vib.stop(t + d + 0.3);
}

/** Dress the farm page for cattle. `world` is the 3D world, `audio` the soundscape; either may be missing. */
const COW_ICON = '<path d="M4.5 10.5h10.5a3 3 0 0 1 3 3v2.5H4.5z"/><path d="M7 16v3.5M15.5 16v3.5M4.5 11.5l-1.5 3M18 12l2.8-.4v-2.2L18.6 9M18.2 9.2l.8-2.2M16.6 10.6l-.4-2.4"/>';
function cattleIcon() {
  if (typeof document === 'undefined') return;
  const put = () => { const svg = document.querySelector('#dock button[data-id="flock"] svg'); if (svg && !svg.dataset.cattle) { svg.dataset.cattle = '1'; svg.innerHTML = COW_ICON; } };
  put(); const dock = document.querySelector('#dock'); if (dock) new MutationObserver(put).observe(dock, { childList: true });
}

export function dressForCattle(world, audio) {
  if (audio) cattleIcon();
  // The world builds its animals a little after the page starts, so wait for them.
  if (world && !world.sheepMesh && !world._cattle) { let n = 0; const wait = setInterval(() => { if (world.sheepMesh || ++n > 600) { clearInterval(wait); dressForCattle(world, null); } }, 200); }
  try {
    if (world && world.sheepMesh && !world._cattle) {
      world._cattle = true;
      // Cotton is a low bush with bolls on top: the canola plant's shape serves, a little larger.
      if (world.geos && world.geos.canola && !world.geos.cotton) { world.geos.cotton = world.geos.canola.clone(); world.geos.cotton.scale(1.15, 1.1, 1.15); }
      // Chickpeas use the canola slot. Canola flowers bright yellow; chickpeas stay a low grey-green and dry off to straw.
      const sync = world.sync.bind(world), mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, k)));
      world.sync = game => {
        sync(game);
        for (const p of game.S.paddocks) {
          const pd = world.pads[p.id]; if (!pd || !p.crop || !['canola', 'cotton'].includes(p.crop.type)) continue;
          const s = p.crop.stage, cotton = p.crop.type === 'cotton';
          // Cotton: dark green bushes, then the bolls open white over browning leaf.
          const a = cotton ? mix('#3f6a35', '#7a6a4a', (s - 0.75) / 0.25) : mix('#55703a', '#a8905a', (s - 0.72) / 0.25);
          const b = cotton ? mix('#5a8440', '#f4f1e8', (s - 0.55) / 0.25) : mix('#6f8a4a', '#bfa468', (s - 0.68) / 0.25);
          pd.uni.uStem.value.copy(a); pd.uni.uHead.value.copy(b);
          const soil = new THREE.Color(p.id === 'creek' ? '#5d4535' : p.id === 'kelly' ? '#6f6250' : '#7a4f36');
          pd.mat.color.copy(soil).lerp(a, Math.min(0.75, s * 1.3)).lerp(b, s > 0.6 ? (s - 0.6) * 0.8 : 0);
        }
      };
      const mesh = world.sheepMesh, old = mesh.geometry; mesh.geometry = cattleGeo(); old.dispose();
      // A beast stands half as tall again as a sheep.
      const grow = new THREE.Vector3(1.5, 1.5, 1.5), tmp = new THREE.Matrix4(), set = mesh.setMatrixAt.bind(mesh);
      mesh.setMatrixAt = (i, m) => set(i, tmp.copy(m).scale(grow));
      // The world draws one sheep for every fourteen ewes. Draw one beast for every two cows.
      const flock = world.updateFlock.bind(world);
      world.updateFlock = (f, S) => { flock({ ...f, ewes: f.ewes * 7, lambs: f.lambs * 7 }, S); world.shorn = false; };
      if (world._lastS) world.updateFlock(world._lastS.flock, world._lastS);
    }
  } catch (e) { console.warn('cattle models', e); }
  try {
    if (audio && !audio._cattle) { audio._cattle = true; audio.bleat = low; audio.sheep = function () { low.call(this, 0.45 + R() * 0.4, R() * 1.2 - 0.6, false); }; }
  } catch (e) { console.warn('cattle sounds', e); }
}
