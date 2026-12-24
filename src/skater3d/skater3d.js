// The 3D skater on the jump pages: scene, body and camera. The movement itself is in movement.js.
// Loaded on demand (see components/Jump3D.tsx); nothing here runs while pages are pre-rendered.
import * as THREE from 'three';
import { build } from './movement.js';
import { buildProgram } from './program.js';
import { bake, girthOf, outside, KEEP, SKIRT, TAIL, TICK } from './cloth.js';

const urls = import.meta.glob('./assets/*', { query: '?url', import: 'default', eager: true });
const url = n => urls[`./assets/s3d-${n}`];
const json = n => fetch(url(n)).then(r => { if (!r.ok) throw new Error(`${n}: ${r.status}`); return r.json(); });
const cache = new Map();
/** Fetched once, shared by every page view; a failed download can be tried again. */
const once = n => { if (!cache.has(n)) cache.set(n, json(n).catch(e => { cache.delete(n); throw e; })); return cache.get(n); };

/** Where you start watching from: the side. Dragging turns it. */
const START_VIEW = { az: 0, el: .1, d: 4.6, y: .95 };
/** The same for a whole program: from the judges' side, further back and higher, like the main camera at a competition. */
const RINK_VIEW = { az: 0, el: .22, d: 7.2, y: .95 };
/** Jump height in metres for one to four turns. */
const HIGH = [0, .25, .31, .42, .52];
/** The recording that guides each jump: the filmed ones are doubles, triples and the single and double Axel. */
const guide = (jump, turns) => jump + (jump === 'A' ? Math.min(2, turns) : turns > 2 ? 3 : 2);

/** Colours of the lines on the ice; the legend in Jump3D.tsx uses the same. */
const LEFT = '#c2185b', RIGHT = '#1674c4';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Film-like colour: soft highlights, then contrast and saturation back in
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('color = AgXOutsetMatrix * color;', 'float gy = dot(color, vec3(.2126, .7152, .0722)); color = pow(max(color, 0.), vec3(1.28)); gy = pow(gy, 1.28); color = max(gy + 1.32 * (color - gy), 0.);\n\tcolor = AgXOutsetMatrix * color;');

/** Puts a 3D view in `host`. Rejects when the browser has no WebGL or the files do not load. */
export async function createView(host, { onLost, first, rink } = {}) {
if (first) once(`clip-${guide(first.jump, first.turns)}.json`).catch(() => {});   // everything at once, not one after the other
const font = Promise.race([document.fonts?.load('italic 700 40px "Playfair Display"').catch(() => {}), new Promise(ok => setTimeout(ok, 300))]);
const SK = await once('body.json'), J = SK.joints; await font;
const bin = Uint8Array.from(atob(SK.data), c => c.charCodeAt(0));
const buf = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const canvas = document.createElement('canvas');
let M, S = { cw: false }, t = 0, cam = { ...(rink ? RINK_VIEW : START_VIEW) }, dirty = false, alive = true, seen = true, raf = 0;
const gl = new THREE.WebGLRenderer({ canvas, antialias: true });
gl.debug.checkShaderErrors = false; gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.toneMapping = THREE.AgXToneMapping; gl.toneMappingExposure = 1.5; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, .05, rink ? 120 : 80);
scene.background = new THREE.Color('#05080f'); scene.fog = new THREE.Fog('#0a1120', rink ? 40 : 22, rink ? 110 : 60);
// Every different kind of material is a program to compile, so all the small things share this one
const mat = (c, r = .65, metalness = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness, side: THREE.DoubleSide });
const add = (p, g, m, x = 0, y = 0, z = 0, sh = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = sh; p.add(o); return o; };

// Arena. Everything behind the skater is painted soft, the way a lens would see it.
const sketch = (w, h, f, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const x = new THREE.CanvasTexture(c); if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; x.wrapS = x.wrapT = THREE.RepeatWrapping; return x; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, any = a => a[Math.floor(rnd() * a.length)];
scene.add(new THREE.HemisphereLight('#f4f8ff', '#b4c6d8', .5));
const lampAt = (c, i, map, soft) => { const l = new THREE.DirectionalLight(c, i); l.castShadow = true; l.shadow.mapSize.set(map, map); l.shadow.radius = soft; l.shadow.bias = -.0004; l.shadow.normalBias = .012; Object.assign(l.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 1, far: 18 }); scene.add(l, l.target); return l; };
const sun = lampAt('#fff3e4', 2.5, 2048, 9), sun2 = new THREE.DirectionalLight('#dce9ff', .95), rim = new THREE.DirectionalLight('#eaf2ff', .8); scene.add(sun2, sun2.target, rim, rim.target);   // one shadow only: a second one looks like a stain
const crowd = sketch(1024, 256, (c, w, h) => { c.fillStyle = '#0b101b'; c.fillRect(0, 0, w, h); const rows = 13;
  for (let r = 0; r < rows; r++) { const y = (r + .5) * h / rows, dim = .28 + .5 * r / rows; c.fillStyle = `rgba(30,42,66,${dim})`; c.fillRect(0, y + 9, w, 5);
    for (let x = rnd() * 9; x < w; x += 9.5 + rnd() * 2) { if (rnd() < .13 || Math.abs((x % 256) - 128) < 7) continue; const e = rnd() * 3 - 1.5; c.globalAlpha = dim; c.fillStyle = any(['#28324a', '#3a2230', '#4b4f5a', '#1c2433', '#6d2430', '#8d929c', '#23405f', '#51463c', '#b9bdc4']); c.beginPath(); c.ellipse(x, y + 5 + e, 4.6, 6, 0, 0, 7); c.fill(); c.fillStyle = any(['#d8a88a', '#c08a6a', '#8a5a40', '#e2b89c', '#5b3a2a']); c.beginPath(); c.ellipse(x + rnd() - .5, y - 3 + e, 2.3, 2.9, 0, 0, 7); c.fill(); c.fillStyle = any(['#1a120e', '#3a2618', '#6b4a2c', '#15151a']); c.beginPath(); c.ellipse(x, y - 4.8 + e, 2.5, 1.9, 0, 0, 7); c.fill(); c.globalAlpha = 1; } }
  const t = document.createElement('canvas'); t.width = w / 4; t.height = h / 4; const q = t.getContext('2d'); q.drawImage(c.canvas, 0, 0, w / 4, h / 4); c.globalAlpha = 1; c.drawImage(t, 0, 0, w, h); c.globalAlpha = .4; for (const [x, y] of [[3, 1], [-3, -1], [1, 3], [-1, -3]]) c.drawImage(t, x, y, w, h); });
const board = sketch(1024, 64, (c, w, h) => { c.fillStyle = '#14366f'; c.fillRect(0, 0, w, h); c.fillStyle = '#dfe7f0'; c.fillRect(w / 2, 0, w / 2, h); c.fillStyle = '#f4f7fb'; c.font = 'italic 700 40px "Playfair Display",Georgia,serif'; c.textAlign = 'center'; c.fillText('Edgework', w * .25, 43); c.fillStyle = '#14366f'; c.fillText('Edgework', w * .75, 43); const t = document.createElement('canvas'); t.width = w / 2.5; t.height = h / 2.5; t.getContext('2d').drawImage(c.canvas, 0, 0, t.width, t.height); c.drawImage(t, 0, 0, w, h); });
const glow = sketch(64, 64, c => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(.7, '#ffffffcc'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
const plain = (map, c = '#fff') => new THREE.MeshBasicMaterial({ map, color: c });
const rails = [];      // the boards themselves are only drawn from the inside, so they never hide her
for (const [w, d, ry] of rink ? [[62, 15, 0], [62, 15, Math.PI], [32, 30, Math.PI / 2], [32, 30, -Math.PI / 2]] : [[62, 13, 0], [62, 13, Math.PI], [40, 27, Math.PI / 2], [40, 27, -Math.PI / 2]]) {
  const g = new THREE.Group(); g.rotation.y = ry; scene.add(g); const put = (geo, m, y, z, rx = 0) => { const o = add(g, geo, m, 0, y, z, false); o.rotation.x = rx; return o; };
  const bm = board.clone(); bm.repeat.set(w / 14, 1); bm.needsUpdate = true; put(new THREE.PlaneGeometry(w, .92), plain(bm, '#c9d2de'), .66, -d); put(new THREE.PlaneGeometry(w, .2), plain(null, '#b99a2c'), .1, -d); rails.push([put(new THREE.BoxGeometry(w, .07, .16), plain(null, '#6d8fb8'), 1.14, -d), Math.sin(ry) * -d, Math.cos(ry) * -d]);
  const cm = crowd.clone(); cm.repeat.set(w / 56, 1); cm.offset.x = ry * .17; cm.needsUpdate = true; put(new THREE.PlaneGeometry(w + 14, 12.5), plain(cm, '#aab2c2'), 6.4, -d - 4.6, -.55); put(new THREE.PlaneGeometry(w + 24, 1), plain(null, '#101a2e'), 12, -d - 8.2);
  for (let i = -5; i <= 5; i++) for (const y of [13.4, 14.8]) { const o = put(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glow, color: i % 2 ? '#fff4e2' : '#dfeaff', transparent: true, depthWrite: false, fog: false, opacity: .85 }), y, -d - 10); o.position.x = i * w / 11 + (y > 14 ? 1.4 : 0); }
}
// Ice: even and cool, cut up by earlier skaters. Red: fresh white cuts, green: old grooves. No reflections or cloudy
// patches on purpose: on this pale ice they read as smudges.
const scuffs = sketch(1024, 1024, (c, w) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, w); c.globalCompositeOperation = 'lighter';
  const wrap = (x, y, r, f) => { for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) if (x + ox + r > 0 && x + ox - r < w && y + oy + r > 0 && y + oy - r < w) f(x + ox, y + oy); };
  c.lineCap = 'round';
  for (let i = 0; i < 900; i++) { const r = 50 + rnd() ** 2 * 900, a = rnd() * 7, l = (40 + rnd() * 420) / r, old = rnd() < .45, o = .10 + rnd() ** 3 * .55, d = .5 + rnd() * .7; c.strokeStyle = old ? `rgba(0,255,0,${o * .8})` : `rgba(255,0,0,${o})`; c.lineWidth = d; wrap(rnd() * w, rnd() * w, r, (x, y) => { c.beginPath(); c.arc(x, y, r, a, a + Math.min(l, 5)); c.stroke(); }); }
}, false);
const under = { value: new THREE.Vector2() }, iceM = new THREE.MeshStandardMaterial({ map: scuffs, roughness: .5, envMapIntensity: .5, color: '#ffffff' }); iceM.onBeforeCompile = sh => { sh.uniforms.under = under;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 under; varying vec3 vWp;')
  // Two sizes of the same marks, turned against each other, so no pattern shows
  .replace('#include <map_fragment>', `vec2 q = vWp.xz; vec2 cut = min(texture2D(map, q / 3.1).rg + texture2D(map, mat2(.8, .6, -.6, .8) * q / 8.3 + .37).rg * .8, 1.);
  diffuseColor.rgb = vec3(.70);`)
  // The light falls off away from her, and the ice keeps one cool tint
  .replace('#include <colorspace_fragment>', `#include <colorspace_fragment>
{ float pool = exp(-dot(vWp.xz - under, vWp.xz - under) * .03), lit = dot(pow(gl_FragColor.rgb, vec3(2.2)), vec3(.2126, .7152, .0722)) * mix(.86, 1.06, pool); lit = mix(lit * (1. - .30 * cut.g), 1., .55 * cut.r);
  gl_FragColor.rgb = pow(min(lit * mix(vec3(.89, 1.02, 1.14), vec3(.94, 1.01, 1.08), pool), 1.), vec3(1. / 2.2)); }`); };
