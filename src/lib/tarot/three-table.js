// Mesa 3D de la baraja con Three.js. Se renderiza a demanda: solo hay bucle mientras hay animación o el ratón
// está moviendo la luz o inclinando una carta. dispose() libera geometrías, materiales, texturas y el contexto.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { drawBack, drawFront, drawCloth, loadArt } from './card-textures.js';
import { DEAL } from './timing.js';

const CARD_W = 2;
const CARD_H = 3;
const CARD_D = 0.035;
const PILE = 12;

// Posiciones sobre la mesa (x, z) en el orden de las posiciones de cada tirada.
const LAYOUTS = {
  one: [[0, 0]],
  three: [[-2.6, 0], [0, 0], [2.6, 0]],
  // Misión (centro), Oculto (izquierda), Necesario (derecha), Reto y Resultado debajo.
  five: [[0, -1.95], [-2.6, -1.95], [2.6, -1.95], [-1.3, 1.95], [1.3, 1.95]],
};

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t) => 1 - (1 - t) ** 3;
const lerp = (a, b, t) => a + (b - a) * t;

export class CardTable {
  constructor(canvas, { onCardClick = () => {}, onFail = () => {} } = {}) {
    this.canvas = canvas;
    this.onCardClick = onCardClick;
    this.onFail = onFail;
    this.tweens = [];
    this.slots = [];
    this.frontCache = new Map();
    this.spreadId = null;
    this.drawCount = null;
    this.manual = false;
    this.raf = 0;
    this.hovered = -1;
    this.pointer = new THREE.Vector2(-10, -10);
    this.lightTarget = new THREE.Vector3(0, 2.6, 3);
    this.disposed = false;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer = renderer;

    const scene = new THREE.Scene();
    this.scene = scene;
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

    scene.add(new THREE.HemisphereLight(0xf3e6ff, 0x2a1838, 1.1));
    const key = new THREE.DirectionalLight(0xfff1dc, 1.1);
    key.position.set(-4, 10, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -9;
    key.shadow.camera.right = 9;
    key.shadow.camera.top = 9;
    key.shadow.camera.bottom = -9;
    scene.add(key);
    // Luz cálida que sigue al puntero.
    this.warm = new THREE.PointLight(0xffc27a, 5, 9, 1.6);
    this.warm.position.copy(this.lightTarget);
    scene.add(this.warm);

    this.clothTexture = new THREE.CanvasTexture(drawCloth());
    this.clothTexture.colorSpace = THREE.SRGBColorSpace;
    this.cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshStandardMaterial({ map: this.clothTexture, roughness: 0.95 }),
    );
    this.cloth.rotation.x = -Math.PI / 2;
    this.cloth.receiveShadow = true;
    scene.add(this.cloth);

    this.geometry = new RoundedBoxGeometry(CARD_W, CARD_H, CARD_D, 2, 0.12);
    this.edgeMaterial = new THREE.MeshStandardMaterial({ color: 0xc9a86a, metalness: 0.35, roughness: 0.45 });
    this.backTexture = new THREE.CanvasTexture(drawBack());
    this.backTexture.colorSpace = THREE.SRGBColorSpace;
    this.backTexture.anisotropy = 4;
    this.backMaterial = new THREE.MeshStandardMaterial({ map: this.backTexture, roughness: 0.6 });

    // Mazo sobre la mesa.
    this.pile = new THREE.Group();
    scene.add(this.pile);
    for (let i = 0; i < PILE; i++) {
      const card = this.makeCard(null);
      card.group.position.y = i * (CARD_D + 0.004);
      card.flip.rotation.z = Math.PI;
      this.pile.add(card.group);
    }

    this.raycaster = new THREE.Raycaster();
    this.tablePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    this.handleMove = (e) => this.pointerMove(e);
    this.handleLeave = () => {
      this.hovered = -1;
      this.pointer.set(-10, -10);
      this.canvas.style.cursor = '';
      this.kick();
    };
    this.handleClick = (e) => this.click(e);
    this.handleLost = (e) => {
      e.preventDefault();
      this.onFail();
    };
    canvas.addEventListener('pointermove', this.handleMove);
    canvas.addEventListener('pointerleave', this.handleLeave);
    canvas.addEventListener('click', this.handleClick);
    canvas.addEventListener('webglcontextlost', this.handleLost);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas.parentElement ?? canvas);

