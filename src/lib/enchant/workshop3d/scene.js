// Mesa del taller de encantamiento en 3D (Three.js). Se renderiza a demanda (nada en reposo), con sombras que se
// recalculan solo cuando algo se mueve, tope de fotogramas y de píxeles; se pausa con la pestaña oculta y
// dispose() lo libera todo.
//
// La escena no sabe las reglas: sigue el estado del ritual (setRitual) y, cuando el usuario hace un gesto,
// envía el evento con onEvent(evento) → { ok, reason }. Si no vale, el objeto vuelve a su sitio.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { STATES, inscriptionText, readyToClose } from '../ritual.js';
import { modelFor, gemColor } from './models.js';
import { Particles } from './fx.js';
import { Interaction } from './interaction.js';
import {
  canvasTexture,
  makeQuill,
  makeInkwell,
  makeRunner,
  makeStand,
  makeRack,
  makeBowl,
  makeTray,
  makeHourglass,
  setSand,
  makeWaxSeal,
  makeChalkCircle,
  makeRuneRing,
  makeGlowDisc,
  makeWritingScroll,
} from './props.js';

const TABLE_Y = 0.81; // altura del tablero de Table_Large
const FLICKER_MS = 8000; // las velas parpadean mientras hay interacción y estos ms después; luego, quietas
// Rendimiento sin perder calidad: tope de píxeles del lienzo (más allá, el antialias ya no se nota) y de
// fotogramas: 60 mientras algo se mueve y 30 si solo parpadean las velas (su ruido es lento).
const MAX_PIXELS = 3_000_000;
const FRAME_MS_MOVING = 1000 / 60;
const FRAME_MS_FLICKER = 1000 / 30;
const WRITE_CHARS_PER_S = 24;

// Dónde va cada cosa sobre el tablero (x, z), en metros. El soporte en el centro y el círculo a su alrededor.
const AT = {
  stand: [0, 0.02],
  scroll: [0, 0.44],
  rack: [0.06, -0.4],
  book: [-1.02, 0.1],
  hourglass: [-0.52, -0.14],
  bowl: [-0.5, 0.2],
  coins: [-0.78, 0.36],
  tray: [0.56, 0.31],
  inkwell: [0.64, -0.04],
  quillRest: [0.86, 0.06],
};
const CIRCLE_R = 0.3;
const CIRCLE_SLOTS = 6;
const SHELF_SLOTS = 6;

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

// Cómo se coloca cada objeto en el soporte (tamaño del lado más largo y postura) y en la estantería.
const HERO = {
  long: { size: 0.62, pose: 'lying' },
  ring: { size: 0.17, pose: 'upright-facing' },
  small: { size: 0.28, pose: 'upright' },
};
const SHELF_SIZE = { long: 0.17, ring: 0.075, small: 0.12 };

const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOutBack = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const onTable = ([x, z], y = 0) => v3(x, TABLE_Y + y, z);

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