const ice = add(scene, new THREE.PlaneGeometry(80, 80), iceM, 0, 0, 0, false); ice.rotation.x = -Math.PI / 2; ice.receiveShadow = true;
for (const x of rink ? [-9, 9, 0] : [-9, 9]) { const l = add(scene, new THREE.PlaneGeometry(.3, rink ? 30 : 26), mat(x ? '#5f95c6' : '#c9717a', .6), x, .002, 0, false); l.rotation.x = -Math.PI / 2; l.receiveShadow = true; }
function draw() { under.value.set(aim.x, aim.z); gl.render(scene, camera); }
const aim = new THREE.Vector3();

const sm = (x, a, b) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

// Skater: a real body mesh on bones
const world = new THREE.Group(), tiltG = new THREE.Group(), body = new THREE.Group(); scene.add(world); world.add(tiltG); tiltG.add(body);
{ const room = new THREE.Scene(), lamp = (c, i, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  room.background = new THREE.Color('#1c2536'); for (const x of [-7, -3.5, 0, 3.5, 7]) for (const z of [-5, 0, 5]) lamp(z ? '#fff6ea' : '#eef4ff', 13, 1.7, .7, x, 6, z); lamp('#4a5a78', 1, 30, 5, 0, 1.5, -11); lamp('#4a5a78', 1, 30, 5, 0, 1.5, 11); lamp('#dfeaf4', .85, 34, 34, 0, -2.5, 0);
  scene.environment = new THREE.PMREMGenerator(gl).fromScene(room, .03).texture; }
const tex = (n, srgb = true) => { const x = new THREE.TextureLoader().load(url(n), () => redraw()); if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; return x; };
const bones = SK.bones.map(n => { const b = new THREE.Bone(); b.position.set(...J[n]); b.name = n; body.add(b); return b; }), B = Object.fromEntries(bones.map(b => [b.name, b]));
body.updateMatrixWorld(true); const skel = new THREE.Skeleton(bones), at0 = new THREE.Matrix4();
/** Shapes her face can take, and the meshes that follow them. */
const SHAPES = ['blink', 'smile', 'effort'], moods = [];
/** Reads n numbers of `c` per point, stored as the step from the point before, which makes the file a good deal smaller. */
function steps([at, n], c, out) {
  const two = out.BYTES_PER_ELEMENT > 1, src = new Uint8Array(buf, at, two ? n * 2 : n), m = n / c;
  for (let j = 0; j < c; j++) for (let i = 0, v = 0; i < m; i++) { const k = j * m + i; v = (v + (two ? src[k] | src[k + n] << 8 : src[k])) & 65535; out[i * c + j] = v; } return out;
}
function part(n, m, sh = true) {
  const q = SK.parts[n], g = new THREE.BufferGeometry(), p = steps(q.pos, 3, new Uint16Array(q.pos[1])), P3 = new Float32Array(p.length); for (let i = 0; i < p.length; i++) P3[i] = p[i] / 65535 * q.ex + q.lo[i % 3];
  g.setAttribute('position', new THREE.BufferAttribute(P3, 3)); g.setAttribute('normal', new THREE.BufferAttribute(steps(q.nor, 3, new Int8Array(q.nor[1])), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(steps(q.uv, 2, new Uint16Array(q.uv[1])), (v, i) => q.uvr[i % 2] + v / 65535 * q.uvr[2 + i % 2]), 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, ...q.ji), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, ...q.jw), 4, true)); g.setIndex(new THREE.BufferAttribute(steps(q.ix, 1, new Uint16Array(q.ix[1])), 1));
  for (const k of SHAPES) { const d = q.morph?.[k], all = new Float32Array(P3.length); if (d) { const at = new Uint16Array(buf, ...d.i), by = new Int16Array(buf, ...d.d); at.forEach((v, i) => { for (let c = 0; c < 3; c++) all[v * 3 + c] = by[i * 3 + c] / 32767 * d.e; }); } if (Object.keys(q.morph ?? {}).length) (g.morphAttributes.position ??= []).push(new THREE.BufferAttribute(all, 3)); } g.morphTargetsRelative = true;
  const o = new THREE.SkinnedMesh(g, m); if (g.morphAttributes.position) moods.push(o); o.bind(skel, at0); o.frustumCulled = false; o.castShadow = sh; o.receiveShadow = true; body.add(o); return o;
}
/** three.js's own lighting, with light creeping round the edge (skin) or falling through (chiffon). Highlights keep the
 *  plain formula: fed with light from behind they divide by almost nothing and leave white specks along every outline. */
const lit = soft => THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', `float raw = dot(geometryNormal, directLight.direction); vec3 plain = dotNL * directLight.color, irradiance = (${soft}) * directLight.color;`)
  .replace('reflectedLight.directSpecular += irradiance *', 'reflectedLight.directSpecular += plain *').replace('sheenSpecularDirect += irradiance *', 'sheenSpecularDirect += plain *');
