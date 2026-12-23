// The 3D skater on the jump pages: scene, body and camera. The movement itself is in movement.js.
// Loaded on demand (see components/Jump3D.tsx); nothing here runs while pages are pre-rendered.
import * as THREE from 'three';
import { build } from './movement.js';

const urls = import.meta.glob('./assets/*', { query: '?url', import: 'default', eager: true });
const url = n => urls[`./assets/s3d-${n}`];
const json = n => fetch(url(n)).then(r => { if (!r.ok) throw new Error(`${n}: ${r.status}`); return r.json(); });
const cache = new Map();
/** Fetched once, shared by every page view; a failed download can be tried again. */
const once = n => { if (!cache.has(n)) cache.set(n, json(n).catch(e => { cache.delete(n); throw e; })); return cache.get(n); };

const CAMS = { side: { l: 'Side', az: 0, el: .1, d: 4.6, y: .95 }, judge: { l: 'Three-quarter', az: .75, el: .2, d: 4.8, y: 1 }, above: { l: 'From above', az: 0, el: 1.45, d: 6.2, y: .4 }, blade: { l: 'Blades', az: .5, el: .16, d: 1.9, y: .06 } };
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
export async function createView(host, { onLost } = {}) {
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SK = await once('body.json'), J = SK.joints;
await Promise.race([document.fonts?.load('italic 700 40px "Playfair Display"').catch(() => {}), new Promise(ok => setTimeout(ok, 800))]);
const bin = Uint8Array.from(atob(SK.data), c => c.charCodeAt(0));
const buf = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const canvas = document.createElement('canvas');
let M, S = { cw: false }, t = 0, cam = { ...CAMS.side }, to = null, dirty = false, alive = true, seen = true, raf = 0;
const gl = new THREE.WebGLRenderer({ canvas, antialias: true });
gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.toneMapping = THREE.AgXToneMapping; gl.toneMappingExposure = 1.5; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, .05, 80);
scene.background = new THREE.Color('#05080f'); scene.fog = new THREE.Fog('#0a1120', 22, 60);
const mat = (c, r = .65) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
const add = (p, g, m, x = 0, y = 0, z = 0, sh = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = sh; p.add(o); return o; };

// Arena. Everything behind the skater is painted soft, the way a lens would see it.
const sketch = (w, h, f, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const x = new THREE.CanvasTexture(c); if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; x.wrapS = x.wrapT = THREE.RepeatWrapping; return x; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, any = a => a[Math.floor(rnd() * a.length)];
scene.add(new THREE.HemisphereLight('#f4f8ff', '#b4c6d8', .5));
const lampAt = (c, i, map, soft) => { const l = new THREE.DirectionalLight(c, i); l.castShadow = true; l.shadow.mapSize.set(map, map); l.shadow.radius = soft; l.shadow.bias = -.0004; l.shadow.normalBias = .012; Object.assign(l.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 1, far: 18 }); scene.add(l, l.target); return l; };
const sun = lampAt('#fff3e4', 2.5, 2048, 6), sun2 = lampAt('#dce9ff', .95, 1024, 7), rim = new THREE.DirectionalLight('#eaf2ff', .9); scene.add(rim, rim.target);
const crowd = sketch(1024, 256, (c, w, h) => { c.fillStyle = '#0b101b'; c.fillRect(0, 0, w, h); const rows = 13;
  for (let r = 0; r < rows; r++) { const y = (r + .5) * h / rows, dim = .28 + .5 * r / rows; c.fillStyle = `rgba(30,42,66,${dim})`; c.fillRect(0, y + 9, w, 5);
    for (let x = rnd() * 9; x < w; x += 9.5 + rnd() * 2) { if (rnd() < .13 || Math.abs((x % 256) - 128) < 7) continue; const e = rnd() * 3 - 1.5; c.globalAlpha = dim; c.fillStyle = any(['#28324a', '#3a2230', '#4b4f5a', '#1c2433', '#6d2430', '#8d929c', '#23405f', '#51463c', '#b9bdc4']); c.beginPath(); c.ellipse(x, y + 5 + e, 4.6, 6, 0, 0, 7); c.fill(); c.fillStyle = any(['#d8a88a', '#c08a6a', '#8a5a40', '#e2b89c', '#5b3a2a']); c.beginPath(); c.ellipse(x + rnd() - .5, y - 3 + e, 2.3, 2.9, 0, 0, 7); c.fill(); c.fillStyle = any(['#1a120e', '#3a2618', '#6b4a2c', '#15151a']); c.beginPath(); c.ellipse(x, y - 4.8 + e, 2.5, 1.9, 0, 0, 7); c.fill(); c.globalAlpha = 1; } }
  const t = document.createElement('canvas'); t.width = w / 4; t.height = h / 4; const q = t.getContext('2d'); q.drawImage(c.canvas, 0, 0, w / 4, h / 4); c.globalAlpha = 1; c.drawImage(t, 0, 0, w, h); c.globalAlpha = .4; for (const [x, y] of [[3, 1], [-3, -1], [1, 3], [-1, -3]]) c.drawImage(t, x, y, w, h); });
