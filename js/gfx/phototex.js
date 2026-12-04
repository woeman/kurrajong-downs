// Photo textures for the 3D farm (assets/textures/world/, imported by tools/import-world-textures.mjs).
// The farm is built first with its painted-in-code textures and flat ground colours, exactly as before. These
// photographs then arrive one at a time, after the farm is on screen, and take their places:
//   - iron-galv / iron-old / iron-red   shed and house roofs, the tank           (true scale: 76 mm corrugations)
//   - board                             the homestead's weatherboards (still tinted by the paint you choose)
//   - timber-grey / post                the woolshed and yards, fence posts and strainers
//   - bark                              gum trunks (projected in world space, no UVs needed)
//   - drum                              the fuel drums
//   - tilled / stubble / clay           paddock soil, by what the paddock is doing (js/world.js sync)
//   - gibber / red-dirt / clay          the roads and tracks, the bare red country, the dam floor and drought scalds
//   - tufts                             dry and green grass tufts on cards round the yard and along the road
// Nothing waits on them: each is fetched, decoded off the main thread (createImageBitmap) and uploaded on its own
// frame, so the farm never stalls. A missing file just leaves the code-painted look in place.
//
// The ground shaders never use a photo's own colour outright. They divide it by its average (MEAN, measured by the
// import tool), which leaves grain, clods, straw and cracks as light and shade around 1.0, and multiply the
// season's colour by that. So paddocks still follow the crop, the rain and the drought, and a texture can't tint
// the farm the wrong colour. Each is sampled twice, at two scales and angles, and the two are mixed by a slow
// noise, which hides the tile's repeat from the air.
import * as THREE from 'three';

export const MEAN = { 'iron-galv': [0.796, 0.815, 0.813], 'iron-old': [0.775, 0.775, 0.753], 'iron-red': [0.672, 0.316, 0.251], board: [0.896, 0.883, 0.853], 'timber-grey': [0.704, 0.698, 0.69], post: [0.569, 0.56, 0.549], bark: [0.856, 0.8, 0.746], drum: [0.626, 0.355, 0.299], tilled: [0.228, 0.175, 0.142], stubble: [0.477, 0.403, 0.321], clay: [0.583, 0.366, 0.275], gibber: [0.446, 0.29, 0.225], 'red-dirt': [0.745, 0.381, 0.213] };
export const NAMES = [...Object.keys(MEAN), 'tufts'];

const EMBED = (() => { try { const el = typeof document !== 'undefined' && document.getElementById('kd-tex'); return el ? JSON.parse(el.textContent || '{}') : {}; } catch { return {}; } })();
const BUILD = globalThis.KD_BUILD || {};
const enabled = () => { try { return localStorage.getItem('kurrajong-phototex') !== 'off'; } catch { return true; } };