// Woven cloth: fine threads and shallow creases, bent into the surface normal. P is a point fixed to the cloth.
const NOISE = `float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); vec4 a = vec4(0.,1.,0.,1.); 
#define H(q) fract(sin(dot(q, vec3(127.1, 311.7, 74.7))) * 43758.5453)
return mix(mix(mix(H(i),H(i+a.yxx),f.x),mix(H(i+a.xyx),H(i+a.yyx),f.x),f.y),mix(mix(H(i+a.xxy),H(i+a.yxy),f.x),mix(H(i+a.xyy),H(i+a.yyy),f.x),f.y),f.z); }
vec3 bend(vec3 n, vec3 pos, float h, float face){ vec3 X = dFdx(pos), Y = dFdy(pos), a = cross(Y, n), b = cross(n, X); float d = dot(X, a) * face; vec3 g = sign(d) * (dFdx(h) * a + dFdy(h) * b); return normalize(abs(d) * n - g); }`;
const WINE = '#6a0822', FR = SK.face;
const skin = new THREE.MeshPhysicalMaterial({ map: tex('skin.jpg'), roughness: .5, sheen: 1, sheenRoughness: .45, sheenColor: '#ffffff', envMapIntensity: .55, color: '#f8e4da' });
const faceMap = tex('face.jpg');
skin.customProgramCacheKey = () => 'skin';
skin.onBeforeCompile = sh => {                                  // dress, tights and skin share one surface; edges are cut by position
  Object.assign(sh.uniforms, { cuffY: { value: J.footL[1] + .1 }, wine: { value: new THREE.Color(WINE) }, wr: { value: V(...J.handL) }, el: { value: V(...J.foreL) }, faceMap: { value: faceMap }, fr: { value: new THREE.Vector4(...FR) } });
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = position;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vR; uniform float cuffY; uniform vec3 wine, wr, el; uniform sampler2D faceMap; uniform vec4 fr; float cloth, tightK, skinK;
${NOISE}`)
  .replace('#include <map_fragment>', `vec4 texB = texture2D(map, vMapUv); vec2 fu = vec2((vMapUv.x - fr.x) / (fr.z - fr.x), 1. - ((1. - vMapUv.y) - fr.y) / (fr.w - fr.y)); vec4 texF = texture2D(faceMap, fu);
diffuseColor *= vR.y > 1.40 && fu.x > 0. && fu.y > 0. && fu.y < 1. ? texF : texB;
{ if (vR.y < cuffY) discard;                                 // the foot and ankle sit inside the boot
  float ax = abs(vR.x), e = fwidth(vR.y) + .0006, front = smoothstep(-.045, .03, vR.z);
  // A plain scoop neck, a little lower at the back, and the leg line
  float hole = length(vec2(ax / .077, max(1.43 - vR.y, 0.) / mix(.150, .088, smoothstep(-.10, .07, vR.z)))), en = fwidth(hole) + .004, hem = .80 + .40 * ax;
  vec3 q = vec3(ax, vR.y, vR.z); float cuff = dot(q - wr, normalize(wr - el)), A = step(.2, ax) * step(.84, vR.y);
  float under = smoothstep(1. - en, 1. + en, hole) * step(vR.y, 1.47), dn = smoothstep(hem - e, hem + e, vR.y), sleeve = 1. - smoothstep(-.012 - e, -.012 + e, cuff); if (vR.y < .78 && ax < .2) dn = 0.;
  cloth = mix(under * dn, sleeve, A);
  // Hems: a narrow stitched edge at the neck and the cuffs
  float hems = max((1. - smoothstep(.028, .028 + en, abs(hole - 1.028))) * (1. - A), (1. - smoothstep(.003, .003 + e, abs(cuff + .015))) * A) * cloth;
  skinK = 1. - cloth; tightK = skinK * (1. - A) * step(vR.y, .93); skinK -= tightK;
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.60, .35, .225), diffuseColor.rgb, .15), tightK);
  diffuseColor.rgb *= mix(1., mix(.45, 1., smoothstep(.87, .70, vR.y)), tightK);          // shade under the skirt
  float drape = n3(vec3(vR.x * 9. + vR.y * 16., vR.y * 30. - ax * 34., vR.z * 9.)); diffuseColor.rgb = mix(diffuseColor.rgb, wine * (.98 + .10 * n3(vR * 260.) + .22 * drape) * (1. - .28 * hems), cloth); }`)
  .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
{ float lips = smoothstep(.10, .24, diffuseColor.r - diffuseColor.g * 1.35 - .12) * step(1.54, vR.y) * step(vR.y, 1.575) * step(.09, vR.z), shine = exp(-pow(abs(vR.x) / .012, 2.)) * step(1.57, vR.y) * step(.1, vR.z) + .5 * exp(-pow((abs(vR.x) - .045) / .014, 2.) - pow((vR.y - 1.597) / .008, 2.));
  roughnessFactor = roughnessFactor + .10 * (n3(vR * 160.) - .5) - .10 * shine; roughnessFactor = mix(roughnessFactor, .30, lips); roughnessFactor = mix(roughnessFactor, .42, tightK); roughnessFactor = mix(roughnessFactor, .78, cloth); }`)
  .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float w = smoothstep(.98, 1.03, vR.y) * (1. - smoothstep(1.10, 1.20, vR.y)), far = smoothstep(4.5, 1.2, length(vViewPosition)), near = smoothstep(1.6, .6, length(vViewPosition)); float ell = exp(-pow(length(vec3(abs(vR.x), vR.y, vR.z) - el) * 11., 2.));
  float gather = n3(vec3(vR.x * 9. + vR.y * 16., vR.y * 30. - abs(vR.x) * 34., vR.z * 9.));
  float h = cloth * (.0045 * gather * (.4 + w) + .003 * n3(vR * vec3(14., 46., 14.)) * (.2 + 1.8 * ell)) + skinK * (.00012 * far * n3(vR * 520.) + .00010 * near * n3(vR * 1500.));
  vec3 flatN = normal; normal = bend(normal, -vViewPosition, h, faceDirection); if (any(isnan(normal)) || dot(normal, normal) < .5) normal = flatN; }`)
  .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.sheenColor = (vec3(.09, .045, .032) * (skinK + tightK * 1.6) + vec3(.26, .04, .07) * cloth); material.sheenRoughness = .45;')
  .replace('#include <lights_physical_pars_fragment>', lit('clamp((raw + WR3) / (1. + WR3), 0., 1.)').replace(/WR3/g, '(vec3(.38, .14, .075) * (1. - cloth))'));
};
const M_ = {}; M_.body = part('body', skin);
{ const m = new THREE.MeshStandardMaterial({ map: tex('eyes.png'), alphaTest: .5, roughness: .09, envMapIntensity: .75, color: '#efe9e6' }), sock = J.eyeL;
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;').replace('#include <map_fragment>', `#include <map_fragment>
{ vec2 o = vec2(abs(vR.x) - ${sock[0].toFixed(4)}, vR.y - ${sock[1].toFixed(4)}); float lid = smoothstep(.0085, .001, o.y), side = 1. - smoothstep(.007, .0155, abs(o.x)); diffuseColor.rgb *= (.30 + .70 * lid) * (.45 + .55 * side); }   // the lids and lashes shade the eye`); };
  part('eyes', m, false); }
{ const m = new THREE.MeshStandardMaterial({ map: tex('brows.png'), transparent: true, opacity: .78, depthWrite: false, roughness: .9 }); m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = vec3(.205, .115, .055);'); }; part('brows', m, false); }
{ const m = new THREE.MeshBasicMaterial({ map: tex('lashes.png'), color: '#0e0906', transparent: true, depthWrite: false, side: THREE.DoubleSide }); part('lashes', m, false); }

// Hair: brown, darker at the root, lighter towards the ends. Light runs along a hair instead of bouncing off a flat surface.
const TIE = V(...J.tie), WAY = V(0, .42, -1).normalize();
const hairM = (cap) => { const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .55, envMapIntensity: .38, side: THREE.DoubleSide, transparent: cap, alphaToCoverage: !cap });
  m.customProgramCacheKey = () => 'hair' + cap; m.onBeforeCompile = sh => { sh.uniforms.tie = { value: TIE };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vR, vT; varying vec3 vS; uniform vec3 tie; ${cap ? '' : 'attribute vec3 tan, strand;'}`).replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>\n${cap ? 'vR = position; vT = normalMatrix * (mat3(skinMatrix) * (tie - position)); vS = vec3(0., uv.y, 0.);' : 'vR = position; vT = normalMatrix * tan; vS = strand;'}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vR, vT, vS; uniform vec3 tie; vec3 gT; float shift, shade; ${NOISE}`)
    .replace('#include <map_fragment>', cap ? `{ vec3 v = vR - tie; float r = length(v), a = atan(v.x, v.y * .75 - v.z * .65), f = fwidth(a * 330.); vec3 wob = vec3(a * 6., r * 14., 3.); a += .035 * (n3(wob) - .5) * smoothstep(.02, .1, r); float s1 = n3(vec3(a * 30., r * 12., 1.)), s2 = mix(n3(vec3(a * 230., r * 30., 5.)), .5, smoothstep(.5, 2., f)), s3 = mix(n3(vec3(a * 760., r * 40., 9.)), .5, smoothstep(.25, 1., f)), s = .5 + .17 * (s1 - .5) + .55 * (s2 - .5) + .60 * (s3 - .5);
  float al = smoothstep(.0, .0075, vS.y - .0095 * (s3 * .62 + s2 * .38) + .0022); if (al < .04) discard; diffuseColor.a = al;
  shade = s; diffuseColor.rgb = mix(vec3(.024, .0125, .0075), vec3(.098, .053, .030), smoothstep(.18, .82, s)) * mix(.80, 1., smoothstep(.0, .03, vS.y)) * mix(.62, 1., smoothstep(.018, .05, r)); }`
     : `{ float id = vS.z, u = vS.y, x = vS.x; float f = fwidth(x) * 7., s2 = mix(n3(vec3(x * 7. + id * 91., u * 2.5, id * 17.)), .5, smoothstep(.7, 2.2, f)); float gap = n3(vec3(x * 5. + id * 53., u * 1.7, id * 31.));
  float al = smoothstep(1., .72, abs(x)) * smoothstep(.16 + .5 * smoothstep(.55, 1., u), .42 + .5 * smoothstep(.55, 1., u), gap + .28); if (al < .3) discard; al = smoothstep(.3, .75, al); diffuseColor.a = al;
  shade = .55 * s2 + .45 * fract(id * 7.31); diffuseColor.rgb = mix(vec3(.022, .0115, .0070), vec3(.082, .044, .025), smoothstep(.12, .85, shade)) * mix(.74, 1.1, smoothstep(0., .7, u)) * mix(.58, 1., smoothstep(.45, .95, length(vT))); }   // deeper in the tail is darker`)
    .replace('#include <opaque_fragment>', 'gl_FragColor = vec4(outgoingLight, diffuseColor.a);').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\ngT = normalize(vT - normal * dot(vT, normal) * .85); shift = (shade - .5) * .55; ${cap ? 'normal = normalize(normal + cross(normal, gT) * (shade - .5) * .55);' : ''}`)
    .replace('#include <lights_physical_pars_fragment>', lit('vec3(clamp((raw + .35) / 1.35, 0., 1.))')
      .replace(/reflectedLight\.directSpecular \+= plain \* BRDF_GGX\( directLight\.direction, geometryViewDir, geometryNormal, material \);/, `{ vec3 hv = normalize(directLight.direction + geometryViewDir); float d1 = dot(normalize(gT + geometryNormal * (shift - .08)), hv), d2 = dot(normalize(gT + geometryNormal * (shift + .16)), hv); float k1 = pow(max(0., 1. - d1 * d1), 70.), k2 = pow(max(0., 1. - d2 * d2), 18.); float lit = clamp(raw * 1.6 + .35, 0., 1.);
      reflectedLight.directSpecular += directLight.color * lit * (vec3(.055, .047, .040) * k1 + vec3(.044, .026, .016) * k2 * (.5 + shade)); }`)); }; return m; };
part('hair', hairM(true));
const headG = new THREE.Group(); body.add(headG);              // things that sit on the head, in the head's own rest coordinates
{ const band = new THREE.Mesh(new THREE.TorusGeometry(.0135, .0055, 10, 26), mat(WINE, .75)); band.position.copy(TIE).addScaledVector(WAY, .017); band.quaternion.setFromUnitVectors(V(0, 0, 1), WAY); band.castShadow = true; headG.add(band); }
/** Narrow ribbons, each a few hairs wide. */
function ribbons(count, rows) { const g = new THREE.BufferGeometry(), n = count * rows * 2, st = new Float32Array(n * 3), ix = []; for (let k = 0, i = 0; k < count; k++) for (let j = 0; j < rows; j++) for (const x of [-1, 1]) { st.set([x, j / (rows - 1), (k * .618034) % 1], i * 3); if (j && x > 0) ix.push(i - 3, i - 2, i - 1, i - 2, i, i - 1); i++; }
  for (const k of ['position', 'normal', 'tan']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('strand', new THREE.BufferAttribute(st, 3)); g.setIndex(ix); return g; }
const TS = 330, TR = 20, tailG = ribbons(TS, TR), tailMesh = new THREE.Mesh(tailG, hairM(false)); tailMesh.castShadow = true; tailMesh.frustumCulled = false; headG.add(tailMesh);
const LOCK = Array.from({ length: TS }, () => { const g = rnd() * 6.2832, r = Math.sqrt(.12 + .88 * rnd()); return { k: Math.floor(rnd() * (TAIL.K - 1)) + 1, g, r, l: .72 + .28 * Math.sqrt(rnd()), m: .25 + .6 * rnd(), wave: rnd() * 6.28, w: .0022 + .0022 * rnd() }; });
/** Lays the ribbons along the simulated strands. h: the strands' points in the head's rest coordinates. */
function comb(h) {
  const { K, N } = TAIL, P = tailG.attributes.position.array, Q = tailG.attributes.normal.array, T = tailG.attributes.tan.array, pt = (k, x, c) => { const i = Math.min(N - 2, Math.floor(x)), u = x - i, a = h[(k * N + Math.max(0, i - 1)) * 3 + c], b = h[(k * N + i) * 3 + c], d = h[(k * N + i + 1) * 3 + c], e = h[(k * N + Math.min(N - 1, i + 2)) * 3 + c]; return b + .5 * u * (d - a + u * (2 * a - 5 * b + 4 * d - e + u * (3 * (b - d) + e - a))); };
  const line = [], fr = []; let n = V(1, 0, 0); for (let j = 0; j <= 40; j++) { const x = j / 40 * (N - 1); line.push(V(pt(0, x, 0), pt(0, x, 1), pt(0, x, 2))); } for (let j = 0; j <= 40; j++) { const d = line[Math.min(40, j + 1)].clone().sub(line[Math.max(0, j - 1)]).normalize(); n = n.clone().addScaledVector(d, -n.dot(d)).normalize(); fr.push([n, d.clone().cross(n), d]); }
  const c = V(), o = V(), prev = V(), w = V(), d = V(); let i = 0;
  LOCK.forEach(L => { for (let j = 0; j < TR; j++) { const u = j / (TR - 1) * L.l, x = u * (N - 1), f = Math.min(40, Math.round(u * 40)), [a, b, dir] = fr[f], bulk = .0075 + .015 * Math.sin(Math.PI * .88 * u ** .6); const deep = .3 + .7 * L.r, g = L.g + .35 * Math.sin(u * 5 + L.wave) * u;
    c.set(pt(0, x, 0) * (1 - L.m) + pt(L.k, x, 0) * L.m, pt(0, x, 1) * (1 - L.m) + pt(L.k, x, 1) * L.m, pt(0, x, 2) * (1 - L.m) + pt(L.k, x, 2) * L.m); o.copy(a).multiplyScalar(Math.cos(g)).addScaledVector(b, Math.sin(g)); c.addScaledVector(o, bulk * L.r);
    if (j) d.copy(c).sub(prev).normalize(); else d.copy(dir); prev.copy(c); w.copy(d).cross(o).normalize().multiplyScalar(L.w * (1 - .55 * j / (TR - 1))); for (const s of [-1, 1]) { P[i] = c.x + w.x * s; P[i + 1] = c.y + w.y * s; P[i + 2] = c.z + w.z * s; Q[i] = o.x; Q[i + 1] = o.y; Q[i + 2] = o.z; T[i] = d.x * deep; T[i + 1] = d.y * deep; T[i + 2] = d.z * deep; i += 3; } } });
  for (const k of ['position', 'normal', 'tan']) tailG.attributes[k].needsUpdate = true;
}

// Boots: stacked outlines from sole to cuff [height, toe, heel, half width]
const FT = {}, leather = mat('#f6f4ef', .32), heelM = mat('#5b3423', .5), steel = mat('#c3cbd3', .18, 1), lace = mat('#cbc3b4', .8);
const RING = [[-.076, .150, -.066, .036], [-.068, .160, -.074, .042], [-.052, .160, -.078, .044], [-.036, .140, -.078, .043], [-.022, .112, -.077, .041], [-.006, .088, -.074, .038], [.012, .076, -.072, .038], [.035, .066, -.068, .038], [.065, .057, -.062, .038], [.095, .055, -.064, .041], [.125, .057, -.070, .0455], [.129, .055, -.068, .044], [.127, .049, -.060, .039], [.10, .046, -.054, .036]];
function loft(rings, n = 40) {
  const v = [], ix = []; rings.forEach(([y, a, b, w], r) => { for (let i = 0; i < n; i++) { const th = i / n * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), mid = (a + b) / 2, half = (a - b) / 2, low = 1 - Math.min(1, (y + .076) / .07);
    const k = c > 0 ? 1 - .28 * low * c * c : 1 - .18 * low; const z = mid + half * Math.sign(c) * Math.abs(c) ** (1 - .12 * low), x = w * k * Math.sign(s) * Math.abs(s) ** .85; v.push(x, y + (z > .05 ? .006 * low * (z - .05) / .1 : 0), z);
    if (r) { const j = (i + 1) % n, p = (r - 1) * n, q = r * n; ix.push(p + i, p + j, q + i, p + j, q + j, q + i); } } });
  const o = v.length / 3; v.push(0, rings[0][0], .04); for (let i = 0; i < n; i++) ix.push(o, (i + 1) % n, i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const bootG = loft(RING), soleG = loft([[-.086, .152, -.068, .037], [-.085, .160, -.073, .042], [-.077, .162, -.075, .043], [-.075, .150, -.066, .036]]);
for (const k of ['L', 'R']) {
  const f = FT[k] = new THREE.Group(); f.rotation.order = 'YXZ'; body.add(f); leather.side = THREE.DoubleSide;
  const b = add(f, bootG.clone(), leather); b.receiveShadow = true; b.frustumCulled = false; f.boot = b; f.lace = []; add(f, soleG, heelM); const hl = add(f, new THREE.BoxGeometry(.05, .014, .056), heelM, 0, -.09, -.043); hl.scale.x = .95;
  for (let i = 0; i < 9; i++) { const y = -.012 + i * .0155, z = i < 2 ? .108 - i * .016 : [.081, .073, .067, .0625, .0595, .058, .0575][i - 2], l = add(f, new THREE.CapsuleGeometry(.0021, .03, 3, 6), lace, 0, y, z - .0015); l.rotation.set(0, 0, Math.PI / 2 + (i % 2 ? .22 : -.22)); f.lace.push([l, l.position.clone()]); }
  add(f, new THREE.BoxGeometry(.034, .004, .07), steel, 0, -.0885, .09); add(f, new THREE.BoxGeometry(.034, .004, .045), steel, 0, -.0985, -.043);
  add(f, new THREE.CylinderGeometry(.007, .006, .022, 12), steel, 0, -.099, .088); add(f, new THREE.CylinderGeometry(.007, .006, .014, 12), steel, 0, -.105, -.043);
  const sh = new THREE.Shape(); sh.moveTo(-.115, -.112); sh.lineTo(.125, -.105); sh.quadraticCurveTo(.148, -.1, .152, -.108); for (const [x, y] of [[.147, -.112], [.150, -.116], [.144, -.119], [.145, -.123], [.138, -.124]]) sh.lineTo(x, y); sh.quadraticCurveTo(.02, -.137, -.118, -.122); sh.closePath();
  const bl = add(f, new THREE.ExtrudeGeometry(sh, { depth: .004, bevelEnabled: false, curveSegments: 24 }), steel, .002, 0, 0); bl.rotation.y = -Math.PI / 2;
}

const cuff = V(); function flex(f, knee) {                      // the boot's shaft leans with the shin
  const d = V(...knee).sub(f.position).applyQuaternion(f.quaternion.clone().invert()).normalize(); const ang = Math.acos(Math.min(1, d.y)), lim = .56; if (ang > lim) { const h = Math.hypot(d.x, d.z), k = Math.sin(lim) / h; d.set(d.x * k, Math.cos(lim), d.z * k); }
  const a = bootG.attributes.position, b = f.boot.geometry.attributes.position;
  const put = (x, y, z) => { const h = Math.max(0, y + .01), w = sm(y, -.01, .07); return cuff.set(x + d.x * h * w, y + (d.y - 1) * h * w, z + d.z * h * w); };
  for (let i = 0; i < a.count; i++) { put(a.getX(i), a.getY(i), a.getZ(i)); b.setXYZ(i, cuff.x, cuff.y, cuff.z); } b.needsUpdate = true; f.boot.geometry.computeVertexNormals();
  for (const [l, p] of f.lace) l.position.copy(put(p.x, p.y, p.z));
}

// Skirt: hangs from the hips, flies out with the spin, and rests on the thighs
const { NA, NS } = SKIRT, FA = NA * 2, FS = NS * 2, hipR = new Float32Array(NA + 1), skG = new THREE.BufferGeometry(), skV = new Float32Array((FA + 1) * (FS + 1) * 3);
{ const p = M_.body.geometry.attributes.position, by = J.pelvis[1]; hipR.fill(.09);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), z = p.getZ(i) + .01; if (y < .985 || y > 1.015 || Math.abs(x) > .2) continue; const a = (Math.atan2(x, z) / (2 * Math.PI) + 1) % 1 * NA, r = Math.hypot(x, z); for (let q = -4; q <= 4; q++) { const j = (Math.round(a) + q + NA) % NA; hipR[j] = Math.max(hipR[j], r); } }
  for (let n = 0; n < 6; n++) { const c = hipR.slice(); for (let j = 0; j < NA; j++) hipR[j] = (c[(j + NA - 1) % NA] + c[j] * 2 + c[(j + 1) % NA]) / 4; } hipR[NA] = hipR[0];
  const ix = [], n = skV.length / 3; for (let s = 0; s < FS; s++) for (let a = 0; a < FA; a++) { const i = s * (FA + 1) + a, j = i + FA + 1; ix.push(i, j, i + 1, i + 1, j, j + 1); } skG.setIndex(ix); skG.setAttribute('position', new THREE.BufferAttribute(skV, 3)); skG.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); skG.setAttribute('around', new THREE.BufferAttribute(Float32Array.from({ length: n * 2 }, (_, i) => i % 2 ? Math.floor((i >> 1) / (FA + 1)) / FS : ((i >> 1) % (FA + 1)) / FA), 2)); }
/** How far the hips stick out, by direction and depth below the waistband; the skirt slides over them. */
const GD = 9, girths = new Float32Array(48 * GD); { const p = M_.body.geometry.attributes.position, by = 1.0 - J.pelvis[1]; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i) + .01, d = (1.0 - y) / .02; if (d < -.6 || d > GD - .4 || Math.abs(x) > .2) continue; const a = (Math.atan2(x, z) / (2 * Math.PI) + 1) % 1 * 48, r = Math.hypot(x, z); for (let e = -1; e <= 1; e++) for (let q = -2; q <= 2; q++) { const k = Math.round(d) + e; if (k < 0 || k >= GD) continue; const j = k * 48 + (Math.round(a) + q + 48) % 48; girths[j] = Math.max(girths[j], r); } } }
const girth = girthOf(girths, GD);
const skirt = new THREE.Mesh(skG, new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .72, sheen: 1, sheenColor: '#6a1022', sheenRoughness: .4, side: THREE.DoubleSide, envMapIntensity: .55 }));
skirt.material.onBeforeCompile = sh => {                       // the same plain fabric, thin enough to let a little light through
  sh.uniforms.wine = { value: new THREE.Color(WINE) };
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vCl; uniform vec3 wine; ${NOISE}`)
  .replace('#include <map_fragment>', `{ float u = vCl.y, ed = fwidth(u); diffuseColor.rgb = wine * (1.02 + .12 * n3(vec3(vCl * vec2(900., 160.), 1.)) + .16 * u) * (gl_FrontFacing ? 1. : .72) * mix(1., .78, smoothstep(.975 - ed, .982, u)); }`)
  .replace('#include <normal_fragment_maps>', `{ float a = vCl.x * 6.2832; vec3 q = vec3(sin(a) * 26., vCl.y * 2., cos(a) * 26.), flatN = normal; normal = bend(normal, -vViewPosition, .0022 * smoothstep(0., .25, vCl.y) * n3(q), faceDirection); if (any(isnan(normal)) || dot(normal, normal) < .5) normal = flatN; }`)
  .replace('#include <lights_physical_pars_fragment>', lit('dotNL + vec3(.32, .20, .20) * max(0., -raw)'));
  sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCl = around;').replace('#include <common>', '#include <common>\nattribute vec2 around; varying vec2 vCl;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 nearer = projectionMatrix * (mvPosition + vec4(0., 0., .022 * smoothstep(-.02, .1, around.y), 0.)); gl_Position.z = nearer.z / nearer.w * gl_Position.w;'); };
