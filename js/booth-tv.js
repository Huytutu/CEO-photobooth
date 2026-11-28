// The screen inside a 2D booth. Live view (camera or mannequin) wearing what you picked in the
// dressing room, with the backdrop you chose cut in behind you. Press the gold button: a red
// recording dot, a 3-2-1 count, flash, each shot pops in as a print, then the strip drops out of
// the printer slot. Templates, hover a slot to pick a photo, Color / B&W, Save Video, Save Photo, Retake.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';

const $ = (s) => document.querySelector(s);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const TASKS = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';

/* ---------------- 1 · the AR layer (drawn off-screen, then onto the booth screen) ---------------- */
const arCanvas = document.createElement('canvas');
const renderer = new THREE.WebGLRenderer({ canvas: arCanvas, antialias: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
let VW = 960, VH = 720;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
{ const k = new THREE.DirectionalLight(0xfff1dc, 1.6); k.position.set(-0.4, 0.8, 1); scene.add(k, new THREE.HemisphereLight(0xfff6e8, 0x2a1a10, 0.6)); }
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x3a332c }));
backdrop.position.z = -2500; backdrop.renderOrder = -2; scene.add(backdrop);   // drawn before the head blocker (-1)
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 6000); cam.position.z = 3000;
function setVideoSize(w, h) {
  VW = w; VH = h; backdrop.scale.set(w, h, 1);
  Object.assign(cam, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 }); cam.updateProjectionMatrix();
  const cw = Math.min(w, 960); renderer.setSize(cw, Math.round(cw * h / w), false);
}
setVideoSize(VW, VH);
const head = new THREE.Group(); head.matrixAutoUpdate = false; scene.add(head);
const anchors = { head: new THREE.Group(), lip: new THREE.Group(), nose: new THREE.Group(), chin: new THREE.Group() }; Object.values(anchors).forEach((a) => head.add(a));
let mannequin = [];
{
  const occ = new THREE.MeshBasicMaterial({ colorWrite: false });         // hides the back of hats behind your real head
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 30), occ); skull.scale.set(0.86, 1.3, 1); skull.position.set(0, 0.02, -1.02);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.56, 1.6, 32), occ); neck.position.set(0, -1.95, -0.95);
  for (const m of [skull, neck]) { m.renderOrder = -1; head.add(m); }
  const skin = new THREE.MeshStandardMaterial({ color: 0xcdb8a4, roughness: 0.75 });
  mannequin = [skull.clone(), neck.clone()].map((m) => { m.material = skin; m.renderOrder = 0; head.add(m); return m; });
  anchors.lip.position.set(0, -0.78, 0); anchors.nose.position.set(0, -0.48, 0.12); anchors.chin.position.set(0, -1.32, -0.12);
}

/* accessories (same set as the dressing room; 1 unit ≈ the span between the outer eye corners) */
const Phys = (o) => new THREE.MeshPhysicalMaterial(o);
const Mt = {
  felt: (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.82 }), satin: (c) => Phys({ color: c, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.4 }),
  gloss: (c) => Phys({ color: c, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }), gold: () => new THREE.MeshStandardMaterial({ color: 0xf0c25a, roughness: 0.22, metalness: 1, side: THREE.DoubleSide }),
  fur: () => new THREE.MeshStandardMaterial({ color: 0xf7f3ec, roughness: 1, emissive: 0x161310 }), lens: (c, o) => Phys({ color: c, roughness: 0.05, transparent: true, opacity: o, clearcoat: 1, side: THREE.DoubleSide }),
  pearl: () => Phys({ color: 0xf6f0e6, roughness: 0.18, clearcoat: 1, sheen: 1, sheenColor: new THREE.Color(0xffe6ee), iridescence: 0.4 }),
};
const mesh = (g, m, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => { const o = new THREE.Mesh(g, m); o.position.set(...p); o.rotation.set(...r); o.scale.set(...s); return o; };
const group = (...k) => { const g = new THREE.Group(); k.forEach((x) => g.add(x)); return g; };
function puff(path, width, depth, mat, bevel = 0.04) {
  const shapes = SVGLoader.createShapes(new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${path}"/></svg>`).paths[0]);
  const g = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 6, curveSegments: 24 });
  g.computeBoundingBox(); const b = g.boundingBox, k = width / (b.max.x - b.min.x); g.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -depth / 2); g.scale(k, -k, k); g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}
