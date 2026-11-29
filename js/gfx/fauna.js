// Animals: Merino sheep that graze, a mob of eastern grey kangaroos, galahs and cockatoos, and a wedge-tailed eagle.
import * as THREE from 'three';
import { patch, rng } from './shaderlib.js';
import { mergeGeos, tintGeo } from './ground.js';
import { PAD_GEO, heightAt, bilin, inAnyPad, nearRoad } from './layout.js';

function ellipsoid(rx, ry, rz, x, y, z, col, seg = 12, lumps = 0, seed = 0) {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
    if (lumps) { const k = 1 + lumps * (Math.sin(vx * 9 + seed) * Math.sin(vy * 8 + seed * 2) * Math.sin(vz * 7 + 1) + 0.5 * Math.sin(vx * 17 + vz * 13)); vx *= k; vy *= k; vz *= k; }
    p.setXYZ(i, vx * rx + x, vy * ry + y, vz * rz + z);
  }
  g.computeVertexNormals();
  return tintGeo(g, col);
}
function limb(r0, r1, a, b, col, seg = 6) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, seg); g.translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(A.x, A.y, A.z);
  return tintGeo(g, col);
}
// Shade a geometry's vertex colours darker underneath, like dust and shadow in a fleece.
function belly(g, y0, y1, k = 0.72) { const p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) { const t = Math.min(1, Math.max(0, (p.getY(i) - y0) / (y1 - y0))); const m = k + (1 - k) * t; c.setXYZ(i, c.getX(i) * m, c.getY(i) * m, c.getZ(i) * m); } return g; }
function flag(g, name, v) { const n = g.attributes.position.count; g.setAttribute(name, new THREE.Float32BufferAttribute(new Float32Array(n).fill(v), 1)); return g; }
function mergeWith(parts, attr) { const m = mergeGeos(parts); const a = new Float32Array(m.attributes.position.count); let o = 0; for (const p of parts) { const n = p.attributes.position.count; a.fill(p.attributes[attr] ? p.attributes[attr].array[0] : 0, o, o + n); o += n; } m.setAttribute(attr, new THREE.BufferAttribute(a, 1)); return m; }