skirt.castShadow = skirt.receiveShadow = true; skirt.frustumCulled = false; body.add(skirt);
// The waistband is stitched to the body: each point follows the nearest bit of skin
const band = []; { const g = M_.body.geometry.attributes.position; for (let a = 0; a < NA; a++) { const h = a / NA * Math.PI * 2, x = Math.sin(h) * hipR[a], z = Math.cos(h) * hipR[a] - .01; let best = 9, at = 0; for (let i = 0; i < g.count; i++) { const d = Math.hypot(g.getX(i) - x, (g.getY(i) - 1.0) * 1.5, g.getZ(i) - z); if (d < best) { best = d; at = i; } } band.push([at, V(x - g.getX(at), 1.0 - g.getY(at), z - g.getZ(at))]); } }
/** The waistband in body space, for the pose the bones are in now. */
function waistNow(out) { const mesh = M_.body, P = mesh.geometry.attributes.position, w = V(); band.forEach(([i, o], a) => { w.set(P.getX(i), P.getY(i), P.getZ(i)).add(o); mesh.applyBoneTransform(i, w); out[a * 3] = w.x; out[a * 3 + 1] = w.y; out[a * 3 + 2] = w.z; });
  for (let k = 0; k < 6; k++) { const c = out.slice(); for (let a = 0; a < NA; a++) for (let q = 0; q < 3; q++) out[a * 3 + q] = (c[((a + NA - 1) % NA) * 3 + q] + 2 * c[a * 3 + q] + c[((a + 1) % NA) * 3 + q]) / 4; } return out; }
