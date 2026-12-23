// Partículas del taller con shader propio (sin sprites de terceros): puntos suaves de luz y runas.
// Un solo THREE.Points con un búfer fijo; cada efecto ocupa huecos libres. update(dt) dice si queda algo vivo,
// para que la escena siga dibujando solo mientras hace falta. Con "reducir movimiento" no se crea ninguno.
import * as THREE from 'three';
import { canvasTexture, drawRune, seeded } from './props.js';

const MAX = 900;
const GLYPHS = 8; // atlas de 4×2 runas; el glifo 0 es un punto de luz

function atlasTexture() {
  const rand = seeded(41);
  return canvasTexture(512, 256, (ctx, w, h) => {
    const cw = w / 4;
    const ch = h / 2;
    // 0: punto de luz
    const g = ctx.createRadialGradient(cw / 2, ch / 2, 0, cw / 2, ch / 2, cw / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.3, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cw, ch);
    // 1-7: runas
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.shadowColor = '#fff';
    ctx.shadowBlur = 14;
    for (let i = 1; i < GLYPHS; i++) {
      const x = (i % 4) * cw;
      const y = Math.floor(i / 4) * ch;
      drawRune(ctx, x + cw * 0.25, y + ch * 0.15, cw * 0.5, ch * 0.7, rand);
    }
  });
}

export class Particles {
  constructor(scene, { enabled = true } = {}) {
    this.enabled = enabled;
    this.scene = scene;
    this.pos = new Float32Array(MAX * 3);
    this.vel = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 3);
    this.data = new Float32Array(MAX * 4); // tamaño, alfa, glifo, vida restante
    this.life = new Float32Array(MAX);
    this.mode = new Uint8Array(MAX); // 0 libre, 1 chispa, 2 órbita, 3 sube hacia un punto
    this.orbit = new Float32Array(MAX * 4); // centro x/y/z y radio (modo 2) o destino (modo 3)
    this.age = new Float32Array(MAX);
    this.alive = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('pdata', new THREE.BufferAttribute(this.data, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, MAX);
    this.geo = geo;
    this.tex = atlasTexture();
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: { uAtlas: { value: this.tex }, uScale: { value: 600 } },
      vertexShader: /* glsl */ `
        attribute vec3 color;
        attribute vec4 pdata;
        uniform float uScale;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vGlyph;
        void main() {
          vColor = color;
          vAlpha = pdata.y;
          vGlyph = pdata.z;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = pdata.y > 0.0 ? pdata.x * uScale / -mv.z : 0.0;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vGlyph;
        void main() {
          vec2 cell = vec2(mod(vGlyph, 4.0), floor(vGlyph / 4.0));
          // fila 0 del canvas = mitad de arriba de la textura (flipY)
          vec2 uv = vec2((cell.x + gl_PointCoord.x) / 4.0, 1.0 - (cell.y + gl_PointCoord.y) / 2.0);
          float a = texture2D(uAtlas, uv).a * vAlpha;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vColor * a * 1.6, a);
        }
      `,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    scene.add(this.points);
  }

  setViewportHeight(px) {
    this.mat.uniforms.uScale.value = px * 0.7;
  }

  slot() {
    for (let i = 0; i < MAX; i++) if (!this.mode[i]) return i;
    return -1;
  }

  spawn(mode, p, v, color, size, life, glyph = 0, extra = null) {
    const i = this.slot();
    if (i < 0) return;
    this.mode[i] = mode;
    this.pos.set([p.x, p.y, p.z], i * 3);
    this.vel.set([v.x, v.y, v.z], i * 3);
    this.col.set([color.r, color.g, color.b], i * 3);
    this.data.set([size, 0, glyph, life], i * 4);
    this.life[i] = life;
    this.age[i] = 0;
    if (extra) this.orbit.set(extra, i * 4);
    this.alive++;
  }