const board = sketch(1024, 64, (c, w, h) => { c.fillStyle = '#14366f'; c.fillRect(0, 0, w, h); c.fillStyle = '#dfe7f0'; c.fillRect(w / 2, 0, w / 2, h); c.fillStyle = '#f4f7fb'; c.font = 'italic 700 40px "Playfair Display",Georgia,serif'; c.textAlign = 'center'; c.fillText('Edgework', w * .25, 43); c.fillStyle = '#14366f'; c.fillText('Edgework', w * .75, 43); const t = document.createElement('canvas'); t.width = w / 2.5; t.height = h / 2.5; t.getContext('2d').drawImage(c.canvas, 0, 0, t.width, t.height); c.drawImage(t, 0, 0, w, h); });
const glow = sketch(64, 64, c => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(.7, '#ffffffcc'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
const plain = (map, c = '#fff') => new THREE.MeshBasicMaterial({ map, color: c });
for (const [w, d, ry] of [[62, 13, 0], [62, 13, Math.PI], [40, 27, Math.PI / 2], [40, 27, -Math.PI / 2]]) {
  const g = new THREE.Group(); g.rotation.y = ry; scene.add(g); const put = (geo, m, y, z, rx = 0) => { const o = add(g, geo, m, 0, y, z, false); o.rotation.x = rx; return o; };
  const bm = board.clone(); bm.repeat.set(w / 14, 1); bm.needsUpdate = true; put(new THREE.PlaneGeometry(w, .92), plain(bm, '#c9d2de'), .66, -d); put(new THREE.PlaneGeometry(w, .2), plain(null, '#b99a2c'), .1, -d); put(new THREE.BoxGeometry(w, .07, .16), plain(null, '#6d8fb8'), 1.14, -d);
  const cm = crowd.clone(); cm.repeat.set(w / 56, 1); cm.offset.x = ry * .17; cm.needsUpdate = true; put(new THREE.PlaneGeometry(w + 14, 12.5), plain(cm, '#aab2c2'), 6.4, -d - 4.6, -.55); put(new THREE.PlaneGeometry(w + 24, 1), plain(null, '#101a2e'), 12, -d - 8.2);
  for (let i = -5; i <= 5; i++) for (const y of [13.4, 14.8]) { const o = put(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glow, color: i % 2 ? '#fff4e2' : '#dfeaff', transparent: true, depthWrite: false, fog: false, opacity: .85 }), y, -d - 10); o.position.x = i * w / 11 + (y > 14 ? 1.4 : 0); }
}
// Ice: scratched by earlier skaters, and it mirrors what stands on it
const scuffs = sketch(1024, 1024, (c, w) => { c.fillStyle = '#e6eef4'; c.fillRect(0, 0, w, w); for (let i = 0; i < 260; i++) { const x = rnd() * w, y = rnd() * w, r = 30 + rnd() * 90, g = c.createRadialGradient(x, y, 0, x, y, r), a = rnd() < .5 ? '255,255,255' : '196,212,226'; g.addColorStop(0, `rgba(${a},.2)`); g.addColorStop(1, `rgba(${a},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let i = 0; i < 620; i++) { const x = rnd() * w, y = rnd() * w, r = 60 + rnd() * 700, a = rnd() * 7, l = .1 + rnd() * .5; c.strokeStyle = rnd() < .72 ? `rgba(255,255,255,${.25 + rnd() * .5})` : `rgba(150,172,192,${.12 + rnd() * .25})`; c.lineWidth = .5 + rnd() * .9; for (const [ox, oy] of [[0, 0], [w, 0], [0, w], [-w, 0], [0, -w]]) { c.beginPath(); c.arc(x + ox, y + oy, r, a, a + l); c.stroke(); } } });
scuffs.repeat.set(14, 14);
const mirrorRT = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, samples: 0 }), mirrorCam = new THREE.PerspectiveCamera(), mirrorM = { value: new THREE.Matrix4() }, above = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const iceM = new THREE.MeshStandardMaterial({ map: scuffs, roughness: .5, envMapIntensity: .45, color: '#ffffff' }); iceM.onBeforeCompile = sh => { sh.uniforms.mir = { value: mirrorRT.texture }; sh.uniforms.mirM = mirrorM;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 mirM; varying vec4 vMir; varying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp = modelMatrix * vec4(transformed, 1.); vWp = wp.xyz; vMir = mirM * wp;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D mir; varying vec4 vMir; varying vec3 vWp;').replace('#include <opaque_fragment>', `{ vec2 m = vMir.xy / vMir.w; float c = abs(normalize(cameraPosition - vWp).y), F = .07 + .55 * pow(1. - c, 3.); float gr = dot(diffuseColor.rgb, vec3(.333)); vec3 sum = vec3(0.); float W = 0.;
  float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5); for (int i = -4; i <= 4; i++) for (int k = -1; k <= 1; k++) { vec2 o = vec2(float(k) * .0032, (float(i) + j - .5) * .0062); float w = exp(-float(i * i) * .09 - float(k * k) * .5); sum += min(texture2D(mir, m + o).rgb, vec3(3.)) * w; W += w; }
  outgoingLight = mix(outgoingLight, sum / W, F * (.75 + .25 * gr)); }
#include <opaque_fragment>`); };
const ice = add(scene, new THREE.PlaneGeometry(80, 80), iceM, 0, 0, 0, false); ice.rotation.x = -Math.PI / 2; ice.receiveShadow = true;
for (const x of [-9, 9]) { const l = add(scene, new THREE.PlaneGeometry(.3, 26), new THREE.MeshStandardMaterial({ color: '#5f95c6', roughness: .6 }), x, .002, 0, false); l.rotation.x = -Math.PI / 2; l.receiveShadow = true; }
function draw() {                                              // first what the ice reflects, then the picture itself
  mirrorCam.copy(camera); mirrorCam.position.y *= -1; mirrorCam.up.set(0, 1, 0); mirrorCam.lookAt(aim.x, -aim.y, aim.z); mirrorCam.updateMatrixWorld(); mirrorM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);
  ice.visible = marks.visible = false; gl.clippingPlanes = [above]; const tm = gl.toneMapping; gl.toneMapping = THREE.NoToneMapping; gl.setRenderTarget(mirrorRT); gl.render(scene, mirrorCam); gl.setRenderTarget(null); gl.toneMapping = tm; gl.clippingPlanes = []; ice.visible = marks.visible = true;
  gl.shadowMap.autoUpdate = false; gl.render(scene, camera); gl.shadowMap.autoUpdate = true;
}
const aim = new THREE.Vector3();

const sm = (x, a, b) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

// Skater: a real body mesh on 17 bones
const world = new THREE.Group(), tiltG = new THREE.Group(), body = new THREE.Group(); scene.add(world); world.add(tiltG); tiltG.add(body);
{ const room = new THREE.Scene(), lamp = (c, i, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  room.background = new THREE.Color('#1c2536'); for (const x of [-7, -3.5, 0, 3.5, 7]) for (const z of [-5, 0, 5]) lamp(z ? '#fff6ea' : '#eef4ff', 13, 1.7, .7, x, 6, z); lamp('#4a5a78', 1, 30, 5, 0, 1.5, -11); lamp('#4a5a78', 1, 30, 5, 0, 1.5, 11); lamp('#dfeaf4', .85, 34, 34, 0, -2.5, 0);
  scene.environment = new THREE.PMREMGenerator(gl).fromScene(room, .03).texture; }
const tex = (n, srgb = true) => { const x = new THREE.TextureLoader().load(url(n), () => redraw()); if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; return x; };
const bones = SK.bones.map(n => { const b = new THREE.Bone(); b.position.set(...J[n]); b.name = n; body.add(b); return b; }), B = Object.fromEntries(bones.map(b => [b.name, b]));
body.updateMatrixWorld(true); const skel = new THREE.Skeleton(bones), at0 = new THREE.Matrix4();
function part(n, m, sh = true) {
  const q = SK.parts[n], g = new THREE.BufferGeometry(), p = new Uint16Array(buf, ...q.pos), P3 = new Float32Array(p.length); for (let i = 0; i < p.length; i++) P3[i] = p[i] / 65535 * q.ex + q.lo[i % 3];
  g.setAttribute('position', new THREE.BufferAttribute(P3, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, ...q.nor), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, ...q.uv), 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, ...q.ji), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, ...q.jw), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, ...q.ix), 1));
  const o = new THREE.SkinnedMesh(g, m); o.bind(skel, at0); o.frustumCulled = false; o.castShadow = sh; o.receiveShadow = true; body.add(o); return o;
}
// Woven cloth: fine threads and shallow creases, bent into the surface normal. P is a point fixed to the cloth.
const NOISE = `float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); vec4 a = vec4(0.,1.,0.,1.); 
#define H(q) fract(sin(dot(q, vec3(127.1, 311.7, 74.7))) * 43758.5453)
return mix(mix(mix(H(i),H(i+a.yxx),f.x),mix(H(i+a.xyx),H(i+a.yyx),f.x),f.y),mix(mix(H(i+a.xxy),H(i+a.yxy),f.x),mix(H(i+a.xyy),H(i+a.yyy),f.x),f.y),f.z); }
vec3 bend(vec3 n, vec3 pos, float h, float face){ vec3 X = dFdx(pos), Y = dFdy(pos), a = cross(Y, n), b = cross(n, X); float d = dot(X, a) * face; vec3 g = sign(d) * (dFdx(h) * a + dFdy(h) * b); return normalize(abs(d) * n - g); }`;
const WINE = '#6e0a26', legs = { value: 0 };
const skin = new THREE.MeshPhysicalMaterial({ map: tex('skin.jpg'), roughness: .5, sheen: 1, sheenRoughness: .45, sheenColor: '#ffffff', envMapIntensity: .55, color: '#f6dccd', bumpMap: null });
skin.onBeforeCompile = sh => {                                  // dress, tights and skin share one surface; edges are cut by position
  sh.uniforms.legs = legs; sh.uniforms.cuffY = { value: J.footL[1] + .1 }; sh.uniforms.wine = { value: new THREE.Color(WINE) }; sh.uniforms.wr = { value: V(...J.handL) }; sh.uniforms.el = { value: V(...J.foreL) };
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = position;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vR; uniform float legs, cuffY; uniform vec3 wine, wr, el; float cloth, stone;
${NOISE}
float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`)
  .replace('#include <map_fragment>', `#include <map_fragment>
{ if (vR.y < cuffY) discard;                                 // the foot and ankle sit inside the boot
  float ax = abs(vR.x), e = fwidth(vR.y) + .0006;
  float neck = (vR.z > .0 ? 1.31 : 1.24) + .3 * ax + 65. * pow(max(ax - .045, 0.), 2.), hem = .80 + .40 * ax;
  float up = 1. - smoothstep(neck - e * 1.5, neck + e * 1.5, vR.y), dn = smoothstep(hem - e, hem + e, vR.y);
  vec3 q = vec3(ax, vR.y, vR.z); float cuff = dot(q - wr, normalize(wr - el)); float sleeve = 1. - smoothstep(-.012 - e, -.012 + e, cuff);
  float arm = step(.2, ax) * step(.84, vR.y); cloth = mix(up * dn, sleeve, arm);
  if (vR.y < .78) cloth = 0.;
  float tight = (1. - cloth) * (1. - arm) * step(vR.y, .93);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.56, .31, .19), diffuseColor.rgb, .12), tight);
  diffuseColor.rgb = mix(diffuseColor.rgb, vR.x > 0. ? vec3(.54, .01, .09) : vec3(.01, .16, .55), tight * legs);
  diffuseColor.rgb *= mix(1., mix(.45, 1., smoothstep(.87, .70, vR.y)), tight);          // shade under the skirt
  diffuseColor.rgb = mix(diffuseColor.rgb, wine * (.9 + .2 * n3(vR * 260.)), cloth);
  vec3 c = floor(vR * 95.), o = vec3(h3(c), h3(c + 7.), h3(c + 13.)) * .6 + .2; float d = length(fract(vR * 95.) - o);
  float dens = smoothstep(1.02, 1.3, vR.y) * .3 * (1. - arm) + .035; stone = cloth * step(h3(c + 3.), dens) * (1. - smoothstep(.13, .2, d));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95, .82, .84), stone); }`)
  .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor + .12 * (n3(vR * 160.) - .5), .72, cloth), .08, stone);')
  .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float w = smoothstep(.9, .97, vR.y) * (1. - smoothstep(1.06, 1.16, vR.y)), far = smoothstep(4.5, 1.5, length(vViewPosition)); float ell = exp(-pow(length(vec3(abs(vR.x), vR.y, vR.z) - el) * 11., 2.));
  float h = cloth * (0.0055 * n3(vR * vec3(14., 46., 14.)) * (.35 + w + 1.6 * ell) + .00022 * far * n3(vR * 900.)) + (1. - cloth) * .00016 * far * n3(vR * 520.); normal = bend(normal, -vViewPosition, h, faceDirection); }`)
  .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.sheenColor = mix(vec3(.10, .045, .03), vec3(.30, .03, .07), cloth) * (1. - stone);')
  .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'float raw = dot(geometryNormal, directLight.direction); vec3 wr3 = vec3(.34, .13, .07) * (1. - cloth); vec3 irradiance = clamp((raw + wr3) / (1. + wr3), 0., 1.) * directLight.color;'))
  .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = stone * .8;');
};
const M_ = {}; M_.body = part('body', skin);
part('eyes', new THREE.MeshPhysicalMaterial({ map: tex('eyes.png'), alphaTest: .5, roughness: .16, envMapIntensity: .5 }), false);
const alpha = (u, c, r) => new THREE.MeshStandardMaterial({ map: tex(u), color: c, roughness: r, alphaTest: .5, side: THREE.DoubleSide, envMapIntensity: .6 });
part('hair', alpha('hair.png', '#b98f72', .5)); { const m = alpha('hair.png', '#b98f72', .55); Object.assign(m, { alphaTest: .02, alphaToCoverage: false, transparent: true, depthWrite: false }); part('hair', m, false); } part('brows', new THREE.MeshStandardMaterial({ map: tex('brows.png'), color: '#4a2c1c', transparent: true, depthWrite: false, roughness: .9 }), false); { const m = alpha('lashes.png', '#1a100c', .9); Object.assign(m, { alphaTest: .02, transparent: true, depthWrite: false }); part('lashes', m, false); }