/** The skirt as it was worked out for this moment: 80 threads, drawn twice as fine. f: hip frame; k: which kept picture. */
const drapeNow = new Float32Array(NA * (NS + 1) * 3), waistV = new Float32Array(NA * 3), one = new Float32Array(3);
function drape(f, k, S0 = M.cloth.skirt, frames = M.cloth.frames) {
  const i0 = Math.min(frames - 1, Math.floor(k)), i1 = Math.min(frames - 1, i0 + 1), u = k - i0, n = NA * (NS + 1); waistNow(waistV);
  for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) one[c] = S0[(i0 * n + i) * 3 + c] * (1 - u) + S0[(i1 * n + i) * 3 + c] * u; outside(f, one, 0, drapeNow, i * 3); } drapeNow.set(waistV);
  const cub = (a, b, c, d) => (9 * (b + c) - a - d) / 16, W = FA + 1;
  for (let s = 0; s <= NS; s++) for (let a = 0; a < NA; a++) for (let c = 0; c < 3; c++) { const g = q => drapeNow[(s * NA + (a + q + NA) % NA) * 3 + c], o = (2 * s * W + 2 * a) * 3 + c; skV[o] = g(0); skV[o + 3] = cub(g(-1), g(0), g(1), g(2)); }
  for (let s = 0; s < NS; s++) for (let a = 0; a < FA; a++) for (let c = 0; c < 3; c++) { const g = q => skV[(2 * Math.max(0, Math.min(NS, s + q)) * W + a) * 3 + c]; skV[((2 * s + 1) * W + a) * 3 + c] = cub(g(-1), g(0), g(1), g(2)); }
  for (let s = 0; s <= FS; s++) for (let c = 0; c < 3; c++) skV[(s * W + FA) * 3 + c] = skV[s * W * 3 + c];
  skG.attributes.position.needsUpdate = true; skG.computeVertexNormals(); const N = skG.attributes.normal, v = V(); for (let s = 0; s <= FS; s++) { const i = s * W, j = i + FA; v.set(N.getX(i) + N.getX(j), N.getY(i) + N.getY(j), N.getZ(i) + N.getZ(j)).normalize(); N.setXYZ(i, v.x, v.y, v.z); N.setXYZ(j, v.x, v.y, v.z); }
}