// A 1 x 1 stand-in holding the texture's average colour: a ground shader reading it gets exactly 1.0 after the
// divide, so the farm looks as it always did until (or unless) the photograph arrives.
function standIn(name) {
  const m = MEAN[name] || [1, 1, 1], c = new THREE.Color().setRGB(m[0], m[1], m[2], THREE.SRGBColorSpace);
  const d = new Uint8Array([Math.round(m[0] * 255), Math.round(m[1] * 255), Math.round(m[2] * 255), name === 'tufts' ? 0 : 255]);
  const t = new THREE.DataTexture(d, 1, 1, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; t.userData.mean = c;
  return t;
}
/** Linear-space mean colour of a texture, as a THREE.Vector3 for a shader to divide by. */
export const meanVec = name => { const m = MEAN[name], c = new THREE.Color().setRGB(m[0], m[1], m[2], THREE.SRGBColorSpace); return new THREE.Vector3(c.r, c.g, c.b); };

// Shared uniforms for the ground shaders (js/gfx/ground.js). They start on the stand-ins.
export const PU = {};
for (const n of ['tilled', 'stubble', 'clay', 'gibber', 'red-dirt', 'bark']) { const k = n.replace(/-(.)/g, (_, c) => c.toUpperCase()); PU['uT' + k[0].toUpperCase() + k.slice(1)] = { value: standIn(n) }; PU['uM' + k[0].toUpperCase() + k.slice(1)] = { value: meanVec(n) }; }
PU.uTTufts = { value: standIn('tufts') }; PU.uBarkOn = { value: 0 };
PU.uPhoto = { value: 0 }; // 0 until the ground set is in: the shaders skip their texture reads altogether before then

// GLSL: `detail(tex, mean, p, scale)` returns the photo as light and shade around 1.0, sampled twice (the second
// turned 37 degrees and 2.7 times larger) and mixed by a slow noise so the tile never lines up with itself.
export const PHOTO_GLSL = `
uniform sampler2D uTTilled, uTStubble, uTClay, uTGibber, uTRedDirt; uniform vec3 uMTilled, uMStubble, uMClay, uMGibber, uMRedDirt; uniform float uPhoto;
vec3 detail(sampler2D t, vec3 mean, vec2 p, float scale) {
  vec2 a = p * scale, b = mat2(0.799, 0.602, -0.602, 0.799) * p * (scale * 0.37) + 0.31;
  // The mix is a soft, turned noise (value noise on its own shows its square cells from the air), and the larger
  // sample is eased back towards the average so the two read alike once the fine one has blurred away with distance.
  float k = smoothstep(0.25, 0.75, fbm3(mat2(0.74, 0.67, -0.67, 0.74) * p * scale * 0.09 + 5.3));
  vec3 fine = texture2D(t, a).rgb / mean, wide = mix(vec3(1.0), texture2D(t, b).rgb / mean, 0.6);
  return mix(fine, wide, k * 0.7);
}
// The same, but keeping some of the photo's own colour (for stones, straw and cracked clay that should read as themselves).
vec3 photoMix(vec3 base, sampler2D t, vec3 mean, vec2 p, float scale, float own) {
  vec3 d = detail(t, mean, p, scale);
  return mix(base * d, d * mean * (dot(base, vec3(0.333)) / max(0.05, dot(mean, vec3(0.333)))), own);
}`;

let started = false; const loaded = {}, waiters = {};
/** The texture called `name`, once it has loaded (never rejects: resolves null when it is missing or turned off). */
export function photo(name) { return loaded[name] ? Promise.resolve(loaded[name]) : new Promise(res => (waiters[name] ||= []).push(res)); }
export const status = () => ({ loaded: Object.keys(loaded).filter(k => loaded[k]), missing: Object.keys(loaded).filter(k => !loaded[k]) });

async function fetchBitmap(name) {
  let blob;
  if (EMBED[name]) blob = await (await fetch(EMBED[name])).blob();
  else { if (BUILD.standalone && !BUILD.external) return null; const r = await fetch(`assets/textures/world/${name}.webp`); if (!r.ok) return null; blob = await r.blob(); }
  return createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}
/**
 * Fetch the set, one after another, and hand each to the renderer on a frame of its own. `apply(name, texture)`
 * is called as each lands. Call once, after the farm is drawing.
 */
export async function loadAll(renderer, apply, { names = NAMES, gap = 60 } = {}) {
  if (started || !enabled() || typeof createImageBitmap === 'undefined') { for (const n of names) if (!(n in loaded)) settle(n, null); return status(); }
  started = true;
  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  for (const name of names) {
    let tex = null;
    try {
      const bmp = await fetchBitmap(name);
      if (bmp) {
        tex = new THREE.Texture(bmp); tex.flipY = false; tex.premultiplyAlpha = false; tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = aniso; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.needsUpdate = true; tex.name = 'photo:' + name;
        if (name === 'tufts') { tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; }
        // Upload now, between frames, rather than in the middle of the first frame that draws it.
        await new Promise(r => requestAnimationFrame(r)); renderer.initTexture(tex);
      }
    } catch (e) { console.warn('photo texture', name, e); tex = null; }
    settle(name, tex);
    if (tex) { try { apply(name, tex); } catch (e) { console.warn('photo texture apply', name, e); } }
    await new Promise(r => setTimeout(r, gap));
  }
  return status();
}
function settle(name, tex) { loaded[name] = tex; for (const w of waiters[name] || []) w(tex); delete waiters[name]; }