const HEART = 'M0 -18 C -6 -44, -52 -44, -52 -6 C -52 22, -16 40, 0 58 C 16 40, 52 22, 52 -6 C 52 -44, 6 -44, 0 -18 Z';
const MOUSTACHE = 'M128 112 C 112 82, 72 82, 54 110 C 42 128, 24 128, 10 114 C 14 156, 60 170, 92 150 C 108 140, 118 136, 128 136 C 138 136, 148 140, 164 150 C 196 170, 242 156, 246 114 C 232 128, 214 128, 202 110 C 184 82, 144 82, 128 112 Z';
const BOW = 'M0 0 L -100 -50 Q -120 0 -100 50 Z M0 0 L 100 -50 Q 120 0 100 50 Z';
const temples = (m, y = 0.02) => { const a = new THREE.BoxGeometry(0.03, 0.035, 1.05); return [mesh(a, m, [0.62, y, -0.42], [0, -0.08, 0]), mesh(a, m, [-0.62, y, -0.42], [0, 0.08, 0])]; };
const PROPS = {
  tophat: { anchor: 'head', build() { const b = Mt.felt(0x1a1718); return group(mesh(new THREE.CylinderGeometry(0.56, 0.6, 1.0, 56), b, [0, 0.52, 0]), mesh(new THREE.CylinderGeometry(0.605, 0.61, 0.17, 56), Mt.satin(0x8e1522), [0, 0.13, 0]), mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.035, 72), b)).translateY(1.0).translateZ(-0.92).rotateX(-0.12); } },
  crown: { anchor: 'head', build() { const gd = Mt.gold(), g = group(mesh(new THREE.CylinderGeometry(0.64, 0.6, 0.28, 64, 1, true), gd, [0, 0.14, 0])); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, x = Math.sin(a) * 0.63, z = Math.cos(a) * 0.63; g.add(mesh(new THREE.ConeGeometry(0.1, 0.34, 16), gd, [x, 0.44, z]), mesh(new THREE.SphereGeometry(0.05, 16, 12), Mt.pearl(), [x, 0.63, z]), mesh(new THREE.SphereGeometry(0.055, 20, 14), Mt.gloss([0xc0182a, 0x1d5fd0, 0x1a8a4a][i % 3]), [Math.sin(a) * 0.655, 0.13, Math.cos(a) * 0.655])); } return g.translateY(1.05).translateZ(-0.92).rotateX(-0.1); } },
  santa: { anchor: 'head', build() { return group(mesh(new THREE.ConeGeometry(0.74, 1.5, 56), Mt.felt(0xb3121d), [0.18, 0.72, -0.05], [0, 0, -0.42]), mesh(new THREE.TorusGeometry(0.76, 0.16, 20, 72), Mt.fur(), [0, 0.02, 0], [Math.PI / 2, 0, 0]), mesh(new THREE.SphereGeometry(0.2, 24, 18), Mt.fur(), [0.72, 1.25, -0.05])).translateY(1.0).translateZ(-0.9).rotateX(-0.15); } },
  specs: { anchor: 'head', build() { const gd = Mt.gold(), g = group(...temples(gd)); for (const s of [-1, 1]) g.add(mesh(new THREE.TorusGeometry(0.25, 0.026, 16, 64), gd, [s * 0.33, -0.02, 0.1]), mesh(new THREE.CircleGeometry(0.25, 48), Mt.lens(0xcfe6ff, 0.18), [s * 0.33, -0.02, 0.1])); g.add(mesh(new THREE.TorusGeometry(0.085, 0.022, 12, 24, Math.PI), gd, [0, 0, 0.1])); return g; } },
  hearts: { anchor: 'head', build() { const g = group(...temples(Mt.gloss(0xd0205a))); for (const s of [-1, 1]) g.add(puff(HEART, 0.6, 0.04, Mt.gloss(0xe0245a), 0.03).translateX(s * 0.34).translateY(-0.04).translateZ(0.1), puff(HEART, 0.44, 0.01, Mt.lens(0xff9fc0, 0.55), 0.01).translateX(s * 0.34).translateY(-0.04).translateZ(0.15)); return g; } },
  moustache: { anchor: 'lip', build() { return puff(MOUSTACHE, 0.86, 0.05, Mt.satin(0x3a2416), 0.05).translateY(0.1).translateZ(0.06); } },
  nose: { anchor: 'nose', build() { return mesh(new THREE.SphereGeometry(0.16, 32, 24), Mt.gloss(0xd0141f), [0, 0, -0.04]); } },
  bowtie: { anchor: 'chin', build() { return group(puff(BOW, 0.72, 0.08, Mt.satin(0x121012), 0.05), mesh(new THREE.BoxGeometry(0.16, 0.16, 0.14), Mt.satin(0x1d1a1b))).translateY(-0.5).translateZ(-0.38); } },
  pearls: { anchor: 'chin', build() { const g = new THREE.Group(), m = Mt.pearl(); for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283; g.add(mesh(new THREE.SphereGeometry(0.06, 18, 14), m, [Math.sin(a) * 0.62, -0.12 * Math.max(0, Math.cos(a)), Math.cos(a) * 0.62])); } g.add(mesh(new THREE.SphereGeometry(0.085, 20, 16), m, [0, -0.22, 0.6])); return g.translateY(-0.45).translateZ(-0.78); } },
};
try { JSON.parse(sessionStorage.getItem('worn') || '[]').forEach((id) => PROPS[id] && anchors[PROPS[id].anchor].add(PROPS[id].build())); } catch {}