// Bones follow the model: each limb bone gets its direction and its hinge axis
const frame3 = (d, n) => { const y = d.clone().normalize(), x = n.clone().addScaledVector(y, -n.dot(y)).normalize(); return new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)); };
const REST = {}; for (const k of ['L', 'R']) for (const [g, a, b, c] of [['arm', 'upper', 'fore', 'hand'], ['leg', 'thigh', 'shin', 'foot']]) {
  const A = V(...J[a + k]), Bj = V(...J[b + k]), C = V(...J[c + k]), ch = C.clone().sub(A).normalize(), po = Bj.clone().sub(A); po.addScaledVector(ch, -po.dot(ch)); const n = ch.clone().cross(po).normalize();
  REST[a + k] = frame3(Bj.clone().sub(A), n).transpose(); REST[b + k] = frame3(C.clone().sub(Bj), n).transpose();
}
function limb(name, p, q, axis) { const b = B[name]; b.position.set(...p); b.quaternion.setFromRotationMatrix(frame3(V(...q).sub(b.position), V(...axis)).multiply(REST[name])); }

// The upper arm swings with the chest and only takes part of the elbow's roll, so the shoulder does not wring
const ARM0 = {}; for (const k of ['L', 'R']) ARM0[k] = V(...J['fore' + k]).sub(V(...J['upper' + k])).normalize();
function shoulder(k) {
  const b = B['upper' + k], full = b.quaternion.clone(), dir = ARM0[k].clone().applyQuaternion(full), C = B.chest.quaternion, sw = new THREE.Quaternion().setFromUnitVectors(ARM0[k], dir.clone().applyQuaternion(C.clone().invert())).premultiply(C);
  const d = full.multiply(sw.clone().invert()); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w); const tw = 2 * Math.atan2(d.x * dir.x + d.y * dir.y + d.z * dir.z, d.w);
  b.quaternion.copy(sw).premultiply(new THREE.Quaternion().setFromAxisAngle(dir, Math.max(-.5, Math.min(.5, tw * .35))));
}

// Marks on the ice
const marks = new THREE.Group(); world.add(marks); let traceL, traceR, arc, wedge;
const flat = c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, transparent: true, opacity: .95 });
function ribbon(pts, w, m, y) {
  const v = [], ix = []; pts.forEach((p, i) => { const s = Math.cos(p.c) * w, c = -Math.sin(p.c) * w; v.push(p.x + s, y, p.z + c, p.x - s, y, p.z - c); if (i) { const a = 2 * i; ix.push(a - 2, a - 1, a, a - 1, a + 1, a); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); const o = new THREE.Mesh(g, m); o.frustumCulled = false; marks.add(o); return o;
}

function clearMarks() { marks.children.slice().forEach(o => { marks.remove(o); o.geometry.dispose(); o.material.dispose(); }); }
const lines = () => { M.lines = M.program ? [] : M.strokes.map(s => { const r = ribbon(s.pts, .009, flat((s.foot === 'L') !== S.cw ? LEFT : RIGHT), .004); r.pts = s.pts; return r; }); };
function rebuild() {
  clearMarks(); lines(); arc = wedge = null; world.scale.z = S.cw ? -1 : 1; if (M.program) return trails();
  const ap = []; for (let i = 0; i <= 40; i++) { const s = M.state(M.T * i / 40); ap.push(V(s.x, s.pose.pel[1], s.z)); }
  arc = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ap), 60, .005, 8), flat('#5fa8e6')); arc.material.opacity = .55; marks.add(arc);
  const e = M.land, v = [e.x, .006, e.z], ix = []; for (let i = 0; i <= 32; i++) { const a = e.a + M.short * Math.PI * 2 * i / 32; v.push(e.x + .55 * Math.sin(a), .006, e.z + .55 * Math.cos(a)); if (i) ix.push(0, i, i + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); wedge = new THREE.Mesh(g, flat('#e0245e')); wedge.material.opacity = .5; marks.add(wedge);
}
// In a program the blades leave a short line behind them that fades, not the whole run
const TRAIL = { secs: 5, n: 150 }; let trail = null;
function trails() {
  trail = [LEFT, RIGHT].map((c, i) => { const g = new THREE.BufferGeometry(), n = TRAIL.n + 1, ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 8), 4)); for (let k = 1; k < n; k++) { const a = 2 * k; ix.push(a - 2, a - 1, a, a - 1, a + 1, a); } g.setIndex(ix);
    const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false })); o.frustumCulled = false; marks.add(o); return { o, c: new THREE.Color(c), foot: i ? 'R' : 'L', seen: new Map() }; });
}
function drawTrail() {
  const step = TRAIL.secs / TRAIL.n, last = Math.floor(t / step); for (const { o, c, foot, seen } of trail) { if (seen.size > 1200) seen.clear(); const P = o.geometry.attributes.position, near = M.path(t), rest = [near.x, near.z], C = o.geometry.attributes.color, at = q => { if (q < 0) return null; if (!seen.has(q)) seen.set(q, M.touch(q * step, foot)); return seen.get(q); };
    for (let k = 0; k <= TRAIL.n; k++) if (at(last - TRAIL.n + k)) { [rest[0], rest[1]] = at(last - TRAIL.n + k); break; }
    for (let k = 0; k <= TRAIL.n; k++) { const q = last - TRAIL.n + k, p = k === TRAIL.n ? M.touch(t, foot) : at(q), a = at(q - 1), b = k < TRAIL.n ? at(q + 1) : p, u = k / TRAIL.n, A = a || p, B = b || p, on = p && (a || b); let nx = 0, nz = 0; if (on) { nx = B[1] - A[1]; nz = A[0] - B[0]; const l = Math.hypot(nx, nz) || 1; nx *= .013 / l; nz *= .013 / l; } if (p) { rest[0] = p[0]; rest[1] = p[1]; } const [x, z] = rest; P.setXYZ(k * 2, x + nx, .004, z + nz); P.setXYZ(k * 2 + 1, x - nx, .004, z - nz); for (const j of [0, 1]) C.setXYZW(k * 2 + j, c.r, c.g, c.b, on ? .9 * Math.min(1, u * 2.2) : 0); }
    P.needsUpdate = C.needsUpdate = true; }
}
const mat3 = q => new THREE.Matrix4().makeBasis(V(...q[0]), V(...q[1]), V(...q[2])), HAND = {};
for (const k of ['L', 'R']) { const f = V(...J['hand' + k]).sub(V(...J['fore' + k])).normalize(); const x = V(0, 0, 1).addScaledVector(f, -f.z).normalize(); HAND[k] = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, f, x.clone().cross(f))).invert(); }
// Fingers: [knuckle, middle joint] bend in radians, first with the arm stretched out, then with it pulled in.
// Out, they lie long and slightly staggered, the middle finger lowest; in, they close loosely.
const CURL = { 1: [[.12, .15], [.35, .4]], 2: [[.02, .14], [.7, 1.0]], 3: [[.24, .28], [.85, 1.1]], 4: [[.2, .28], [.9, 1.15]], 5: [[.05, .2], [.85, 1.1]] }, FINGER = {};
for (const k of ['L', 'R']) { const at = n => V(...J[n + k]), across = at('f2a').sub(at('f5a')).normalize(), along = at('f3c').sub(at('f3a')).normalize(), palm = across.clone().cross(along).multiplyScalar(k === 'L' ? -1 : 1).normalize();
  FINGER[k] = [1, 2, 3, 4, 5].map(n => { const a = at(`f${n}a`), b = at(`f${n}b`), dir = at(`f${n}c`).sub(a).normalize(), into = n > 1 ? palm : at('f4a').sub(a).normalize(); return { n, axis: dir.clone().cross(into).normalize(), a: a.clone().sub(at('hand')), b: b.clone().sub(a) }; }); }
