// Objetos del taller hechos con geometría propia (low-poly, en el estilo de los packs CC0) y sus texturas
// dibujadas en canvas. Nada de imágenes de terceros. Cada función devuelve un THREE.Group listo para añadir.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const GOLD = 0xc9a24e;

const shadowed = (group, { cast = true, receive = true } = {}) => {
  group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = cast;
      o.receiveShadow = receive;
    }
  });
  return group;
};

export function canvasTexture(w, h, draw, { srgb = true, repeat } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(...repeat);
  }
  return tex;
}

// Generador pseudoaleatorio con semilla (las runas salen siempre iguales)
export function seeded(seed = 7) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Dibuja una runa inventada (asta y ramas, al estilo futhark) dentro de una caja w×h. */
export function drawRune(ctx, x, y, w, h, rand) {
  ctx.beginPath();
  const cx = x + w / 2;
  ctx.moveTo(cx, y);
  ctx.lineTo(cx, y + h);
  const branches = 1 + Math.floor(rand() * 3);
  for (let i = 0; i < branches; i++) {
    const at = y + h * (0.1 + rand() * 0.6);
    const dir = rand() < 0.5 ? -1 : 1;
    const len = w * (0.35 + rand() * 0.15);
    const drop = h * (rand() < 0.5 ? 0.25 : -0.25);
    ctx.moveTo(cx, at);
    ctx.lineTo(cx + dir * len, at + drop);
    if (rand() < 0.35) {
      ctx.moveTo(cx, at);
      ctx.lineTo(cx - dir * len, at + drop);
    }
  }
  ctx.stroke();
}

// ---- Mobiliario de la mesa -----------------------------------------------------------------------------

/** Pluma de escribir: el origen está en la punta, para que pueda seguir el trazo. */
export function makeQuill() {
  const group = new THREE.Group();
  group.name = 'quill';
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0xe9e0cc, roughness: 0.6 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0014, 0.34, 6), shaftMat);
  shaft.position.y = 0.17;
  const nibMat = new THREE.MeshStandardMaterial({ color: 0x1d1612, roughness: 0.4, metalness: 0.3 });
  const nib = new THREE.Mesh(new THREE.ConeGeometry(0.0022, 0.016, 6), nibMat);
  nib.rotation.x = Math.PI;
  nib.position.y = 0.008;
  const vane = new THREE.Shape();
  vane.moveTo(0, 0.07);
  vane.bezierCurveTo(0.045, 0.12, 0.05, 0.26, 0.014, 0.34);
  vane.bezierCurveTo(0.007, 0.352, 0.002, 0.352, 0, 0.34);
  vane.lineTo(0, 0.07);
  const vaneGeo = new THREE.ShapeGeometry(vane, 12);
  const vaneMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.85, side: THREE.DoubleSide });
  const right = new THREE.Mesh(vaneGeo, vaneMat);
  const left = new THREE.Mesh(vaneGeo, vaneMat);
  left.scale.x = -0.75;
  left.rotation.y = 0.25;
  right.rotation.y = -0.15;
  group.add(shaft, nib, right, left);
  group.userData.nibMat = nibMat; // brilla un poco cuando la tinta está fresca
  return shadowed(group, { receive: false });
}

/** Tintero bajo de cristal oscuro con boca de latón. */
export function makeInkwell() {
  const group = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: 0x1b2333, roughness: 0.18, metalness: 0.1 });
  const brass = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.35, metalness: 0.85 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.04, 10), glass);
  body.position.y = 0.02;
  const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.034, 0.014, 10), glass);
  shoulder.position.y = 0.047;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.01, 10), brass);
  rim.position.y = 0.058;
  group.add(body, shoulder, rim);
  return shadowed(group);
}