/* ---------------- 2 · backdrops, painted on a canvas, cut in behind you ---------------- */
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function paintBackdrop(id, W, H) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const lin = (y0, y1, stops) => { const g = x.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
  const rad = (cx, cy, r, stops) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
  const rnd = mulberry(id.length * 977 + W);
  const dots = (n, rMin, rMax, col, yMax = H) => { for (let i = 0; i < n; i++) { x.fillStyle = col; x.beginPath(); x.arc(rnd() * W, rnd() * yMax, rMin + rnd() * (rMax - rMin), 0, 6.283); x.fill(); } };
  const folds = (cols) => { const n = 13, w = W / n; for (let i = 0; i <= n; i++) { const g = x.createLinearGradient(i * w - w / 2, 0, i * w + w / 2, 0); cols.forEach((col, k) => g.addColorStop(k / (cols.length - 1), col)); x.fillStyle = g; x.fillRect(i * w - w / 2, 0, w + 1, H); } };
  const heart = (cx, cy, s) => { x.save(); x.translate(cx, cy); x.scale(s / 100, s / 100); x.fill(new Path2D(HEART)); x.restore(); };
  const blossom = (cx, cy, r, petal, centre) => { x.fillStyle = petal; for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + cx; x.beginPath(); x.ellipse(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55, r * 0.55, r * 0.38, a, 0, 6.283); x.fill(); } x.fillStyle = centre; x.beginPath(); x.arc(cx, cy, r * 0.22, 0, 6.283); x.fill(); };
  const tree = (cx, base, h, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(cx, base - h); x.lineTo(cx - h * 0.32, base); x.lineTo(cx + h * 0.32, base); x.fill(); };
  switch (id) {
    case 'velvet': folds(['#2b0507', '#7a1519', '#a7262c', '#5c0f14', '#2b0507']); x.fillStyle = lin(0, H, [[0, 'rgba(0,0,0,.45)'], [0.35, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.55)']]); x.fillRect(0, 0, W, H); break;
    case 'fireside': x.fillStyle = '#2a120b'; x.fillRect(0, 0, W, H);
      for (let r = 0, bh = H / 14; r < 14; r++) for (let i = -1; i < 9; i++) { x.fillStyle = `hsl(12, 45%, ${14 + rnd() * 8}%)`; x.fillRect(i * W / 8 + (r % 2) * W / 16, r * bh, W / 8 - 4, bh - 4); }
      x.fillStyle = rad(W / 2, H * 1.02, H * 0.75, [[0, 'rgba(255,190,100,.95)'], [0.3, 'rgba(220,90,30,.6)'], [1, 'rgba(0,0,0,0)']]); x.fillRect(0, 0, W, H); break;
    case 'snow': x.fillStyle = lin(0, H, [[0, '#0e1a33'], [0.68, '#2c3e5e'], [0.7, '#dfe6ee'], [1, '#c9d3df']]); x.fillRect(0, 0, W, H);
      for (let i = 0; i < 7; i++) tree(rnd() * W, H * 0.7, H * (0.18 + rnd() * 0.16), '#16233c');
      dots(260, 1, 3.2, 'rgba(255,255,255,.85)', H * 0.7); break;
    case 'pines': x.fillStyle = lin(0, H, [[0, '#26324a'], [1, '#556a86']]); x.fillRect(0, 0, W, H);
      for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 9; i++) tree(rnd() * W, H * (0.62 + layer * 0.06), H * (0.3 + rnd() * 0.25), ['#2f4a3a', '#24482d', '#1d3a2a'][layer]);
      x.fillStyle = '#e8ecef'; x.fillRect(0, H * 0.74, W, H); dots(160, 1, 2.6, 'rgba(255,255,255,.8)'); break;
    case 'redgold': x.fillStyle = rad(W / 2, H * 0.3, W * 0.8, [[0, '#c41e22'], [1, '#6e070b']]); x.fillRect(0, 0, W, H);
      x.fillStyle = 'rgba(246,207,110,.45)'; for (let yy = 0, r = 0; yy < H; yy += 28, r++) for (let xx = (r % 2) * 14; xx < W; xx += 28) { x.beginPath(); x.arc(xx, yy, 2.4, 0, 6.283); x.fill(); } break;
    case 'mai': x.fillStyle = lin(0, H, [[0, '#f6e7c4'], [1, '#e9c98b']]); x.fillRect(0, 0, W, H);
      x.strokeStyle = '#6b4a2e'; x.lineWidth = 6; x.beginPath(); x.moveTo(0, H * 0.2); x.bezierCurveTo(W * 0.3, H * 0.1, W * 0.5, H * 0.35, W, H * 0.22); x.stroke();
      for (let i = 0; i < 40; i++) blossom(rnd() * W, rnd() * H * 0.6, 10 + rnd() * 12, '#f5c542', '#c97a12'); break;
    case 'lanterns': x.fillStyle = lin(0, H, [[0, '#1a0606'], [1, '#3a0d0b']]); x.fillRect(0, 0, W, H);
      for (let i = 0; i < 9; i++) { const cx = (i + 0.5) * W / 9, cy = H * (0.15 + (i % 3) * 0.1), r = W * 0.045; x.fillStyle = rad(cx, cy, r * 3, [[0, 'rgba(255,120,60,.45)'], [1, 'rgba(0,0,0,0)']]); x.fillRect(cx - r * 3, cy - r * 3, r * 6, r * 6);
        x.fillStyle = '#e8402a'; x.beginPath(); x.ellipse(cx, cy, r, r * 1.2, 0, 0, 6.283); x.fill(); x.fillStyle = '#f6cf6e'; x.fillRect(cx - r * 0.5, cy - r * 1.3, r, r * 0.18); x.fillRect(cx - r * 0.5, cy + r * 1.12, r, r * 0.18); } break;
    case 'dao': x.fillStyle = lin(0, H, [[0, '#fdf0f2'], [1, '#f3cfd8']]); x.fillRect(0, 0, W, H);
      x.strokeStyle = '#5a3a30'; x.lineWidth = 5; x.beginPath(); x.moveTo(W, H * 0.1); x.bezierCurveTo(W * 0.7, H * 0.25, W * 0.4, H * 0.1, 0, H * 0.3); x.stroke();
      for (let i = 0; i < 46; i++) blossom(rnd() * W, rnd() * H * 0.55, 9 + rnd() * 11, rnd() < 0.5 ? '#f4a6b8' : '#f7bccb', '#c4466e'); break;
    case 'satin': folds(['#c27a90', '#f0b6c5', '#fad3dc', '#d98ea3', '#c27a90']); break;
    case 'hearts': x.fillStyle = lin(0, H, [[0, '#ffe6ee'], [1, '#f6c3d2']]); x.fillRect(0, 0, W, H);
      x.fillStyle = 'rgba(226,107,146,.55)'; for (let yy = 30, r = 0; yy < H; yy += 70, r++) for (let xx = 30 + (r % 2) * 35; xx < W; xx += 70) heart(xx, yy, 22); break;
    case 'pearl': x.fillStyle = rad(W / 2, H * 0.35, W * 0.75, [[0, '#fffaf6'], [0.6, '#efe3dc'], [1, '#d9c5bf']]); x.fillRect(0, 0, W, H); break;
    case 'bubble': { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#ff9ec0'); g.addColorStop(1, '#c58cf0'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 26; i++) { const cx = rnd() * W, cy = rnd() * H, r = 8 + rnd() * 30; x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, r, 0, 6.283); x.stroke(); x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.arc(cx - r * 0.35, cy - r * 0.35, r * 0.18, 0, 6.283); x.fill(); } break; }
    default: return null;
  }
  return c;
}

/* ---------------- 3 · camera, face tracking, person cut-out ---------------- */
const video = document.createElement('video'); video.playsInline = true; video.muted = true;
let vision = null, landmarker = null, segmenter = null, live = false, starting = null;
const loadVision = () => (vision ||= import(`${TASKS}/vision_bundle.mjs`).then(async (m) => ({ m, files: await m.FilesetResolver.forVisionTasks(`${TASKS}/wasm`) })));
function startCamera() {
  return starting ||= (async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 960 }, facingMode: 'user' } });
      video.srcObject = stream; await video.play();
      setVideoSize(video.videoWidth, video.videoHeight);
      live = true; mannequin.forEach((m) => m.visible = false); head.visible = false; applyBackdrop();
      const { m, files } = await loadVision();
      landmarker = await m.FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task', delegate: 'GPU' }, runningMode: 'VIDEO', numFaces: 1 });
    } catch { if (!live) head.visible = true; }
  })();
}
let segLoading = null;
const loadSegmenter = () => (segLoading ||= loadVision().then(({ m, files }) => m.ImageSegmenter.createFromOptions(files, {
  baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite', delegate: 'GPU' },
  runningMode: 'VIDEO', outputCategoryMask: false, outputConfidenceMasks: true })).then((s) => (segmenter = s)).catch(() => null));