const qa = new THREE.Quaternion();
function fingers(k, p) {
  const h = B['hand' + k], ext = V(...p.ha[k]).distanceTo(V(...p.sh[k])) / .484, g = 1 - sm(ext, .42, .86);
  for (const f of FINGER[k]) { const [out, inn] = CURL[f.n], a = B[`f${f.n}a${k}`], b = B[`f${f.n}b${k}`];
    a.position.copy(f.a).applyQuaternion(h.quaternion).add(h.position); a.quaternion.copy(h.quaternion).multiply(qa.setFromAxisAngle(f.axis, out[0] + (inn[0] - out[0]) * g));
    b.position.copy(f.b).applyQuaternion(a.quaternion).add(a.position); b.quaternion.copy(a.quaternion).multiply(qa.setFromAxisAngle(f.axis, out[1] + (inn[1] - out[1]) * g)); }
}
const cols = q => { const e = new THREE.Matrix4().makeRotationFromQuaternion(q).elements; return [[e[0], e[1], e[2]], [e[4], e[5], e[6]], [e[8], e[9], e[10]]]; };
/** Frame of a bone whose coordinates are the ones she was modelled in. (dx, dz: her place on the ice.) */
const restFrame = (n, from, dx = 0, dz = 0) => { const o = V(...from).sub(V(...J[n])).applyQuaternion(B[n].quaternion).add(B[n].position); return { o: [o.x + dx, o.y, o.z + dz], q: cols(B[n].quaternion) }; };
/** What the cloth and hair can bump into, for one moment. */
function solids(at) {
  const s = M.state(at), p = s.pose; bonesTo(s, p, true); body.updateMatrixWorld(true); const go = ([x, y, z]) => [x + s.x, y, z + s.z], hips = restFrame('pelvis', [0, 1.0, -.01], s.x, s.z), head = restFrame('head', [0, 0, 0], s.x, s.z), ch = restFrame('chest', [0, 0, 0], s.x, s.z), nk = restFrame('neck', [0, 0, 0], s.x, s.z), pt = (f, ...v) => { const o = [0, 0, 0]; outside(f, v, 0, o, 0); return o; };
  const waist = waistNow(new Float32Array(NA * 3)); for (let i = 0; i < waist.length; i += 3) { waist[i] += s.x; waist[i + 2] += s.z; }
  const legs = []; for (const k of ['L', 'R']) legs.push([...go(p.hi[k]), ...go(p.kn[k]), .098, .062], [...go(p.kn[k]), ...go(p.an[k]), .062, .05]);
  const trunk = [[...pt(ch, 0, 1.40, -.035), ...pt(ch, 0, 1.16, -.02), .098, .105], [...pt(ch, .07, 1.36, -.045), ...pt(ch, -.07, 1.36, -.045), .085, .085], [...pt(nk, 0, 1.56, .0), ...pt(nk, 0, 1.46, -.03), .06, .066]]; for (const k of ['L', 'R']) trunk.push([...go(p.sh[k]), ...go(p.el[k]), .058, .045]);
  return { waist, hips, head, legs, trunk, skull: [[...pt(head, 0, 1.645, .03), ...pt(head, 0, 1.638, .002), .086, .088]] };
}
/** Her face through the jump: she blinks, narrows her eyes at the take-off, and smiles once it is landed. */
function face(p) {
  if (M.program) { const beat = t % 3.7, near = Math.min(...M.takeoffs.map(a => t < a ? a - t : 9)), since = Math.min(...M.landings.map(a => t > a ? t - a : 9)), air = near > 8.9 ? 0 : 1 - sm(near, .12, .5), set = { blink: sm(beat, 3.4, 3.47) * (1 - sm(beat, 3.5, 3.64)), smile: Math.max(.25, .75 * sm(since, .5, 1.1) * (1 - sm(since, 3, 4.5)), .8 * sm(t, M.END - 3, M.END - 1.5)) * (1 - air), effort: Math.max(air, 1 - sm(since, .1, .5)) }; mood(set); return; }
  const T = M.T, blink = b => sm(t, b, b + .07) * (1 - sm(t, b + .10, b + .24)), set = { blink: Math.max(blink(M.START + .75), blink(-.95), blink(T + .22), blink(T + 1.75)), smile: Math.max(.22 * (1 - sm(t, -.8, -.3)), .8 * sm(t, T + .55, T + 1.25)), effort: sm(t, -.45, -.12) * (1 - sm(t, T + .15, T + .6)) };
  mood(set);
}
function mood(set) {
  for (const m of moods) SHAPES.forEach((k, i) => { m.morphTargetInfluences[i] = set[k] * (1 - (k === 'blink' ? .18 * set.effort : 0)); });
  // Her eyes lead the way her head is turning, and stay on the horizon when she looks down.
  const yaw = at => { const z = M.state(Math.min(M.END, at)).pose.spine[4].q[2]; return Math.atan2(z[0], z[2]); }, d = yaw(t + .13) - yaw(t), turn = Math.atan2(Math.sin(d), Math.cos(d)), h = B.head.quaternion, look = V(0, 0, 1).applyQuaternion(h).y, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.max(-.22, Math.min(.16, look * .6)), Math.max(-.32, Math.min(.32, turn * .55)), 0, 'YXZ'));
  for (const k of ['L', 'R']) { const e = B['eye' + k]; e.position.set(...J['eye' + k]).sub(V(...J.head)).applyQuaternion(h).add(B.head.position); e.quaternion.copy(h).multiply(q); }
  headG.quaternion.copy(h); headG.position.set(...restFrame('head', [0, 0, 0]).o);
}
function bonesTo(s, p, quick) {
  tiltG.position.set(s.x, 0, s.z); tiltG.quaternion.identity(); body.rotation.y = 0;
  ['pelvis', 'spine', 'chest', 'neck', 'head'].forEach((n, i) => { B[n].quaternion.setFromRotationMatrix(mat3(p.spine[i].q)); B[n].position.set(...p.spine[i].p); });
  B.pelvis.position.add(V(...J.pelvis).sub(V(0, .916, -.01)).applyQuaternion(B.pelvis.quaternion));
  for (const k of ['L', 'R']) {
    limb('upper' + k, p.sh[k], p.el[k], p.axis['arm' + k]); shoulder(k); limb('fore' + k, p.el[k], p.ha[k], p.axis['arm' + k]); limb('thigh' + k, p.hi[k], p.kn[k], p.axis['leg' + k]); limb('shin' + k, p.kn[k], p.an[k], p.axis['leg' + k]);
    const h = B['hand' + k], I = new THREE.Quaternion(), fore = B['fore' + k].quaternion, want = I.clone().setFromRotationMatrix(mat3(p.palm[k])).multiply(HAND[k]), d = want.clone().multiply(fore.clone().invert()); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
    const along = V(...p.ha[k]).sub(V(...p.el[k])).normalize(), tw = 2 * Math.atan2(d.x * along.x + d.y * along.y + d.z * along.z, d.w);   // the forearm rolls with the hand
    fore.premultiply(I.clone().setFromAxisAngle(along, Math.max(-.9, Math.min(.9, tw * .5)))); d.copy(want).multiply(fore.clone().invert()); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w); const an = I.angleTo(d);
    h.position.set(...p.ha[k]); h.quaternion.copy(fore).premultiply(I.clone().slerp(d, Math.min(1, 1.2 / Math.max(.01, an)))); fingers(k, p);
    const f = FT[k]; f.position.set(...p.an[k]); f.quaternion.setFromRotationMatrix(mat3(p.boot[k])); B['foot' + k].position.copy(f.position); B['foot' + k].quaternion.copy(f.quaternion); if (!quick) flex(f, p.kn[k]);
  }
}
const hairNow = new Float32Array(TAIL.K * TAIL.N * 3);
function poseBody(s, p) {
  bonesTo(s, p); face(p); body.updateMatrixWorld(true);
  if (M.cloth) { const k = Math.max(0, (t - M.START) * KEEP), i = Math.min(M.cloth.frames - 1, Math.floor(k)), j = Math.min(M.cloth.frames - 1, i + 1), n = hairNow.length, T = M.cloth.tail; drape(restFrame('pelvis', [0, 1.0, -.01]), k); for (let q = 0; q < n; q++) hairNow[q] = T[i * n + q] * (1 - k + i) + T[j * n + q] * (k - i); comb(hairNow); }
  if (M.program) { const c = clothAt(t); if (c) { drape(restFrame('pelvis', [0, 1.0, -.01]), 0, c.skirt, 1); hairNow.set(c.tail); comb(hairNow); } drawTrail(); }
  for (const r of M.lines) { let c = 0; while (c < r.pts.length && r.pts[c].t <= t) c++; r.geometry.setDrawRange(0, Math.max(0, c - 1) * 6); }
  if (arc) arc.geometry.setDrawRange(0, Math.max(0, Math.floor(Math.min(1, t / M.T) * 60)) * 48);
}
// The camera follows the way an operator does: a little behind, never in jerks. After a jump in time it starts afresh.
const eye = { x: 0, z: 0, t: -9 };
function follow(s) { const x = s.x, z = S.cw ? -s.z : s.z, d = t - eye.t; if (d < -.01 || d > .6) { eye.x = x; eye.z = z; } else { const k = 1 - Math.exp(-d / .28); eye.x += (x - eye.x) * k; eye.z += (z - eye.z) * k; } eye.t = t; }
function place() {
  const s = M.state(t); poseBody(s, s.pose); if (wedge) wedge.visible = t >= M.T && M.short > 0; if (M.program) follow(s);
  const z = S.cw ? -s.z : s.z, d = cam.d * (camera.aspect < 1 ? 1.15 : 1), ty = cam.y + s.rise * (cam.y < .5 ? 1 : .35), tgt = M.program ? V(eye.x, ty, eye.z) : V(s.x, ty, z);
  camera.position.set(tgt.x + d * Math.sin(cam.az) * Math.cos(cam.el), Math.max(.06, tgt.y + d * Math.sin(cam.el)), tgt.z + d * Math.cos(cam.az) * Math.cos(cam.el)); camera.lookAt(tgt); if (rink) for (const [o, x, z] of rails) o.visible = camera.position.x * x + camera.position.z * z < (x * x + z * z) * .97;
  aim.copy(tgt); sun.position.set(s.x - 1.5, 9, z + 2.6); sun2.position.set(s.x + 4.6, 7, z + 1.5); rim.position.set(s.x + 1, 5, z - 6); for (const l of [sun, sun2, rim]) l.target.position.set(s.x, .7, z);
}
const redraw = () => { dirty = true; if (!raf && alive && seen && M) raf = requestAnimationFrame(paint); };
function paint() {
  raf = 0; if (!alive || !M) return;
  if (dirty) { dirty = false; place(); draw(); }
}
function size() { const r = host.getBoundingClientRect(); if (!r.width || !r.height) return; gl.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); redraw(); }
const ro = new ResizeObserver(size), io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) redraw(); });