/** Camino de mesa de terciopelo (de -length a 0 en z) que cae por el borde delantero, con ribetes dorados. */
export function makeRunner(velvet, length, drop) {
  const group = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: velvet, roughness: 1, side: THREE.DoubleSide });
  const gold = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.4, metalness: 0.7, side: THREE.DoubleSide });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(0.5, length), cloth);
  top.rotation.x = -Math.PI / 2;
  top.position.z = -length / 2;
  const hang = new THREE.Mesh(new THREE.PlaneGeometry(0.5, drop), cloth);
  hang.position.set(0, -drop / 2, 0.004);
  group.add(top, hang);
  for (const x of [-0.215, 0.215]) {
    const trimTop = new THREE.Mesh(new THREE.PlaneGeometry(0.012, length), gold);
    trimTop.rotation.x = -Math.PI / 2;
    trimTop.position.set(x, 0.0008, -length / 2);
    const trimHang = new THREE.Mesh(new THREE.PlaneGeometry(0.012, drop), gold);
    trimHang.position.set(x, -drop / 2, 0.0048);
    group.add(trimTop, trimHang);
  }
  group.traverse((o) => o.isMesh && (o.receiveShadow = true));
  group.userData = { clothMat: cloth };
  return group;
}

/** Soporte central: peana de madera con ribete de latón y un cojín de terciopelo del color del tema. */
export function makeStand(velvet) {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a2f1d, roughness: 0.62 });
  const brass = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.32, metalness: 0.85 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.225, 0.05, 40), wood);
  base.position.y = 0.025;
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.006, 8, 48), brass);
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.05;
  const cushionMat = new THREE.MeshStandardMaterial({ color: velvet, roughness: 0.95 });
  const cushion = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.05, 0.26, 4, 0.022), cushionMat);
  cushion.position.y = 0.075;
  cushion.rotation.y = Math.PI / 4;
  group.add(base, trim, cushion);
  group.userData = { top: 0.1, cushionMat };
  return shadowed(group);
}

/** Estantería baja de dos baldas para el fondo de la mesa: abajo el inventario, arriba los proyectos. */
export function makeRack(width = 1.0, depth = 0.17) {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a3a24, roughness: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3b2516, roughness: 0.75 });
  const lowY = 0.03;
  const highY = 0.24;
  for (const y of [lowY, highY]) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(width, 0.022, depth), wood);
    plank.position.y = y;
    group.add(plank);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(width, 0.012, 0.012), dark);
    lip.position.set(0, y + 0.014, depth / 2 - 0.006);
    group.add(lip);
  }
  for (const x of [-width / 2 + 0.02, width / 2 - 0.02]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.024, highY + 0.04, depth), dark);
    side.position.set(x, (highY + 0.04) / 2, 0);
    group.add(side);
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(width, highY + 0.04, 0.012), dark);
  back.position.set(0, (highY + 0.04) / 2, -depth / 2 + 0.006);
  group.add(back);
  group.userData = { lowTop: lowY + 0.011, highTop: highY + 0.011, width, depth };
  return shadowed(group);
}

/** Cuenco de latón (torno) donde se echa el oro. */
export function makeBowl() {
  const pts = [
    [0, 0],
    [0.05, 0],
    [0.062, 0.006],
    [0.085, 0.03],
    [0.095, 0.055],
    [0.1, 0.06],
    [0.094, 0.062],
    [0.088, 0.05],
    [0.078, 0.03],
    [0.055, 0.012],
    [0, 0.01],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const brass = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.3, metalness: 0.9, side: THREE.DoubleSide });
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), brass);
  const group = new THREE.Group();
  group.add(bowl);
  group.userData = { brass };
  return shadowed(group);
}

