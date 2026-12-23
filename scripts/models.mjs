#!/usr/bin/env node
// npm run models: prepara los modelos 3D del taller a partir de los packs descargados en assets-src/models/
// (ignorado por git). Solo copia los modelos de la lista de abajo, los junta en un .glb por pack con las texturas
// compartidas una sola vez, pasa las texturas a WebP pequeñas y comprime la geometría con meshopt.
// Resultado: public/models/<pack>.glb y public/models/manifest.json (id → archivo y nodo, y tamaños para la barra).
//
// Packs (todos CC0):
//  - Quaternius · Fantasy Props MegaKit (versión gratis), glTF
//  - Quaternius · Ultimate RPG Items Pack, OBJ (se convierte con obj2gltf)
//  - Kay Lousberg · KayKit Adventurers (versión gratis), glTF: solo lo que no traen los de Quaternius
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, prune, weld, meshopt, mergeDocuments, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import obj2gltf from 'obj2gltf';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'assets-src/models');
const OUT = path.join(ROOT, 'public/models');
const TEXTURE_SIZE = 512;

// id en la web → archivo de origen. Añade aquí lo que se vaya usando (y nada más).
const PACKS = {
  props: {
    credit: 'Quaternius · Fantasy Props MegaKit (CC0)',
    kind: 'gltf',
    dir: 'fantasy-props-megakit/Exports/glTF',
    textures: ['fantasy-props-megakit/Textures'],
    models: {
      table: 'Table_Large',
      workbench: 'Workbench',
      candlestick: 'CandleStick',
      candlestick_triple: 'CandleStick_Triple',
      candle: 'Candle_1',
      candle_short: 'Candle_2',
      inkwell: 'SmallBottle',
      bottle: 'Bottle_1',
      book: 'Book_7',
      book_alt: 'Book_5',
      book_stack: 'Book_Stack_1',
      book_stand: 'BookStand',
      scroll: 'Scroll_1',
      scroll_alt: 'Scroll_2',
      shelf: 'Shelf_Simple',
      bookcase: 'Bookcase_2',
      potion: 'Potion_1',
      potion_alt: 'Potion_2',
      small_bottles: 'SmallBottles_1',
      chalice: 'Chalice',
      coins: 'Coin_Pile',
      lantern: 'Lantern_Wall',
      chest: 'Chest_Wood',
      pouch: 'Pouch_Large',
      key: 'Key_Gold',
      shield_wood: 'Shield_Wooden',
    },
  },
  items: {
    credit: 'Quaternius · Ultimate RPG Items Pack (CC0)',
    kind: 'obj',
    dir: 'ultimate-rpg-items/Ultimate RPG Items Pack - Aug 2019/OBJ',
    models: {
      sword: 'Sword',
      greatsword: 'Sword_big',
      dagger: 'Dagger',
      axe: 'Axe_small',
      greataxe: 'Axe_Double',
      warhammer: 'Hammer_Double',
      bow: 'Bow_Wooden',
      ring: 'Ring1',
      ring_alt: 'Ring2',
      ring_gem: 'Ring3',
      amulet: 'Necklace1',
      amulet_alt: 'Necklace2',
      armor: 'Armor_Metal',
      armor_leather: 'Armor_Leather',
      glove: 'Glove',
      crown: 'Crown',
      gem: 'Crystal1',
      gem_alt: 'Crystal2',
      gem_round: 'Crystal3',
      vial: 'Potion1_Filled',
      vial_alt: 'Potion4_Filled',
      parchment: 'Parchment',
      book_open: 'Book1_Open',
      chest_small: 'Chest_Closed',
    },
  },
  kaykit: {
    credit: 'Kay Lousberg · KayKit Adventurers (CC0)',
    kind: 'gltf',
    dir: 'kaykit-adventurers/KayKit_Adventurers_2.0_FREE/Assets/gltf',
    models: {
      staff: 'staff',
      wand: 'wand',
      crossbow: 'crossbow_1handed',
      shield_round: 'shield_round',
    },
  },
};

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