// Drag to look around. Vertical swipes still scroll the page on a phone.
let g = null;
canvas.addEventListener('pointerdown', e => { g = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => { if (!g) return; cam.az -= (e.clientX - g[0]) * .008; cam.el = Math.min(1.5, Math.max(.01, cam.el + (e.clientY - g[1]) * .006)); g = [e.clientX, e.clientY]; redraw(); });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { g = null; });
canvas.addEventListener('webglcontextlost', () => { if (alive) onLost?.(); });
host.prepend(canvas); ro.observe(host); io.observe(host); size();
// Compiled in the background, while the cloth is worked out, so the page does not freeze
const compiled = gl.compileAsync(scene, camera);

// Skirt and hair for a program are worked out a few seconds at a time, just ahead of the picture. Pieces overlap, and
// one melts into the next.
const PIECE = 4, OVER = .5, pieces = new Map(), mixS = new Float32Array(NA * (NS + 1) * 3), mixT = new Float32Array(TAIL.K * TAIL.N * 3); let sewing = false, lastCloth = null, waiting = false;
const pieceAt = (i, go) => { if (!pieces.has(i) && go) { pieces.set(i, { i, a: Math.max(0, i * PIECE - OVER), b: Math.min(M.END, (i + 1) * PIECE + .05), poses: [] }); if (pieces.size > 6) { const far = [...pieces.keys()].sort((a, b) => Math.abs(b - i) - Math.abs(a - i))[0]; pieces.delete(far); } } return pieces.get(i); };
// The heavy part runs beside the page. Where that is not possible it runs here, in short stretches.
let helper = null, fine = 3; try { helper = new Worker(new URL('./cloth.worker.js', import.meta.url), { type: 'module' }); helper.onerror = () => { helper = null; for (const q of pieces.values()) q.sent = null; if (alive) sewAhead(); }; helper.onmessage = ({ data: d }) => { const q = pieces.get(d.id.i); if (!q || q.sent !== d.id.n) return; const n = Math.ceil((q.b - q.a) * KEEP) + 2; q.cloth ||= { skirt: new Float32Array(n * mixS.length), tail: new Float32Array(n * mixT.length), frames: 0 }; q.cloth.skirt.set(d.skirt, d.from * mixS.length); q.cloth.tail.set(d.tail, d.from * mixT.length); q.cloth.frames = d.frames; if (d.done) { q.done = true; q.poses = []; if (performance.now() - q.at0 > (q.b - q.a) * 800) fine = 2; sewAhead(); } if (waiting) redraw(); }; } catch { /* no workers here */ }
let sentNo = 0;
function clothFrame(q, at, S1, T1) { const k = Math.max(0, (at - q.a) * KEEP); if (!q.cloth || q.cloth.frames - 1 < k) return false; const i = Math.floor(k), j = Math.min(q.cloth.frames - 1, i + 1), u = k - i; for (const [A, O] of [[q.cloth.skirt, S1], [q.cloth.tail, T1]]) { const n = O.length; for (let c = 0; c < n; c++) O[c] = A[i * n + c] * (1 - u) + A[j * n + c] * u; } return true; }
const nextS = new Float32Array(mixS.length), nextT = new Float32Array(mixT.length);
function clothAt(at) {
  const i = Math.floor(at / PIECE), into = at - i * PIECE, here = pieceAt(i, false), ok = here && clothFrame(here, at, mixS, mixT);
  if (into > PIECE - OVER) { const n = pieces.get(i + 1); if (n && clothFrame(n, at, nextS, nextT)) { const u = ok ? sm(into, PIECE - OVER * .7, PIECE) : 1; for (let c = 0; c < mixS.length; c++) mixS[c] += (nextS[c] - mixS[c]) * u; for (let c = 0; c < mixT.length; c++) mixT[c] += (nextT[c] - mixT[c]) * u; lastCloth = { skirt: mixS, tail: mixT }; return lastCloth; } }
  waiting = !ok; if (ok) lastCloth = { skirt: mixS, tail: mixT }; return lastCloth;      // not ready yet: she keeps the last shape for a moment
}
/** Works on the piece she is in first, then the next, in short stretches. */
async function sewAhead() {
  if (sewing) return; sewing = true;
  try { while (alive && M?.program) { const i = Math.floor(t / PIECE), q = [i, i + 1, i + 2].filter(k => k * PIECE < M.END).map(k => pieceAt(k, true)).find(p => !p.done); if (!q || q.sent) break; const stop = performance.now() + 9, n = Math.ceil((q.b - q.a) * TICK - 1e-6) + 1;
    if (q.poses.length < n) do q.poses.push(solids(Math.min(q.b, q.a + q.poses.length / TICK))); while (q.poses.length < n && performance.now() < stop);
    else { const { poses, a, b } = q, o = { tie: TIE.toArray(), way: WAY.toArray(), sub: fine }; if (helper) { q.sent = ++sentNo; q.at0 = performance.now(); q.cloth = null; helper.postMessage({ id: { i: q.i, n: q.sent }, poses, START: a, END: b, table: girths, rows: GD, ...o }); break; }
      q.job ||= bake(at => poses[Math.min(poses.length - 1, Math.max(0, Math.round((at - a) * TICK)))], a, b, { girth, ...o }); do { const r = q.job.next(); if (r.value.frames) q.cloth = r.value; if (r.done) { q.done = true; q.job = null; q.poses = []; break; } } while (performance.now() < stop); if (waiting) redraw(); }
    await breath(); } } finally { sewing = false; }
}

const built = new Map(), breath = () => new Promise(ok => setTimeout(ok)), using = (m, f) => { const keep = M; M = m; try { return f(); } finally { M = keep; } }; let want = 0; const STOP = {}, clips = new Map();
function sew(m) { using(m, () => { const stop = performance.now() + 10; do { const r = m.job.next(); if (r.value.frames) m.cloth = r.value; if (r.done) { m.job = null; return; } } while (performance.now() < stop); }); }
return {
  /** Show a jump. Resolves with its timing, or null when a newer call took over. */
  async set(o) {
    const n = ++want, id = guide(o.jump, o.turns), clip = await once(`clip-${id}.json`); if (n !== want || !alive) return null;
    const key = [id, o.turns, o.short, o.wrongEdge].join(); let next = built.get(key);
    if (!next) {
      next = build(clip, { turns: o.turns, height: HIGH[o.turns], short: o.short, wrongEdge: o.wrongEdge }); next.job = using(next, () => bake(solids, next.START, next.END, { girth, tie: TIE.toArray(), way: WAY.toArray() }));
      if (built.size > 5) built.delete(built.keys().next().value); built.set(key, next);
    }
    // The cloth is worked out in short stretches, so the page keeps responding. It runs ahead of the picture: she
    // appears after the first part, and the rest is ready before she gets there.
    while (!next.cloth || (next.job && next.cloth.frames < 30)) { sew(next); if (next.job) await breath(); if (n !== want || !alive) return null; }
    if (next.job) (async () => { while (next.job && alive && n === want) { await breath(); sew(next); } if (n === want) redraw(); })();
    await compiled; if (n !== want || !alive) return null;
    M = next; S = { cw: o.cw }; t = Math.min(M.END, Math.max(M.START, t)); rebuild(); redraw(); return { start: M.START, end: M.END, air: M.T, pre: M.PRE };
  },
  /** Show a whole program: elements with a time and a place, and the skating in between. */
  async setProgram(o) {
    const n = ++want, m = await buildProgram({ ...o, high: HIGH, cache: clips, clip: id => once(`clip-${id}.json`), items: o.items.map(i => ({ ...i, z: o.cw ? -i.z : i.z })) }, async () => { await breath(); if (n !== want || !alive) throw STOP; }).catch(e => { if (e === STOP) return null; throw e; });
    if (!m || n !== want || !alive) return null; await compiled; if (n !== want || !alive) return null;
    M = m; S = { cw: o.cw }; pieces.clear(); lastCloth = null; eye.t = -9; t = Math.min(M.END, Math.max(0, t)); rebuild(); sewAhead(); while (!pieces.get(Math.floor(t / PIECE))?.cloth) { await breath(); if (n !== want || !alive) return null; } redraw(); return { end: M.END, late: M.late, placed: M.placed, where: at => { const p = m.path(Math.max(0, Math.min(m.END, at))); return { x: p.x, z: o.cw ? -p.z : p.z, speed: p.v }; } };
  },
  /** Go to a moment, in seconds from take-off. Returns the turns made so far. */
  show(at) { t = Math.min(M.END, Math.max(M.START, at)); redraw(); if (M.program) { sewAhead(); return 0; } return M.state(t).done; },
  destroy() { alive = false; helper?.terminate(); cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); canvas.remove(); scene.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) { m?.map?.dispose(); m?.dispose(); } }); scene.environment?.dispose(); gl.dispose(); gl.forceContextLoss(); }
};
}
