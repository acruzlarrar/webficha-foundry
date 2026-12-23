// Mesa del taller de encantamiento en 3D (Three.js). Como la mesa de la baraja: se renderiza a demanda, con
// píxeles por pantalla limitados a 2, se pausa con la pestaña oculta y dispose() lo libera todo.
// Iluminación: las velas son la luz principal (cálida, con sombras suaves), una ventana fría a la izquierda,
// un relleno muy bajo y un acento con el color del tema activo detrás del soporte.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const TABLE_Y = 0.81; // altura del tablero de Table_Large
const FLICKER_MS = 8000; // las velas parpadean mientras hay interacción y estos ms después; luego, quietas
const STAND = { x: 0, z: 0.08 };
// Rendimiento sin perder calidad: tope de píxeles del lienzo (más allá, el antialias ya no se nota) y de
// fotogramas: 60 mientras algo se mueve y 30 si solo parpadean las velas (su ruido es lento).
const MAX_PIXELS = 3_000_000;
const FRAME_MS_MOVING = 1000 / 60;
const FRAME_MS_FLICKER = 1000 / 30;

// Punta de la mecha de cada candelabro, medida en los modelos (coordenadas locales).
const WICKS = {
  candlestick: [[0, 0.142, 0]],
  candlestick_triple: [
    [0.025, 0.462, 0.009],
    [-0.171, 0.34, 0.002],
    [0.173, 0.339, 0.002],
  ],
  candle: [[-0.004, 0.133, 0.001]],
  candle_short: [[0, 0.253, 0]],
};

// Cómo se coloca cada objeto en el soporte: tamaño de su lado más largo y postura.
const HERO = {
  long: { size: 0.78, pose: 'lying' },
  ring: { size: 0.17, pose: 'upright-facing' },
  small: { size: 0.3, pose: 'upright' },
};

const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function cssColor(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  try {
    return new THREE.Color(v || fallback);
  } catch {
    return new THREE.Color(fallback);
  }
}

/** Ruido suave y barato para el parpadeo (suma de senos desfasados). */
const flickerNoise = (t, seed) => Math.sin(t * 7.3 + seed) * 0.5 + Math.sin(t * 13.1 + seed * 2.1) * 0.3 + Math.sin(t * 23.7 + seed * 0.7) * 0.2;

function canvasTexture(w, h, draw, { srgb = true, repeat } = {}) {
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

// Pared de piedra enlucida, oscura y cálida.
function drawWall(ctx, w, h) {
  ctx.fillStyle = '#3a2c26';
  ctx.fillRect(0, 0, w, h);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const rows = 8;
  const bh = h / rows;
  for (let r = 0; r < rows; r++) {
    const bw = w / 4;
    const off = r % 2 ? bw / 2 : 0;
    for (let x = -bw; x < w + bw; x += bw) {
      const l = 30 + rand() * 14;
      ctx.fillStyle = `hsl(18 18% ${l * 0.42}%)`;
      ctx.fillRect(x + off + 3, r * bh + 3, bw - 6, bh - 6);
    }
  }
  for (let i = 0; i < 2500; i++) {
    ctx.fillStyle = `rgba(0,0,0,${rand() * 0.12})`;
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }
}

// Ventana con parteluz: cristal frío con un poco de cielo.
function drawWindow(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#cfe0ff');
  g.addColorStop(1, '#8fb0e6');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#2a1d16';
  ctx.lineWidth = w * 0.06;
  ctx.strokeRect(0, 0, w, h);
  ctx.lineWidth = w * 0.04;
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.moveTo(0, h * 0.45);
  ctx.lineTo(w, h * 0.45);
  ctx.stroke();
  // Emplomado en rombos, muy suave
  ctx.strokeStyle = 'rgba(42,29,22,0.35)';
  ctx.lineWidth = 2;
  for (let i = -h; i < w + h; i += w / 5) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + h, h);
    ctx.moveTo(i + h, 0);
    ctx.lineTo(i, h);
    ctx.stroke();
  }
}