// what sits behind you: the raw camera, or the painted backdrop with you cut out of the camera
const comp = document.createElement('canvas'), cx2 = comp.getContext('2d');
const person = document.createElement('canvas'), px = person.getContext('2d');
const maskC = document.createElement('canvas'), mx = maskC.getContext('2d');
const compTex = new THREE.CanvasTexture(comp); compTex.colorSpace = THREE.SRGBColorSpace;
let videoTex = null, bgPaint = null, maskData = null, booth = null;
const MANNEQUIN_BG = { xmas: 0x4a1418, tet: 0x5a1210, pink: 0x8a5262 };
function applyBackdrop() {
  bgPaint = booth && booth.bg !== 'none' ? paintBackdrop(booth.bg, VW, VH) : null;
  if (live) {
    if (bgPaint) { comp.width = person.width = VW; comp.height = person.height = VH; cx2.drawImage(bgPaint, 0, 0); compTex.needsUpdate = true; backdrop.material = new THREE.MeshBasicMaterial({ map: compTex }); loadSegmenter(); }
    else { videoTex ||= Object.assign(new THREE.VideoTexture(video), { colorSpace: THREE.SRGBColorSpace }); backdrop.material = new THREE.MeshBasicMaterial({ map: videoTex }); }
  } else if (bgPaint) { const t = new THREE.CanvasTexture(bgPaint); t.colorSpace = THREE.SRGBColorSpace; backdrop.material = new THREE.MeshBasicMaterial({ map: t }); }
  else backdrop.material = new THREE.MeshBasicMaterial({ color: booth ? MANNEQUIN_BG[booth.theme] ?? 0x3a332c : 0x3a332c });
}
let lastSegT = -1;
function cutOut() {
  if (!segmenter || video.currentTime === lastSegT) return; lastSegT = video.currentTime;
  segmenter.segmentForVideo(video, performance.now(), (res) => {
    const m = res.confidenceMasks?.[0]; if (!m) return;
    const w = m.width, h = m.height, conf = m.getAsFloat32Array();
    if (maskC.width !== w || maskC.height !== h || !maskData) { maskC.width = w; maskC.height = h; maskData = mx.createImageData(w, h); }
    const d = maskData.data;
    for (let i = 0; i < conf.length; i++) d[i * 4 + 3] = Math.min(1, Math.max(0, (conf[i] - 0.25) / 0.5)) * 255;   // soft edge
    mx.putImageData(maskData, 0, 0);
  });
  px.globalCompositeOperation = 'copy'; px.drawImage(video, 0, 0, VW, VH);
  px.globalCompositeOperation = 'destination-in'; px.drawImage(maskC, 0, 0, VW, VH);
  cx2.drawImage(bgPaint, 0, 0); cx2.drawImage(person, 0, 0); compTex.needsUpdate = true;
}
const sm = {}, lerp = (a, b, k) => (a ? a.lerp(b, k) : b.clone()); let lastT = -1;
function track() {
  if (video.currentTime === lastT) return; lastT = video.currentTime;
  const lm = landmarker.detectForVideo(video, performance.now()).faceLandmarks?.[0];
  if (!lm) { head.visible = false; return; } head.visible = true;
  const P = (l) => new THREE.Vector3((l.x - 0.5) * VW, (0.5 - l.y) * VH, -l.z * VW);
  const eR = P(lm[33]), eL = P(lm[263]), top = P(lm[10]), chin = P(lm[152]);
  const r = eL.clone().sub(eR), s = r.length(); r.normalize();
  const u = top.clone().sub(chin); u.sub(r.clone().multiplyScalar(u.dot(r))).normalize(); const k = 0.55;
  sm.o = lerp(sm.o, P(lm[168]), k); sm.r = lerp(sm.r, r, k).normalize(); sm.u = lerp(sm.u, u, k); sm.u.sub(sm.r.clone().multiplyScalar(sm.u.dot(sm.r))).normalize();
  sm.s = sm.s ? sm.s + (s - sm.s) * k : s;
  const m = new THREE.Matrix4().makeBasis(sm.r, sm.u, new THREE.Vector3().crossVectors(sm.r, sm.u)).scale(new THREE.Vector3(sm.s, sm.s, sm.s)).setPosition(sm.o);
  head.matrix.copy(m); head.matrixWorldNeedsUpdate = true; const inv = m.clone().invert();
  sm.lip = lerp(sm.lip, P(lm[0]).applyMatrix4(inv), k); anchors.lip.position.copy(sm.lip);
  sm.nose = lerp(sm.nose, P(lm[1]).applyMatrix4(inv), k); anchors.nose.position.copy(sm.nose);
  sm.chin = lerp(sm.chin, chin.applyMatrix4(inv), k); anchors.chin.position.copy(sm.chin);
}
function mannequinPose(t) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t * 0.37) * 0.12, Math.sin(t * 0.6) * 0.6, Math.sin(t * 0.5) * 0.06));
  head.matrix.compose(new THREE.Vector3(0, -VH * 0.04, 0), q, new THREE.Vector3(VH * 0.16, VH * 0.16, VH * 0.16)); head.matrixWorldNeedsUpdate = true;
}

/* ---------------- 4 · the booth screen (everything you see is drawn here, so the video records it) ---------------- */
const screen = $('#live'), sx = screen.getContext('2d'), SW = screen.width, SH = screen.height;
const ov = { count: '', countT: 0, rec: false, pop: null, popT: 0, flashT: -1e9 };
const FLASH_MS = 450, POP_MS = 1600, TICK = 700;
function drawCover(ctx, src, sw, sh, W, H, mirror) {
  const a = W / H; let w = sw, h = sh; if (sw / sh > a) w = sh * a; else h = sw / a;
  ctx.save(); if (mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
  ctx.drawImage(src, (sw - w) / 2, (sh - h) / 2, w, h, 0, 0, W, H); ctx.restore();
}
function drawScreen(now) {
  drawCover(sx, arCanvas, arCanvas.width, arCanvas.height, SW, SH, true);
  if (ov.pop) {                                           // the shot you just took, as a little print
    const k = Math.min(1, (now - ov.popT) / 260), e = 1 - (1 - k) ** 3, s = 1 - 0.34 * e, fade = Math.min(1, (POP_MS - (now - ov.popT)) / 220);
    const w = SW * s, h = SH * s; sx.save(); sx.globalAlpha = Math.max(0, fade); sx.translate(SW / 2, SH / 2);
    sx.shadowColor = 'rgba(0,0,0,.7)'; sx.shadowBlur = 30; sx.shadowOffsetY = 10; sx.fillStyle = '#0d0907'; sx.fillRect(-w / 2 - 14, -h / 2 - 14, w + 28, h + 28);
    sx.shadowColor = 'transparent'; sx.drawImage(ov.pop, -w / 2, -h / 2, w, h); sx.restore();
  }
  if (ov.count) {
    const cx = SW / 2, cy = SH / 2, R = SH * 0.23, k = Math.min(1, (now - ov.countT) / TICK);
    sx.save(); sx.fillStyle = 'rgba(8,5,3,.28)'; sx.beginPath(); sx.arc(cx, cy, R, 0, 6.283); sx.fill();
    sx.lineWidth = 2; sx.strokeStyle = 'rgba(233,205,134,.22)'; sx.beginPath(); sx.arc(cx, cy, R, 0, 6.283); sx.stroke();
    sx.lineWidth = 3; sx.strokeStyle = 'rgba(243,220,158,.9)'; sx.shadowColor = 'rgba(243,210,140,.6)'; sx.shadowBlur = 12;
    sx.beginPath(); sx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + k * 6.283); sx.stroke();
    sx.shadowColor = 'rgba(0,0,0,.55)'; sx.shadowBlur = 20; sx.fillStyle = 'rgba(255,248,236,.95)';
    // Cinzel's numerals are all the same height; centre on the ink itself, not the font box
    sx.font = `500 ${Math.round(SH * 0.22)}px Cinzel, Georgia, serif`; sx.textAlign = 'center'; sx.textBaseline = 'alphabetic';
    const m = sx.measureText(ov.count), dx = (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, dy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    sx.globalAlpha = Math.min(1, k * 4); sx.fillText(ov.count, cx + dx, cy + dy); sx.restore();
  }
  if (ov.rec && Math.floor(now / 600) % 2 === 0) { sx.fillStyle = '#e0302a'; sx.beginPath(); sx.arc(26, 26, 7, 0, 6.283); sx.fill(); }
  const f = 1 - (now - ov.flashT) / FLASH_MS; if (f > 0) { sx.fillStyle = `rgba(255,255,255,${(f * 0.95).toFixed(3)})`; sx.fillRect(0, 0, SW, SH); }
}
let running = false, lastDraw = 0;
function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);
  if (now - lastDraw < 30) return; lastDraw = now;          // the camera only gives ~30 frames a second
  if (live) { if (bgPaint) cutOut(); if (landmarker) track(); } else mannequinPose(now / 1000);
  renderer.render(scene, cam);
  drawScreen(now);
}
addEventListener('booth:enter', async (e) => {
  booth = e.detail; running = true; showLive(); applyBackdrop();
  paperFor(TEMPLATES.find((T) => T.id === booth.layout.id) || TEMPLATES[0]);   // get the strip's paper ready while you pose
  { const need = booth.layout.cols * booth.layout.rows, n = need > 4 ? '8' : '4'; [...$('#shotCount').children].forEach((x) => x.classList.toggle('on', x.dataset.n === n)); }
  $('#warm').style.opacity = 1; requestAnimationFrame(frame);
  await Promise.race([startCamera(), wait(2500)]);
  applyBackdrop(); $('#warm').style.opacity = 0;
});
addEventListener('booth:leave', () => { running = false; booth = null; });