/** Bandeja de madera con huecos para las gemas y los viales (cols × rows). */
export function makeTray(cols = 4, rows = 2, cell = 0.07) {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4428, roughness: 0.7 });
  const felt = new THREE.MeshStandardMaterial({ color: 0x241626, roughness: 1 });
  const w = cols * cell + 0.03;
  const d = rows * cell + 0.03;
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.014, d), wood);
  base.position.y = 0.007;
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.03, d - 0.03), felt);
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.0145;
  group.add(base, inner);
  for (const [x, z, sx, sz] of [
    [0, d / 2 - 0.008, w, 0.016],
    [0, -d / 2 + 0.008, w, 0.016],
    [w / 2 - 0.008, 0, 0.016, d],
    [-w / 2 + 0.008, 0, 0.016, d],
  ]) {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.03, sz), wood);
    rim.position.set(x, 0.015, z);
    group.add(rim);
  }
  // Separadores entre huecos
  for (let c = 1; c < cols; c++) {
    const sep = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.02, d - 0.02), wood);
    sep.position.set(-w / 2 + 0.015 + c * cell, 0.02, 0);
    group.add(sep);
  }
  const sepRow = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, 0.02, 0.006), wood);
  sepRow.position.set(0, 0.02, 0);
  if (rows > 1) group.add(sepRow);
  const slots = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) slots.push(new THREE.Vector3(-w / 2 + 0.015 + (c + 0.5) * cell, 0.016, -d / 2 + 0.015 + (r + 0.5) * cell));
  group.userData = { slots };
  return shadowed(group);
}

/** Reloj de arena: dos ampollas de cristal, tapas y columnas de madera, y la arena (arriba y abajo). */
export function makeHourglass() {
  const group = new THREE.Group();
  const frame = new THREE.Group(); // lo que gira
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a2f1d, roughness: 0.6 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xdfe8f5, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.28, depthWrite: false });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xe0b878, roughness: 0.9 });
  const H = 0.2;
  for (const y of [0.006, H - 0.006]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.012, 16), wood);
    cap.position.y = y;
    frame.add(cap);
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, H, 6), wood);
    post.position.set(Math.cos(a) * 0.043, H / 2, Math.sin(a) * 0.043);
    frame.add(post);
  }
  const bulbPts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const r = 0.006 + Math.sin(t * Math.PI) ** 0.8 * 0.032;
    bulbPts.push(new THREE.Vector2(r, t * (H / 2 - 0.012)));
  }
  const bulbGeo = new THREE.LatheGeometry(bulbPts, 18);
  const lower = new THREE.Mesh(bulbGeo, glass);
  lower.position.y = 0.012;
  const upper = new THREE.Mesh(bulbGeo, glass);
  upper.position.y = H / 2;
  frame.add(lower, upper);
  // Arena: un cono abajo (crece) y uno invertido arriba (mengua)
  const sandGeo = new THREE.ConeGeometry(0.03, 0.05, 16);
  const sandLow = new THREE.Mesh(sandGeo, sandMat);
  sandLow.position.y = 0.012 + 0.025;
  const sandHigh = new THREE.Mesh(sandGeo, sandMat);
  sandHigh.rotation.x = Math.PI;
  sandHigh.position.y = H / 2 + 0.03;
  frame.add(sandLow, sandHigh);
  frame.position.y = 0;
  const pivot = new THREE.Group(); // gira alrededor del centro
  pivot.position.y = H / 2;
  frame.position.y = -H / 2;
  pivot.add(frame);
  group.add(pivot);
  group.userData = { pivot, sandLow, sandHigh, height: H };
  setSand(group, 1);
  return shadowed(group);
}

/** Arena del reloj: 1 = toda abajo, 0 = toda arriba. */
export function setSand(hourglass, level) {
  const { sandLow, sandHigh } = hourglass.userData;
  const low = Math.max(0.05, level);
  const high = Math.max(0.05, 1 - level);
  sandLow.scale.set(low ** 0.5, low, low ** 0.5);
  sandLow.position.y = 0.012 + 0.025 * low;
  sandHigh.scale.set(high ** 0.5, high, high ** 0.5);
  sandHigh.visible = high > 0.06;
  sandLow.visible = low > 0.06;
}

// ---- Círculo de tiza y anillos de runas ---------------------------------------------------------------

