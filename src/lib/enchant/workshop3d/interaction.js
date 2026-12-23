// Gestos sobre la mesa 3D: coger y arrastrar, zonas donde soltar (brillan y atraen), devolver a su sitio,
// mantener pulsado (con progreso que se vacía al soltar), clic y doble clic. En pantallas táctiles se toca
// para coger y se toca para soltar. No sabe nada del ritual: avisa con callbacks y la escena decide.
import * as THREE from 'three';

const TAP_MS = 320;
const TAP_PX = 10;
const SNAP = 1.35; // radios de zona dentro de los que se suelta
const MAGNET = 2.4; // radios de zona dentro de los que empieza a atraer

const lerp = (a, b, t) => a + (b - a) * t;

export class Interaction {
  /**
   * @param {{ canvas: HTMLCanvasElement, camera: THREE.Camera, planeY: number, onChange: () => void,
   *           onDrop?: (dragId: string, zoneId: string) => boolean, onHover?: (info: object|null) => void,
   *           onPick?: (dragId: string) => void }} opts
   */
  constructor({ canvas, camera, planeY, onChange, onDrop = () => false, onHover = () => {}, onPick = () => {}, onRelease = () => {} }) {
    this.canvas = canvas;
    this.camera = camera;
    this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
    this.planeY = planeY;
    this.onChange = onChange;
    this.onDrop = onDrop;
    this.onHover = onHover;
    this.onPick = onPick;
    this.onRelease = onRelease;
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.draggables = new Map();
    this.zones = new Map();
    this.holds = new Map();
    this.clicks = new Map();
    this.drag = null; // { id, target: Vector3, touch }
    this.hold = null; // { id, progress, pressed }
    this.returning = []; // objetos volviendo a casa
    this.hovered = null;
    this.down = null;
    this.enabled = true;
    // Gesto sobre la mesa vacía (trazar la runa, deslizar la mesa en el móvil): lo decide quien lo registra
    this.background = null; // (e, point) => { move(e, point), up(e) } | null
    this.gesture = null;

    this.onPointerDown = (e) => this.pointerDown(e);
    this.onPointerMove = (e) => this.pointerMove(e);
    this.onPointerUp = (e) => this.pointerUp(e);
    this.onDblClick = (e) => this.dblClick(e);
    this.onLeave = () => this.setHovered(null);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    // En window: se puede arrastrar desde el libro (HTML encima del lienzo) hasta la mesa
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    canvas.addEventListener('dblclick', this.onDblClick);
    canvas.addEventListener('pointerleave', this.onLeave);
  }

  // ---- Registro --------------------------------------------------------------------------------------------

  /** Objeto que se puede coger. `home` es dónde vuelve; `lift`, cuánto se levanta al cogerlo. */
  addDraggable(id, object, { enabled = () => true, label = '', lift = 0.12, homeY = object.position.y } = {}) {
    tag(object, id);
    this.draggables.set(id, { id, object, enabled, label, lift, home: object.position.clone(), homeRot: object.rotation.clone(), homeY });
  }

  setHome(id, position, rotation) {
    const d = this.draggables.get(id);
    if (!d) return;
    d.home.copy(position);
    if (rotation) d.homeRot.copy(rotation);
  }

  removeDraggable(id) {
    if (this.drag?.id === id) this.drag = null;
    this.draggables.delete(id);
    this.returning = this.returning.filter((r) => r.id !== id);
  }

  /** Zona donde soltar. `accepts(dragId)` dice qué admite; `glow` (malla con material.opacity) brilla. */
  addZone(id, { position, radius = 0.08, accepts = () => true, glow = null, active = () => true }) {
    this.zones.set(id, { id, position: position.clone(), radius, accepts, glow, active, level: 0 });
  }

  removeZone(id) {
    this.zones.delete(id);
  }

  /** Mantener pulsado sobre unos objetos. `duration` en segundos; al soltar se vacía a `decay` por segundo. */
  addHold(id, { objects, enabled = () => true, duration = 1.5, decay = 0.6, label = '', onProgress = () => {}, onComplete = () => {}, onDouble = null, onPress = () => {}, onRelease = () => {} }) {
    this.holds.set(id, { id, objects, enabled, duration, decay, label, onProgress, onComplete, onDouble, onPress, onRelease, progress: 0 });
  }