export function merinoGeo() {
  const wool = '#d8cdb2', face = '#ece6da', leg = '#cfc4b4', parts = [];
  parts.push(belly(ellipsoid(0.62, 0.55, 0.95, 0, 1.0, 0, wool, 11, 0.05, 1), 0.5, 1.4));
  parts.push(belly(ellipsoid(0.5, 0.42, 0.42, 0, 1.12, 0.72, wool, 9, 0.06, 2), 0.7, 1.4));
  const head = [ellipsoid(0.17, 0.2, 0.3, 0, 1.28, 1.2, face, 8), ellipsoid(0.07, 0.06, 0.06, 0, 1.2, 1.48, '#b89a92', 5), ellipsoid(0.2, 0.16, 0.18, 0, 1.44, 1.06, wool, 7, 0.08, 3)];
  for (const s of [-1, 1]) head.push(ellipsoid(0.13, 0.04, 0.06, s * 0.2, 1.38, 1.1, face, 6));
  for (const h of head) flag(h, 'aHead', 1);
  parts.push(...head);
  for (const [x, z] of [[-0.26, 0.5], [0.26, 0.5], [-0.26, -0.55], [0.26, -0.55]]) parts.push(limb(0.07, 0.06, [x, 0.62, z], [x, 0, z + 0.02], leg, 5), ellipsoid(0.06, 0.05, 0.08, x, 0.03, z + 0.05, '#4a3f38', 5));
  parts.push(ellipsoid(0.1, 0.16, 0.08, 0, 0.95, -0.95, wool, 6));
  return mergeWith(parts, 'aHead');
}
export function roo() {
  const fur = '#8f7f6c', pale = '#cdbfa8', dark = '#4b3f35', parts = [];
  parts.push(ellipsoid(0.36, 0.5, 0.48, 0, 0.82, -0.12, fur, 14));
  parts.push(ellipsoid(0.27, 0.46, 0.27, 0, 1.25, 0.12, pale, 12));
  parts.push(limb(0.16, 0.11, [0, 1.48, 0.12], [0, 1.72, 0.26], fur));
  const head = [ellipsoid(0.15, 0.15, 0.27, 0, 1.8, 0.36, fur, 10), ellipsoid(0.06, 0.06, 0.06, 0, 1.76, 0.6, dark, 6)];
  for (const s of [-1, 1]) head.push(ellipsoid(0.04, 0.14, 0.07, s * 0.08, 2.0, 0.26, fur, 6));
  for (const h of head) flag(h, 'aHead', 1);
  parts.push(...head);
  for (const s of [-1, 1]) { parts.push(ellipsoid(0.17, 0.32, 0.3, s * 0.2, 0.55, -0.15, fur, 10)); parts.push(limb(0.06, 0.05, [s * 0.18, 0.28, -0.05], [s * 0.18, 0.04, 0.12], fur)); parts.push(ellipsoid(0.07, 0.04, 0.32, s * 0.17, 0.04, 0.22, dark, 6)); parts.push(limb(0.045, 0.035, [s * 0.13, 1.35, 0.25], [s * 0.12, 1.02, 0.4], fur)); }
  parts.push(limb(0.15, 0.04, [0, 0.5, -0.5], [0, 0.04, -1.55], fur, 7));
  return mergeWith(parts, 'aHead');
}
// A bird with two wing panels flagged for flapping; colours: back/wings, chest/head, crest.
function birdGeo(back, chest, crest, tail = 0.35) {
  const parts = [ellipsoid(0.13, 0.12, 0.3, 0, 0, 0, back, 8), ellipsoid(0.1, 0.1, 0.18, 0, -0.03, 0.12, chest, 8), ellipsoid(0.09, 0.09, 0.1, 0, 0.04, 0.3, chest, 8), ellipsoid(0.03, 0.06, 0.07, 0, 0.13, 0.27, crest, 5)];
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute([-0.09, 0, -0.2, 0.09, 0, -0.2, 0, 0, -0.2 - tail], 3)); tg.computeVertexNormals(); parts.push(tintGeo(tg, back));
  for (const s of [-1, 1]) {
    const pos = [0.05 * s, 0.02, 0.12, 0.05 * s, 0.02, -0.12, 0.62 * s, 0.02, -0.08, 0.05 * s, 0.02, 0.12, 0.62 * s, 0.02, -0.08, 0.58 * s, 0.02, 0.06];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const w = new Float32Array(6); for (let i = 0; i < 6; i++) w[i] = pos[i * 3] * 1.6; g.setAttribute('aWing', new THREE.BufferAttribute(w, 1)); parts.push(tintGeo(g, back));
  }
  const m = mergeGeos(parts), a = new Float32Array(m.attributes.position.count); let o = 0;
  for (const p of parts) { const n = p.attributes.position.count; if (p.attributes.aWing) a.set(p.attributes.aWing.array, o); o += n; }
  m.setAttribute('aWing', new THREE.BufferAttribute(a, 1));
  return m;
}

function grazeMat(key, pivot, amount, fleece = 0) {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), {
    key, vHead: 'attribute float aHead; uniform float uTime; uniform float uGrazeAll; varying vec3 vOP;',
    fHead: 'varying vec3 vOP;',
    fColor: `float wl = vnoise(vOP.xy * 11.0 + vOP.z * 7.0) * 0.6 + vnoise(vOP.zy * 23.0) * 0.4; diffuseColor.rgb *= mix(1.0, 0.78 + 0.34 * wl, ${fleece.toFixed(2)});`,
    vBegin: `vec4 gip = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float gph = fract(sin(dot(gip.xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.28;
      float gz = smoothstep(0.1, 0.55, sin(uTime * 0.31 + gph)) * uGrazeAll;
      vOP = position;
      if (aHead > 0.5) { vec3 piv = vec3(0.0, ${pivot[0].toFixed(2)}, ${pivot[1].toFixed(2)}); vec3 q = transformed - piv; float ga = gz * ${amount.toFixed(2)}; float c = cos(ga), s = sin(ga); q = vec3(q.x, q.y * c - q.z * s, q.y * s + q.z * c); transformed = q + piv; }`,
    uniforms: { uGrazeAll: { value: 1 } },
  });
}
function birdMat(key, flapU) {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), {
    key, vHead: 'attribute float aWing; uniform float uTime; uniform float uFlap;', uniforms: { uFlap: flapU },
    vBegin: 'float bph = float(gl_InstanceID) * 1.7; float fa = sin(uTime * 15.0 + bph) * 0.85 * uFlap + 0.12 * uFlap; float wy = abs(aWing) * sin(fa); transformed.y += wy * 0.62; transformed.x *= mix(1.0, cos(fa), min(1.0, abs(aWing))); float fold = (1.0 - smoothstep(0.0, 0.05, uFlap)) * min(1.0, abs(aWing) * 3.0); transformed.x *= 1.0 - fold * 0.78; transformed.z -= fold * 0.06; transformed.y += fold * 0.06;',
  });
}