// Boots: stacked outlines from sole to cuff [height, toe, heel, half width]
const FT = {}, leather = new THREE.MeshPhysicalMaterial({ color: '#f6f4ef', roughness: .34, clearcoat: .35, clearcoatRoughness: .4 }), heelM = mat('#5b3423', .5), steel = new THREE.MeshStandardMaterial({ color: '#c3cbd3', roughness: .18, metalness: 1 }), lace = mat('#cbc3b4', .8);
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
const NA = 96, NS = 12, skG = new THREE.BufferGeometry(), skV = new Float32Array((NA + 1) * (NS + 1) * 3), hipR = new Float32Array(NA + 1);
{ const p = M_.body.geometry.attributes.position, by = J.pelvis[1]; hipR.fill(.09);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), z = p.getZ(i) + .01; if (y < .985 || y > 1.015 || Math.abs(x) > .2) continue; const a = (Math.atan2(x, z) / (2 * Math.PI) + 1) % 1 * NA, r = Math.hypot(x, z); for (let q = -4; q <= 4; q++) { const j = (Math.round(a) + q + NA) % NA; hipR[j] = Math.max(hipR[j], r); } }
  for (let n = 0; n < 6; n++) { const c = hipR.slice(); for (let j = 0; j < NA; j++) hipR[j] = (c[(j + NA - 1) % NA] + c[j] * 2 + c[(j + 1) % NA]) / 4; } hipR[NA] = hipR[0];
  const ix = []; for (let s = 0; s < NS; s++) for (let a = 0; a < NA; a++) { const i = s * (NA + 1) + a, j = i + NA + 1; ix.push(i, j, i + 1, i + 1, j, j + 1); } skG.setIndex(ix); skG.setAttribute('position', new THREE.BufferAttribute(skV, 3)); skG.setAttribute('drop', new THREE.BufferAttribute(Float32Array.from({ length: skV.length / 3 }, (_, i) => Math.floor(i / (NA + 1)) / NS), 1)); skG.setAttribute('around', new THREE.BufferAttribute(Float32Array.from({ length: skV.length / 3 * 2 }, (_, i) => i % 2 ? Math.floor((i >> 1) / (NA + 1)) / NS : ((i >> 1) % (NA + 1)) / NA), 2)); }