  removeHold(id) {
    if (this.hold?.id === id) this.hold = null;
    this.holds.delete(id);
  }

  /** Clic simple (el libro, el reloj de arena…). */
  addClick(id, { objects, enabled = () => true, label = '', onClick }) {
    this.clicks.set(id, { id, objects, enabled, label, onClick });
  }

  // ---- Puntero ---------------------------------------------------------------------------------------------

  setPointer(e) {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
  }

  planePoint(y = this.planeY) {
    this.plane.constant = -y;
    const p = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(this.plane, p) ? p : null;
  }

  /** Qué hay bajo el puntero: { kind: 'drag'|'hold'|'click', id } del objeto más cercano, o null. */
  pick() {
    const candidates = [];
    for (const d of this.draggables.values()) if (d.enabled() && d.object.visible && !(this.drag?.id === d.id)) candidates.push([d.object, { kind: 'drag', id: d.id, label: d.label }]);
    for (const h of this.holds.values()) if (h.enabled()) for (const o of h.objects()) if (o?.visible) candidates.push([o, { kind: 'hold', id: h.id, label: h.label }]);
    for (const c of this.clicks.values()) if (c.enabled()) for (const o of c.objects()) if (o?.visible) candidates.push([o, { kind: 'click', id: c.id, label: c.label }]);
    let best = null;
    for (const [object, info] of candidates) {
      const hit = this.raycaster.intersectObject(object, true)[0];
      if (hit && (!best || hit.distance < best.distance)) best = { distance: hit.distance, ...info };
    }
    return best;
  }

  pointerDown(e) {
    if (!this.enabled || e.button > 0) return;
    this.setPointer(e);
    const touch = e.pointerType === 'touch';
    this.down = { x: e.clientX, y: e.clientY, t: performance.now(), touch };
    // Táctil: si ya hay algo cogido, este toque es para soltarlo
    if (this.drag?.touch) return;
    const hit = this.pick();
    if (!hit) {
      const g = this.background?.(e, this.planePoint(this.planeY));
      if (g) {
        this.gesture = g;
        this.canvas.setPointerCapture?.(e.pointerId);
      }
      return;
    }
    if (hit.kind === 'drag') {
      if (touch) {
        this.down.pickTap = hit.id; // se coge al levantar el dedo (si fue un toque)
        return;
      }
      this.startDrag(hit.id, false);
      this.canvas.setPointerCapture?.(e.pointerId);
    } else if (hit.kind === 'hold') {
      const h = this.holds.get(hit.id);
      this.hold = { id: hit.id, pressed: true };
      h.onPress();
      this.onChange();
    } else if (hit.kind === 'click') {
      this.down.click = hit.id;
    }
  }

  startDrag(id, touch) {
    const d = this.draggables.get(id);
    if (!d) return;
    this.returning = this.returning.filter((r) => r.id !== id);
    this.drag = { id, touch, target: d.object.position.clone().setY(d.homeY + d.lift), aim: null };
    this.canvas.style.cursor = touch ? '' : 'grabbing';
    this.onPick(id);
    this.onChange();
  }

  pointerMove(e) {
    if (!this.enabled) return;
    this.setPointer(e);
    this.lastPointer = { clientX: e.clientX, clientY: e.clientY, target: e.target };
    if (this.gesture) {
      this.gesture.move?.(e, this.planePoint(this.planeY));
      this.onChange();
      return;
    }
    if (this.drag && !this.drag.touch) {
      const d = this.draggables.get(this.drag.id);
      const p = this.planePoint(d.homeY + d.lift);
      if (p) this.drag.target.copy(p);
      // La zona se decide por el punto de la mesa bajo el puntero, que es lo que ve el usuario
      // (el objeto va levantado, y su sombra en planta queda más cerca de la cámara)
      const aim = this.planePoint(this.planeY);
      if (aim) this.drag.aim = aim;
      this.onChange();
      return;
    }
    if (this.hold?.pressed) return;
    if (e.target !== this.canvas) return this.setHovered(null);
    const hit = this.pick();
    this.setHovered(hit, e);
    this.canvas.style.cursor = hit ? (hit.kind === 'drag' ? 'grab' : 'pointer') : '';
  }