/* ---------------- 5 · sound (recorded into the video while shooting) ---------------- */
let audio, recDest;
function ensureAudio() { if (!audio) { audio = new AudioContext(); recDest = audio.createMediaStreamDestination(); } if (audio.state === 'suspended') audio.resume(); }
const out = (node, rec = true) => { node.connect(audio.destination); if (rec) node.connect(recDest); };
const noiseBuf = (sec) => { const len = Math.max(1, Math.round(audio.sampleRate * sec)), b = audio.createBuffer(1, len, audio.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; return b; };
function burst(t, { freq = 3000, q = 1.2, type = 'bandpass', dur = 0.02, vol = 0.3, rec = true } = {}) {
  const n = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
  n.buffer = noiseBuf(dur + 0.02); f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(f).connect(g); out(g, rec); n.start(t); n.stop(t + dur + 0.03);
}
function tone(t, f0, f1, dur, vol, type = 'sine', rec = true) {
  const o = audio.createOscillator(), g = audio.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); out(g, rec); o.start(t); o.stop(t + dur + 0.03);
}
// countdown: a soft wooden "tock", higher on the last one
function beep(f = 880) { ensureAudio(); const t = audio.currentTime; tone(t, f, f * 0.98, 0.16, 0.14, 'sine'); tone(t, f * 2, f * 1.9, 0.05, 0.04, 'triangle'); }
// a real-feeling shutter: mirror slap + curtain, a little body thump, then the film winding on
function shutter() {
  ensureAudio(); const t = audio.currentTime + 0.005;
  burst(t, { freq: 2600, q: 0.9, dur: 0.022, vol: 0.55 }); tone(t, 140, 70, 0.09, 0.22);
  burst(t + 0.065, { freq: 5200, q: 1.4, dur: 0.014, vol: 0.4 }); burst(t + 0.068, { freq: 900, q: 0.8, dur: 0.03, vol: 0.18 });
  for (let i = 0; i < 9; i++) burst(t + 0.16 + i * 0.026, { freq: 1700 + (i % 2) * 400, q: 3, dur: 0.012, vol: 0.06 });   // winder ratchet
}
// paper feed: a hushed motor hum with soft stepper ticks (not recorded)
function printSound(ms) {
  ensureAudio(); const t = audio.currentTime, sec = ms / 1000;
  const lp = audio.createBiquadFilter(), g = audio.createGain(); lp.type = 'lowpass'; lp.frequency.value = 320; lp.Q.value = 0.7;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.18); g.gain.setValueAtTime(0.05, t + sec - 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + sec);
  for (const f of [92, 93.5]) { const o = audio.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(t); o.stop(t + sec + 0.05); }
  lp.connect(g); out(g, false);
  for (let k = 0.12; k < sec - 0.2; k += 0.11) burst(t + k, { freq: 2200 + Math.random() * 500, q: 4, dur: 0.008, vol: 0.035, rec: false });
}
// a photo landing in its slot: a soft paper "thup"
function dropSound() { ensureAudio(); const t = audio.currentTime; burst(t, { type: 'lowpass', freq: 1100, q: 0.5, dur: 0.06, vol: 0.22, rec: false }); tone(t, 170, 90, 0.08, 0.1, 'sine', false); }

/* ---------------- 6 · recording ---------------- */
let recorder = null, chunks = [], videoBlob = null;
const MIME = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || '';
function startRecording() {
  try {
    ensureAudio(); const st = screen.captureStream(30); recDest.stream.getAudioTracks().forEach((t) => st.addTrack(t));
    chunks = []; recorder = new MediaRecorder(st, MIME ? { mimeType: MIME, videoBitsPerSecond: 5e6 } : {});
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data); recorder.start(250);
  } catch { recorder = null; }
}
const stopRecording = () => new Promise((res) => { if (!recorder) return res(null); recorder.onstop = () => res(new Blob(chunks, { type: recorder.mimeType || 'video/webm' })); recorder.stop(); });

/* ---------------- 7 · the shoot ---------------- */
let raw = [], look = 'color', shooting = false;
function grab() { renderer.render(scene, cam);   // the AR canvas isn't kept between frames: redraw it right before copying
  const c = document.createElement('canvas'); c.width = SW; c.height = SH; drawCover(c.getContext('2d'), arCanvas, arCanvas.width, arCanvas.height, SW, SH, true); return c; }
$('#rec').onclick = async () => {
  if (shooting || !booth) return; shooting = true;
  const n = shotsWanted();
  await document.fonts.load('500 100px Cinzel').catch(() => {});
  $('#controls').style.opacity = 0; $('#controls').style.pointerEvents = 'none'; $('#back').hidden = true;
  raw = []; graded.color = []; graded.bw = []; [...gradedUrl.color, ...gradedUrl.bw].forEach((u) => u?.startsWith('blob:') && URL.revokeObjectURL(u)); gradedUrl.color = []; gradedUrl.bw = []; pending.color = []; pending.bw = []; ensureAudio(); startRecording(); ov.rec = true;
  await wait(500);
  for (let i = 0; i < n; i++) {
    for (let c = 3; c > 0; c--) { ov.count = String(c); ov.countT = performance.now(); beep(c === 1 ? 1046 : 784); await wait(TICK); }
    ov.count = ''; ov.flashT = performance.now(); shutter();
    $('#flashbox').animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: FLASH_MS, easing: 'ease-out' });
    await wait(70);
    const shot = grab(); raw.push(shot);
    const t0 = performance.now(); ov.pop = await gradeAsync(raw.length - 1, look); ov.popT = performance.now();
    await wait(Math.max(0, POP_MS - (ov.popT - t0))); ov.pop = null;
  }
  await wait(700); ov.rec = false;
  videoBlob = await stopRecording();
  await openReview();
  shooting = false;
};

/* the look: soft faded colour (default) or warm black & white, with grain and a vignette.
   The pixel work runs on a background thread, so the shutter, the pop-up print and the recording never stall. */