const skirt = new THREE.Mesh(skG, new THREE.MeshPhysicalMaterial({ color: WINE, roughness: .7, sheen: 1, sheenColor: '#4d0812', sheenRoughness: .45, side: THREE.DoubleSide, envMapIntensity: .55 })); skirt.material.onBeforeCompile = sh => {   // cloth wins where it lies within a few cm of the leg
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vCl; ${NOISE}`).replace('#include <map_fragment>', 'diffuseColor.rgb *= (.92 + .16 * n3(vec3(vCl * vec2(420., 90.), 1.))) * (gl_FrontFacing ? mix(1.05, .92, vCl.y) : .5);').replace('#include <normal_fragment_maps>', `{ float a = vCl.x * 6.2832; vec3 q = vec3(sin(a) * 5., vCl.y * 1.6, cos(a) * 5.); normal = bend(normal, -vViewPosition, .022 * vCl.y * n3(q) + .003 * n3(q * 3.2), faceDirection); }`);
  sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCl = around;').replace('#include <common>', '#include <common>\nattribute float drop; attribute vec2 around; varying vec2 vCl;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 nearer = projectionMatrix * (mvPosition + vec4(0., 0., .05 * smoothstep(-.02, .06, drop), 0.)); gl_Position.z = nearer.z / nearer.w * gl_Position.w;'); }; skirt.castShadow = skirt.receiveShadow = true; skirt.frustumCulled = false; body.add(skirt);
// The waistband is stitched to the body: each point follows the nearest bit of skin
const band = []; { const g = M_.body.geometry.attributes.position; for (let a = 0; a < NA; a++) { const h = a / NA * Math.PI * 2, x = Math.sin(h) * hipR[a], z = Math.cos(h) * hipR[a] - .01; let best = 9, at = 0; for (let i = 0; i < g.count; i++) { const d = Math.hypot(g.getX(i) - x, (g.getY(i) - 1.0) * 1.5, g.getZ(i) - z); if (d < best) { best = d; at = i; } } band.push([at, V(x - g.getX(at), 1.0 - g.getY(at), z - g.getZ(at))]); } }
const cloth = Array.from({ length: (NS + 1) * NA }, () => V());
function drape(p, air) {
  const f = Math.min(1, air.spin / 4.5), L = .3, v = V(), rim = V(), q = V(), Q = B.pelvis.quaternion, hang = V(0, -1, 0).applyQuaternion(Q).lerp(V(0, -1, 0), .5 * (1 - .6 * f)).normalize();
  const th = ['L', 'R'].map(k => { const a = V(...p.hi[k]), b = V(...p.kn[k]); return { a, d: b.clone().sub(a).normalize(), n: a.distanceTo(b) }; });
  body.updateMatrixWorld(true); const sm0 = M_.body, P = sm0.geometry.attributes.position, top = band.map(([i, o]) => { const w = V(P.getX(i), P.getY(i), P.getZ(i)).add(o); return sm0.applyBoneTransform(i, w); });
  for (let k = 0; k < 6; k++) { const c = top.map(w => w.clone()); for (let a = 0; a < NA; a++) top[a].copy(c[(a + NA - 1) % NA]).add(c[(a + 1) % NA]).addScaledVector(c[a], 2).multiplyScalar(.25); }
  // Every strand swings outwards just far enough to clear both thighs; neighbours follow, so the cloth stays smooth.
  const base = Math.max(.2, .36 + .66 * f + Math.max(-.14, Math.min(.42, -.15 * air.up))), open = new Float32Array(NA), rims = [];
  for (let a = 0; a < NA; a++) {
    const g = a / NA * Math.PI * 2, o = V(Math.sin(g), 0, Math.cos(g)).applyQuaternion(Q); o.addScaledVector(hang, -o.dot(hang)).normalize(); rims.push(o); let A = base;
    for (; A < 2.3; A += .05) { let hit = false; for (let n = 1; n <= 6 && !hit; n++) { const u = n / 6; v.copy(top[a]).addScaledVector(o, .006 + u * L * Math.sin(A)).addScaledVector(hang, u * L * Math.cos(A));
      for (const k of th) { q.copy(v).sub(k.a); const al = q.dot(k.d); if (al < .0 || al > k.n + .04) continue; q.addScaledVector(k.d, -al); if (q.length() < (.106 - .038 * al / k.n) * sm(u, 0, .3)) { hit = true; break; } } } if (!hit) break; }
    open[a] = A;
  }
  { const c = open.slice(); for (let a = 0; a < NA; a++) for (let d = -5; d <= 5; d++) open[a] = Math.max(open[a], c[(a + d + NA) % NA] - Math.abs(d) * .07); }
  for (let n = 0; n < 14; n++) { const c = open.slice(); for (let a = 0; a < NA; a++) open[a] = (c[(a + NA - 1) % NA] + c[a] * 2 + c[(a + 1) % NA]) / 4; }
  for (let a = 0; a < NA; a++) { const g = a / NA * Math.PI * 2, wave = Math.cos(9 * g + 1.1 * Math.sin(2 * g)) * .5 + .3 * Math.cos(17 * g + .6), o = rims[a], h = q.copy(top[a]).clone();
    for (let s = 0; s <= NS; s++) { const u = s / NS, c = cloth[s * NA + a]; if (s) { const A = open[a] - .12 * u * (1 - f), d = L / NS; h.addScaledVector(o, d * Math.sin(A)).addScaledVector(hang, d * Math.cos(A)); }
      const nA = open[a]; c.copy(h).addScaledVector(o, .005 * sm(u, 0, .1) + .003).addScaledVector(o, wave * u * u * .022 * Math.cos(nA)).addScaledVector(hang, -wave * u * u * .022 * Math.sin(nA)); c.x -= air.vx * .011 * u * u; c.z -= air.vz * .011 * u * u; c.addScaledVector(q.copy(o).cross(hang), (.022 * f + .05 * air.swirl) * u * u); } }
  for (let s = 0; s <= NS; s++) for (let a = 0; a <= NA; a++) { const c = cloth[s * NA + a % NA]; skV.set([c.x, c.y, c.z], (s * (NA + 1) + a) * 3); }
  skG.attributes.position.needsUpdate = true; skG.computeVertexNormals();
  const N = skG.attributes.normal; for (let s = 0; s <= NS; s++) { const i = s * (NA + 1), j = i + NA; const n = V(N.getX(i) + N.getX(j), N.getY(i) + N.getY(j), N.getZ(i) + N.getZ(j)).normalize(); N.setXYZ(i, n.x, n.y, n.z); N.setXYZ(j, n.x, n.y, n.z); }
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
const lines = () => { M.lines = M.strokes.map(s => { const r = ribbon(s.pts, .009, flat((s.foot === 'L') !== S.cw ? LEFT : RIGHT), .004); r.pts = s.pts; return r; }); };
function rebuild() {
  clearMarks(); lines();
  const ap = []; for (let i = 0; i <= 40; i++) { const s = M.state(M.T * i / 40); ap.push(V(s.x, s.pose.pel[1], s.z)); }
  arc = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ap), 60, .005, 8), flat('#5fa8e6')); arc.material.opacity = .55; marks.add(arc);
  const e = M.land, v = [e.x, .006, e.z], ix = []; for (let i = 0; i <= 32; i++) { const a = e.a + M.short * Math.PI * 2 * i / 32; v.push(e.x + .55 * Math.sin(a), .006, e.z + .55 * Math.cos(a)); if (i) ix.push(0, i, i + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); wedge = new THREE.Mesh(g, flat('#e0245e')); wedge.material.opacity = .5; marks.add(wedge);
  world.scale.z = S.cw ? -1 : 1;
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
/** What the skirt feels: cloth answers a moment late, floats when she drops, trails when she glides or speeds up the turn. */
function wind() {
  const st = d => M.state(Math.min(M.END, Math.max(M.START, t - d))), y = q => q.pose.pel[1], a = st(0), b = st(.05), c = st(.1), e = st(.17), v = (n, m, d) => (m - n) / d;
  const spin = a.spin * .15 + b.spin * .25 + c.spin * .35 + e.spin * .25;
  return { spin, up: v(y(c), y(a), .1) * .6 + v(y(e), y(b), .12) * .4, vx: v(c.x, a.x, .1), vz: v(c.z, a.z, .1), swirl: Math.max(-1, Math.min(1, (a.spin - e.spin) / 2.5)) };
}
function poseBody(s, p) {
  tiltG.position.set(s.x, 0, s.z); tiltG.quaternion.identity(); body.rotation.y = 0;
  ['pelvis', 'spine', 'chest', 'neck', 'head'].forEach((n, i) => { B[n].quaternion.setFromRotationMatrix(mat3(p.spine[i].q)); B[n].position.set(...p.spine[i].p); });
  B.pelvis.position.add(V(...J.pelvis).sub(V(0, .916, -.01)).applyQuaternion(B.pelvis.quaternion));
  for (const k of ['L', 'R']) {
    limb('upper' + k, p.sh[k], p.el[k], p.axis['arm' + k]); shoulder(k); limb('fore' + k, p.el[k], p.ha[k], p.axis['arm' + k]); limb('thigh' + k, p.hi[k], p.kn[k], p.axis['leg' + k]); limb('shin' + k, p.kn[k], p.an[k], p.axis['leg' + k]);
    const h = B['hand' + k], I = new THREE.Quaternion(), fore = B['fore' + k].quaternion, want = I.clone().setFromRotationMatrix(mat3(p.palm[k])).multiply(HAND[k]), d = want.clone().multiply(fore.clone().invert()); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
    const along = V(...p.ha[k]).sub(V(...p.el[k])).normalize(), tw = 2 * Math.atan2(d.x * along.x + d.y * along.y + d.z * along.z, d.w);   // the forearm rolls with the hand
    fore.premultiply(I.clone().setFromAxisAngle(along, Math.max(-.9, Math.min(.9, tw * .5)))); d.copy(want).multiply(fore.clone().invert()); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w); const an = I.angleTo(d);
    h.position.set(...p.ha[k]); h.quaternion.copy(fore).premultiply(I.clone().slerp(d, Math.min(1, 1.2 / Math.max(.01, an)))); fingers(k, p);
    const f = FT[k]; f.position.set(...p.an[k]); f.quaternion.setFromRotationMatrix(mat3(p.boot[k])); B['foot' + k].position.copy(f.position); B['foot' + k].quaternion.copy(f.quaternion); flex(f, p.kn[k]);
  }
  drape(p, wind());
  for (const r of M.lines) { let c = 0; while (c < r.pts.length && r.pts[c].t <= t) c++; r.geometry.setDrawRange(0, Math.max(0, c - 1) * 6); }
  if (arc) arc.geometry.setDrawRange(0, Math.max(0, Math.floor(Math.min(1, t / M.T) * 60)) * 48);
}
function place() {
  const s = M.state(t); poseBody(s, s.pose); wedge.visible = t >= M.T && M.short > 0;
  const z = S.cw ? -s.z : s.z, d = cam.d * (camera.aspect < 1 ? 1.15 : 1), ty = cam.y + s.rise * (cam.y < .5 ? 1 : .35), tgt = V(s.x, ty, z);
  camera.position.set(s.x + d * Math.sin(cam.az) * Math.cos(cam.el), Math.max(.06, ty + d * Math.sin(cam.el)), z + d * Math.cos(cam.az) * Math.cos(cam.el)); camera.lookAt(tgt);
  aim.copy(tgt); sun.position.set(s.x - 3.2, 8, z + 4.4); sun2.position.set(s.x + 4.6, 7, z + 1.5); rim.position.set(s.x + 1, 5, z - 6); for (const l of [sun, sun2, rim]) l.target.position.set(s.x, .7, z);
}
const redraw = () => { dirty = true; if (!raf && alive && seen && M) raf = requestAnimationFrame(paint); };
let last = 0;
function paint(now) {
  raf = 0; if (!alive || !M) return;
  const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
  if (to) { const k = calm ? 1 : 1 - Math.exp(-dt * 7); let e = 0; for (const q of ['az', 'el', 'd', 'y']) { cam[q] += (to[q] - cam[q]) * k; e += Math.abs(to[q] - cam[q]); } if (e < .002) to = null; dirty = true; }
  if (dirty) { dirty = false; place(); draw(); }
  if (to) redraw();
}
function size() { const r = host.getBoundingClientRect(); if (!r.width || !r.height) return; gl.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); const pr = Math.min(1, 900 / Math.max(r.width, r.height)); mirrorRT.setSize(Math.round(r.width * pr), Math.round(r.height * pr)); redraw(); }
const ro = new ResizeObserver(size), io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) redraw(); });

// Drag to look around. Vertical swipes still scroll the page on a phone.
let g = null, onTurn = null;
canvas.addEventListener('pointerdown', e => { g = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => { if (!g) return; to = null; cam.az -= (e.clientX - g[0]) * .008; cam.el = Math.min(1.5, Math.max(.01, cam.el + (e.clientY - g[1]) * .006)); g = [e.clientX, e.clientY]; onTurn?.(); redraw(); });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { g = null; });
canvas.addEventListener('webglcontextlost', () => { if (alive) onLost?.(); });
host.prepend(canvas); ro.observe(host); io.observe(host); size();

const built = {}; let want = 0;
return {
  /** Show a jump. Resolves with its timing, or null when a newer call took over. */
  async set(o) {
    const n = ++want, id = guide(o.jump, o.turns), clip = await once(`clip-${id}.json`); if (n !== want || !alive) return null;
    const key = [id, o.turns, o.short, o.wrongEdge].join(); M = built[key] || (built[key] = build(clip, { turns: o.turns, height: HIGH[o.turns], short: o.short, wrongEdge: o.wrongEdge }));
    S = { cw: o.cw }; t = Math.min(M.END, Math.max(M.START, t)); rebuild(); redraw(); return { start: M.START, end: M.END, air: M.T, pre: M.PRE };
  },
  /** Go to a moment, in seconds from take-off. Returns the turns made so far. */
  show(at) { t = Math.min(M.END, Math.max(M.START, at)); redraw(); return M.state(t).done; },
  look(k) { to = { ...CAMS[k] }; cam.az = Math.atan2(Math.sin(cam.az), Math.cos(cam.az)); redraw(); },
  onDrag(f) { onTurn = f; },
  destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); canvas.remove(); scene.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) { m?.map?.dispose(); m?.dispose(); } }); scene.environment?.dispose(); mirrorRT.dispose(); gl.dispose(); gl.forceContextLoss(); }
};
}