/** Círculo de tiza alrededor del soporte, con `slots` huecos para las gemas. Devuelve también sus posiciones. */
export function makeChalkCircle(radius = 0.33, slots = 6) {
  const size = 1024;
  const rand = seeded(11);
  const tex = canvasTexture(size, size, (ctx) => {
    const c = size / 2;
    const px = (m) => (m / (radius * 1.25)) * (size / 2); // metros → píxeles
    ctx.strokeStyle = 'rgba(240, 232, 214, 0.85)';
    ctx.lineCap = 'round';
    // Trazo de tiza: varias pasadas finas un poco desplazadas
    const chalkCircle = (r, w) => {
      for (let i = 0; i < 3; i++) {
        ctx.lineWidth = w * (0.6 + rand() * 0.5);
        ctx.globalAlpha = 0.35 + rand() * 0.25;
        ctx.beginPath();
        ctx.arc(c + (rand() - 0.5) * 3, c + (rand() - 0.5) * 3, px(r), 0, Math.PI * 2);
        ctx.stroke();
      }
    };
    chalkCircle(radius, 5);
    chalkCircle(radius * 0.86, 3);
    // Runas entre los dos círculos
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2.5;
    const n = 28;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = px(radius * 0.93);
      ctx.save();
      ctx.translate(c + Math.cos(a) * r, c + Math.sin(a) * r);
      ctx.rotate(a + Math.PI / 2);
      drawRune(ctx, -7, -9, 14, 18, rand);
      ctx.restore();
    }
    // Huecos de las gemas
    ctx.globalAlpha = 0.8;
    for (let i = 0; i < slots; i++) {
      const a = slotAngle(i, slots);
      const x = c + Math.cos(a) * px(radius * 1.08);
      const y = c + Math.sin(a) * px(radius * 1.08);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, px(0.03), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.85, toneMapped: false, color: 0xbfb6a6 });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.5, radius * 2.5), mat);
  plane.rotation.x = -Math.PI / 2;
  plane.renderOrder = 1;
  const group = new THREE.Group();
  group.add(plane);
  const slotPositions = Array.from({ length: slots }, (_, i) => {
    const a = slotAngle(i, slots);
    return new THREE.Vector3(Math.cos(a) * radius * 1.08, 0, Math.sin(a) * radius * 1.08);
  });
  group.userData = { mat, slots: slotPositions, radius };
  return group;
}

// Los huecos van por detrás y a los lados del soporte (delante queda el pergamino)
function slotAngle(i, n) {
  const from = Math.PI * 0.95;
  const to = Math.PI * 2.05;
  return from + ((to - from) * i) / Math.max(1, n - 1);
}

// Tira de runas (para los anillos): 2048×128 con glifos claros sobre transparente
let runeStrip = null;
function runeStripTexture() {
  if (runeStrip) return runeStrip;
  const rand = seeded(23);
  runeStrip = canvasTexture(2048, 128, (ctx, w, h) => {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const n = 36;
    for (let i = 0; i < n; i++) drawRune(ctx, (i / n) * w + 10, 22, w / n - 20, h - 44, rand);
  });
  runeStrip.wrapS = THREE.RepeatWrapping;
  return runeStrip;
}

/**
 * Anillo de runas plano (shader propio). uProgress llena el anillo en el sentido de las agujas del reloj;
 * uGlow lo hace brillar entero (al encenderse). Sirve para canalizar y para el progreso de la estantería.
 */
export function makeRuneRing(inner = 0.24, outer = 0.3, color = '#f3d38a') {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uRunes: { value: runeStripTexture() },
      uProgress: { value: 0 },
      uGlow: { value: 0 },
      uBase: { value: 0.18 },
      uColor: { value: new THREE.Color(color) },
      uInner: { value: inner / outer },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() {
        vP = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uRunes;
      uniform float uProgress, uGlow, uBase, uInner, uTime;
      uniform vec3 uColor;
      varying vec2 vP;
      void main() {
        float r = length(vP);
        float ang = atan(vP.x, vP.y);              // 0 arriba, en el sentido de las agujas del reloj
        float u = fract(ang / 6.2831853 + 1.0);
        float rr = (r / ${outer.toFixed(4)} - uInner) / (1.0 - uInner); // 0 dentro, 1 fuera
        float rune = texture2D(uRunes, vec2(u * 2.0 + uTime * 0.01, rr)).r;
        float edge = smoothstep(0.0, 0.08, rr) * smoothstep(1.0, 0.92, rr);
        float lines = smoothstep(0.06, 0.0, abs(rr - 0.04)) + smoothstep(0.06, 0.0, abs(rr - 0.96));
        float filled = step(u, uProgress);
        float lit = max(filled, uGlow);
        float a = (rune * 0.9 + lines * 0.6) * edge * mix(uBase, 1.0, lit);
        a += lit * 0.08 * edge;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 96, 1), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 2;
  const group = new THREE.Group();
  group.add(mesh);
  group.userData = { mat };
  return group;
}

/** Halo de un hueco o zona donde se puede soltar (anillo suave aditivo). */
export function makeGlowDisc(radius = 0.05, color = '#f3d38a') {
  const tex = canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const mat = new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.6, radius * 2.6), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 3;
  return mesh;
}

