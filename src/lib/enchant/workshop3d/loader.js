// Carga los modelos del taller (public/models, generados con `npm run models`) con una barra de progreso real:
// el manifest dice cuántos bytes pesa cada archivo y aquí se cuentan los que van llegando.
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const BASE = `${import.meta.env?.BASE_URL ?? '/'}models/`;

async function fetchWithProgress(url, onBytes) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  if (!res.body?.getReader) {
    const buf = await res.arrayBuffer();
    onBytes(buf.byteLength);
    return buf;
  }
  const reader = res.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.byteLength;
    onBytes(value.byteLength);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out.buffer;
}

/**
 * Descarga y prepara los modelos. Devuelve un Map id → Object3D plantilla (para clonar).
 * onProgress(0..1) se llama a medida que llegan los bytes.
 */
export async function loadWorkshopModels({ onProgress = () => {}, signal } = {}) {
  const manifest = await (await fetch(`${BASE}manifest.json`, { signal })).json();
  const total = manifest.totalBytes || 1;
  let loaded = 0;
  const bump = (n) => {
    loaded += n;
    onProgress(Math.min(1, loaded / total));
  };
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const templates = new Map();
  await Promise.all(
    Object.keys(manifest.files).map(async (file) => {
      const buf = await fetchWithProgress(`${BASE}${file}`, bump);
      if (signal?.aborted) return;
      const gltf = await loader.parseAsync(buf, BASE);
      for (const child of [...gltf.scene.children]) templates.set(child.name, child);
    }),
  );
  onProgress(1);
  return { templates, manifest };
}

/** Libera geometrías, materiales y texturas de las plantillas (al salir del taller). */
export function disposeTemplates(templates) {
  const seen = new Set();
  for (const root of templates.values()) {
    root.traverse((o) => {
      if (!o.isMesh) return;
      for (const thing of [o.geometry, ...[o.material].flat()]) {
        if (!thing || seen.has(thing)) continue;
        seen.add(thing);
        if (thing.isMaterial) for (const v of Object.values(thing)) if (v?.isTexture && !seen.has(v)) (seen.add(v), v.dispose());
        thing.dispose();
      }
    });
  }
}