// Halo de la llama (sprite aditivo).
function drawGlow(ctx, w, h) {
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(255,214,150,0.9)');
  g.addColorStop(0.25, 'rgba(255,170,80,0.35)');
  g.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/** Pluma de escribir hecha con geometría propia: el origen está en la punta, para que pueda seguir el trazo. */
function makeQuill() {
  const group = new THREE.Group();
  group.name = 'quill';
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0xe9e0cc, roughness: 0.6 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0014, 0.34, 6), shaftMat);
  shaft.position.y = 0.17;
  const nib = new THREE.Mesh(new THREE.ConeGeometry(0.0022, 0.016, 6), new THREE.MeshStandardMaterial({ color: 0x1d1612, roughness: 0.4, metalness: 0.3 }));
  nib.rotation.x = Math.PI;
  nib.position.y = 0.008;
  // Barbas: una forma curva y fina a cada lado del cañón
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
  group.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return group;
}

/** Tintero bajo de cristal oscuro con boca de latón (geometría propia, low-poly). */
function makeInkwell() {
  const group = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: 0x1b2333, roughness: 0.18, metalness: 0.1 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a24e, roughness: 0.35, metalness: 0.85 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.04, 10), glass);
  body.position.y = 0.02;
  const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.034, 0.014, 10), glass);
  shoulder.position.y = 0.047;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.01, 10), brass);
  rim.position.y = 0.058;
  group.add(body, shoulder, rim);
  group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return group;
}

/** Camino de mesa de terciopelo bajo el soporte, del color del tema, con dos ribetes dorados. */
function makeRunner(velvet, length, drop) {
  // Tira de terciopelo sobre el tablero (de -length a 0 en z) que cae por el borde delantero (drop)
  const group = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: velvet, roughness: 1, side: THREE.DoubleSide });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a24e, roughness: 0.4, metalness: 0.7, side: THREE.DoubleSide });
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
function makeStand(velvet) {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a2f1d, roughness: 0.62 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a24e, roughness: 0.32, metalness: 0.85 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.225, 0.05, 40), wood);
  base.position.y = 0.025;
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.006, 8, 48), brass);
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.05;
  const cushionMat = new THREE.MeshStandardMaterial({ color: velvet, roughness: 0.95, sheen: 1 });
  const cushion = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.05, 0.26, 4, 0.022), cushionMat);
  cushion.position.y = 0.075;
  cushion.rotation.y = Math.PI / 4;
  group.add(base, trim, cushion);
  group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  group.userData = { top: 0.1, cushionMat };
  return group;
}