// Pared de piedra enlucida, oscura y cálida.
function drawWall(ctx, w, h) {
  ctx.fillStyle = '#3a2c26';
  ctx.fillRect(0, 0, w, h);
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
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

const START = [STATES.PLACED, STATES.DRY, STATES.WET, STATES.COMPONENTS, STATES.CHANNEL];
const CLOSE = [STATES.CLOSING, STATES.FINISHED];

// Runa de cierre: 4 nodos sobre el círculo de tiza (una Z), relativos al soporte. Se trazan en orden.
const RUNE = [
  [-0.24, -0.15],
  [0.24, -0.15],
  [-0.24, 0.18],
  [0.24, 0.18],
];
const TRACE_TOL = 0.09; // metros: tolerancia generosa alrededor de cada nodo

// Móvil en vertical: no cabe la mesa entera, así que la cámara va a la parte de la mesa donde está el paso.
const FOCUS_STATE = {
  [STATES.IDLE]: 0,
  [STATES.PLACED]: -0.3,
  [STATES.DRY]: 0.6,
  [STATES.WET]: 0,
  [STATES.COMPONENTS]: 0.3,
  [STATES.CHANNEL]: 0,
  [STATES.TIMESKIP]: -0.35,
  [STATES.CLOSING]: 0,
  [STATES.FINISHED]: 0,
};
// En los componentes, la cámara sigue el orden natural: bandeja de gemas → oro → soporte (pergamino)
const focusForRitual = (r) =>
  r.state === STATES.COMPONENTS ? (r.paid ? 0 : r.draft.minorProperties?.length ? -0.38 : 0.3) : FOCUS_STATE[r.state] ?? 0;
const focusForDrag = (id) => (id === 'quill' ? 0.62 : id === 'coins' ? -0.5 : 0);

export class WorkshopScene {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{ templates: Map<string, THREE.Object3D>, reducedMotion?: boolean, fontFamily?: string,
   *           onFail?: () => void, onEvent?: (e: object) => { ok: boolean, reason?: string },
   *           onHover?: (info: object|null) => void, onBook?: () => void, touch?: boolean }} opts
   */
  constructor(canvas, { templates, reducedMotion = false, fontFamily = 'serif', onFail = () => {}, onEvent = () => ({ ok: false }), onHover = () => {}, onBook = () => {}, onExport = () => {}, sound = null, quick = false } = {}) {
    this.canvas = canvas;
    this.templates = templates;
    this.reducedMotion = reducedMotion;
    this.fontFamily = fontFamily;
    this.onFail = onFail;
    this.onEvent = onEvent;
    this.onHoverInfo = onHover;
    this.onBook = onBook;
    this.onExport = onExport;
    this.sound = sound; // WorkshopSound o null
    this.quick = quick; // "Quick enchant": solo botones y animaciones cortas
    this.tempo = quick ? 0.45 : 1;
    this.closedIds = [];
    this.viewX = 0; // desplazamiento lateral de la cámara (móvil)
    this.panX = 0; // lo que el usuario ha deslizado la mesa
    this.narrow = false;
    this.candleBurn = 0;
    this.jiggleUntil = 0;
    this.disposed = false;
    this.raf = 0;
    this.tweens = [];
    this.flames = [];
    this.flickerUntil = 0;
    this.pointer = new THREE.Vector2(0, 0);
    this.look = new THREE.Vector2(0, 0);
    this.owned = new Set(); // geometrías, materiales y texturas propias, para liberarlas
    this.ritual = { state: STATES.IDLE, draft: { minorProperties: [] }, paid: false };
    this.data = { shelfItems: [], projects: [], minorProps: [] };
    this.shelfLow = new Map(); // id de objeto → { object, kind }
    this.shelfHigh = new Map(); // id de proyecto → { object, ring }
    this.gems = new Map(); // id de propiedad → { object, home }
    this.gemSlots = new Map(); // id de propiedad → hueco del círculo
    this.highlights = new Map();
    this.shake = 0; // golpe al encajar un objeto en el soporte (segundos que quedan)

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

    this.fx = new Particles(scene, { enabled: !reducedMotion });
    this.interaction = new Interaction({
      canvas,
      camera: this.camera,
      planeY: TABLE_Y,
      onChange: () => this.wake(),
      onDrop: (dragId, zoneId) => this.handleDrop(dragId, zoneId),
      onHover: (info) => this.handleHover(info),
      onRelease: (dragId, accepted) => this.handleRelease(dragId, accepted),
    });

    this.buildRoom();
    this.buildLights();
    this.buildTable();
    this.buildRitual();
    this.buildClosing();
    this.interaction.background = (e, p) => this.backgroundGesture(e, p);
    this.interaction.enabled = !quick;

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

  // ---- Utilidades ----------------------------------------------------------------------------------------

  own(thing) {
    if (thing) this.owned.add(thing);
    return thing;
  }

  /** Registra para liberar todo lo propio de un objeto (geometrías, materiales y sus texturas). */
  ownTree(object) {
    object.traverse((o) => {
      if (o.geometry) this.own(o.geometry);
      for (const m of [o.material].flat().filter(Boolean)) {
        this.own(m);
        for (const key of ['map', 'emissiveMap', 'normalMap', 'roughnessMap']) if (m[key]?.isCanvasTexture) this.own(m[key]);
      }
    });
    return object;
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

  /** Copia los materiales de un objeto (para poder iluminarlo o teñirlo sin tocar los demás iguales). */
  uniqueMaterials(object) {
    object.traverse((o) => {
      if (!o.isMesh) return;
      o.material = Array.isArray(o.material) ? o.material.map((m) => this.own(m.clone())) : this.own(o.material.clone());
    });
    return object;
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

  /** Un modelo centrado y escalado para que su lado más largo mida `size`, con su base en y = 0. */
  sized(id, size, pose = 'upright') {
    const raw = this.clone(id);
    if (!raw) return null;
    this.uniqueMaterials(raw);
    const pivot = new THREE.Group();
    const inner = new THREE.Group();
    inner.add(raw);
    pivot.add(inner);
    const box = new THREE.Box3().setFromObject(raw);
    const longest = Math.max(...box.getSize(new THREE.Vector3()).toArray());
    raw.scale.setScalar(size / longest);
    box.setFromObject(raw);
    raw.position.sub(box.getCenter(new THREE.Vector3()));
    if (pose === 'lying') inner.rotation.set(-Math.PI / 2, 0, 0);
    else if (pose === 'upright-facing') inner.rotation.set(-0.25, 0.35, 0);
    pivot.updateMatrixWorld(true);
    const after = new THREE.Box3().setFromObject(pivot);
    inner.position.y = -after.min.y;
    pivot.userData.height = after.max.y - after.min.y;
    return pivot;
  }

  /** Volumen invisible y más grueso para coger objetos finos o pequeños (la pluma, las gemas). */
  addGrip(object, geometry, position = v3(0, 0, 0), rotation = null) {
    this.gripMat ??= this.own(new THREE.MeshBasicMaterial({ visible: false }));
    const grip = new THREE.Mesh(this.own(geometry), this.gripMat);
    grip.position.copy(position);
    if (rotation) grip.rotation.copy(rotation);
    grip.castShadow = false;
    object.add(grip);
    return grip;
  }

  /** Brillo cálido al pasar por encima (en los materiales propios del objeto). */
  setHighlight(object, amount) {
    if (!object) return;
    const prev = this.highlights.get(object) ?? 0;
    if (Math.abs(prev - amount) < 0.001) return;
    this.highlights.set(object, amount);
    object.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of [o.material].flat()) {
        if (!m.emissive) continue;
        m.userData.baseEmissive ??= m.emissive.clone();
        m.emissive.copy(m.userData.baseEmissive).lerp(new THREE.Color(0xffc870), amount * 0.35);
      }
    });
  }

  emit(event) {
    const res = this.onEvent(event) ?? { ok: false };
    return res;
  }

  // ---- Habitación, luces y mesa ---------------------------------------------------------------------------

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

    // Estantería grande al fondo, para dar profundidad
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
    this.accent.position.set(AT.stand[0], TABLE_Y + 0.45, AT.stand[1] - 0.45);
    this.scene.add(this.accent);

    // Luz mágica del ritual (apagada hasta que se canaliza)
    this.magic = new THREE.PointLight(0xffd88a, 0, 1.2, 2);
    this.magic.position.set(AT.stand[0], TABLE_Y + 0.35, AT.stand[1]);
    this.scene.add(this.magic);
  }

  /** Una vela encendida: luz puntual cálida, la llama y su halo. */
  addFlame(holder, wick, { light = true, shadow = false, power = 1 } = {}) {
    const pos = new THREE.Vector3(...wick);
    holder.localToWorld(pos);
    this.flameMat ??= this.own(new THREE.MeshBasicMaterial({ color: 0xffd08a, toneMapped: false, transparent: true, opacity: 0.95 }));
    this.flameGeo ??= this.own(new THREE.SphereGeometry(0.009, 10, 8));
    const flame = new THREE.Mesh(this.flameGeo, this.flameMat);
    flame.scale.set(1, 2.4, 1);
    flame.position.copy(pos).add(new THREE.Vector3(0, 0.022, 0));
    this.glowMat ??= this.own(new THREE.SpriteMaterial({ map: this.own(canvasTexture(64, 64, drawGlow)), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    const glow = new THREE.Sprite(this.glowMat);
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
    this.tableBox = box;

    // Fondo: libros apilados y un pergamino suelto
    this.place('book_stack', -1.2, -0.36, { rotY: -0.4 });
    this.place('scroll_alt', -1.18, 0.38, { rotY: 1.2 });
    this.place('scroll', 1.12, 0.32, { rotY: -0.5 });
    this.place('scroll', 1.18, 0.24, { rotY: -0.35 });
    this.place('potion', 1.25, -0.38);

    // Velas: candelabro triple a la izquierda (luz principal, con sombras), uno sencillo y una vela suelta
    const triple = this.place('candlestick_triple', -0.8, -0.32, { rotY: 0.15 });
    triple.updateMatrixWorld(true);
    WICKS.candlestick_triple.forEach((w, i) => this.addFlame(triple, w, { light: i === 0, shadow: i === 0, power: 1.6 }));
    const single = this.place('candlestick', 0.98, -0.24, { rotY: -0.6 });
    single.updateMatrixWorld(true);
    this.addFlame(single, WICKS.candlestick[0], { light: true, power: 0.9 });
    this.stubCandle = this.place('candle', 1.16, 0.02);
    this.stubCandle.updateMatrixWorld(true);
    this.addFlame(this.stubCandle, WICKS.candle[0], { light: true, power: 0.5 });
    // La vela suelta se consume con los saltos de tiempo
    this.stubFlame = this.flames[this.flames.length - 1];
    this.stubFlame.baseY = this.stubFlame.flame.position.y;
    this.stubHeight = this.stubFlame.baseY - this.stubCandle.position.y;

    // Camino de mesa del color del tema, bajo el soporte
    const front = (this.tableFront ?? 0.55) + 0.003;
    this.runner = this.ownTree(makeRunner(cssColor('--velvet', '#613f75').multiplyScalar(0.5), front + 0.45, 0.16));
    this.runner.position.set(AT.stand[0], TABLE_Y + 0.006, front);
    this.scene.add(this.runner);

    // Soporte central
    this.stand = this.ownTree(makeStand(cssColor('--velvet', '#613f75')));
    this.stand.position.copy(onTable(AT.stand));
    this.scene.add(this.stand);

    // Estantería del fondo: abajo el inventario, arriba los proyectos
    this.rack = this.ownTree(makeRack(1.02, 0.17));
    this.rack.position.copy(onTable(AT.rack));
    this.scene.add(this.rack);

    // Libro de fórmulas, abierto sobre la mesa (clic → páginas)
    this.book = this.sized('book_open', 0.34, 'upright') ?? this.sized('book', 0.3, 'upright');
    this.book.position.copy(onTable(AT.book));
    this.book.rotation.y = 0.35;
    this.scene.add(this.book);

    // Tintero y pluma
    this.inkwell = this.ownTree(makeInkwell());
    this.inkwell.position.copy(onTable(AT.inkwell));
    this.scene.add(this.inkwell);
    this.quill = this.ownTree(makeQuill());
    this.addGrip(this.quill, new THREE.CylinderGeometry(0.022, 0.022, 0.34, 8), v3(0, 0.17, 0));
    this.scene.add(this.quill);
    this.quillPose('inkwell', true);

    // Reloj de arena
    this.hourglass = this.ownTree(makeHourglass());
    this.hourglass.position.copy(onTable(AT.hourglass));
    this.scene.add(this.hourglass);
  }

  buildRitual() {
    const accent = cssColor('--accent', '#8b6fb8');

    // Círculo de tiza con los huecos de las gemas
    this.circle = makeChalkCircle(CIRCLE_R, CIRCLE_SLOTS);
    this.ownTree(this.circle);
    this.circle.position.copy(onTable(AT.stand, 0.0075));
    this.scene.add(this.circle);
    this.slotWorld = this.circle.userData.slots.map((p) => p.clone().add(this.circle.position));
    this.slotWorld.forEach((p, i) => {
      const glow = this.ownTree(makeGlowDisc(0.035, '#f3d38a'));
      glow.position.copy(p).setY(TABLE_Y + 0.009);
      this.scene.add(glow);
      this.interaction.addZone(`slot:${i}`, {
        position: p,
        radius: 0.045,
        glow,
        active: () => this.ritual.state === STATES.COMPONENTS,
        accepts: (dragId) => dragId.startsWith('gem:') && ![...this.gemSlots.values()].includes(i),
      });
    });

    // Anillo de runas que se llena al canalizar
    this.runeRing = this.ownTree(makeRuneRing(0.232, 0.29, '#f3d38a'));
    this.runeRing.position.copy(onTable(AT.stand, 0.011));
    this.runeRing.visible = false;
    this.scene.add(this.runeRing);

    // Zona del soporte (objetos de la estantería y el pergamino escrito)
    const standGlow = this.ownTree(makeGlowDisc(0.2, '#f3d38a'));
    standGlow.position.copy(onTable(AT.stand, 0.106));
    this.scene.add(standGlow);
    this.interaction.addZone('stand', {
      position: onTable(AT.stand),
      radius: 0.16,
      glow: standGlow,
      accepts: (dragId) =>
        ((dragId.startsWith('shelf:') || dragId.startsWith('book:')) && [STATES.IDLE, STATES.PLACED].includes(this.ritual.state)) ||
        (dragId === 'scroll' && this.ritual.state === STATES.COMPONENTS) ||
        (dragId.startsWith('project:') && this.ritual.state === STATES.IDLE),
    });

    // Tintero (la pluma se moja ahí)
    const inkGlow = this.ownTree(makeGlowDisc(0.05, '#9fc0ff'));
    inkGlow.position.copy(onTable(AT.inkwell, 0.07));
    this.scene.add(inkGlow);
    this.interaction.addZone('inkwell', { position: onTable(AT.inkwell), radius: 0.06, glow: inkGlow, accepts: (id) => id === 'quill' });

    // Pergamino que se escribe
    this.scroll = makeWritingScroll(0.4, this.fontFamily);
    this.ownTree(this.scroll);
    this.scroll.position.copy(onTable(AT.scroll, 0.012));
    this.scroll.visible = false;
    this.scene.add(this.scroll);

    // Bandeja de gemas (propiedades menores) y viales (las propias del libro)
    this.tray = this.ownTree(makeTray(7, 2, 0.054));
    this.tray.position.copy(onTable(AT.tray));
    this.tray.rotation.y = -0.12;
    this.scene.add(this.tray);
    const trayGlow = this.ownTree(makeGlowDisc(0.16, '#f3d38a'));
    trayGlow.position.copy(onTable(AT.tray, 0.04));
    this.scene.add(trayGlow);
    this.interaction.addZone('tray', { position: onTable(AT.tray), radius: 0.12, glow: trayGlow, accepts: (id) => id.startsWith('gem:') && this.gemSlots.has(id.slice(4)) });

    // Oro: el montón de monedas y el cuenco
    this.bowl = this.ownTree(makeBowl());
    this.bowl.position.copy(onTable(AT.bowl));
    this.scene.add(this.bowl);
    this.bowlLight = this.ownTree(makeGlowDisc(0.07, '#ffd88a'));
    this.bowlLight.position.copy(onTable(AT.bowl, 0.03));
    this.scene.add(this.bowlLight);
    const bowlGlow = this.ownTree(makeGlowDisc(0.1, '#ffd88a'));
    bowlGlow.position.copy(onTable(AT.bowl, 0.07));
    this.scene.add(bowlGlow);
    this.interaction.addZone('bowl', { position: onTable(AT.bowl), radius: 0.09, glow: bowlGlow, accepts: (id) => id === 'coins' });
    this.coins = this.sized('coins', 0.16, 'upright');
    if (this.coins) {
      this.coins.position.copy(onTable(AT.coins));
      this.scene.add(this.coins);
      this.interaction.addDraggable('coins', this.coins, {
        label: 'Gold for the project',
        enabled: () => this.ritual.state === STATES.COMPONENTS && !this.ritual.paid,
        homeY: TABLE_Y,
      });
    }

    // Pluma: se coge y se moja en el tintero
    this.interaction.addDraggable('quill', this.quill, {
      label: 'Quill',
      enabled: () => this.ritual.state === STATES.DRY,
      homeY: TABLE_Y + 0.01,
      lift: 0.1,
    });
    this.interaction.addDraggable('scroll', this.scroll, {
      label: 'The written scroll',
      enabled: () => this.ritual.state === STATES.COMPONENTS,
      homeY: TABLE_Y + 0.012,
      lift: 0.14,
    });

    // Escribir: mantener pulsado sobre el pergamino (doble clic lo termina de golpe)
    this.interaction.addHold('write', {
      objects: () => [this.scroll],
      label: 'Hold to write',
      enabled: () => this.ritual.state === STATES.WET,
      duration: 3,
      decay: 0,
      onProgress: (p, pressed) => this.writeTo(p, pressed),
      onComplete: () => this.finishWriting(),
      onDouble: () => this.finishWriting(),
    });

    // Canalizar: mantener pulsado sobre el objeto
    this.interaction.addHold('channel', {
      objects: () => [this.stand, this.hero].filter(Boolean),
      label: 'Hold to channel',
      enabled: () => this.ritual.state === STATES.CHANNEL,
      duration: 1.5,
      decay: 0.5,
      onProgress: (p, pressed) => {
        this.runeRing.userData.mat.uniforms.uProgress.value = p;
        this.magic.intensity = p * 2.4;
        if (pressed && Math.random() < 0.3) this.fx.burst(this.heroTop(), { count: 2, speed: 0.08, up: 0.25, size: 0.008, life: 0.8 });
      },
      onComplete: () => this.emit({ type: 'CHANNEL_FULL' }),
    });

    // El libro y el reloj se abren con un clic
    this.interaction.addClick('book', { objects: () => [this.book].filter(Boolean), label: 'Formula book', onClick: () => this.onBook() });
    this.interaction.addClick('hourglass', {
      objects: () => [this.hourglass],
      label: 'Turn the hourglass to let time pass',
      enabled: () => this.ritual.state === STATES.IDLE,
      onClick: () => this.turnHourglass(),
    });
    void accent;
  }

  // ---- Datos de la ficha: estantería, gemas ----------------------------------------------------------------

  /**
   * @param {{ shelfItems: { id: string, name: string, item: object }[], projects: object[], minorProps: object[] }} data
   */
  setData(data) {
    this.data = { ...this.data, ...data };
    if (data.closedIds) this.closedIds = data.closedIds;
    this.syncShelfLow();
    this.syncShelfHigh();
    this.syncGems();
    this.syncRitualObjects(false);
    this.wake();
  }

  shelfSlot(level, i, n) {
    const { lowTop, highTop, width } = this.rack.userData;
    const usable = width - 0.1;
    const x = AT.rack[0] - usable / 2 + (usable * (i + 0.5)) / Math.max(n, SHELF_SLOTS);
    return v3(x, TABLE_Y + (level === 'low' ? lowTop : highTop), AT.rack[1] + 0.01);
  }

  syncShelfLow() {
    const want = this.data.shelfItems.slice(0, SHELF_SLOTS);
    const ids = new Set(want.map((s) => `shelf:${s.id}`));
    for (const [id, entry] of this.shelfLow) {
      if (!ids.has(id)) {
        this.scene.remove(entry.object);
        this.interaction.removeDraggable(id);
        this.shelfLow.delete(id);
      }
    }
    want.forEach((s, i) => {
      const id = `shelf:${s.id}`;
      const home = this.shelfSlot('low', i, want.length);
      let entry = this.shelfLow.get(id);
      if (!entry) {
        const { id: modelId, kind } = modelFor(s.item);
        const object = this.sized(modelId, SHELF_SIZE[kind], kind === 'ring' ? 'upright-facing' : 'upright');
        if (!object) return;
        object.rotation.y = kind === 'long' ? 0.9 : 0;
        if (kind === 'long') object.children[0].rotation.z = -0.35; // armas largas, apoyadas inclinadas
        this.addGrip(object, new THREE.SphereGeometry(0.06, 8, 6), v3(0, 0.05, 0)); // los anillos son diminutos
        this.scene.add(object);
        entry = { object, kind, item: s };
        this.shelfLow.set(id, entry);
        object.position.copy(home);
        this.interaction.addDraggable(id, object, {
          label: s.name,
          enabled: () => [STATES.IDLE, STATES.PLACED].includes(this.ritual.state) && entry.object.visible,
          homeY: home.y,
          lift: 0.16,
        });
      }
      this.interaction.setHome(id, home);
      if (!this.interaction.drag || this.interaction.drag.id !== id) entry.object.position.copy(home);
    });
  }

  syncShelfHigh() {
    const projects = this.data.projects.slice(0, SHELF_SLOTS);
    const ids = new Set(projects.map((p) => p.id));
    for (const [id, entry] of this.shelfHigh) {
      if (!ids.has(id)) {
        this.scene.remove(entry.object, entry.ring);
        this.interaction.removeDraggable(`project:${id}`);
        this.interaction.clicks.delete(`export:${id}`);
        this.shelfHigh.delete(id);
      }
    }
    projects.forEach((p, i) => {
      const home = this.shelfSlot('high', i, projects.length);
      let entry = this.shelfHigh.get(p.id);
      if (!entry) {
        const { id: modelId, kind } = modelFor(p.baseItem, { tattoo: p.category === 'tattoo' });
        const object = this.sized(modelId, SHELF_SIZE[kind], kind === 'ring' ? 'upright-facing' : 'upright');
        if (!object) return;
        if (kind === 'long') object.children[0].rotation.z = -0.35;
        this.addGrip(object, new THREE.SphereGeometry(0.06, 8, 6), v3(0, 0.05, 0));
        const ring = this.ownTree(makeRuneRing(0.034, 0.05, '#f3d38a'));
        ring.userData.mat.uniforms.uBase.value = 0.35;
        this.scene.add(object, ring);
        entry = { object, ring, shown: 0, project: p };
        this.shelfHigh.set(p.id, entry);
        // Terminado y sin cerrar: se baja al soporte para el ritual de cierre
        this.interaction.addDraggable(`project:${p.id}`, object, {
          label: `${p.name}: finished! Bring it to the stand`,
          enabled: () => this.ritual.state === STATES.IDLE && entry.object.visible && readyToClose(entry.project, this.closedIds),
          homeY: home.y,
          lift: 0.14,
        });
        // Ya cerrado: un clic lo saca para Foundry
        this.interaction.addClick(`export:${p.id}`, {
          objects: () => [entry.object],
          label: `${p.name}: export to Foundry`,
          enabled: () => this.ritual.state === STATES.IDLE && entry.project.status === 'done' && this.closedIds.includes(entry.project.id),
          onClick: () => this.onExport(entry.project.id),
        });
        if (this.pendingArrival) {
          // Recién sellado: aparece con un destello
          this.fx.burst(home.clone().setY(home.y + 0.05), { count: 30, speed: 0.15, size: 0.01 });
          this.pendingArrival = false;
        }
      }
      entry.project = p;
      this.interaction.setHome(`project:${p.id}`, home);
      if (this.interaction.drag?.id !== `project:${p.id}`) entry.object.position.copy(home);
      entry.ring.position.copy(home).setY(home.y + 0.002);
      const target = p.progress ?? 0;
      if (Math.abs(target - entry.shown) > 0.001) {
        const from = entry.shown;
        entry.shown = target;
        this.tween(this.reducedMotion ? 1 : 900, (t) => (entry.ring.userData.mat.uniforms.uProgress.value = lerp(from, target, easeInOut(t))));
      }
      entry.ring.userData.mat.uniforms.uGlow.value = p.status === 'done' ? 1 : 0;
    });
    this.scheduleJiggle();
  }

  /** Proyectos terminados que esperan su ritual de cierre. */
  readyEntries() {
    return [...this.shelfHigh.values()].filter((e) => e.object.visible && readyToClose(e.project, this.closedIds));
  }

  /** Lo terminado tiembla en la estantería de vez en cuando (sin tener el bucle despierto entre medias). */
  scheduleJiggle() {
    if (this.reducedMotion || this.jiggleTimer || this.disposed) return;
    if (!this.readyEntries().length) return;
    this.jiggleTimer = setTimeout(() => {
      this.jiggleTimer = null;
      if (this.disposed) return;
      if (this.ritual.state === STATES.IDLE && !document.hidden) {
        this.jiggleUntil = performance.now() + 650;
        this.requestRender();
      }
      this.scheduleJiggle();
    }, 3600);
  }

  syncGems() {
    const props = this.data.minorProps.slice(0, 14);
    const ids = new Set(props.map((p) => `gem:${p.id}`));
    for (const [id, entry] of this.gems) {
      if (!ids.has(id)) {
        this.scene.remove(entry.object);
        this.interaction.removeDraggable(id);
        this.gems.delete(id);
      }
    }
    const slots = this.tray.userData.slots;
    this.tray.updateMatrixWorld(true);
    props.forEach((p, i) => {
      const id = `gem:${p.id}`;
      if (this.gems.has(id)) return;
      const model = p.official ? ['gem', 'gem_alt', 'gem_round'][i % 3] : 'vial';
      const object = this.sized(model, p.official ? 0.042 : 0.05, 'upright');
      if (!object) return;
      const color = new THREE.Color(gemColor(p.id));
      object.traverse((o) => {
        if (!o.isMesh) return;
        for (const m of [o.material].flat()) {
          if (m.color) m.color.lerp(color, 0.75);
          if (m.emissive) {
            m.emissive.copy(color).multiplyScalar(0.12);
            m.userData.baseEmissive = m.emissive.clone();
          }
        }
      });
      this.addGrip(object, new THREE.SphereGeometry(0.03, 8, 6), v3(0, 0.02, 0));
      const home = this.tray.localToWorld(slots[i % slots.length].clone());
      object.position.copy(home);
      object.rotation.y = i * 0.7;
      this.scene.add(object);
      this.gems.set(id, { object, home, prop: p });
      this.interaction.addDraggable(id, object, {
        label: `${p.name} — ${p.description ?? ''}`.trim(),
        enabled: () => this.ritual.state === STATES.COMPONENTS,
        homeY: home.y,
        lift: 0.1,
      });
    });
  }

  // ---- Gestos → eventos del ritual ------------------------------------------------------------------------

  handleHover(info) {
    for (const [obj] of this.highlights) this.setHighlight(obj, 0);
    if (info) {
      const target =
        info.kind === 'drag'
          ? this.interaction.draggables.get(info.id)?.object
          : info.kind === 'hold'
            ? info.id === 'write'
              ? this.scroll
              : this.hero ?? this.stand
            : info.id === 'book'
              ? this.book
              : info.id === 'hourglass'
                ? this.hourglass
                : info.id === 'seal'
                  ? this.seal
                  : info.id.startsWith('export:')
                    ? this.shelfHigh.get(info.id.slice(7))?.object
                    : null;
      this.setHighlight(target, 1);
    }
    this.onHoverInfo(info);
    this.wake();
  }

  /** Se ha soltado algo en una zona: ¿lo acepta el ritual? (si no, vuelve a su sitio) */
  handleDrop(dragId, zoneId) {
    if (dragId.startsWith('shelf:') && zoneId === 'stand') {
      const entry = this.shelfLow.get(dragId);
      const res = this.emit({ type: 'PLACE_ITEM', itemId: dragId.slice(6) });
      if (!res.ok) return false;
      entry.object.visible = false;
      entry.object.position.copy(this.interaction.draggables.get(dragId).home);
      return true;
    }
    if (dragId.startsWith('book:') && zoneId === 'stand') return this.emit({ type: 'PLACE_ITEM', itemId: dragId.slice(5) }).ok;
    if (dragId.startsWith('project:') && zoneId === 'stand') {
      const entry = this.shelfHigh.get(dragId.slice(8));
      if (!entry) return false;
      const res = this.emit({ type: 'PLACE_FINISHED', project: entry.project });
      if (!res.ok) return false;
      entry.object.visible = false;
      entry.object.position.copy(this.interaction.draggables.get(dragId).home);
      return true;
    }
    if (dragId === 'quill' && zoneId === 'inkwell') return this.emit({ type: 'DIP_QUILL' }).ok;
    if (dragId === 'coins' && zoneId === 'bowl') return this.emit({ type: 'PAY_GOLD' }).ok;
    if (dragId === 'scroll' && zoneId === 'stand') return this.emit({ type: 'SCROLL_ON_ITEM' }).ok;
    if (dragId.startsWith('gem:') && zoneId.startsWith('slot:')) {
      const propId = dragId.slice(4);
      const gem = this.gems.get(dragId);
      const res = this.emit({ type: 'ADD_MINOR', prop: gem.prop });
      if (!res.ok) return false;
      this.gemSlots.set(propId, Number(zoneId.slice(5)));
      this.syncRitualObjects(true);
      return true;
    }
    if (dragId.startsWith('gem:') && zoneId === 'tray') {
      const res = this.emit({ type: 'REMOVE_MINOR', id: dragId.slice(4) });
      return res.ok;
    }
    return false;
  }

  /** Al soltar: lo que se sacó del libro desaparece (al encajar en el soporte, o al volver al libro). */
  handleRelease(dragId, accepted) {
    if (!dragId.startsWith('book:') || this.bookDrag?.id !== dragId) return;
    const { object } = this.bookDrag;
    this.bookDrag = null;
    const remove = () => {
      this.interaction.removeDraggable(dragId);
      this.scene.remove(object);
    };
    if (accepted) remove();
    else this.after(460, remove);
  }

  /** Arrastrar desde la página del libro: el objeto aparece sobre el libro y sigue al puntero. */
  dragFromBook(item, event) {
    if (this.bookDrag) this.handleRelease(this.bookDrag.id, true);
    const id = `book:${item.id}`;
    const { id: modelId, kind } = modelFor(item);
    const object = this.sized(modelId, SHELF_SIZE[kind] * 1.4, kind === 'ring' ? 'upright-facing' : 'upright');
    if (!object) return;
    const home = onTable(AT.book, 0.3);
    object.position.copy(home);
    this.scene.add(object);
    this.bookDrag = { id, object };
    this.interaction.addDraggable(id, object, { label: item.name, homeY: TABLE_Y, lift: 0.16 });
    this.interaction.setHome(id, home);
    this.interaction.setPointer(event);
    this.interaction.startDrag(id, false);
    const p = this.interaction.planePoint(TABLE_Y + 0.16);
    if (p) this.interaction.drag.target.copy(p);
  }

  // ---- Estado del ritual → escena -------------------------------------------------------------------------

  /** Sigue el estado del ritual: coloca el objeto, el pergamino, la pluma, las gemas y el oro. */
  setRitual(ritual) {
    const prev = this.ritual;
    this.ritual = ritual;
    this.interaction.refreshHover();
    const was = prev.state;
    const now = ritual.state;

    // Objeto en el soporte: el del borrador, o el proyecto terminado del ritual de cierre
    const closing = CLOSE.includes(now) && ritual.project;
    const key = START.includes(now) ? (ritual.draft.category === 'tattoo' ? 'tattoo' : ritual.draft.baseItem?._id ?? null) : closing ? `project:${ritual.project.id}` : null;
    if (key !== this.heroKey) {
      if (was === STATES.CHANNEL && now === STATES.IDLE) this.playSeal();
      else if (was === STATES.FINISHED && now === STATES.IDLE) this.playReturn(prev.project);
      else this.swapHero(key, closing ? { baseItem: ritual.project.baseItem, category: ritual.project.category } : ritual.draft);
    }
    if (was === STATES.CLOSING && now === STATES.FINISHED) this.playFinish();
    // Lo que está en el soporte no está en la estantería
    for (const [id, entry] of this.shelfLow) entry.object.visible = id.slice(6) !== key;
    for (const [id, entry] of this.shelfHigh) entry.object.visible = `project:${id}` !== key;
    if (now !== was || ritual.paid !== prev.paid || ritual.draft.minorProperties?.length !== prev.draft.minorProperties?.length) this.panX = 0; // cada paso recoloca la cámara (móvil)

    this.syncRitualObjects(true, prev);
    if (was !== now && this.interaction.holds.get('channel')) this.interaction.resetHold('channel');
    if (was !== now) this.interaction.resetHold('close');
    this.syncClosing(was, now);
    this.wake();
  }

  /** Coloca el pergamino, la pluma, las gemas, las monedas y el anillo según el estado. */
  syncRitualObjects(animate, prev = this.ritual) {
    const r = this.ritual;
    const s = r.state;
    const was = prev.state;
    const writing = [STATES.DRY, STATES.WET, STATES.COMPONENTS, STATES.CHANNEL].includes(s);

    // Pergamino
    if (writing && !this.scroll.visible) {
      this.scroll.visible = true;
      if (animate) this.sound?.play('scroll', { volume: 0.7 });
      this.scroll.userData.setBurn(0);
      this.scroll.position.copy(onTable(AT.scroll, 0.012));
      this.scroll.rotation.set(0, 0, 0);
      this.interaction.setHome('scroll', this.scroll.position, this.scroll.rotation);
      if (animate && !this.reducedMotion) {
        this.scroll.scale.set(0.05, 1, 1);
        this.tween(500, (t) => this.scroll.scale.set(lerp(0.05, 1, easeOut(t)), 1, 1));
      }
    }
    if (writing) {
      const text = inscriptionText(r.draft);
      const sig = `${r.draft.name}|${text}`;
      if (sig !== this.scrollSig) {
        this.scrollSig = sig;
        this.scroll.userData.setText(r.draft.name || 'Enchantment', text);
        this.written = 0;
        this.interaction.resetHold('write');
        this.interaction.holds.get('write').duration = Math.max(1.2, this.scroll.userData.charCount / WRITE_CHARS_PER_S);
      }
      if ([STATES.COMPONENTS, STATES.CHANNEL].includes(s)) this.scroll.userData.setProgress(1);
    } else if (this.scroll.visible && !this.burning) {
      this.scroll.visible = false;
      this.scrollSig = null;
    }

    // Pergamino sobre el objeto al canalizar
    if (s === STATES.CHANNEL && was !== STATES.CHANNEL) {
      this.sound?.play('scroll', { volume: 0.6, rate: 0.85 });
      const from = this.scroll.position.clone();
      const to = this.heroTop().add(v3(0, 0.08, 0.02));
      this.tween(this.reducedMotion ? 1 : 500, (t) => {
        this.scroll.position.lerpVectors(from, to, easeInOut(t));
        this.scroll.rotation.x = lerp(0, 0.35, t);
      });
      this.runeRing.visible = true;
      this.runeRing.userData.mat.uniforms.uProgress.value = 0;
      this.runeRing.userData.mat.uniforms.uGlow.value = 0;
    }
    if (s === STATES.COMPONENTS && was === STATES.CHANNEL) {
      // Cancelado: el pergamino vuelve a su sitio
      const from = this.scroll.position.clone();
      const home = onTable(AT.scroll, 0.012);
      this.tween(400, (t) => {
        this.scroll.position.lerpVectors(from, home, easeInOut(t));
        this.scroll.rotation.x = lerp(0.35, 0, t);
      });
      this.runeRing.visible = false;
      this.magic.intensity = 0;
    }
    if (s !== STATES.CHANNEL && !CLOSE.includes(s) && !this.burning && !this.finishing) this.runeRing.visible = false;

    // Pluma
    if (s === STATES.DRY && was !== STATES.DRY) this.quillPose('rest', !animate);
    else if (s === STATES.WET && was !== STATES.WET) this.quillPose('write', !animate);
    else if (![STATES.DRY, STATES.WET].includes(s) && [STATES.DRY, STATES.WET].includes(was)) this.quillPose('inkwell', !animate);
    else if (s === STATES.IDLE && was === STATES.IDLE) this.quillPose('inkwell', true);
    this.quill.userData.nibMat.emissive?.setHex(s === STATES.WET ? 0x223355 : 0x000000);
    if (s !== STATES.WET) this.sound?.scratch(false);
    if (s === STATES.WET && was === STATES.DRY && animate) this.sound?.play('gem', { volume: 0.4, rate: 1.4 }); // la plumilla en la tinta

    // Gemas: en su hueco del círculo si están en el borrador; si no, en la bandeja
    const inDraft = new Set((r.draft.minorProperties ?? []).map((m) => m.id));
    for (const id of [...this.gemSlots.keys()]) if (!inDraft.has(id)) this.gemSlots.delete(id);
    const used = new Set(this.gemSlots.values());
    for (const id of inDraft) {
      if (this.gemSlots.has(id) || !this.gems.has(`gem:${id}`)) continue;
      const free = [...Array(CIRCLE_SLOTS).keys()].find((i) => !used.has(i));
      if (free === undefined) continue;
      this.gemSlots.set(id, free);
      used.add(free);
    }
    for (const [gid, gem] of this.gems) {
      const slot = this.gemSlots.get(gid.slice(4));
      const home = slot === undefined ? gem.home : this.slotWorld[slot].clone().setY(TABLE_Y + 0.008);
      const moved = !this.interaction.draggables.get(gid)?.home.equals(home);
      this.interaction.setHome(gid, home);
      if (moved && this.interaction.drag?.id !== gid) {
        const from = gem.object.position.clone();
        if (animate && !this.reducedMotion) {
          this.tween(380, (t) => {
            gem.object.position.lerpVectors(from, home, easeOut(t));
            gem.object.position.y += Math.sin(t * Math.PI) * 0.04;
          });
          this.after(380, () => {
            if (slot !== undefined) this.fx.burst(home.clone().setY(home.y + 0.02), { count: 14, color: gemColor(gid.slice(4)), speed: 0.12, size: 0.008 });
            this.sound?.play('gem', { volume: slot === undefined ? 0.5 : 0.9, rate: slot === undefined ? 0.85 : 1 });
          });
        } else gem.object.position.copy(home);
      }
    }

    // Oro: el montón se funde en el cuenco al pagar; vuelve al empezar otro ritual
    if (this.coins) {
      const showCoins = !r.paid;
      if (r.paid && !this.coinsMelted) {
        this.coinsMelted = true;
        if (animate) this.sound?.play('coins');
        if (animate) {
          const from = this.coins.position.clone();
          this.melting = true;
          this.fx.rise(from, onTable(AT.bowl, 0.05), { count: 70 });
          this.tween(this.reducedMotion ? 1 : 700, (t) => this.coins.scale.setScalar(Math.max(0.001, 1 - easeInOut(t))), () => {
            this.melting = false;
            this.coins.visible = false;
          });
        }
      } else if (showCoins && this.coinsMelted) {
        this.coinsMelted = false;
        this.coins.visible = true;
        this.coins.scale.setScalar(1);
        this.coins.position.copy(onTable(AT.coins));
      }
      this.bowlLight.material.opacity = r.paid ? 0.55 : 0;
      // Solo durante un ritual de inicio (es el oro de ese proyecto)
      if (!this.melting) this.coins.visible = showCoins && START.includes(s) && s !== STATES.CHANNEL;
    }
  }

  /** Cambia el objeto del soporte: baja el anterior y el nuevo encaja con un golpe y polvo de luz. */
  swapHero(key, draft) {
    const prev = this.hero;
    this.heroKey = key;
    this.hero = null;
    if (prev) {
      const from = prev.position.y;
      this.tween(this.reducedMotion ? 1 : 260, (t) => {
        prev.scale.setScalar(Math.max(0.001, 1 - easeInOut(t)));
        prev.position.y = from - 0.05 * t;
      }, () => this.scene.remove(prev));
    }
    if (!key) return;
    const { id, kind } = modelFor(draft.baseItem, { tattoo: draft.category === 'tattoo' });
    const spec = HERO[kind] ?? HERO.small;
    const next = this.sized(id, spec.size, spec.pose);
    if (!next) return;
    if (spec.pose === 'lying') next.rotation.y = 0.62;
    const top = TABLE_Y + this.stand.userData.top;
    next.position.set(AT.stand[0], top + 0.16, AT.stand[1]);
    this.scene.add(next);
    this.hero = next;
    if (this.reducedMotion) {
      next.position.y = top;
      return;
    }
    next.scale.setScalar(0.85);
    this.tween(360, (t) => {
      next.position.y = top + 0.16 * (1 - easeOut(t) ** 2);
      next.scale.setScalar(lerp(0.85, 1, easeOutBack(t)));
    }, () => {
      this.fx.burst(v3(AT.stand[0], top + 0.01, AT.stand[1]), { count: 46, speed: 0.4, up: 0.35 });
      this.shake = 0.18;
      this.sound?.play('place');
    });
  }

  /** Punto justo encima del objeto del soporte. */
  heroTop() {
    const top = TABLE_Y + this.stand.userData.top;
    return v3(AT.stand[0], top + (this.hero?.userData.height ?? 0.05), AT.stand[1]);
  }

  /** Sellado: el pergamino arde en runas que envuelven el objeto, que se eleva y vuela a la estantería. */
  playSeal() {
    const hero = this.hero;
    this.hero = null;
    this.heroKey = null;
    this.burning = true;
    this.pendingArrival = true;
    const ring = this.runeRing.userData.mat.uniforms;
    ring.uGlow.value = 1;
    this.magic.intensity = 2.6;
    const center = this.heroTop();
    const fast = this.reducedMotion;
    const k = this.tempo;
    this.sound?.chord();
    this.tween(fast ? 1 : 1000 * k, (t) => this.scroll.userData.setBurn(t), () => {
      this.scroll.visible = false;
      this.scroll.userData.setBurn(0);
      this.scrollSig = null;
      this.burning = false;
    });
    this.fx.swirl(center.clone().setY(center.y - 0.05), { count: 90, radius: 0.2 });
    if (!hero) return;
    const from = hero.position.clone();
    const peak = from.clone().add(v3(0, 0.22, 0));
    const shelf = this.shelfSlot('high', Math.min(this.data.projects.length, SHELF_SLOTS - 1), Math.max(this.data.projects.length + 1, 1));
    this.tween(fast ? 1 : 1100 * k, (t) => {
      hero.position.lerpVectors(from, peak, easeOut(t));
      hero.rotation.y += 0.03;
      ring.uGlow.value = 1 - t * 0.6;
    }, () => {
      const p0 = hero.position.clone();
      this.tween(fast ? 1 : 800 * k, (t) => {
        const e = easeInOut(t);
        hero.position.lerpVectors(p0, shelf, e);
        hero.position.y += Math.sin(e * Math.PI) * 0.12;
        hero.scale.setScalar(lerp(1, 0.35, e));
        this.magic.intensity = 2.6 * (1 - e);
      }, () => {
        this.scene.remove(hero);
        this.runeRing.visible = false;
        ring.uGlow.value = 0;
        this.magic.intensity = 0;
      });
    });
  }

  // ---- Ritual de cierre ---------------------------------------------------------------------------------

  buildClosing() {
    // Los 4 nodos de la runa, sobre el círculo de tiza, y su guía en tiza tenue
    this.runeNodes = RUNE.map(([dx, dz]) => {
      const pos = onTable([AT.stand[0] + dx, AT.stand[1] + dz], 0.0095);
      const glow = this.ownTree(makeGlowDisc(0.045, '#f3d38a'));
      glow.position.copy(pos);
      glow.material.opacity = 0;
      this.scene.add(glow);
      return { pos, glow };
    });
    const W = 0.66;
    const D = 0.5;
    const tex = this.own(
      canvasTexture(528, 400, (ctx, w, h) => {
        const px = ([dx, dz]) => [((dx + W / 2) / W) * w, ((dz - 0.015 + D / 2) / D) * h];
        // Solo los nodos numerados: el camino entre ellos lo enseña un rastro de luz (ver runeTrail)
        ctx.strokeStyle = 'rgba(243, 211, 138, 0.85)';
        ctx.fillStyle = 'rgba(243, 211, 138, 0.95)';
        ctx.font = 'bold 30px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        RUNE.forEach((p, i) => {
          const [x, y] = px(p);
          ctx.beginPath();
          ctx.arc(x, y, 22, 0, Math.PI * 2);
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.fillText(String(i + 1), x, y + 1);
        });
      }),
    );
    this.runeGuide = new THREE.Mesh(
      this.own(new THREE.PlaneGeometry(W, D)),
      this.own(new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })),
    );
    this.runeGuide.rotation.x = -Math.PI / 2;
    this.runeGuide.position.copy(onTable([AT.stand[0], AT.stand[1] + 0.015], 0.009));
    this.runeGuide.visible = false;
    this.scene.add(this.runeGuide);
    this.traceK = 0;

    // Mantener pulsado sobre el objeto también enciende la runa
    this.interaction.addHold('close', {
      objects: () => [this.stand, this.hero].filter(Boolean),
      label: 'Hold to light the rune, or trace it on the circle',
      enabled: () => this.ritual.state === STATES.CLOSING,
      duration: 1.5,
      decay: 0.5,
      onProgress: (p, pressed) => {
        this.runeRing.userData.mat.uniforms.uProgress.value = Math.max(p, this.traceK / RUNE.length);
        this.magic.intensity = p * 2.2;
        if (pressed && Math.random() < 0.3) this.fx.burst(this.heroTop(), { count: 2, speed: 0.08, up: 0.25, size: 0.008, life: 0.8 });
      },
      onComplete: () => this.emit({ type: 'HOLD_FULL' }),
    });

    // Sello de lacre con el ojo: al pulsarlo, el objeto queda sellado para Foundry
    this.seal = this.ownTree(makeWaxSeal());
    this.sealHome = onTable([0.31, 0.42]);
    this.seal.position.copy(this.sealHome);
    this.seal.visible = false;
    this.addGrip(this.seal, new THREE.CylinderGeometry(0.045, 0.045, 0.1, 10), v3(0, 0.05, 0));
    this.scene.add(this.seal);
    this.interaction.addClick('seal', {
      objects: () => [this.seal],
      label: 'Press the seal: ready for Foundry',
      enabled: () => this.ritual.state === STATES.FINISHED && !this.stamping,
      onClick: () => this.stampSeal(),
    });
  }

  /** Nodos, guía, anillo y sello según el paso del cierre. */
  syncClosing(was, now) {
    if (now === STATES.CLOSING && was !== STATES.CLOSING) {
      this.traceK = 0;
      this.runeRing.visible = true;
      this.runeRing.userData.mat.uniforms.uProgress.value = 0;
      this.runeRing.userData.mat.uniforms.uGlow.value = 0;
      this.runeGuide.visible = true;
      const m = this.runeGuide.material;
      this.tween(this.reducedMotion ? 1 : 500, (t) => (m.opacity = 0.7 * t));
      this.lightNodes();
      this.runeTrail();
    }
    if (now !== STATES.CLOSING) {
      this.runeGuide.visible = false;
      this.runeGuide.material.opacity = 0;
      if (!this.finishing) for (const n of this.runeNodes) n.glow.material.opacity = 0;
    }
    if (now === STATES.FINISHED && was !== STATES.FINISHED) {
      this.seal.visible = true;
      this.seal.position.copy(this.sealHome);
      if (!this.reducedMotion) {
        this.seal.scale.setScalar(0.01);
        this.after(900, () => this.tween(420, (t) => this.seal.scale.setScalar(Math.max(0.01, easeOutBack(t)))));
      }
    }
    if (now !== STATES.FINISHED && !this.stamping) this.seal.visible = false;
  }

  /** Mientras toca trazar, un rastro de luz va del nodo que toca al siguiente (cada poco, sin bucle continuo). */
  runeTrail() {
    if (this.trailTimer || this.disposed || this.reducedMotion) return;
    this.trailTimer = setTimeout(() => {
      this.trailTimer = null;
      if (this.disposed || this.ritual.state !== STATES.CLOSING) return;
      const k = Math.min(this.traceK, RUNE.length - 2);
      const a = this.runeNodes[k].pos.clone().setY(TABLE_Y + 0.03);
      const b = this.runeNodes[k + 1].pos.clone().setY(TABLE_Y + 0.03);
      if (!document.hidden) this.fx.rise(a, b, { count: 16, size: 0.011, life: 1.1, spread: 0.012 });
      this.requestRender();
      this.runeTrail();
    }, 1300);
  }

  lightNodes() {
    this.runeNodes.forEach((n, i) => (n.glow.material.opacity = i < this.traceK ? 0.95 : i === this.traceK ? 0.6 : 0.22));
    this.runeRing.userData.mat.uniforms.uProgress.value = this.traceK / RUNE.length;
    this.requestRender();
  }

  /** Gesto sobre la mesa vacía: trazar la runa (cierre) o, en el móvil, deslizar la mesa. */
  backgroundGesture(e, p) {
    if (this.ritual.state === STATES.CLOSING) {
      this.traceK = 0;
      this.lightNodes();
      this.traceAt(p);
      return { move: (_e, q) => this.traceAt(q), up: () => this.endTrace() };
    }
    if (this.narrow && e) {
      const startX = e.clientX;
      const startPan = this.panX;
      const w = this.canvas.clientWidth || 1;
      return {
        move: (ev) => {
          this.panX = Math.max(-1, Math.min(1, startPan - ((ev.clientX - startX) / w) * 1.3));
          this.wake();
        },
      };
    }
    return null;
  }

  traceAt(p) {
    if (!p || this.ritual.state !== STATES.CLOSING) return;
    const now = performance.now();
    if (now - (this.lastTraceFx ?? 0) > 40) {
      this.lastTraceFx = now;
      this.fx.burst(p.clone().setY(TABLE_Y + 0.02), { count: 2, speed: 0.03, up: 0.08, size: 0.007, life: 0.6 });
    }
    const node = this.runeNodes[this.traceK];
    if (!node || Math.hypot(p.x - node.pos.x, p.z - node.pos.z) > TRACE_TOL) return;
    this.traceK++;
    this.fx.burst(node.pos.clone().setY(TABLE_Y + 0.02), { count: 16, speed: 0.12, size: 0.009 });
    this.lightNodes();
    if (this.traceK >= RUNE.length) this.emit({ type: 'RUNE_TRACED' });
  }

  /** Al soltar a medias, la runa se apaga y se puede volver a empezar (sin castigo). */
  endTrace() {
    if (this.ritual.state !== STATES.CLOSING || this.traceK >= RUNE.length) return;
    this.traceK = 0;
    this.lightNodes();
  }

  /** La runa se enciende: el objeto se eleva entre runas y queda terminado. */
  playFinish() {
    const hero = this.hero;
    const ring = this.runeRing.userData.mat.uniforms;
    this.finishing = true;
    this.runeRing.visible = true;
    ring.uProgress.value = 1;
    ring.uGlow.value = 1;
    for (const n of this.runeNodes) n.glow.material.opacity = 1;
    this.magic.intensity = 2.8;
    const center = this.heroTop();
    this.fx.swirl(center.clone().setY(center.y - 0.04), { count: 80, radius: 0.22 });
    this.fx.burst(center, { count: 50, speed: 0.35, up: 0.4 });
    this.shake = 0.12;
    this.sound?.chord();
    const fast = this.reducedMotion;
    const from = hero?.position.clone();
    const to = from?.clone().add(v3(0, 0.1, 0));
    this.tween(fast ? 1 : 1200 * this.tempo, (t) => {
      if (hero) {
        hero.position.lerpVectors(from, to, easeOut(t));
        if (!fast) hero.rotation.y += 0.02 * (1 - t);
      }
      this.magic.intensity = lerp(2.8, 1.2, t);
      ring.uGlow.value = 1 - t * 0.4;
    }, () => {
      this.finishing = false;
      for (const n of this.runeNodes) n.glow.material.opacity = 0;
    });
  }

  /** El sello baja sobre el objeto, que queda guardado en él; después se abre el export a Foundry. */
  stampSeal() {
    if (this.ritual.state !== STATES.FINISHED || this.stamping) return;
    this.stamping = true;
    const seal = this.seal;
    seal.visible = true;
    seal.scale.setScalar(1);
    const from = seal.position.clone();
    const target = this.heroTop().add(v3(0, 0.05, 0));
    const fast = this.reducedMotion;
    this.tween(fast ? 1 : 420 * this.tempo, (t) => {
      seal.position.lerpVectors(from, target, easeInOut(t));
      seal.position.y += Math.sin(t * Math.PI) * 0.12;
    }, () => {
      this.fx.burst(target, { count: 40, color: '#e0566c', speed: 0.3, size: 0.01 });
      this.fx.burst(target, { count: 30, speed: 0.25, size: 0.009 });
      this.shake = 0.15;
      this.sound?.play('stamp');
      const hero = this.hero;
      const h0 = hero?.scale.x ?? 1;
      this.tween(fast ? 1 : 380 * this.tempo, (t) => {
        const k = Math.max(0.001, 1 - easeInOut(t));
        seal.scale.setScalar(k);
        hero?.scale.setScalar(h0 * k);
      }, () => {
        this.stamping = false;
        seal.visible = false;
        seal.scale.setScalar(1);
        seal.position.copy(this.sealHome);
        this.emit({ type: 'STAMP_SEAL' });
      });
    });
  }

  /** Fin del cierre (sellado o cancelado): el objeto vuelve a la estantería de arriba. */
  playReturn(project) {
    const hero = this.hero;
    this.hero = null;
    this.heroKey = null;
    if (hero) {
      const s0 = hero.scale.x;
      this.tween(this.reducedMotion ? 1 : 300, (t) => hero.scale.setScalar(Math.max(0.001, s0 * (1 - t))), () => this.scene.remove(hero));
    }
    const entry = project && this.shelfHigh.get(project.id);
    if (entry) this.fx.burst(entry.object.position.clone().setY(entry.object.position.y + 0.05), { count: 24, speed: 0.12, size: 0.009 });
    this.magic.intensity = 0;
    this.runeRing.visible = false;
    this.runeRing.userData.mat.uniforms.uGlow.value = 0;
  }

  // ---- El tiempo: reloj de arena, vela y luz ------------------------------------------------------------

  /** Girar el reloj (clic, o el botón "Time skip"): abre el reparto de días. */
  turnHourglass() {
    if (this.turning) return;
    const res = this.emit({ type: 'TURN_HOURGLASS' });
    if (!res.ok) return;
    this.turning = true;
    const pivot = this.hourglass.userData.pivot;
    const y0 = onTable(AT.hourglass).y;
    this.tween(this.reducedMotion ? 1 : 750, (t) => {
      pivot.rotation.z = Math.PI * easeInOut(t);
      this.hourglass.position.y = y0 + Math.sin(t * Math.PI) * 0.04;
    }, () => {
      // Girado del todo se ve igual que derecho con la arena arriba
      pivot.rotation.z = 0;
      this.hourglass.position.y = y0;
      setSand(this.hourglass, 0);
      this.turning = false;
      this.sound?.play('place', { volume: 0.45, rate: 1.25 });
    });
  }

  /** Pasan los días: cae la arena, la vela se consume y la ventana pasa por la noche. */
  playTimeskip(days) {
    const fast = this.reducedMotion;
    const ms = fast ? 1 : 2600;
    this.tween(ms, (t) => setSand(this.hourglass, t));
    const from = this.candleBurn;
    const to = Math.min(0.6, from + Math.max(0.05, days * 0.02));
    this.candleBurn = to;
    this.tween(ms, (t) => this.setCandleBurn(lerp(from, to, easeInOut(t))));
    const win = this.windowLight;
    this.windowDay ??= { color: win.color.clone(), intensity: win.intensity };
    const day = this.windowDay;
    const night = new THREE.Color(0x2b3d8f);
    if (fast) return;
    this.tween(ms, (t) => {
      const n = Math.sin(t * Math.PI);
      win.intensity = lerp(day.intensity, day.intensity * 0.12, n);
      win.color.copy(day.color).lerp(night, n);
      this.renderer.shadowMap.needsUpdate = true;
    }, () => {
      win.intensity = day.intensity;
      win.color.copy(day.color);
    });
  }

  setCandleBurn(b) {
    this.stubCandle.scale.y = 1 - b;
    const f = this.stubFlame;
    if (!f) return;
    const y = f.baseY - b * this.stubHeight;
    f.flame.position.y = y;
    f.glow.position.y = y;
    if (f.lamp) f.lamp.position.y = y + 0.05;
    this.renderer.shadowMap.needsUpdate = true;
  }

  // ---- Pluma y escritura ----------------------------------------------------------------------------------

  /** Coloca la pluma: en el tintero, apoyada en la mesa o lista para escribir sobre el pergamino. */
  quillPose(where, instant = false) {
    let pos;
    let rot;
    if (where === 'inkwell') {
      pos = onTable(AT.inkwell, 0.03);
      rot = new THREE.Euler(-0.12, 0.5, -0.42);
    } else if (where === 'rest') {
      pos = onTable(AT.quillRest, 0.006);
      rot = new THREE.Euler(0, 0.4, -Math.PI / 2 + 0.06);
    } else {
      pos = this.scroll.localToWorld(this.scroll.userData.setProgress(this.written ?? 0).clone());
      rot = new THREE.Euler(-0.55, 0.35, -0.3);
    }
    this.interaction.setHome('quill', pos, rot);
    if (instant || this.reducedMotion) {
      this.quill.position.copy(pos);
      this.quill.rotation.copy(rot);
      return;
    }
    const from = this.quill.position.clone();
    const fromRot = this.quill.rotation.clone();
    this.tween(450, (t) => {
      const e = easeInOut(t);
      this.quill.position.lerpVectors(from, pos, e);
      this.quill.position.y += Math.sin(e * Math.PI) * 0.06;
      this.quill.rotation.set(lerp(fromRot.x, rot.x, e), lerp(fromRot.y, rot.y, e), lerp(fromRot.z, rot.z, e));
    });
  }

  /** Mientras se mantiene pulsado: escribe hasta `p` y la punta de la pluma sigue el texto. */
  writeTo(p, pressed) {
    this.sound?.scratch(pressed && this.ritual.state === STATES.WET && p < 1);
    if (this.ritual.state !== STATES.WET) return;
    this.written = Math.max(this.written ?? 0, p);
    const tip = this.scroll.userData.setProgress(this.written);
    this.scroll.updateMatrixWorld(true);
    const world = this.scroll.localToWorld(tip.clone());
    const bob = pressed ? Math.sin(performance.now() / 45) * 0.004 : 0.02;
    this.quill.position.set(world.x, world.y + bob, world.z);
  }

  finishWriting() {
    this.sound?.scratch(false);
    if (this.ritual.state !== STATES.WET) return;
    this.written = 1;
    this.scroll.userData.setProgress(1);
    this.emit({ type: 'WRITE_DONE' });
  }

  // ---- Bucle -----------------------------------------------------------------------------------------------

  tween(ms, step, done) {
    this.tweens.push({ start: performance.now(), ms, step, done });
    this.requestRender();
  }

  after(ms, fn) {
    this.tween(ms, () => {}, fn);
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
    // En vertical, se abre el ángulo para mantener la anchura de la mesa (sin pasar de 56° para no deformar)
    // y la cámara sube un poco para ver el soporte desde arriba.
    const aspect = w / h;
    const narrow = aspect < 0.9;
    this.narrow = narrow;
    const hfov = 44;
    this.camera.fov = narrow ? Math.min(56, (2 * Math.atan(Math.tan(((hfov / 2) * Math.PI) / 180) / aspect) * 180) / Math.PI) : 34;
    this.cameraBase.set(0, narrow ? 2.65 : 2.25, narrow ? 1.75 : 2.0);
    this.camera.updateProjectionMatrix();
    this.fx.setViewportHeight(h * dpr);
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
    const frameMs = this.tweens.length || this.moving || this.fx.alive || this.interaction.drag ? FRAME_MS_MOVING : FRAME_MS_FLICKER;
    if (this.lastFrame && now - this.lastFrame < frameMs - 2) {
      this.raf = requestAnimationFrame((t) => this.tick(t));
      return;
    }
    const dt = Math.min(0.05, this.lastFrame ? (now - this.lastFrame) / 1000 : 0.016);
    this.lastFrame = now;
    let busy = false;

    // Tweens
    const moving = this.tweens.length > 0 || !!this.interaction.drag || this.interaction.returning.length > 0;
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i];
      const t = Math.min(1, Math.max(0, (now - tw.start) / tw.ms));
      tw.step(t);
      if (t >= 1) {
        this.tweens.splice(i, 1);
        tw.done?.();
      }
    }
    busy ||= this.tweens.length > 0;

    // Gestos (arrastrar, volver a casa, mantener pulsado) y partículas
    busy = this.interaction.update(dt) || busy;
    busy = this.fx.update(dt) || busy;
    // Algo se mueve en la mesa: hay que rehacer las sombras en este fotograma
    if (moving || this.interaction.drag) this.renderer.shadowMap.needsUpdate = true;

    // Golpe al encajar en el soporte
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      busy = true;
    }
    const shake = this.reducedMotion ? 0 : Math.sin(now / 18) * this.shake * 0.012;

    // Paralaje leve con el ratón (no mientras se arrastra, y nada con "reducir movimiento")
    const k = this.reducedMotion ? 1 : 0.08;
    const px = this.reducedMotion || this.interaction.drag ? this.look.x : this.pointer.x;
    const py = this.reducedMotion || this.interaction.drag ? this.look.y : this.pointer.y;
    this.look.x = lerp(this.look.x, px, k);
    this.look.y = lerp(this.look.y, py, k);
    this.moving = Math.abs(this.look.x - px) + Math.abs(this.look.y - py) > 0.002;
    busy ||= this.moving;
    const pl = this.reducedMotion ? 0 : 1;
    // Móvil: la cámara va a la zona del paso (o a la del destino de lo que se lleva), más lo deslizado
    // (con el dedo, al coger algo la cámara va a su destino; con ratón no se mueve mientras se arrastra)
    const drag = this.interaction.drag?.touch ? this.interaction.drag.id : null;
    const focus = this.narrow ? (drag ? focusForDrag(drag) : focusForRitual(this.ritual)) + this.panX : 0;
    const want = Math.max(-1, Math.min(1, focus));
    this.viewWant = want;
    const kx = this.reducedMotion ? 1 : Math.min(1, dt * 4);
    this.viewX = lerp(this.viewX, want, kx);
    if (Math.abs(this.viewX - want) > 0.001) busy = true;
    else this.viewX = want;
    this.cameraTarget.x = this.viewX;
    this.camera.position.set(this.viewX + this.cameraBase.x + this.look.x * 0.12 * pl + shake, this.cameraBase.y - this.look.y * 0.06 * pl, this.cameraBase.z);
    this.camera.lookAt(this.cameraTarget);

    // Lo terminado tiembla en la estantería
    if (now < this.jiggleUntil) {
      const env = Math.sin(((this.jiggleUntil - now) / 650) * Math.PI);
      for (const e of this.readyEntries()) e.object.rotation.z = Math.sin(now / 24) * 0.09 * env;
      this.renderer.shadowMap.needsUpdate = true;
      busy = true;
    } else if (this.jiggled !== false) {
      for (const e of this.shelfHigh.values()) e.object.rotation.z = 0;
      this.jiggled = false;
    }
    if (now < this.jiggleUntil) this.jiggled = true;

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
    this.runeRing.userData.mat.uniforms.uTime.value = t;

    this.renderer.render(this.scene, this.camera);
    this.frames = (this.frames ?? 0) + 1;
    this.canvas.dataset.frames = String(this.frames);
    this.frameTimes = (this.frameTimes ?? []).filter((t0) => now - t0 < 1000);
    this.frameTimes.push(now);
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
    clearTimeout(this.jiggleTimer);
    clearTimeout(this.trailTimer);
    this.stop();
    this.interaction.dispose();
    this.fx.dispose();
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerMove);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.resizeObserver.disconnect();
    this.scene.traverse((o) => {
      if (o.isLight && o.shadow?.map) o.shadow.map.dispose();
    });
    for (const thing of this.owned) thing.dispose?.();
    this.owned.clear();
    this.envTexture.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
  }
}