  pointerUp(e) {
    if (this.gesture) {
      const g = this.gesture;
      this.gesture = null;
      this.down = null;
      g.up?.(e);
      this.onChange();
      return;
    }
    if (!this.down && !this.drag && !this.hold) return;
    const down = this.down;
    this.down = null;
    const tap = down && performance.now() - down.t < TAP_MS && Math.hypot(e.clientX - down.x, e.clientY - down.y) < TAP_PX;

    if (this.hold?.pressed) {
      const h = this.holds.get(this.hold.id);
      this.hold.pressed = false;
      h?.onRelease();
      this.refreshHover();
      this.onChange();
    }

    // Táctil: tocar para coger y tocar para soltar
    if (down?.touch) {
      if (!tap) return;
      this.setPointer(e);
      if (this.drag?.touch) {
        const d = this.draggables.get(this.drag.id);
        this.release(this.planePoint(this.planeY));
      } else if (down.pickTap) {
        this.startDrag(down.pickTap, true);
      } else if (down.click) {
        this.clicks.get(down.click)?.onClick();
      }
      return;
    }

    if (this.drag) {
      // Se suelta en la zona a la que apunta el puntero sobre la mesa, o donde se ve el objeto (ya atraído)
      const d = this.draggables.get(this.drag.id);
      const seen = d ? d.object.position.clone() : this.drag.target;
      const aim = this.drag.aim;
      this.release(aim && this.nearestZone(this.drag.id, aim, SNAP) ? aim : seen);
      this.canvas.style.cursor = '';
      return;
    }
    if (down?.click && tap) this.clicks.get(down.click)?.onClick();
  }

  dblClick(e) {
    this.setPointer(e);
    const hit = this.pick();
    if (hit?.kind === 'hold') this.holds.get(hit.id)?.onDouble?.();
  }

  /** Suelta lo que se arrastra cerca de `point`: en la zona que lo acepte, o de vuelta a casa. */
  release(point) {
    const drag = this.drag;
    this.drag = null;
    const d = this.draggables.get(drag.id);
    const zone = point ? this.nearestZone(drag.id, point, SNAP) : null;
    for (const z of this.zones.values()) z.level = 0;
    let accepted = false;
    if (zone) accepted = !!this.onDrop(drag.id, zone.id);
    if (!accepted && d) this.returning.push({ id: d.id, from: d.object.position.clone(), fromRot: d.object.rotation.clone(), t: 0 });
    this.onRelease(drag.id, accepted);
    this.onChange();
  }

  /** Cancela lo que esté cogido (Escape, cambio de paso) y lo devuelve a su sitio. */
  cancel() {
    if (this.gesture) {
      this.gesture.up?.(null);
      this.gesture = null;
    }
    if (this.drag) this.release(null);
    if (this.hold) this.hold.pressed = false;
  }

  nearestZone(dragId, point, factor) {
    let best = null;
    for (const z of this.zones.values()) {
      if (!z.active() || !z.accepts(dragId)) continue;
      const dist = Math.hypot(point.x - z.position.x, point.z - z.position.z);
      if (dist < z.radius * factor && (!best || dist < best.dist)) best = { ...z, dist };
    }
    return best;
  }

  setHovered(hit, e) {
    const key = hit ? `${hit.kind}:${hit.id}` : null;
    if (key === this.hoveredKey) {
      if (hit && e) this.onHover({ ...hit, x: e.clientX, y: e.clientY });
      return;
    }
    this.hoveredKey = key;
    this.hovered = hit;
    this.onHover(hit && e ? { ...hit, x: e.clientX, y: e.clientY } : null);
    this.onChange();
  }

  /** Vuelve a mirar qué hay bajo el puntero (tras un cambio de paso, lo que se podía coger puede dejar de poder). */
  refreshHover() {
    if (!this.hovered || this.drag || this.hold?.pressed || !this.lastPointer) return;
    this.setPointer(this.lastPointer);
    const hit = this.pick();
    this.setHovered(hit, this.lastPointer);
    this.canvas.style.cursor = hit ? (hit.kind === 'drag' ? 'grab' : 'pointer') : '';
  }