// ---- Pergamino que se escribe y se quema ----------------------------------------------------------------

const SCROLL_W = 1024;
const SCROLL_H = 560;

function drawParchment(ctx, w, h) {
  const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, w * 0.62);
  g.addColorStop(0, '#f1e2c2');
  g.addColorStop(0.75, '#e2cb9c');
  g.addColorStop(1, '#b8945e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const rand = seeded(5);
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = `rgba(110,72,30,${rand() * 0.06})`;
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 3, 1 + rand() * 3);
  }
  // Bordes enrollados, un poco más oscuros
  for (const x of [0, w - 46]) {
    const e = ctx.createLinearGradient(x, 0, x + 46, 0);
    e.addColorStop(x ? 0 : 1, 'rgba(120,80,35,0)');
    e.addColorStop(x ? 1 : 0, 'rgba(120,80,35,0.45)');
    ctx.fillStyle = e;
    ctx.fillRect(x, 0, 46, h);
  }
}

/** Parte el texto en líneas que caben en `maxWidth` (con la fuente ya puesta en ctx). */
function wrapLines(ctx, text, maxWidth, maxLines) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    } else line = test;
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

/**
 * Pergamino plano que se escribe letra a letra (con la fuente del ritual) y que puede quemarse en runas.
 * API: setText(title, body), setProgress(0..1) → posición de la punta (local, en metros), setBurn(0..1).
 */