// Image files (PNG / JPEG) are encoded on a background thread too; big grainy PNGs took seconds on the main one.
const encodeOff = (() => {
  if (!window.OffscreenCanvas || !window.createImageBitmap) return null;
  try {
    const w = new Worker(URL.createObjectURL(new Blob([`onmessage=async(e)=>{const{id,bmp,type,q}=e.data;const c=new OffscreenCanvas(bmp.width,bmp.height);c.getContext('2d').drawImage(bmp,0,0);bmp.close();postMessage({id,blob:await c.convertToBlob({type,quality:q})});};`], { type: 'text/javascript' })));
    const wait = new Map(); let seq = 0;
    w.onmessage = (e) => { wait.get(e.data.id)?.(e.data.blob); wait.delete(e.data.id); };
    return async (canvas, type, q) => { const bmp = await createImageBitmap(canvas), id = ++seq; return new Promise((res) => { wait.set(id, res); w.postMessage({ id, bmp, type, q }, [bmp]); }); };
  } catch { return null; }
})();
const encode = (canvas, type, q) => (encodeOff ? encodeOff(canvas, type, q) : new Promise((r) => canvas.toBlob(r, type, q)));
function gradePixels(d, W, H, mode) {
  const cxm = W / 2, cym = H / 2, maxd = cxm * cxm + cym * cym;
  for (let y = 0, i = 0; y < H; y++) for (let k = 0; k < W; k++, i += 4) {
    const dx = k - cxm, dy = y - cym, vig = 1 - 0.34 * ((dx * dx + dy * dy) / maxd), n = (Math.random() - 0.5) * 14;
    let r = d[i], g = d[i + 1], b = d[i + 2];
    if (mode === 'bw') {
      let t = (0.299 * r + 0.587 * g + 0.114 * b) / 255; t = t + (t * t * (3 - 2 * t) - t) * 0.7;   // gentle S-curve
      const lo = t < 0.5, u = lo ? t / 0.5 : (t - 0.5) / 0.5, A = lo ? [20, 16, 13] : [126, 116, 102], B = lo ? [126, 116, 102] : [242, 234, 218];
      r = A[0] + (B[0] - A[0]) * u; g = A[1] + (B[1] - A[1]) * u; b = A[2] + (B[2] - A[2]) * u;
    } else {
      const l = 0.299 * r + 0.587 * g + 0.114 * b; r = l + (r - l) * 0.88; g = l + (g - l) * 0.88; b = l + (b - l) * 0.88;
      r = 12 + r * 0.95; g = 10 + g * 0.93; b = 9 + b * 0.86;
    }
    d[i] = r * vig + n; d[i + 1] = g * vig + n; d[i + 2] = b * vig + n;
  }
}
const gradeWorker = (() => {
  try {
    const w = new Worker(URL.createObjectURL(new Blob([`${gradePixels};onmessage=(e)=>{const{id,W,H,mode,buf}=e.data;const d=new Uint8ClampedArray(buf);gradePixels(d,W,H,mode);postMessage({id,buf},[buf]);};`], { type: 'text/javascript' })));
    const wait = new Map(); let seq = 0;
    w.onmessage = (e) => { wait.get(e.data.id)?.(e.data.buf); wait.delete(e.data.id); };
    return (img, mode) => new Promise((res) => { const id = ++seq; wait.set(id, res); w.postMessage({ id, W: img.width, H: img.height, mode, buf: img.data.buffer }, [img.data.buffer]); });
  } catch { return null; }
})();
function canvasOf(src) { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return c; }
function grade(src, mode) {            // on this thread (only if a print is needed before the background copy is done)
  const c = canvasOf(src), x = c.getContext('2d'), img = x.getImageData(0, 0, c.width, c.height);
  gradePixels(img.data, c.width, c.height, mode); x.putImageData(img, 0, 0); return c;
}
const graded = { color: [], bw: [] }, gradedUrl = { color: [], bw: [] }, pending = { color: [], bw: [] };
function gradeAsync(i, m) {
  if (graded[m][i]) return Promise.resolve(graded[m][i]);
  if (!gradeWorker) return Promise.resolve(gradeOf(i, m));
  return (pending[m][i] ||= (async () => {
    const c = canvasOf(raw[i]), x = c.getContext('2d'), img = x.getImageData(0, 0, c.width, c.height);
    const buf = await gradeWorker(img, m);
    x.putImageData(new ImageData(new Uint8ClampedArray(buf), c.width, c.height), 0, 0);
    const blob = await encode(c, 'image/jpeg', 0.85);   // the print picture, encoded off the main thread
    if (blob && !gradedUrl[m][i]) gradedUrl[m][i] = URL.createObjectURL(blob);
    return (graded[m][i] ||= c);
  })());
}
const gradeOf = (i, m) => (graded[m][i] ||= grade(raw[i], m));
const urlOf = (i, m) => (gradedUrl[m][i] ||= gradeOf(i, m).toDataURL('image/jpeg', 0.85));

/* templates: real print sizes at 300 DPI, any number of photos */
const DPI = 300;
const TEMPLATES = [
  { id: 'strip4', name: 'STRIP', cols: 1, rows: 4, W: 600, H: 1800, B: 130 },
  { id: 'strip3', name: 'TRIO', cols: 1, rows: 3, W: 600, H: 1800, B: 160 },
  { id: 'double8', name: 'DOUBLE', cols: 2, rows: 4, W: 1200, H: 1800, B: 130 },
  { id: 'grid4', name: 'GRID', cols: 2, rows: 2, W: 1200, H: 1800, B: 160 },
  { id: 'grid6', name: 'SIX', cols: 2, rows: 3, W: 1200, H: 1800, B: 160 },
  { id: 'polaroid', name: 'POLAROID', cols: 1, rows: 1, W: 1050, H: 1260, B: 250 },
];
function cells(T) {
  const SIDE = 36, TOP = 36, GAP = 24, cw = (T.W - SIDE * 2 - GAP * (T.cols - 1)) / T.cols, ch = (T.H - TOP - T.B - GAP * (T.rows - 1)) / T.rows, out = [];
  for (let r = 0; r < T.rows; r++) for (let c = 0; c < T.cols; c++) out.push({ x: SIDE + c * (cw + GAP), y: TOP + r * (ch + GAP), w: cw, h: ch });
  return out;
}
const INK = { xmas: '#8e1a20', tet: '#a3121a', pink: '#b04a6e' };
const spaced = (t) => t.split('').join(' ');
function buildPaper(T) {               // the empty paper: torn edge, grain, slot recesses, caption + date
  // drawn on the CPU: ~54k grain dots took the GPU canvas seconds to flush (here a fraction of a second, same look)
  const { W, H, B } = T, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }), rnd = mulberry(7);
  x.beginPath(); const step = 14, j = () => (rnd() - 0.5) * 5;
  x.moveTo(3 + j(), 3 + j()); for (let p = step; p < W; p += step) x.lineTo(p, 3 + j()); for (let p = step; p < H; p += step) x.lineTo(W - 3 + j(), p);
  for (let p = W - step; p > 0; p -= step) x.lineTo(p, H - 3 + j()); for (let p = H - step; p > 0; p -= step) x.lineTo(3 + j(), p); x.closePath();
  x.fillStyle = '#f3ecdc'; x.fill(); x.save(); x.clip();
  for (let i = 0; i < W * H / 40; i++) { x.fillStyle = `rgba(110,80,45,${(rnd() * 0.06).toFixed(3)})`; x.fillRect(rnd() * W, rnd() * H, 1.6, 1.6); }
  x.restore();
  for (const r of cells(T)) { x.fillStyle = 'rgba(70,50,30,.14)'; x.fillRect(r.x, r.y, r.w, r.h); x.strokeStyle = 'rgba(40,28,18,.35)'; x.lineWidth = 2; x.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2); }
  const fs = Math.round(Math.min(30, W / 22)); x.fillStyle = INK[booth.theme] || '#3b2a1d'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `700 ${fs}px "Courier Prime", monospace`; x.fillText(spaced(booth.caption.toUpperCase()), W / 2, H - B / 2 - fs * 0.4);
  x.fillStyle = '#6a5440'; x.font = `400 ${Math.round(fs * 0.7)}px "Courier Prime", monospace`;
  x.fillText(spaced(new Date().toLocaleDateString('en-GB').replaceAll('/', '.')), W / 2, H - B / 2 + fs * 0.75);
  return c;
}
function compose(T) {                  // the paper with every photo in its slot, for saving
  const c = buildPaper(T), x = c.getContext('2d');
  cells(T).forEach((r, i) => {
    if (assign[i] == null) return;
    const s = gradeOf(assign[i], look), a = r.w / r.h; let sw = s.width, sh = s.height; if (sw / sh > a) sw = sh * a; else sh = sw / a;
    x.drawImage(s, (s.width - sw) / 2, (s.height - sh) / 2, sw, sh, r.x, r.y, r.w, r.h);
    x.strokeStyle = 'rgba(40,28,18,.35)'; x.lineWidth = 2; x.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
  });
  return c;
}
// mark the PNG as 300 DPI so it prints at its real size (2×6 in for a strip)
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xFFFFFFFF; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
async function pngAtDpi(canvas, dpi) {
  const buf = new Uint8Array(await (await encode(canvas, 'image/png')).arrayBuffer());
  const ppm = Math.round(dpi / 0.0254), chunk = new Uint8Array(21), dv = new DataView(chunk.buffer);
  dv.setUint32(0, 9); chunk.set([112, 72, 89, 115], 4); dv.setUint32(8, ppm); dv.setUint32(12, ppm); chunk[16] = 1; dv.setUint32(17, crc32(chunk.subarray(4, 17)));
  return new Blob([buf.subarray(0, 33), chunk, buf.subarray(33)], { type: 'image/png' });
}