export const FaunaMethods = {
  buildSheep() {
    this.sheepMat = grazeMat('merino', [1.15, 0.85], 0.95, 1);
    this.sheepMesh = new THREE.InstancedMesh(merinoGeo(), this.sheepMat, 260);
    this.sheepMesh.castShadow = true; this.sheepMesh.receiveShadow = true; this.sheepMesh.count = 0; this.sheepMesh.frustumCulled = false; this.scene.add(this.sheepMesh);
  },
  updateFlock(f, S) {
    const pasture = S.paddocks.filter(p => (p.owned || p.leased) && !p.crop && (p.use === 'pasture' || p.sinceHarvest < 6)).map(p => p.id);
    const homes = pasture.length ? pasture : ['__yard'];
    const want = Math.min(200, Math.round(f.ewes / 14)) + Math.min(60, Math.round(f.lambs / 30));
    const r = rng(f.ewes + homes.join('').length), key = homes.join(',') + want;
    if (this._flockKey === key) { this.shorn = S && [8, 9].includes((2 + S.t) % 12); return; }
    this._flockKey = key; this.sheep = [];
    const mobs = homes.flatMap(h => [0, 1].map(() => ({ pad: h, u: 0.25 + r() * 0.5, v: 0.25 + r() * 0.5 })));
    const lambs = Math.min(60, Math.round(f.lambs / 30));
    for (let i = 0; i < want; i++) { const mob = mobs[i % mobs.length]; this.sheep.push({ mob, u: mob.u + (r() - 0.5) * 0.12, v: mob.v + (r() - 0.5) * 0.12, a: r() * 6.28, sp: 0, lamb: i >= want - lambs, t: r() * 10, k: 0.92 + r() * 0.16 }); }
    this.sheepMesh.count = this.sheep.length;
  },
  sheepPos(s) {
    if (s.mob.pad === '__yard') { const x = -24 + s.u * 30, z = -24 + s.v * 10; return [x - 10, z - 10]; }
    return bilin(PAD_GEO[s.mob.pad], Math.min(0.97, Math.max(0.03, s.u)), Math.min(0.97, Math.max(0.03, s.v)));
  },
  updateSheep(dt, T) {
    if (!this.sheep.length) return;
    const m4 = this._m4 ||= new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    // A mob being worked by the dogs (gfx/moments.js) drifts the way they push it.
    for (const m of new Set(this.sheep.map(x => x.mob))) { const w = m.worked ? 1 : 0; m.u = Math.min(0.8, Math.max(0.2, m.u + Math.sin(T * 0.05 + m.v * 9) * dt * 0.002 + w * (m.pu || 0) * dt)); m.v = Math.min(0.8, Math.max(0.2, m.v + Math.cos(T * 0.04 + m.u * 7) * dt * 0.002 + w * (m.pv || 0) * dt)); }
    this.sheep.forEach((sh, i) => {
      sh.t -= dt;
      // With the dogs about, sheep bunch: they keep moving, and head for the middle of the mob.
      if (sh.mob.worked && sh.t > 1.2) sh.t = 0.4 + Math.random() * 0.8;
      if (sh.t < 0) { const w = sh.mob.worked; sh.t = w ? 0.8 + Math.random() * 1.2 : 2 + Math.random() * 6; sh.sp = w ? 0.022 + Math.random() * 0.012 : Math.random() < 0.4 ? 0.01 + Math.random() * 0.01 : 0; const tu = sh.mob.u - sh.u, tv = sh.mob.v - sh.v; sh.a = Math.atan2(tu, tv) + (Math.random() - 0.5) * (w ? 0.9 : 2.4); }
      sh.u += Math.sin(sh.a) * sh.sp * dt; sh.v += Math.cos(sh.a) * sh.sp * dt;
      const [x, z] = this.sheepPos(sh), bob = sh.sp > 0 ? Math.abs(Math.sin(T * 9 + i)) * 0.1 : 0;
      p.set(x, heightAt(x, z) + bob, z); q.setFromAxisAngle(up, sh.a);
      const sc = (sh.lamb ? 0.95 : 1.5) * sh.k; s.set(sc * (this.shorn && !sh.lamb ? 0.86 : 1), sc * (this.shorn && !sh.lamb ? 0.9 : 1), sc);
      m4.compose(p, q, s); this.sheepMesh.setMatrixAt(i, m4);
    });
    this.sheepMesh.instanceMatrix.needsUpdate = true;
  },

  // Kangaroos: mobs at the timbered edges of the farm and out past the boundary, grazing and bounding about.
  buildRoos() {
    const r = rng(616), homes = [[-232, 40, 26], [-226, 150, 22], [232, -110, 26], [215, 150, 24], [-120, 262, 24], [-90, -300, 40], [260, -330, 36], [-330, 260, 30], [380, 60, 34]];
    this.roos = [];
    for (const [hx, hz, rad] of homes) for (let i = 0; i < 5 + Math.floor(r() * 4); i++) { const x = hx + (r() - 0.5) * rad, z = hz + (r() - 0.5) * rad; this.roos.push({ hx, hz, rad, x, z, a: r() * 6.28, tx: x, tz: z, hop: 0, t: r() * 12, big: r() < 0.25 ? 1.25 : 0.9 + r() * 0.2 }); }
    this.rooMat = grazeMat('roo', [1.55, 0.2], 1.25, 0.35);
    this.rooMesh = new THREE.InstancedMesh(roo(), this.rooMat, this.roos.length); this.rooMesh.castShadow = true; this.rooMesh.receiveShadow = true; this.rooMesh.frustumCulled = false; this.scene.add(this.rooMesh);
  },
  updateRoos(dt, T) {
    const m4 = this._m4r ||= new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    this.roos.forEach((k, i) => {
      k.t -= dt;
      if (k.t < 0) {
        if (Math.random() < 0.3) { const a = Math.random() * 6.28, d = 4 + Math.random() * 14; k.tx = k.hx + Math.cos(a) * k.rad * 0.6 + Math.cos(a) * d * 0.3; k.tz = k.hz + Math.sin(a) * k.rad * 0.6; k.t = 6 + Math.random() * 4; }
        else k.t = 3 + Math.random() * 9;
      }
      const dx = k.tx - k.x, dz = k.tz - k.z, d = Math.hypot(dx, dz);
      let lift = 0, lean = 0;
      if (d > 0.4) { k.a = Math.atan2(dx, dz); const sp = Math.min(d, 7.5 * dt); k.x += dx / d * sp; k.z += dz / d * sp; k.hop += dt * 2.6; lift = Math.abs(Math.sin(k.hop * Math.PI)) * 1.1; lean = 0.45; }
      p.set(k.x, heightAt(k.x, k.z) + lift, k.z);
      q.setFromAxisAngle(up, k.a); if (lean) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), lean));
      m4.compose(p, q, s.setScalar(1.25 * k.big)); this.rooMesh.setMatrixAt(i, m4);
    });
    this.rooMesh.instanceMatrix.needsUpdate = true;
  },

  // Birds: a galah flock that flies in, feeds on the ground and leaves; cockatoos wheeling over the creek; an eagle riding the thermals.
  buildBirds() {
    this.flapG = { value: 1 }; this.flapC = { value: 1 }; this.flapE = { value: 0.15 };
    const mk = (geo, key, flap, n, sc) => { const m = new THREE.InstancedMesh(geo, birdMat(key, flap), n); m.frustumCulled = false; m.castShadow = true; this.scene.add(m); m.userData.sc = sc; return m; };
    this.galahs = mk(birdGeo('#a3a29f', '#dc6f88', '#f2c2cc'), 'galah', this.flapG, 30, 2.1);
    this.cockies = mk(birdGeo('#f1efe8', '#f4f2ec', '#f2d23c', 0.4), 'cocky', this.flapC, 18, 2.4);
    this.eagle = mk(birdGeo('#3a2f27', '#4a3b30', '#6b5640', 0.55), 'eagle', this.flapE, 1, 7);
    const r = rng(5); this.birdData = Array.from({ length: 30 }, () => ({ ox: (r() - 0.5) * 34, oy: (r() - 0.5) * 8, oz: (r() - 0.5) * 22, ph: r() * 6, gx: (r() - 0.5) * 26, gz: (r() - 0.5) * 18 }));
    this.birdT = 0;
  },
  updateBirds(dt) {
    this.birdT += dt; const T = this.birdT, cyc = 70, t = T % cyc;
    const m4 = this._m4b ||= new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler();
    // Galahs: arrive (0-14s), feed (14-44s), leave (44-58s), gone.
    const land = this.galahSpot || [-110, 8], from = [-520, -160], to = [520, 120];
    let mode = 'gone', k = 0;
    if (t < 14) { mode = 'in'; k = t / 14; } else if (t < 44) { mode = 'feed'; k = (t - 14) / 30; } else if (t < 58) { mode = 'out'; k = (t - 44) / 14; }
    this.flapG.value = mode === 'feed' ? 0 : 1;
    const ease = x => x * x * (3 - 2 * x);
    this.birdData.forEach((b, i) => {
      let x, y, z, yaw, pitch = 0, sc = mode === 'feed' ? 1.35 : this.galahs.userData.sc;
      if (mode === 'feed') { const hopT = Math.sin(T * 0.8 + b.ph); x = land[0] + b.gx + Math.sin(T * 0.13 + b.ph) * 2; z = land[1] + b.gz + Math.cos(T * 0.11 + b.ph) * 2; y = heightAt(x, z) + 0.28 + Math.max(0, hopT - 0.85) * 2; yaw = b.ph + Math.sin(T * 0.5 + i) * 0.8; pitch = Math.max(0, Math.sin(T * 2.3 + b.ph)) * 0.6; }
      else if (mode === 'in' || mode === 'out') {
        const kk = mode === 'in' ? ease(k) : ease(k), A = mode === 'in' ? from : land, B = mode === 'in' ? land : to;
        const lx = A[0] + (B[0] - A[0]) * kk, lz = A[1] + (B[1] - A[1]) * kk + Math.sin(kk * 5) * 18;
        const alt = mode === 'in' ? 55 * (1 - kk) * (1 - kk) + 50 * Math.sin(kk * Math.PI) * 0.3 : 55 * kk * kk + 20 * Math.sin(kk * Math.PI);
        const spread = mode === 'in' ? 1 - kk * 0.5 : 0.5 + kk * 0.5;
        x = lx + (b.ox + Math.sin(T * 1.3 + b.ph) * 3) * spread + (mode === 'in' ? b.gx * kk : b.gx * (1 - kk)); z = lz + b.oz * spread + (mode === 'in' ? b.gz * kk : b.gz * (1 - kk));
        y = Math.max(heightAt(x, z) + 0.3, heightAt(lx, lz) + alt + b.oy * spread + 0.4); yaw = Math.atan2(B[0] - A[0], B[1] - A[1]);
      } else { x = 0; y = -999; z = 0; yaw = 0; }
      e.set(pitch, yaw, Math.sin(T * 0.9 + b.ph) * 0.15, 'YXZ'); q.setFromEuler(e); m4.compose(p.set(x, y, z), q, s.setScalar(sc)); this.galahs.setMatrixAt(i, m4);
    });
    this.galahs.instanceMatrix.needsUpdate = true;
    // Cockatoos wheel round the big creek gums, screeching.
    const cc = [-205, -40];
    for (let i = 0; i < 18; i++) {
      const b = this.birdData[i], a = T * 0.22 + i * 0.35 + Math.sin(T * 0.4 + b.ph) * 0.3, rad = 38 + b.ox * 0.6;
      const x = cc[0] + Math.cos(a) * rad, z = cc[1] + Math.sin(a) * rad * 0.7, y = heightAt(cc[0], cc[1]) + 24 + b.oy + Math.sin(a * 2) * 4;
      e.set(0, -a, 0.35, 'YXZ'); q.setFromEuler(e); m4.compose(p.set(x, y, z), q, s.setScalar(this.cockies.userData.sc)); this.cockies.setMatrixAt(i, m4);
    }
    this.cockies.instanceMatrix.needsUpdate = true;
    // The eagle circles high over the western hills.
    const ea = T * 0.07, ex = -320 + Math.cos(ea) * 140, ez = -260 + Math.sin(ea) * 110;
    e.set(0, -ea, 0.28, 'YXZ'); q.setFromEuler(e); m4.compose(p.set(ex, 150 + Math.sin(T * 0.13) * 12, ez), q, s.setScalar(this.eagle.userData.sc)); this.eagle.setMatrixAt(0, m4); this.eagle.instanceMatrix.needsUpdate = true;
    this.flapE.value = Math.max(0, Math.sin(T * 0.21)) > 0.95 ? 0.8 : 0.04;
  },
};