    // Cuando terminan de cargar las fuentes de Solbera, se redibujan las caras con ellas.
    document.fonts?.ready.then(() => {
      if (this.disposed) return;
      for (const entry of this.frontCache.values()) {
        drawFront(entry.card, entry.art, entry.canvas);
        entry.texture.needsUpdate = true;
      }
      this.kick();
    });

    this.setLayout('three');
    this.resize();
  }

  // ---------- cartas ----------

  frontMaterial(card) {
    if (!card) return this.backMaterial;
    let entry = this.frontCache.get(card.id);
    if (!entry) {
      const canvas = drawFront(card);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.55 });
      entry = { card, canvas, texture, material, art: null };
      this.frontCache.set(card.id, entry);
      loadArt(card.id).then((art) => {
        if (!art || this.disposed) return;
        entry.art = art;
        drawFront(card, art, canvas);
        texture.needsUpdate = true;
        this.kick();
      });
    }
    return entry.material;
  }

  /** group (posición, giro de invertida) → tilt (inclinación) → flip (volteo) → mesh (tumbada sobre la mesa). */
  makeCard(card) {
    const group = new THREE.Group();
    const tilt = new THREE.Group();
    const flip = new THREE.Group();
    const e = this.edgeMaterial;
    const mesh = new THREE.Mesh(this.geometry, [e, e, e, e, this.frontMaterial(card), this.backMaterial]);
    mesh.rotation.x = -Math.PI / 2;
    mesh.castShadow = true;
    flip.add(mesh);
    tilt.add(flip);
    group.add(tilt);
    return { group, tilt, flip, mesh };
  }

  pileTop() {
    return new THREE.Vector3(this.pile.position.x, PILE * (CARD_D + 0.004), this.pile.position.z);
  }

  setLayout(spreadId) {
    this.spreadId = spreadId;
    this.layout = LAYOUTS[spreadId] ?? LAYOUTS.three;
    this.placePile();
    this.fit();
  }

  /** El mazo va a la derecha de la tirada; en pantallas verticales, debajo, para que las cartas se vean más grandes. */
  placePile() {
    const xs = this.layout.map(([x]) => x);
    const zs = this.layout.map(([, z]) => z);
    if (this.camera.aspect < 1) this.pile.position.set(0, 0, Math.max(...zs) + CARD_H + 0.9);
    else this.pile.position.set(Math.max(...xs) + 3.4, 0, Math.max(...zs) + 0.4);
  }

  clearSlots() {
    for (const slot of this.slots) if (slot) this.scene.remove(slot.group);
    this.slots = [];
    this.tweens = [];
  }

  /** Reparte la carta `i` desde el mazo a su posición, boca abajo. */
  deal(i, draw, delay) {
    const card = this.makeCard(draw.card);
    const [x, z] = this.layout[i];
    const from = this.pileTop();
    card.group.position.copy(from);
    card.flip.rotation.z = Math.PI;
    card.group.rotation.y = draw.reversed ? Math.PI : 0;
    const startSpin = (Math.random() - 0.5) * 0.6;
    this.scene.add(card.group);
    const slot = { ...card, cardId: draw.card.id, reversed: draw.reversed, revealed: false, landAt: performance.now() + delay + DEAL.travel, hoverX: 0, hoverZ: 0, lift: 0 };
    this.slots[i] = slot;
    this.tween(delay, DEAL.travel, (t) => {
      const e = easeOut(t);
      card.group.position.set(lerp(from.x, x, e), from.y + Math.sin(Math.PI * t) * 1.4 + (1 - e) * 0.2, lerp(from.z, z, e));
      card.tilt.rotation.y = lerp(startSpin, 0, e);
    });
    return slot;
  }

  flipSlot(slot, up) {
    const start = Math.max(0, slot.landAt - performance.now());
    const from = slot.flip.rotation.z;
    const to = up ? 0 : Math.PI;
    slot.revealed = up;
    this.tween(start, DEAL.flip, (t) => {
      const e = easeInOut(t);
      slot.flip.rotation.z = lerp(from, to, e);
      slot.flip.position.y = Math.sin(Math.PI * t) * 1.1;
    });
  }

  riffle() {
    const cards = this.pile.children;
    cards.forEach((c, i) => {
      const side = i % 2 ? 1 : -1;
      const baseY = i * (CARD_D + 0.004);
      this.tween(0, DEAL.riffle, (t) => {
        const out = Math.sin(Math.PI * Math.min(1, t * 1.25));
        c.position.x = side * 1.25 * out;
        c.position.y = baseY + out * 0.35 + (side > 0 ? 0.04 : 0) * out;
        c.rotation.y = side * 0.18 * out;
      });
    });
  }

  // ---------- estado desde React ----------

  sync({ spreadId, draws, revealed, drawCount, manual }) {
    this.manual = manual;
    const now = performance.now();
    if (spreadId !== this.spreadId) {
      this.clearSlots();
      this.setLayout(spreadId);
    }
    if (drawCount !== this.drawCount) {
      const first = this.drawCount === null;
      this.drawCount = drawCount;
      if (!first && draws.every(Boolean)) {
        this.clearSlots();
        this.riffle();
        draws.forEach((d, i) => this.deal(i, d, DEAL.riffle + i * DEAL.step));
      }
    }
    draws.forEach((d, i) => {
      const slot = this.slots[i];
      if (!d) {
        if (slot) {
          this.scene.remove(slot.group);
          this.slots[i] = null;
        }
        return;
      }
      let s = slot;
      if (!s || s.cardId !== d.card.id) {
        if (s) this.scene.remove(s.group);
        s = this.deal(i, d, 0);
      }
      if (s.reversed !== d.reversed) {
        const from = s.group.rotation.y;
        const to = d.reversed ? Math.PI : 0;
        s.reversed = d.reversed;
        this.tween(0, 420, (t) => (s.group.rotation.y = lerp(from, to, easeInOut(t))));
      }
      if (!!revealed[i] !== s.revealed) {
        // Una lectura abierta del historial aparece ya colocada, sin esperar al reparto.
        if (revealed[i] && s.landAt > now + DEAL.travel) s.landAt = now;
        this.flipSlot(s, !!revealed[i]);
      }
    });
    this.slots.length = draws.length;
    this.kick();
  }

  // ---------- puntero ----------

  pointerFromEvent(e) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
  }

  pick() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const meshes = this.slots.map((s) => s?.mesh).filter(Boolean);
    const hit = this.raycaster.intersectObjects(meshes, false)[0];
    if (!hit) return { index: -1 };
    const index = this.slots.findIndex((s) => s?.mesh === hit.object);
    const local = hit.object.worldToLocal(hit.point.clone());
    return { index, u: local.x / (CARD_W / 2), v: local.y / (CARD_H / 2) };
  }

  pointerMove(e) {
    this.pointerFromEvent(e);
    const { index, u = 0, v = 0 } = this.pick();
    this.hovered = index;
    if (index >= 0) {
      const slot = this.slots[index];
      slot.hoverX = v * 0.16;
      slot.hoverZ = -u * 0.16;
    }
    const clickable = index >= 0 && this.manual && !this.slots[index].revealed;
    this.canvas.style.cursor = clickable ? 'pointer' : '';
    const at = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.tablePlane, at)) this.lightTarget.set(at.x, 2.6, at.z + 0.6);
    this.kick();
  }

  click(e) {
    this.pointerFromEvent(e);
    const { index } = this.pick();
    if (index >= 0) this.onCardClick(index);
  }

  // ---------- render a demanda ----------

  tween(delay, duration, update) {
    const start = performance.now() + delay;
    this.tweens.push({ start, duration, update });
    this.kick();
  }

  kick() {
    if (!this.raf && !this.disposed) this.raf = requestAnimationFrame((t) => this.tick(t));
  }

  tick(now) {
    this.raf = 0;
    if (this.disposed) return;
    this.tweens = this.tweens.filter((tw) => {
      const t = (now - tw.start) / tw.duration;
      if (t < 0) return true;
      tw.update(Math.min(1, t));
      return t < 1;
    });

    // Inclinación suave de la carta bajo el puntero y luz cálida que lo sigue.
    let moving = false;
    this.slots.forEach((s, i) => {
      if (!s) return;
      const hovered = i === this.hovered;
      const tx = hovered ? s.hoverX : 0;
      const tz = hovered ? s.hoverZ : 0;
      const ty = hovered ? 0.18 : 0;
      s.tilt.rotation.x = lerp(s.tilt.rotation.x, tx, 0.18);
      s.tilt.rotation.z = lerp(s.tilt.rotation.z, tz, 0.18);
      s.tilt.position.y = lerp(s.tilt.position.y, ty, 0.18);
      if (Math.abs(s.tilt.rotation.x - tx) + Math.abs(s.tilt.rotation.z - tz) + Math.abs(s.tilt.position.y - ty) > 0.001) moving = true;
    });
    this.warm.position.lerp(this.lightTarget, 0.15);
    if (this.warm.position.distanceTo(this.lightTarget) > 0.01) moving = true;

    this.renderer.render(this.scene, this.camera);
    if (this.tweens.length || moving) this.kick();
  }

  // ---------- tamaño y cámara ----------

  resize() {
    const parent = this.canvas.parentElement ?? this.canvas;
    const w = Math.max(1, parent.clientWidth);
    const h = Math.max(1, parent.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    if (this.layout) this.placePile();
    this.fit();
    this.kick();
  }

  /** Encaja la tirada y el mazo en la vista, mirando la mesa desde arriba y un poco de frente. */
  fit() {
    if (!this.layout) return;
    const xs = [...this.layout.map(([x]) => x), this.pile.position.x];
    const zs = [...this.layout.map(([, z]) => z), this.pile.position.z];
    const minX = Math.min(...xs) - CARD_W / 2 - 0.5;
    const maxX = Math.max(...xs) + CARD_W / 2 + 0.5;
    const minZ = Math.min(...zs) - CARD_H / 2 - 0.5;
    const maxZ = Math.max(...zs) + CARD_H / 2 + 0.5;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const halfW = (maxX - minX) / 2;
    const halfD = (maxZ - minZ) / 2;
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const tanV = Math.tan(vFov / 2);
    const tanH = tanV * this.camera.aspect;
    const elevation = THREE.MathUtils.degToRad(62);
    const dist = Math.max(halfW / tanH, (halfD * Math.sin(elevation)) / tanV) * 1.12 + 1;
    this.camera.position.set(cx, Math.sin(elevation) * dist, cz + Math.cos(elevation) * dist);
    this.camera.lookAt(cx, 0, cz);
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObserver.disconnect();
    this.canvas.removeEventListener('pointermove', this.handleMove);
    this.canvas.removeEventListener('pointerleave', this.handleLeave);
    this.canvas.removeEventListener('click', this.handleClick);
    this.canvas.removeEventListener('webglcontextlost', this.handleLost);
    this.geometry.dispose();
    this.cloth.geometry.dispose();
    this.cloth.material.dispose();
    this.clothTexture.dispose();
    this.edgeMaterial.dispose();
    this.backMaterial.dispose();
    this.backTexture.dispose();
    for (const entry of this.frontCache.values()) {
      entry.material.dispose();
      entry.texture.dispose();
    }
    this.frontCache.clear();
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
  }
}