async function readModel(pack, file) {
  const dir = path.join(SRC, pack.dir);
  if (pack.kind === 'gltf') {
    // Los recursos (.bin y texturas) se buscan junto al .gltf y, si no están, en la carpeta de texturas del pack.
    const json = JSON.parse(fs.readFileSync(path.join(dir, `${file}.gltf`), 'utf8'));
    const resources = {};
    for (const { uri } of [...(json.buffers ?? []), ...(json.images ?? [])]) {
      if (!uri || uri.startsWith('data:')) continue;
      const found = [dir, ...(pack.textures ?? []).map((t) => path.join(SRC, t))].map((d) => path.join(d, decodeURIComponent(uri))).find((p) => fs.existsSync(p));
      if (!found) throw new Error(`${file}: falta ${uri}`);
      resources[uri] = new Uint8Array(fs.readFileSync(found));
    }
    return io.readJSON({ json, resources });
  }
  const glb = await obj2gltf(path.join(dir, `${file}.obj`), { binary: true, secure: true });
  return io.readBinary(new Uint8Array(glb));
}

// Texturas a WebP de ${TEXTURE_SIZE} px como máximo (los mapas de normales con más calidad, que el WebP los ensucia).
async function toWebP(doc) {
  const normals = new Set(doc.getRoot().listMaterials().map((m) => m.getNormalTexture()).filter(Boolean));
  const textures = doc.getRoot().listTextures();
  if (!textures.length) return;
  doc.createExtension(EXTTextureWebP).setRequired(true);
  for (const tex of textures) {
    const image = tex.getImage();
    const out = await sharp(Buffer.from(image))
      .resize(TEXTURE_SIZE, TEXTURE_SIZE, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: normals.has(tex) ? 92 : 80 })
      .toBuffer();
    tex.setImage(new Uint8Array(out)).setMimeType('image/webp').setURI(`${tex.getName() || 'texture'}.webp`);
  }
}

async function buildPack(id, pack) {
  const doc = new Document();
  doc.createBuffer();
  const scene = doc.createScene(id);
  for (const [modelId, file] of Object.entries(pack.models)) {
    const src = await readModel(pack, file);
    const before = new Set(doc.getRoot().listScenes());
    mergeDocuments(doc, src);
    // La escena que trae cada modelo pasa a ser un nodo con el id de la web, colgado de la escena del pack.
    const added = doc.getRoot().listScenes().filter((s) => !before.has(s));
    const holder = doc.createNode(modelId);
    for (const s of added) {
      for (const child of s.listChildren()) holder.addChild(child);
      s.dispose();
    }
    scene.addChild(holder);
  }
  doc.getRoot().setDefaultScene(scene);
  await doc.transform(
    unpartition(),
    dedup(),
    prune({ keepLeaves: false }),
    weld(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  await toWebP(doc);
  const file = `${id}.glb`;
  const bytes = await io.writeBinary(doc);
  fs.writeFileSync(path.join(OUT, file), bytes);
  return { file, bytes: bytes.byteLength, models: Object.keys(pack.models), credit: pack.credit };
}

if (!fs.existsSync(SRC)) {
  console.error(`No está ${path.relative(ROOT, SRC)}: descarga allí los packs (ver README, "Modelos 3D del taller").`);
  process.exit(1);
}
fs.mkdirSync(OUT, { recursive: true });
const manifest = { version: 1, files: {}, models: {} };
for (const [id, pack] of Object.entries(PACKS)) {
  const built = await buildPack(id, pack);
  manifest.files[built.file] = { bytes: built.bytes, credit: built.credit };
  for (const m of built.models) manifest.models[m] = { file: built.file, node: m };
  console.log(`${built.file.padEnd(12)} ${(built.bytes / 1024).toFixed(0).padStart(6)} KB  ${built.models.length} modelos`);
}
const total = Object.values(manifest.files).reduce((s, f) => s + f.bytes, 0);
manifest.totalBytes = total;
fs.writeFileSync(path.join(OUT, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`total        ${(total / 1024 / 1024).toFixed(2)} MB (objetivo < 4 MB)`);
if (total > 4 * 1024 * 1024) process.exitCode = 1;