  isHovered(kind, id) {
    return this.hovered?.kind === kind && this.hovered?.id === id;
  }

  // ---- Animación -------------------------------------------------------------------------------------------

  /** Avanza dt segundos (posiciones, brillos y mantener pulsado). Devuelve true si algo sigue moviéndose. */
  update(dt) {
    let busy = false;
    // Lo que se arrastra sigue al puntero, atraído por la zona más cercana que lo acepte
    if (this.drag) {
      const d = this.draggables.get(this.drag.id);
      if (d) {
        const target = this.drag.target.clone();
        const zone = this.nearestZone(this.drag.id, this.drag.aim ?? target, MAGNET);
        if (zone) {
          const pull = Math.max(0, 1 - zone.dist / (zone.radius * MAGNET)) ** 1.5;
          target.x = lerp(target.x, zone.position.x, pull * 0.8);
          target.z = lerp(target.z, zone.position.z, pull * 0.8);
        }
        if (this.drag.touch) target.copy(d.home).setY(d.homeY + d.lift);
        const k = Math.min(1, dt * 18);
        d.object.position.lerp(target, k);
        d.object.rotation.x = lerp(d.object.rotation.x, d.homeRot.x, k);
        d.object.rotation.z = lerp(d.object.rotation.z, d.homeRot.z, k);
        busy ||= d.object.position.distanceTo(target) > 0.0005;
        for (const z of this.zones.values()) {
          const want = z.active() && z.accepts(this.drag.id) ? (zone?.id === z.id ? 1 : 0.35) : 0;
          z.level = lerp(z.level, want, Math.min(1, dt * 10));
        }
      }
    }
    // Brillo de las zonas
    for (const z of this.zones.values()) {
      if (!this.drag) z.level = lerp(z.level, 0, Math.min(1, dt * 8));
      if (z.glow) z.glow.material.opacity = z.level * 0.9;
      busy ||= z.level > 0.01 && !this.drag ? true : false;
    }
    busy ||= !!this.drag;
    // Vuelta suave a casa
    this.returning = this.returning.filter((r) => {
      const d = this.draggables.get(r.id);
      if (!d) return false;
      r.t = Math.min(1, r.t + dt / 0.45);
      const e = 1 - (1 - r.t) ** 3;
      d.object.position.lerpVectors(r.from, d.home, e);
      d.object.position.y += Math.sin(e * Math.PI) * 0.05;
      d.object.rotation.set(lerp(r.fromRot.x, d.homeRot.x, e), lerp(r.fromRot.y, d.homeRot.y, e), lerp(r.fromRot.z, d.homeRot.z, e));
      return r.t < 1;
    });
    busy ||= this.returning.length > 0;
    // Mantener pulsado: se llena mientras se pulsa y se vacía poco a poco al soltar (en tiempo real, aunque
    // el equipo dibuje pocos fotogramas)
    const now = performance.now();
    const hdt = Math.min(0.25, this.lastHold ? (now - this.lastHold) / 1000 : dt);
    this.lastHold = now;
    for (const h of this.holds.values()) {
      const pressed = this.hold?.id === h.id && this.hold.pressed && h.enabled();
      if (pressed) h.progress = Math.min(1, h.progress + hdt / h.duration);
      else if (h.progress > 0) h.progress = Math.max(0, h.progress - hdt * h.decay);
      else continue;
      h.onProgress(h.progress, pressed);
      busy = true;
      if (h.progress >= 1) {
        h.progress = 0;
        if (this.hold?.id === h.id) this.hold = null;
        h.onComplete();
      }
    }
    return busy;
  }

  resetHold(id) {
    const h = this.holds.get(id);
    if (h) h.progress = 0;
  }

  dispose() {
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.canvas.removeEventListener('dblclick', this.onDblClick);
    this.canvas.removeEventListener('pointerleave', this.onLeave);
  }
}

function tag(object, id) {
  object.userData.interactiveId = id;
}