/* ---------------- 8 · review: your strip on the left; the prints fall into a tray, pick them up ---------------- */
let tpl = TEMPLATES[0], assign = [], videoUrl = null, selCell = null;
// The empty paper is the same for every shoot in a booth (seeded grain), but its PNG is slow to make (seconds):
// make it once, in the background, as soon as you step into the booth, and reuse it.
const paperCache = new Map();
function paperFor(T) {
  const key = [T.id, booth.theme, booth.caption, new Date().toDateString()].join('|');
  if (!paperCache.has(key)) paperCache.set(key, document.fonts.load('700 30px "Courier Prime"').catch(() => {})
    .then(() => encode(buildPaper(T), 'image/png')).then((b) => URL.createObjectURL(b)));
  return paperCache.get(key);
}
const paper = $('#paper'), slotsEl = $('#slots'), printsEl = $('#prints');
function layoutCells() {
  slotsEl.innerHTML = cells(tpl).map((r, i) => `<div class="cell" data-i="${i}" style="left:${r.x / tpl.W * 100}%;top:${r.y / tpl.H * 100}%;width:${r.w / tpl.W * 100}%;height:${r.h / tpl.H * 100}%"><button class="x" aria-label="take this photo out">×</button></div>`).join('');
}
function dropInto(i, animate = true) {
  const cell = slotsEl.querySelector(`.cell[data-i="${i}"]`); if (!cell) return;
  cell.querySelector('img.ph')?.remove();
  if (assign[i] == null) return;
  const im = new Image(); im.className = 'ph'; im.src = urlOf(assign[i], look); cell.prepend(im);
  if (animate) { im.animate([{ transform: 'scale(1.25)', opacity: 0 }, { transform: 'scale(.97)', opacity: 1, offset: 0.7 }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.3,.7,.4,1)' }); setTimeout(dropSound, 220); }
}
function markAll() {
  slotsEl.querySelectorAll('.cell').forEach((c) => { c.classList.toggle('sel', +c.dataset.i === selCell); c.classList.toggle('has', assign[+c.dataset.i] != null); });
  printsEl.querySelectorAll('.print').forEach((p) => {
    const k = +p.dataset.k, at = assign.map((v, i) => (v === k ? i + 1 : 0)).filter(Boolean);
    p.classList.toggle('used', at.length > 0); p.querySelector('.no').textContent = at.join(' · ');
  });
}
function addPrint(k) {
  const b = document.createElement('button'); b.className = 'print'; b.dataset.k = k; b.style.setProperty('--r', `${(Math.random() * 7 - 3.5).toFixed(1)}deg`);
  b.innerHTML = `<img src="${urlOf(k, look)}" alt="photo ${k + 1}"><span class="no"></span>`; b.setAttribute('aria-label', `photo ${k + 1}`);
  printsEl.appendChild(b); return b;
}
async function openReview() {
  look = 'color'; [...$('#look').children].forEach((b) => b.classList.toggle('on', b.dataset.v === look));
  tpl = TEMPLATES.find((T) => T.id === booth.layout.id) || TEMPLATES[0];
  assign = cells(tpl).map(() => null); selCell = null;
  if (videoUrl) URL.revokeObjectURL(videoUrl); videoUrl = videoBlob ? URL.createObjectURL(videoBlob) : null;
  if (videoUrl) Object.assign($('#saveVideo'), { href: videoUrl, download: `photobooth-${booth.theme}-${Date.now()}.${videoBlob.type.includes('mp4') ? 'mp4' : 'webm'}` });
  $('#saveVideo').hidden = !videoUrl;
  await document.fonts.load('700 30px "Courier Prime"').catch(() => {});
  await Promise.all(raw.map((_, i) => gradeAsync(i, look)));             // every print is ready before the tray fills
  $('#paperImg').src = await paperFor(tpl); await $('#paperImg').decode().catch(() => {});
  paper.style.aspectRatio = `${tpl.W} / ${tpl.H}`; layoutCells(); printsEl.innerHTML = '';
  $('.rfoot').style.opacity = 0;
  await $('.bstage').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }).finished;
  $('.bstage').hidden = true; $('#review').hidden = false;
  paper.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 600, easing: 'ease-out' });
  await wait(450);
  // each print slides out of the slot and drops into the tray
  for (let k = 0; k < raw.length; k++) {
    const b = addPrint(k); printSound(520);
    b.animate([{ transform: 'translateY(-120px) rotate(-8deg) scale(.9)', opacity: 0 }, { transform: `translateY(6px) rotate(var(--r))`, opacity: 1, offset: 0.75 }, { transform: 'rotate(var(--r))', opacity: 1 }], { duration: 560, easing: 'cubic-bezier(.45,0,.55,1)' });
    setTimeout(dropSound, 420); await wait(380);
  }
  await wait(300);
  // fill the strip in order to start with; tap prints to change it
  for (let i = 0; i < assign.length; i++) { assign[i] = i % raw.length; dropInto(i); markAll(); await wait(140); }   // fewer photos than slots: they repeat
  $('.rfoot').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, fill: 'forwards' }); $('.rfoot').style.opacity = '';
  $('#back').hidden = false;
  if (gradeWorker) (async () => { for (let i = 0; i < raw.length; i++) await gradeAsync(i, 'bw'); })();   // the B&W set, made quietly in the background once you're looking at your strip
}
// How picking works on the review screen:
//  · tap a photo in the tray: off the strip → it goes into the first empty slot; on the strip → it comes off (its slot empties)
//  · tap a slot to select it; then tap a photo to put it there, or tap another slot to swap the two, or × to empty it
//  · a photo sits in one slot at a time: placing it somewhere else moves it (the two slots swap).
//    Only when the paper has more slots than you took photos may a photo appear twice.
const repeats = () => raw.length < assign.length;
const fillOrder = () => assign.indexOf(null);
function put(i, k) {                     // photo k into slot i; if k was elsewhere, that slot gets i's old photo
  const from = repeats() ? -1 : assign.indexOf(k);
  if (from === i) return;
  if (from >= 0) { assign[from] = assign[i]; dropInto(from); }
  assign[i] = k; dropInto(i);
}
slotsEl.addEventListener('click', (e) => {
  const c = e.target.closest('.cell'); if (!c) return; const i = +c.dataset.i;
  if (e.target.closest('.x')) { assign[i] = null; dropInto(i); selCell = null; markAll(); return; }
  if (selCell == null) selCell = i;
  else if (selCell === i) selCell = null;
  else { const a = assign[selCell]; assign[selCell] = assign[i]; assign[i] = a; dropInto(selCell); dropInto(i); selCell = null; }   // swap two slots
  markAll();
});
printsEl.addEventListener('click', (e) => {
  const p = e.target.closest('.print'); if (!p) return; const k = +p.dataset.k;
  if (selCell != null) { put(selCell, k); selCell = null; }
  else if (assign.includes(k)) { assign.forEach((v, i) => { if (v === k) { assign[i] = null; dropInto(i); } }); }   // off the strip: every slot it was in
  else {
    const i = fillOrder();
    if (i < 0) { slotsEl.querySelectorAll('.cell').forEach((c) => { c.classList.remove('nudge'); void c.offsetWidth; c.classList.add('nudge'); }); return; }
    assign[i] = k; dropInto(i);
  }
  markAll();
});
// Drag and drop (mouse, pen or finger): a tray photo onto a slot puts it there; a slot onto another
// slot swaps them; a slot dragged back to the tray (or off the paper) empties it. A short tap stays a tap.
{
  const review = $('#review'), tray = $('#tray'); let drag = null, justDragged = false;
  const slotAt = (x, y) => document.elementsFromPoint(x, y).find((el) => el.classList?.contains('cell') && slotsEl.contains(el)) || null;
  const overTray = (x, y) => { const r = tray.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  review.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('.x')) return;
    const p = e.target.closest('.print'), c = !p && e.target.closest('.cell');
    if (!p && !(c && assign[+c.dataset.i] != null)) return;
    drag = { k: p ? +p.dataset.k : assign[+c.dataset.i], from: c ? +c.dataset.i : null, src: (p ? p.querySelector('img') : c.querySelector('img.ph')), x0: e.clientX, y0: e.clientY, id: e.pointerId, on: false, over: null };
  });
  addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 7) return;
      drag.on = true; selCell = null; markAll(); document.body.classList.add('dragging');
      const r = drag.src.getBoundingClientRect(), w = Math.min(r.width, 200), h = w * r.height / r.width;
      drag.ghost = Object.assign(document.createElement('img'), { src: drag.src.src, className: 'drag-ghost' });
      Object.assign(drag.ghost.style, { width: w + 'px', height: h + 'px', marginLeft: -w / 2 + 'px', marginTop: -h / 2 + 'px' });
      document.body.appendChild(drag.ghost);
      if (drag.from != null) slotsEl.querySelector(`.cell[data-i="${drag.from}"]`).classList.add('lifting');
    }
    drag.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) rotate(-3deg)`;
    const over = slotAt(e.clientX, e.clientY), outT = drag.from != null && !over && overTray(e.clientX, e.clientY);
    if (over !== drag.over) { drag.over?.classList.remove('over'); over?.classList.add('over'); drag.over = over; }
    tray.classList.toggle('drop-out', outT);
  });
  const end = (e, cancel) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; if (!d.on) return;
    justDragged = true; setTimeout(() => (justDragged = false), 0);
    d.over?.classList.remove('over'); tray.classList.remove('drop-out'); document.body.classList.remove('dragging');
    slotsEl.querySelectorAll('.lifting').forEach((c) => c.classList.remove('lifting'));
    d.ghost.remove();
    if (cancel) return;
    const to = d.over ? +d.over.dataset.i : null;
    if (to != null && d.from == null) put(to, d.k);                                              // tray → slot
    else if (to != null && to !== d.from) { const a = assign[d.from]; assign[d.from] = assign[to]; assign[to] = a; dropInto(d.from); dropInto(to); }   // slot ↔ slot
    else if (to == null && d.from != null && !slotAt(e.clientX, e.clientY) && !paper.contains(document.elementFromPoint(e.clientX, e.clientY))) { assign[d.from] = null; dropInto(d.from); }   // slot → away: out
    markAll();
  };
  addEventListener('pointerup', (e) => end(e, false));
  addEventListener('pointercancel', (e) => end(e, true));
  // the click that follows a drag is not a tap
  review.addEventListener('click', (e) => { if (justDragged) { e.stopPropagation(); e.preventDefault(); } }, true);
  review.addEventListener('dragstart', (e) => e.preventDefault());   // no native image dragging
}
$('#look').onclick = async (e) => {
  const b = e.target.closest('button'); if (!b || b.dataset.v === look) return; look = b.dataset.v;
  await Promise.all(raw.map((_, i) => gradeAsync(i, look)));
  [...$('#look').children].forEach((x) => x.classList.toggle('on', x === b));
  assign.forEach((_, i) => dropInto(i, false));
  printsEl.querySelectorAll('.print').forEach((p) => { p.querySelector('img').src = urlOf(+p.dataset.k, look); });
};
$('#savePhoto').onclick = async () => {
  const blob = await pngAtDpi(compose(tpl), DPI), url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = `photobooth-${booth.theme}-${tpl.id}-${Date.now()}.png`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
};
$('#saveVideo').addEventListener('click', (e) => { if (!videoUrl) e.preventDefault(); });
// 4 or 8 photos
$('#shotCount').onclick = (e) => { const b = e.target.closest('[data-n]'); if (b) [...$('#shotCount').children].forEach((x) => x.classList.toggle('on', x === b)); };
const shotsWanted = () => +($('#shotCount .on')?.dataset.n || 4);
function showLive() {
  $('#review').hidden = true; $('.bstage').hidden = false; $('.bstage').getAnimations().forEach((a) => a.cancel());
  $('#controls').style.opacity = 1; $('#controls').style.pointerEvents = '';
  ov.count = ''; ov.pop = null; ov.rec = false;
}
$('#retake').onclick = () => showLive();
window.__tv = { renderer, scene, head, PROPS, paintBackdrop, TEMPLATES };