  /** Polvo de luz que salta (al encajar un objeto, al caer una gema…). */
  burst(at, { count = 40, color = '#f3d38a', speed = 0.35, size = 0.012, life = 0.9, up = 0.4 } = {}) {
    if (!this.enabled) return;
    const c = new THREE.Color(color);
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.8);
      const v = { x: Math.cos(a) * s, y: up * (0.3 + Math.random()), z: Math.sin(a) * s };
      this.spawn(1, at, v, c, size * (0.6 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.6));
    }
  }

  /** Luz que sube desde `from` y se recoge en `to` (las monedas fundiéndose en el cuenco). */
  rise(from, to, { count = 60, color = '#ffd88a', size = 0.014, life = 1.3, spread = 0.06 } = {}) {
    if (!this.enabled) return;
    const c = new THREE.Color(color);
    for (let k = 0; k < count; k++) {
      const p = { x: from.x + (Math.random() - 0.5) * spread, y: from.y + Math.random() * 0.03, z: from.z + (Math.random() - 0.5) * spread };
      this.spawn(3, p, { x: 0, y: 0.15 + Math.random() * 0.2, z: 0 }, c, size * (0.6 + Math.random()), life * (0.7 + Math.random() * 0.5), 0, [to.x, to.y, to.z, 0]);
    }
  }

  /** Runas que giran envolviendo un objeto y suben (el pergamino quemándose, el objeto terminado). */
  swirl(center, { count = 70, color = '#f3d38a', radius = 0.2, size = 0.035, life = 2.2, runes = true } = {}) {
    if (!this.enabled) return;
    const c = new THREE.Color(color);
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2;
      const r = radius * (0.7 + Math.random() * 0.5);
      const p = { x: center.x + Math.cos(a) * r, y: center.y + Math.random() * 0.08, z: center.z + Math.sin(a) * r };
      const glyph = runes && Math.random() < 0.6 ? 1 + Math.floor(Math.random() * (GLYPHS - 1)) : 0;
      const spin = (1.6 + Math.random() * 1.2) * (Math.random() < 0.85 ? 1 : -1);
      this.spawn(2, p, { x: spin, y: 0.06 + Math.random() * 0.12, z: a }, c, glyph ? size : size * 0.4, life * (0.7 + Math.random() * 0.5), glyph, [center.x, center.y, center.z, r]);
    }
  }

  /** Avanza dt segundos. Devuelve true si queda alguna partícula viva. */
  update(dt) {
    if (!this.alive) return false;
    let alive = 0;
    for (let i = 0; i < MAX; i++) {
      const m = this.mode[i];
      if (!m) continue;
      const i3 = i * 3;
      const i4 = i * 4;
      this.age[i] += dt;
      const t = this.age[i] / this.life[i];
      if (t >= 1) {
        this.mode[i] = 0;
        this.data[i4 + 1] = 0;
        continue;
      }
      alive++;
      if (m === 1) {
        this.vel[i3 + 1] -= 0.6 * dt; // un poco de gravedad
        this.vel[i3] *= 1 - 1.8 * dt;
        this.vel[i3 + 2] *= 1 - 1.8 * dt;
        this.pos[i3] += this.vel[i3] * dt;
        this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
        this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      } else if (m === 2) {
        // órbita alrededor del centro, cerrándose y subiendo
        this.vel[i3 + 2] += this.vel[i3] * dt;
        const r = this.orbit[i4 + 3] * (1 - t * 0.55);
        this.pos[i3] = this.orbit[i4] + Math.cos(this.vel[i3 + 2]) * r;
        this.pos[i3 + 2] = this.orbit[i4 + 2] + Math.sin(this.vel[i3 + 2]) * r;
        this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
      } else if (m === 3) {
        // sube y se recoge hacia el destino
        const k = Math.min(1, 2.2 * dt);
        this.pos[i3] += (this.orbit[i4] - this.pos[i3]) * k * t;
        this.pos[i3 + 2] += (this.orbit[i4 + 2] - this.pos[i3 + 2]) * k * t;
        this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
      }
      // Alfa: entra rápido y se apaga despacio
      this.data[i4 + 1] = Math.min(1, t * 6) * (1 - t) ** 1.3;
    }
    this.alive = alive;
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.geo.attributes.pdata.needsUpdate = true;
    return alive > 0;
  }

  dispose() {
    this.scene.remove(this.points);
    this.geo.dispose();
    this.mat.dispose();
    this.tex.dispose();
  }
}