export class WorkshopScene {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{ templates: Map<string, THREE.Object3D>, reducedMotion?: boolean, onFail?: () => void }} opts
   */
  constructor(canvas, { templates, reducedMotion = false, onFail = () => {} } = {}) {
    this.canvas = canvas;
    this.templates = templates;
    this.reducedMotion = reducedMotion;
    this.onFail = onFail;
    this.disposed = false;
    this.raf = 0;
    this.tweens = [];
    this.flames = [];
    this.flickerUntil = 0;
    this.pointer = new THREE.Vector2(0, 0);
    this.look = new THREE.Vector2(0, 0);
    this.owned = []; // geometrías, materiales y texturas propias, para liberarlas

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // La escena es casi estática: las sombras se recalculan solo cuando algo se mueve (ver tick), no en cada
    // fotograma. Es lo que más ahorra: la vela con sombra son 6 pasadas extra y la ventana, otra.
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    this.renderer = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x120c0a);
    scene.fog = new THREE.Fog(0x120c0a, 4.2, 8);
    this.scene = scene;

    // Reflejos suaves para el metal (espada, latón) sin que la habitación se ilumine.
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    scene.environment = this.envTexture;
    scene.environmentIntensity = 0.18;

    this.camera = new THREE.PerspectiveCamera(34, 1, 0.05, 30);
    this.cameraBase = new THREE.Vector3(0, 2.25, 2.0);
    this.cameraTarget = new THREE.Vector3(0, TABLE_Y + 0.02, -0.05);

    this.buildRoom();
    this.buildLights();
    this.buildTable();

    this.onVisibility = () => {
      if (document.hidden) this.stop();
      else this.requestRender();
    };
    document.addEventListener('visibilitychange', this.onVisibility);
    this.onPointerMove = (e) => {
      const r = canvas.getBoundingClientRect();
      this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
      this.wake();
    };
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerdown', this.onPointerMove);
    this.onContextLost = (e) => {
      e.preventDefault();
      this.onFail();
    };
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas.parentElement ?? canvas);
    this.resize();
    this.wake();
  }

  own(...things) {
    this.owned.push(...things);
    return things[0];
  }

  clone(id) {
    const t = this.templates.get(id);
    if (!t) return null;
    const obj = t.clone(true);
    obj.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return obj;
  }

  place(id, x, z, { rotY = 0, y = TABLE_Y, scale = 1 } = {}) {
    const obj = this.clone(id);
    if (!obj) return null;
    obj.position.set(x, y, z);
    obj.rotation.y = rotY;
    obj.scale.setScalar(scale);
    this.scene.add(obj);
    return obj;
  }

  buildRoom() {
    const wallTex = this.own(canvasTexture(512, 512, drawWall, { repeat: [3, 2] }));
    const wallMat = this.own(new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 }));
    const wall = new THREE.Mesh(this.own(new THREE.PlaneGeometry(8, 4.5)), wallMat);
    wall.position.set(0, 2.1, -1.35);
    wall.receiveShadow = true;
    this.scene.add(wall);

    const floorMat = this.own(new THREE.MeshStandardMaterial({ color: 0x24170f, roughness: 0.9 }));
    const floor = new THREE.Mesh(this.own(new THREE.PlaneGeometry(10, 8)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Ventana fría en la pared, a la izquierda
    const winTex = this.own(canvasTexture(256, 320, drawWindow));
    this.windowMat = this.own(new THREE.MeshBasicMaterial({ map: winTex, toneMapped: false, color: 0xb8c8e8 }));
    const win = new THREE.Mesh(this.own(new THREE.PlaneGeometry(0.8, 1.0)), this.windowMat);
    win.position.set(-1.05, 1.78, -1.34);
    this.scene.add(win);
    const spill = new THREE.PointLight(0x9fbcff, 0.9, 1.6, 2);
    spill.position.set(-1.05, 1.78, -1.15);
    this.scene.add(spill);

    // Estantería al fondo, para dar profundidad (en la fase 1 tendrá los proyectos)
    this.place('bookcase', 1.7, -1.12, { y: 0, rotY: -0.12 });
    this.place('shelf', -0.25, -1.3, { y: 1.55 });
    this.place('potion_alt', -0.55, -1.2, { y: 1.55 });
    this.place('small_bottles', -0.2, -1.2, { y: 1.55 });
    this.place('book_stack', 0.12, -1.2, { y: 1.55, rotY: 0.3 });
  }

  buildLights() {
    this.scene.add(new THREE.HemisphereLight(0x7f90b8, 0x140c08, 0.12));

    // Ventana: luz de día fría, de lado y desde atrás, con sombra suave
    const win = new THREE.DirectionalLight(0x9fbcff, 1.25);
    win.position.set(-2.2, 2.6, -1.6);
    win.target.position.set(0.2, TABLE_Y, 0.1);
    win.castShadow = true;
    win.shadow.mapSize.set(1024, 1024);
    win.shadow.camera.left = -2;
    win.shadow.camera.right = 2;
    win.shadow.camera.top = 2;
    win.shadow.camera.bottom = -2;
    win.shadow.bias = -0.0008;
    win.shadow.radius = 4;
    this.scene.add(win, win.target);
    this.windowLight = win;

    // Acento del tema, detrás del soporte: perfila el objeto con el color del tema
    this.accent = new THREE.PointLight(cssColor('--accent', '#8b6fb8'), 2.2, 1.4, 2);
    this.accent.position.set(STAND.x, TABLE_Y + 0.45, STAND.z - 0.45);
    this.scene.add(this.accent);
  }

  /** Una vela encendida: luz puntual cálida, la llama y su halo. */
  addFlame(holder, wick, { light = true, shadow = false, power = 1 } = {}) {
    const pos = new THREE.Vector3(...wick);
    holder.localToWorld(pos);
    const flameMat = this.flameMat ?? (this.flameMat = this.own(new THREE.MeshBasicMaterial({ color: 0xffd08a, toneMapped: false, transparent: true, opacity: 0.95 })));
    const flameGeo = this.flameGeo ?? (this.flameGeo = this.own(new THREE.SphereGeometry(0.009, 10, 8)));
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.scale.set(1, 2.4, 1);
    flame.position.copy(pos).add(new THREE.Vector3(0, 0.022, 0));
    const glowMat = this.glowMat ?? (this.glowMat = this.own(new THREE.SpriteMaterial({ map: this.own(canvasTexture(64, 64, drawGlow)), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
    const glow = new THREE.Sprite(glowMat);
    glow.scale.setScalar(0.16);
    glow.position.copy(flame.position);
    this.scene.add(flame, glow);
    let lamp = null;
    if (light) {
      lamp = new THREE.PointLight(0xffa04f, 1.45 * power, 2.4, 2);
      lamp.position.copy(flame.position).add(new THREE.Vector3(0, 0.05, 0));
      if (shadow) {
        lamp.castShadow = true;
        lamp.shadow.mapSize.set(512, 512);
        lamp.shadow.bias = -0.004;
        lamp.shadow.radius = 6;
        lamp.shadow.camera.near = 0.05;
      }
      this.scene.add(lamp);
    }
    this.flames.push({ flame, glow, lamp, base: lamp?.intensity ?? 0, seed: Math.random() * 100 });
  }

  buildTable() {
    const table = this.place('table', 0, 0, { y: 0 });
    const box = new THREE.Box3().setFromObject(table);
    this.tableFront = box.max.z;

    // Izquierda: el libro de fórmulas, cerrado, y libros apilados detrás
    this.book = this.place('book', -0.78, 0.12, { rotY: 0.35, scale: 1.35 });
    this.book.position.y += 0.03 * 1.35;
    this.place('book_stack', -1.05, -0.28, { rotY: -0.4 });
    this.place('scroll_alt', -0.5, -0.32, { rotY: 1.2 });

    // Derecha: tintero con la pluma, pergaminos y un frasco
    this.inkwell = makeInkwell();
    this.inkwell.position.set(0.68, TABLE_Y, 0.04);
    this.scene.add(this.inkwell);
    this.quill = makeQuill();
    this.quill.position.set(0.68, TABLE_Y + 0.03, 0.04);
    this.quill.rotation.set(-0.12, 0.5, -0.42);
    this.scene.add(this.quill);
    this.place('scroll', 0.92, 0.26, { rotY: -0.5 });
    this.place('scroll', 0.98, 0.18, { rotY: -0.35 });
    this.place('potion', 1.12, -0.18);

    // Velas: un candelabro triple al fondo a la izquierda (luz principal, con sombras) y dos sueltas
    const triple = this.place('candlestick_triple', -0.55, -0.22, { rotY: 0.15 });
    triple.updateMatrixWorld(true);
    WICKS.candlestick_triple.forEach((w, i) => this.addFlame(triple, w, { light: i === 0, shadow: i === 0, power: 1.6 }));
    const single = this.place('candlestick', 0.95, -0.1, { rotY: -0.6 });
    single.updateMatrixWorld(true);
    this.addFlame(single, WICKS.candlestick[0], { light: true, power: 0.9 });
    const stub = this.place('candle', 0.32, -0.3);
    stub.updateMatrixWorld(true);
    this.addFlame(stub, WICKS.candle[0], { light: true, power: 0.5 });

    // Camino de mesa del color del tema, bajo el soporte
    const front = (this.tableFront ?? 0.55) + 0.003;
    this.runner = makeRunner(cssColor('--velvet', '#613f75').multiplyScalar(0.5), front + 0.45, 0.16);
    this.runner.position.set(STAND.x, TABLE_Y + 0.006, front);
    this.scene.add(this.runner);
    for (const thing of [this.inkwell, this.runner]) thing.traverse((o) => o.isMesh && this.own(o.geometry, o.material));

    // Soporte central
    this.stand = makeStand(cssColor('--velvet', '#613f75'));
    this.stand.position.set(STAND.x, TABLE_Y, STAND.z);
    this.scene.add(this.stand);
    this.stand.traverse((o) => {
      if (o.isMesh) this.own(o.geometry, o.material);
    });
    this.quill.traverse((o) => {
      if (o.isMesh) this.own(o.geometry, o.material);
    });
  }

  /** Prepara un modelo para el soporte: lo escala, lo centra y lo pone en su postura. */
  heroFor(id, kind = 'small') {
    const raw = this.clone(id);
    if (!raw) return null;
    const spec = HERO[kind] ?? HERO.small;
    const pivot = new THREE.Group();
    const inner = new THREE.Group();
    inner.add(raw);
    pivot.add(inner);
    const box = new THREE.Box3().setFromObject(raw);
    const size = box.getSize(new THREE.Vector3());
    const longest = Math.max(size.x, size.y, size.z);
    raw.scale.setScalar(spec.size / longest);
    box.setFromObject(raw);
    const center = box.getCenter(new THREE.Vector3());
    raw.position.sub(center);
    if (spec.pose === 'lying') {
      inner.rotation.set(-Math.PI / 2, 0, 0);
      pivot.rotation.y = 0.62;
    } else if (spec.pose === 'upright-facing') {
      inner.rotation.set(-0.25, 0.35, 0);
    }
    // Apoyado sobre el cojín (los anillos, algo levantados como en un expositor)
    pivot.updateMatrixWorld(true);
    const after = new THREE.Box3().setFromObject(pivot);
    pivot.userData.lift = -after.min.y + (spec.pose === 'upright-facing' ? 0.01 : 0.004);
    return pivot;
  }

  /** Cambia el objeto del soporte con una pequeña transición (baja el anterior y sube el nuevo). */
  showItem(id, kind) {
    const next = this.heroFor(id, kind);
    if (!next) return;
    const prev = this.item;
    const top = TABLE_Y + this.stand.userData.top;
    next.position.set(STAND.x, top + next.userData.lift + 0.12, STAND.z);
    next.scale.setScalar(0.001);
    this.scene.add(next);
    this.item = next;
    const dur = this.reducedMotion ? 1 : 420;
    if (prev) {
      const from = prev.position.y;
      this.tween(dur * 0.6, (t) => {
        prev.scale.setScalar(1 - easeInOut(t));
        prev.position.y = from - 0.05 * t;
      }, () => this.scene.remove(prev));
    }
    this.tween(dur, (t) => {
      const e = easeOut(t);
      next.scale.setScalar(Math.max(0.001, e));
      next.position.y = top + next.userData.lift + 0.12 * (1 - e);
    });
    this.wake();
  }

  tween(ms, step, done) {
    this.tweens.push({ start: performance.now(), ms, step, done });
    this.requestRender();
  }

  /** Despierta el bucle: las velas parpadean mientras hay interacción y unos segundos después. */
  wake() {
    if (!this.reducedMotion) this.flickerUntil = performance.now() + FLICKER_MS;
    this.requestRender();
  }

  /** Recoge el color del tema activo (acento y terciopelo) cuando cambia. */
  syncTheme() {
    this.accent.color.copy(cssColor('--accent', '#8b6fb8'));
    this.stand.userData.cushionMat.color.copy(cssColor('--velvet', '#613f75'));
    this.runner.userData.clothMat.color.copy(cssColor('--velvet', '#613f75')).multiplyScalar(0.5);
    this.requestRender();
  }

  resize() {
    const el = this.canvas.parentElement ?? this.canvas;
    const w = el.clientWidth || 1;
    const h = el.clientHeight || 1;
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (w * h))));
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // En pantallas estrechas, la cámara se acerca al soporte y abre un poco el ángulo
    // En vertical, se abre el ángulo para mantener la anchura de la mesa (sin pasar de 56° para no deformar)
    // y la cámara sube un poco para ver el soporte desde arriba.
    const aspect = w / h;
    const narrow = aspect < 0.9;
    const hfov = 44;
    this.camera.fov = narrow ? Math.min(56, (2 * Math.atan(Math.tan(((hfov / 2) * Math.PI) / 180) / aspect) * 180) / Math.PI) : 34;
    this.cameraBase.set(0, narrow ? 2.45 : 2.25, narrow ? 1.95 : 2.0);
    this.camera.updateProjectionMatrix();
    this.requestRender();
  }

  requestRender() {
    if (this.disposed || document.hidden) return;
    if (!this.raf) this.raf = requestAnimationFrame((t) => this.tick(t));
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  tick(now) {
    this.raf = 0;
    if (this.disposed) return;
    // Tope de fotogramas: en pantallas de 120-240 Hz no hace falta dibujar tantas veces
    const frameMs = this.tweens.length || this.moving ? FRAME_MS_MOVING : FRAME_MS_FLICKER;
    if (this.lastFrame && now - this.lastFrame < frameMs - 2) {
      this.raf = requestAnimationFrame((t) => this.tick(t));
      return;
    }
    this.lastFrame = now;
    let busy = false;
    // Algo se mueve en la mesa: hay que rehacer las sombras en este fotograma
    if (this.tweens.length) this.renderer.shadowMap.needsUpdate = true;

    // Tweens
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i];
      const t = Math.min(1, (now - tw.start) / tw.ms);
      tw.step(t);
      if (t >= 1) {
        this.tweens.splice(i, 1);
        tw.done?.();
      }
    }
    busy ||= this.tweens.length > 0;

    // Paralaje leve con el ratón (como en la baraja)
    const k = this.reducedMotion ? 1 : 0.08;
    this.look.x = lerp(this.look.x, this.pointer.x, k);
    this.look.y = lerp(this.look.y, this.pointer.y, k);
    this.moving = Math.abs(this.look.x - this.pointer.x) + Math.abs(this.look.y - this.pointer.y) > 0.002;
    busy ||= this.moving;
    this.camera.position.set(this.cameraBase.x + this.look.x * 0.12, this.cameraBase.y - this.look.y * 0.06, this.cameraBase.z);
    this.camera.lookAt(this.cameraTarget);

    // Velas
    const flickering = now < this.flickerUntil;
    const t = now / 1000;
    for (const f of this.flames) {
      const n = flickering ? flickerNoise(t, f.seed) : 0;
      if (f.lamp) f.lamp.intensity = f.base * (1 + n * 0.14);
      f.flame.scale.set(1 - n * 0.06, 2.4 + n * 0.35, 1 - n * 0.06);
      f.glow.scale.setScalar(0.16 + n * 0.012);
    }
    busy ||= flickering;

    this.renderer.render(this.scene, this.camera);
    this.frames = (this.frames ?? 0) + 1;
    this.frameTimes = (this.frameTimes ?? []).filter((t0) => now - t0 < 1000);
    this.frameTimes.push(now);
    this.canvas.dataset.frames = String(this.frames);
    if (busy) this.requestRender();
  }

  /** Para el contador ?fps: fotogramas del último segundo, llamadas de dibujo y píxeles por punto. */
  stats() {
    const now = performance.now();
    return {
      fps: (this.frameTimes ?? []).filter((t0) => now - t0 < 1000).length,
      calls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      dpr: Math.round(this.renderer.getPixelRatio() * 100) / 100,
    };
  }

  dispose() {
    this.disposed = true;
    this.stop();
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerMove);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.resizeObserver.disconnect();
    for (const thing of this.owned) thing?.dispose?.();
    this.envTexture.dispose();
    this.scene.traverse((o) => {
      if (o.isLight && o.shadow?.map) o.shadow.map.dispose();
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
  }
}