export function makeWritingScroll(width = 0.36, fontFamily = 'serif') {
  const height = (width * SCROLL_H) / SCROLL_W;
  const canvas = document.createElement('canvas');
  canvas.width = SCROLL_W;
  canvas.height = SCROLL_H;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const burn = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, side: THREE.DoubleSide, transparent: true });
  // Quemado: ruido de valor que va comiendo el papel con un borde incandescente (shader propio)
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBurn = burn;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uBurn;
        float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }`,
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        float n = vnoise(vMapUv * vec2(9.0, 5.0)) * 0.65 + vnoise(vMapUv * vec2(23.0, 13.0)) * 0.35;
        float t = uBurn * 1.25 - 0.1;
        if (n < t) discard;
        float rim = smoothstep(t + 0.09, t, n) * step(0.001, uBurn);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.55, 0.18) * 2.2, rim);
        gl_FragColor.rgb *= 1.0 - smoothstep(t + 0.2, t, n) * 0.6 * step(0.001, uBurn);`,
      );
  };
  mat.customProgramCacheKey = () => 'writing-scroll';
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  // Rodillos de los extremos
  const rollMat = new THREE.MeshStandardMaterial({ color: 0xd9c095, roughness: 0.9 });
  const group = new THREE.Group();
  group.add(mesh);
  for (const x of [-width / 2, width / 2]) {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, height * 1.02, 10), rollMat);
    roll.rotation.x = Math.PI / 2;
    roll.position.set(x, 0.009, 0);
    roll.castShadow = true;
    group.add(roll);
  }

  let title = '';
  let body = '';
  let lines = [];
  const layout = { titleSize: 46, size: 46, top: 96, lineH: 58, left: 80, maxW: SCROLL_W - 160 };
  const relayout = () => {
    ctx.font = `${layout.size}px ${fontFamily}`;
    lines = wrapLines(ctx, body, layout.maxW, 7);
  };
  const totalChars = () => lines.reduce((n, l) => n + l.length, 0);

  /** Dibuja hasta `progress` (0..1) del texto y devuelve dónde va la punta de la pluma (coordenadas locales). */
  const setProgress = (progress) => {
    drawParchment(ctx, SCROLL_W, SCROLL_H);
    ctx.fillStyle = '#3a2412';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `${layout.titleSize}px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.globalAlpha = 0.9;
    ctx.fillText(title, SCROLL_W / 2, 68);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    ctx.font = `${layout.size}px ${fontFamily}`;
    let left = Math.round(totalChars() * Math.min(1, Math.max(0, progress)));
    let pen = { x: layout.left, y: layout.top + layout.lineH };
    lines.forEach((line, i) => {
      if (left <= 0) return;
      const part = line.slice(0, left);
      const y = layout.top + layout.lineH * (i + 1);
      ctx.fillText(part, layout.left, y);
      pen = { x: layout.left + ctx.measureText(part).width, y };
      left -= line.length;
    });
    tex.needsUpdate = true;
    // Píxeles del canvas → metros en el plano (x a la derecha, z hacia la cámara)
    return new THREE.Vector3((pen.x / SCROLL_W - 0.5) * width, 0.004, (pen.y / SCROLL_H - 0.5) * height);
  };

  group.userData = {
    width,
    height,
    mat,
    setText(t, b) {
      title = t;
      body = b;
      relayout();
      return setProgress(0);
    },
    setProgress,
    setBurn(v) {
      burn.value = v;
      rollMat.transparent = v > 0;
      rollMat.opacity = 1 - Math.min(1, v * 1.6);
    },
    get charCount() {
      return totalChars();
    },
  };
  setProgress(0);
  return group;
}

// ---- Sello de lacre con el ojo ------------------------------------------------------------------------

/** Ojo del sello (el mismo motivo que la baraja), en relieve oscuro sobre el lacre. */
function drawEyeSeal(ctx, w, h) {
  const c = w / 2;
  const g = ctx.createRadialGradient(c * 0.8, c * 0.7, 4, c, c, c);
  g.addColorStop(0, '#c0394a');
  g.addColorStop(1, '#6e1424');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(c, c, c - 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 4, 10, 0.75)';
  ctx.lineWidth = w * 0.035;
  ctx.beginPath();
  ctx.arc(c, c, c * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  // Ojo: dos arcos y la pupila
  ctx.lineWidth = w * 0.04;
  ctx.beginPath();
  ctx.moveTo(c - c * 0.55, c);
  ctx.quadraticCurveTo(c, c - c * 0.55, c + c * 0.55, c);
  ctx.quadraticCurveTo(c, c + c * 0.55, c - c * 0.55, c);
  ctx.stroke();
  ctx.fillStyle = 'rgba(40, 4, 10, 0.8)';
  ctx.beginPath();
  ctx.arc(c, c, c * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 200, 200, 0.35)';
  ctx.beginPath();
  ctx.arc(c - c * 0.25, c - c * 0.3, c * 0.12, 0, Math.PI * 2);
  ctx.fill();
}

/** Sello de lacre (disco con el ojo) y su mango de latón: se arrastra al pergamino para el export. */
export function makeWaxSeal() {
  const group = new THREE.Group();
  const wax = new THREE.MeshStandardMaterial({ color: 0x8e1d2e, roughness: 0.45 });
  const face = new THREE.MeshStandardMaterial({ map: canvasTexture(256, 256, drawEyeSeal), roughness: 0.4 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.033, 0.012, 24), [wax, face, wax]);
  disc.position.y = 0.006;
  const brass = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.3, metalness: 0.85 });
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.05, 10), brass);
  neck.position.y = 0.037;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.015, 12, 10), new THREE.MeshStandardMaterial({ color: 0x3b2516, roughness: 0.5 }));
  knob.position.y = 0.07;
  group.add(disc, neck, knob);
  return shadowed(group);
}
