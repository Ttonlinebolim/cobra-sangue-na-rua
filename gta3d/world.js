import * as THREE from 'three';
import { box, cyl, sph, mergeGeos, makeFacadeTexture, makeRoadTexture, makeSidewalkTexture, makeSkyTexture, makeSignTexture } from './models.js';

const ROAD = 16, BLOCK = 42, STEP = ROAD + BLOCK, GRID = 7;
const WORLD = ROAD + GRID * STEP + ROAD;
const SW = 2.6;

function rndSeed(s) { let st = s >>> 0 || 1; return () => { st = (st * 1664525 + 1013904223) >>> 0; return st / 4294967296; }; }

export const CITY = {
  ROAD, BLOCK, STEP, GRID, WORLD,
  buildings: [],
  lamps: [],
  trees: [],
  props: [],
  lanePoints: [],
  sidewalks: [],
  landmarks: {
    garage:    { bx: 3, by: 6, name: 'GARAGEM DO SUL' },
    alley:     { bx: 4, by: 6, name: 'BECO DO MARCO' },
    financial: { bx: 6, by: 2, name: 'DISTRITO FINANCEIRO' },
    club:      { bx: 2, by: 2, name: 'CLUBE LOBO' },
    tower:     { bx: 6, by: 0, name: 'TORRE LUCIANO' },
    docks:     { bx: 6, by: 6, name: 'DOCAS' },
    park1:     { bx: 1, by: 4, name: 'PRAÇA UNION' },
    park2:     { bx: 4, by: 3, name: 'JARDIM DO SUL' }
  }
};

CITY.blockOrigin = (bx, by) => ({ x: ROAD + bx * STEP, y: ROAD + by * STEP });
CITY.roadCenter = i => ROAD / 2 + i * STEP;
CITY.blockCenter = (bx, by) => {
  const o = CITY.blockOrigin(bx, by);
  return { x: o.x + BLOCK / 2, y: o.y + BLOCK / 2 };
};
CITY.landmarkPos = key => {
  const l = CITY.landmarks[key];
  return CITY.blockCenter(l.bx, l.by);
};

function scaleBoxUV(g, w, h, d) {
  const uv = g.attributes.uv;
  const uScale = 1 / 4.2, vScale = 1 / 4.2;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * w * uScale, uv.getY(i) * h * vScale);
  }
  uv.needsUpdate = true;
  return g;
}

export function buildCity(scene, quality = 'alto') {
  const rnd = rndSeed(2027);
  CITY.buildings.length = 0; CITY.lamps.length = 0; CITY.trees.length = 0;
  CITY.props.length = 0; CITY.lanePoints.length = 0; CITY.sidewalks.length = 0;

  const group = new THREE.Group();
  scene.add(group);

  // Ground base (fallback under model)
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD + 120, WORLD + 120),
    new THREE.MeshStandardMaterial({ color: 0x2a2f35, roughness: 0.95, metalness: 0.02 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(WORLD / 2, -0.02, WORLD / 2);
  ground.receiveShadow = true;
  group.add(ground);

  // Colisões estáticas da cidade NYC (baked do GLB)
  const NYC = [{"name":"quadra_0_0","x":-0.2,"z":-16.2,"w":58.4,"d":43.4,"h":48.93},{"name":"quadra_0_1","x":-0.2,"z":44.8,"w":58.4,"d":43.4,"h":39.32},{"name":"quadra_0_2","x":-0.2,"z":105.8,"w":58.4,"d":43.4,"h":39.83},{"name":"quadra_0_3","x":-0.2,"z":166.8,"w":58.4,"d":43.4,"h":39.61},{"name":"quadra_0_4","x":-0.2,"z":227.8,"w":58.4,"d":43.4,"h":41.56},{"name":"quadra_0_5","x":-0.2,"z":288.8,"w":58.4,"d":43.4,"h":42.82},{"name":"quadra_0_6","x":-0.2,"z":349.8,"w":58.4,"d":43.4,"h":47.56},{"name":"quadra_0_7","x":-0.2,"z":410.8,"w":58.4,"d":43.4,"h":36.19},{"name":"quadra_1_0","x":75.8,"z":-16.2,"w":58.4,"d":43.4,"h":36.07},{"name":"quadra_1_1","x":75.8,"z":44.8,"w":58.4,"d":43.4,"h":199.58},{"name":"quadra_1_2","x":75.8,"z":105.8,"w":58.4,"d":43.4,"h":195.11},{"name":"quadra_1_3","x":75.8,"z":166.8,"w":58.4,"d":43.4,"h":175.61},{"name":"quadra_1_4","x":75.8,"z":227.8,"w":58.4,"d":43.4,"h":50.31},{"name":"quadra_1_5","x":75.8,"z":288.8,"w":58.4,"d":43.4,"h":52.74},{"name":"quadra_1_6","x":75.8,"z":349.8,"w":58.4,"d":43.4,"h":53.47},{"name":"quadra_1_7","x":75.8,"z":410.8,"w":58.4,"d":43.4,"h":49.34},{"name":"quadra_2_0","x":151.8,"z":-16.2,"w":58.4,"d":43.4,"h":37.27},{"name":"quadra_2_1","x":151.8,"z":44.8,"w":58.4,"d":43.4,"h":152.22},{"name":"quadra_2_2","x":151.8,"z":105.8,"w":58.4,"d":43.4,"h":162.58},{"name":"quadra_2_3","x":151.8,"z":166.8,"w":58.4,"d":43.4,"h":168.84},{"name":"quadra_2_4","x":151.8,"z":227.8,"w":58.4,"d":43.4,"h":42.41},{"name":"quadra_2_5","x":151.8,"z":288.8,"w":58.4,"d":43.4,"h":6.5},{"name":"quadra_2_6","x":151.8,"z":349.8,"w":58.4,"d":43.4,"h":6.5},{"name":"quadra_2_7","x":151.8,"z":410.8,"w":58.4,"d":43.4,"h":42.55},{"name":"quadra_3_0","x":227.8,"z":-16.2,"w":58.4,"d":43.4,"h":51.53},{"name":"quadra_3_1","x":227.8,"z":44.8,"w":58.4,"d":43.4,"h":199.7},{"name":"quadra_3_2","x":227.8,"z":105.8,"w":58.4,"d":43.4,"h":197.1},{"name":"quadra_3_3","x":227.8,"z":166.8,"w":58.4,"d":43.4,"h":200.38},{"name":"quadra_3_4","x":227.8,"z":227.8,"w":58.4,"d":43.4,"h":50.7},{"name":"quadra_3_5","x":227.8,"z":288.8,"w":58.4,"d":43.4,"h":6.5},{"name":"quadra_3_6","x":227.8,"z":349.8,"w":58.4,"d":43.4,"h":6.5},{"name":"quadra_3_7","x":227.8,"z":410.8,"w":58.4,"d":43.4,"h":45.08},{"name":"quadra_4_0","x":303.8,"z":-16.2,"w":58.4,"d":43.4,"h":46.99},{"name":"quadra_4_1","x":303.8,"z":44.8,"w":58.4,"d":43.4,"h":148.19},{"name":"quadra_4_2","x":303.8,"z":105.8,"w":58.4,"d":43.4,"h":176.39},{"name":"quadra_4_3","x":303.8,"z":166.8,"w":58.4,"d":43.4,"h":147.42},{"name":"quadra_4_4","x":303.8,"z":227.8,"w":58.4,"d":43.4,"h":42.3},{"name":"quadra_4_5","x":303.8,"z":288.8,"w":58.4,"d":43.4,"h":44.54},{"name":"quadra_4_6","x":303.8,"z":349.8,"w":58.4,"d":43.4,"h":53.3},{"name":"quadra_4_7","x":303.8,"z":410.8,"w":58.4,"d":43.4,"h":50.59},{"name":"quadra_5_0","x":379.8,"z":-16.2,"w":58.4,"d":43.4,"h":47.59},{"name":"quadra_5_1","x":379.8,"z":44.8,"w":58.4,"d":43.4,"h":47.06},{"name":"quadra_5_2","x":379.8,"z":105.8,"w":58.4,"d":43.4,"h":48.82},{"name":"quadra_5_3","x":379.8,"z":166.8,"w":58.4,"d":43.4,"h":52.7},{"name":"quadra_5_4","x":379.8,"z":227.8,"w":58.4,"d":43.4,"h":41.77},{"name":"quadra_5_5","x":379.8,"z":288.8,"w":58.4,"d":43.4,"h":48.14},{"name":"quadra_5_6","x":379.8,"z":349.8,"w":58.4,"d":43.4,"h":47.85},{"name":"quadra_5_7","x":379.8,"z":410.8,"w":58.4,"d":43.4,"h":50.98}];
  for (const b of NYC) CITY.buildings.push({ x:b.x, z:b.z, w:b.w, d:b.d, h:b.h, style:'nyc', topH:b.h });

  // Load NYC GLB model (visual)
  const modelUrl = './assets/cidade_ny.glb';
  import('./vendor/GLTFLoader.js').then(mod => {
    const loader = new mod.GLTFLoader();
    loader.load(modelUrl, (gltf) => {
      const root = gltf.scene;
      root.position.set(WORLD / 2, 0, WORLD / 2);
      root.traverse((obj) => {
        if (obj.isMesh) {
          obj.receiveShadow = true;
          obj.castShadow = obj.name && obj.name.startsWith('quadra_');
          if (obj.material) { obj.material.roughness = Math.min(0.95, obj.material.roughness ?? 0.8); obj.material.metalness = Math.min(0.2, obj.material.metalness ?? 0.05); }
        }
      });
      group.add(root);
      console.log('[city] GLB NYC carregado');
    }, undefined, (err)=>{ console.warn('[city] GLB load failed', err); });
  }).catch(err=>console.warn('[city] GLTFLoader import failed', err));

  const facadeStyles = ['glass', 'brick', 'deco', 'warehouse', 'club'];
  const facadeTex = {};
  for (const st of facadeStyles) facadeTex[st] = makeFacadeTexture(st, st.length * 11);
  const styleParts = {};
  for (const st of facadeStyles) styleParts[st] = [];
  const roofParts = [];
  const trimParts = [];
  const corniceParts = [];
  const pilasterParts = [];
  const podiumParts = [];
  const awningParts = [];
  const accentParts = [];
  const signMeshes = [];

  const TINTS = {
    glass: [0xffffff, 0xdce9f5, 0xc6dbea, 0xeaf2f8, 0xbfd3e4, 0xd3e2ee, 0xcfe0d8],
    brick: [0xffffff, 0xf0d6c2, 0xe2bea8, 0xe8d3be, 0xd4ac96, 0xf2dfcd, 0xd9c0b0],
    deco: [0xffffff, 0xf1e4cc, 0xe3d8bf, 0xf6e9d4, 0xd6ceb8, 0xeae0cd],
    warehouse: [0xffffff, 0xded9cd, 0xcfc8ba, 0xe7e0d1, 0xc9c3b5],
    club: [0xffffff, 0xe7cfe0, 0xd5bcd9, 0xefd8e9, 0xcbb8d8]
  };
  const TRIM_COLORS = [0x9a9284, 0xb3aa99, 0x7a828c, 0xc4b9a4, 0x6f7480, 0xa89882];
  const AWNING_COLORS = [0x9e2b2b, 0x1f5a7a, 0x2c6b46, 0xb27a24, 0x6c3272, 0x364150];

  function addBuilding(x, z, w, d, h, style, opts = {}) {
    const seed = (Math.floor(x * 73 + z * 151 + w * 37 + d * 91 + h * 17) ^ (style.length * 9973)) >>> 0 || 1;
    const r = rndSeed(seed);
    const b = { x, z, w, d, h, style, neon: opts.neon || null, helipad: !!opts.helipad, seed };
    CITY.buildings.push(b);
    const cx = x + w / 2, cz = z + d / 2;
    const pal = TINTS[style] || TINTS.brick;
    const tint = pal[Math.floor(r() * pal.length)];
    const trimCol = TRIM_COLORS[Math.floor(r() * TRIM_COLORS.length)];
    const bodyH = h;

    const g = box(w, bodyH, d, cx, bodyH / 2, cz);
  // janelas em relevo (profundidade) para leitura mais realista
  if (style !== 'warehouse' && w > 12 && d > 12) {
    const rows = Math.max(2, Math.floor(bodyH / 5.2));
    const cols = Math.max(2, Math.floor(w / 5.2));
    for (let rr = 1; rr < rows; rr++) {
      const yy = rr * (bodyH / rows);
      for (let cc = 1; cc < cols; cc++) {
        const xx = x + cc * (w / cols);
        pilasterParts.push({ geo: box(1.1, 0.9, 0.12, xx, yy, z - 0.08), col: 0x1b2b3a });
        pilasterParts.push({ geo: box(1.1, 0.9, 0.12, xx, yy, z + d + 0.08), col: 0x1b2b3a });
      }
    }
  }
    scaleBoxUV(g, w, bodyH, d);
    const uv = g.attributes.uv;
    const du = r() * 0.9, dv = r() * 0.9;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + du, uv.getY(i) + dv);
    styleParts[style].push({ geo: g, col: tint });
    roofParts.push(box(w + 0.25, 0.3, d + 0.25, cx, bodyH + 0.15, cz));
    corniceParts.push({ geo: box(w + 0.45, 0.42, d + 0.45, cx, bodyH - 0.2, cz), col: trimCol });
    corniceParts.push({ geo: box(w + 0.35, 0.55, d + 0.35, cx, 0.28, cz), col: trimCol });

    const floors = Math.max(1, Math.floor(bodyH / (style === 'warehouse' ? 6 : 4.6)));
    const bandStep = Math.floor(1 + r() * 2);
    for (let f = bandStep; f < floors; f += bandStep) {
      const y = f * (bodyH / floors);
      corniceParts.push({ geo: box(w + 0.22, 0.16, d + 0.22, cx, y, cz), col: trimCol });
    }

    const pilCount = 2 + Math.floor(r() * 4);
    for (let i = 0; i < pilCount; i++) {
      const tx = x + (i + 0.5) * (w / pilCount);
      const pz = z - 0.08;
      pilasterParts.push({ geo: box(0.26, bodyH * (0.6 + r() * 0.4), 0.18, tx, bodyH * 0.45, pz), col: trimCol });
      pilasterParts.push({ geo: box(0.26, bodyH * (0.6 + r() * 0.4), 0.18, tx, bodyH * 0.45, z + d + 0.08), col: trimCol });
    }

    if (style !== 'warehouse' && r() < 0.72) {
      const ph = 3.0 + r() * 1.6;
      const pCol = [0x3a3d42, 0x4a3e38, 0x35424a, 0x46413a][Math.floor(r() * 4)];
      podiumParts.push({ geo: box(w + 0.4, ph, d + 0.4, cx, ph / 2, cz), col: pCol });
      podiumParts.push({ geo: box(w + 0.5, 0.22, d + 0.5, cx, ph, cz), col: trimCol });
      const doorW = Math.min(2.4, w * 0.22);
      podiumParts.push({ geo: box(doorW, 2.3, 0.16, cx + (r() - 0.5) * w * 0.4, 1.15, z - 0.22), col: 0x14191f });
      if (r() < 0.65) {
        const aw = Math.min(w * 0.72, 8);
        awningParts.push({ geo: box(aw, 0.12, 1.4, cx, ph - 0.35, z - 0.7), col: AWNING_COLORS[Math.floor(r() * AWNING_COLORS.length)] });
      }
    }

    if (bodyH > 26 && r() < 0.62) {
      const tw = w * (0.58 + r() * 0.22), td = d * (0.58 + r() * 0.22);
      const th = bodyH * (0.12 + r() * 0.2);
      const tx = x + r() * (w - tw), tz = z + r() * (d - td);
      const upper = box(tw, th, td, tx + tw / 2, bodyH + th / 2, tz + td / 2);
      scaleBoxUV(upper, tw, th, td);
      styleParts[style].push({ geo: upper, col: tint });
      roofParts.push(box(tw + 0.2, 0.25, td + 0.2, tx + tw / 2, bodyH + th + 0.12, tz + td / 2));
      corniceParts.push({ geo: box(tw + 0.35, 0.3, td + 0.35, tx + tw / 2, bodyH + th - 0.15, tz + td / 2), col: trimCol });
      b.topH = bodyH + th;
    } else b.topH = bodyH;

    if (r() < 0.45 && bodyH > 10 && style !== 'warehouse') {
      const nb = 1 + Math.floor(r() * 3);
      for (let i = 0; i < nb; i++) {
        const by = 4 + (i + 0.5) * (bodyH - 6) / nb;
        accentParts.push({ geo: box(w * 0.85, 0.12, 0.95, cx, by, z - 0.48), col: trimCol });
        accentParts.push({ geo: box(w * 0.85, 0.45, 0.08, cx, by + 0.28, z - 0.92), col: 0x2b3036 });
      }
    }

    const crown = Math.floor(r() * 5);
    const topH = b.topH;
    if (crown === 0 && topH > 18) {
      const ph = 1.2 + r() * 1.4;
      accentParts.push({ geo: box(w + 0.3, ph, 0.28, cx, topH + ph / 2, z - 0.1), col: trimCol });
      accentParts.push({ geo: box(w + 0.3, ph, 0.28, cx, topH + ph / 2, z + d + 0.1), col: trimCol });
      accentParts.push({ geo: box(0.28, ph, d + 0.3, x - 0.1, topH + ph / 2, cz), col: trimCol });
      accentParts.push({ geo: box(0.28, ph, d + 0.3, x + w + 0.1, topH + ph / 2, cz), col: trimCol });
    } else if (crown === 1 && topH > 30) {
      const sh = 2 + r() * 4;
      accentParts.push({ geo: cyl(0.1, 0.18, sh, 8, cx, topH + sh / 2, cz), col: 0x5a6068 });
      accentParts.push({ geo: sph(0.22, cx, topH + sh, cz), col: 0xff3b3b });
    } else if (crown === 2 && topH > 22) {
      const sw = w * 0.55, sd = d * 0.55, sh = 2.5 + r() * 3;
      accentParts.push({ geo: box(sw, sh, sd, cx, topH + sh / 2, cz), col: trimCol });
      corniceParts.push({ geo: box(sw + 0.3, 0.25, sd + 0.3, cx, topH + sh, cz), col: trimCol });
    } else if (crown === 3 && style === 'deco') {
      const st = 2 + r() * 3;
      accentParts.push({ geo: box(w * 0.5, st, d * 0.5, cx, topH + st / 2, cz), col: trimCol });
      accentParts.push({ geo: cyl(0.08, 0.14, st * 1.5, 8, cx, topH + st + st * 0.75, cz), col: 0x9aa0a8 });
    }

    if (opts.waterTower) CITY.props.push({ type: 'waterTower', x: x + w * (0.65 + r() * 0.2), y: topH, z: z + d * (0.2 + r() * 0.2) });
    if (opts.ac) {
      for (let i = 0; i < 1 + Math.floor(r() * 2); i++) CITY.props.push({ type: 'ac', x: x + w * (0.2 + r() * 0.6), y: topH, z: z + d * (0.55 + r() * 0.3) });
    }
    if (opts.neon) {
      signMeshes.push({ text: opts.neon, color: opts.neonColor || '#ff3b88', x: cx, y: Math.min(bodyH * 0.45 + 2, bodyH - 2), z: z - 0.14, w: Math.min(w * 0.8, 9), h: 1.8 });
    }
    if (opts.helipad) CITY.props.push({ type: 'helipad', x: cx, y: topH + 0.32, z: cz, r: Math.min(w, d) * 0.3 });
    return b;
  }

  const sidewalkParts = [];
  const curbParts = [];
  const markingParts = [];
  const crosswalkParts = [];

  for (let by = 0; by < GRID; by++) {
    for (let bx = 0; bx < GRID; bx++) {
      const o = CITY.blockOrigin(bx, by);
      const x = o.x, z = o.y;
      CITY.sidewalks.push({ x, z, w: BLOCK, d: BLOCK });
      sidewalkParts.push(box(BLOCK, 0.22, BLOCK, x + BLOCK / 2, 0.11, z + BLOCK / 2));
      curbParts.push(box(BLOCK + 0.5, 0.26, 0.5, x + BLOCK / 2, 0.13, z - 0.25));
      curbParts.push(box(BLOCK + 0.5, 0.26, 0.5, x + BLOCK / 2, 0.13, z + BLOCK + 0.25));
      curbParts.push(box(0.5, 0.26, BLOCK + 0.5, x - 0.25, 0.13, z + BLOCK / 2));
      curbParts.push(box(0.5, 0.26, BLOCK + 0.5, x + BLOCK + 0.25, 0.13, z + BLOCK / 2));

      let special = null;
      for (const k in CITY.landmarks) {
        if (CITY.landmarks[k].bx === bx && CITY.landmarks[k].by === by) special = k;
      }
      const ix = x + SW, iz = z + SW, iw = BLOCK - SW * 2, id = BLOCK - SW * 2;

      if (special === 'park1' || special === 'park2') {
        CITY.props.push({ type: 'park', x, z, w: BLOCK, d: BLOCK });
        for (let i = 0; i < 11; i++) {
          CITY.trees.push({ x: ix + rnd() * iw, z: iz + rnd() * id, r: 1.1 + rnd() * 0.8 });
        }
        CITY.props.push({ type: 'fountain', x: x + BLOCK / 2, z: z + BLOCK / 2 });
        continue;
      }
      if (special === 'garage') {
        addBuilding(ix, iz, iw * 0.6, id * 0.5, 7, 'warehouse', { neon: 'GARAGEM', neonColor: '#ffbe3d' });
        CITY.props.push({ type: 'parking', x: ix + iw * 0.63, z: iz, w: iw * 0.37, d: id });
        continue;
      }
      if (special === 'alley') {
        const gap = 5.2;
        addBuilding(ix, iz, iw * 0.42 - gap / 2, id, 22, 'brick', { neon: 'MOTEL', neonColor: '#ff5a7a', ac: true });
        addBuilding(ix + iw * 0.42 + gap / 2, iz, iw * 0.58 - gap / 2, id, 26, 'brick', { waterTower: true, ac: true });
        continue;
      }
      if (special === 'club') {
        addBuilding(ix, iz, iw, id * 0.7, 18, 'club', { neon: 'LOBO CLUB', neonColor: '#ff2e88' });
        addBuilding(ix, iz + id * 0.76, iw * 0.45, id * 0.24, 10, 'brick');
        continue;
      }
      if (special === 'financial') {
        addBuilding(ix, iz, iw * 0.46 - 0.6, id * 0.62, 62, 'glass', { neon: 'BANCO', neonColor: '#35d0ff' });
        addBuilding(ix + iw * 0.46 + 0.6, iz, iw * 0.54 - 0.6, id, 84, 'glass', { helipad: true });
        addBuilding(ix, iz + id * 0.62 + 0.6, iw * 0.46 - 0.6, id * 0.38 - 0.6, 40, 'glass');
        continue;
      }
      if (special === 'tower') {
        addBuilding(ix + 1, iz + 1, iw - 2, id * 0.74, 96, 'deco', { neon: 'LUCIANO', neonColor: '#e8b84b', helipad: true });
        addBuilding(ix + 1, iz + id * 0.8, iw * 0.44, id * 0.2 - 1, 14, 'brick');
        continue;
      }
      if (special === 'docks') {
        addBuilding(ix, iz, iw * 0.48, id * 0.52, 11, 'warehouse', { neon: 'DOCAS', neonColor: '#5bff9d' });
        CITY.props.push({ type: 'containers', x: ix + iw * 0.54, z: iz, w: iw * 0.46, d: id * 0.52 });
        CITY.props.push({ type: 'parking', x: ix, z: iz + id * 0.58, w: iw, d: id * 0.42 });
        continue;
      }

      const kind = rnd();
      if (kind < 0.18) {
        const gap = 4.2;
        addBuilding(ix, iz, iw * 0.44 - gap / 2, id, 18 + rnd() * 18, 'brick', { ac: true });
        addBuilding(ix + iw * 0.44 + gap / 2, iz, iw * 0.56 - gap / 2, id, 16 + rnd() * 22, 'brick', { waterTower: rnd() < 0.45 });
      } else if (kind < 0.36) {
        addBuilding(ix, iz, iw, id * 0.46 - 0.5, 30 + rnd() * 32, rnd() < 0.4 ? 'glass' : 'deco', { helipad: rnd() < 0.12 });
        addBuilding(ix, iz + id * 0.46 + 0.5, iw, id * 0.54 - 0.5, 14 + rnd() * 16, 'brick', { ac: true });
      } else if (kind < 0.52) {
        addBuilding(ix, iz, iw * 0.48 - 0.5, id, 34 + rnd() * 34, 'glass', { ac: true });
        addBuilding(ix + iw * 0.48 + 0.5, iz, iw * 0.52 - 0.5, id * 0.7, 14 + rnd() * 12, 'brick');
        CITY.props.push({ type: 'parking', x: ix + iw * 0.48 + 0.5, z: iz + id * 0.7 + 0.5, w: iw * 0.52 - 0.5, d: id * 0.3 - 0.5 });
      } else {
        const style = ['brick', 'brick', 'deco', 'glass', 'warehouse'][Math.floor(rnd() * 5)];
        const h = style === 'warehouse' ? 9 + rnd() * 5 : 16 + rnd() * 38;
        const neon = rnd() < 0.16 ? ['BAR', 'CAFÉ', 'HOTEL', '24H', 'PIZZA', 'TAXI'][Math.floor(rnd() * 6)] : null;
        addBuilding(ix, iz, iw, id, h, style, {
          neon, neonColor: ['#ff3b7f', '#35d0ff', '#ffbe3d', '#5bff9d'][Math.floor(rnd() * 4)],
          waterTower: rnd() < 0.18, ac: true
        });
      }
    }
  }

  // Road markings and crosswalks
  for (let i = 0; i <= GRID; i++) {
    const c = CITY.roadCenter(i);
    for (let k = 0; k < GRID * 4; k++) {
      const p = k * (STEP / (GRID * 4)) + 6;
      markingParts.push(box(0.18, 0.02, 2.6, c, 0.025, p));
      markingParts.push(box(2.6, 0.02, 0.18, p, 0.025, c));
    }
  }
  for (let j = 0; j <= GRID; j++) {
    for (let i = 0; i <= GRID; i++) {
      const cx = CITY.roadCenter(i), cz = CITY.roadCenter(j);
      if (i === 0 || i === GRID || j === 0 || j === GRID) continue;
      for (let k = -2; k <= 1; k++) {
        crosswalkParts.push(box(1.0, 0.025, 2.4, cx - ROAD / 2 + 2 + (k + 2) * 2.8, 0.03, cz - ROAD / 2 + 3));
        crosswalkParts.push(box(1.0, 0.025, 2.4, cx - ROAD / 2 + 2 + (k + 2) * 2.8, 0.03, cz + ROAD / 2 - 3));
        crosswalkParts.push(box(2.4, 0.025, 1.0, cx - ROAD / 2 + 3, 0.03, cz - ROAD / 2 + 2 + (k + 2) * 2.8));
        crosswalkParts.push(box(2.4, 0.025, 1.0, cx + ROAD / 2 - 3, 0.03, cz - ROAD / 2 + 2 + (k + 2) * 2.8));
      }
      CITY.lanePoints.push({ x: cx, z: cz });
    }
  }

  const sidewalkMat = new THREE.MeshStandardMaterial({ map: makeSidewalkTexture(), roughness: 0.92 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xb5b2a8, roughness: 0.9 });
  const markMat = new THREE.MeshStandardMaterial({ color: 0xe8d9a0, roughness: 0.8 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.92 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x59616d, roughness: 0.7 });

  group.add(new THREE.Mesh(mergeGeos(sidewalkParts), sidewalkMat));
  group.add(new THREE.Mesh(mergeGeos(curbParts), curbMat));
  group.add(new THREE.Mesh(mergeGeos(markingParts), markMat));
  group.add(new THREE.Mesh(mergeGeos(crosswalkParts), markMat));
  group.add(new THREE.Mesh(mergeGeos(roofParts), roofMat));
  group.add(new THREE.Mesh(mergeGeos(trimParts), trimMat));
  const vColMat = (roughness, metalness = 0.05) => new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness, metalness });
  if (corniceParts.length) group.add(new THREE.Mesh(mergeGeos(corniceParts), vColMat(0.82)));
  if (pilasterParts.length) group.add(new THREE.Mesh(mergeGeos(pilasterParts), vColMat(0.78)));
  if (podiumParts.length) group.add(new THREE.Mesh(mergeGeos(podiumParts), vColMat(0.7, 0.14)));
  if (awningParts.length) group.add(new THREE.Mesh(mergeGeos(awningParts), vColMat(0.65)));
  if (accentParts.length) group.add(new THREE.Mesh(mergeGeos(accentParts), vColMat(0.42, 0.35)));

  for (const st of facadeStyles) {
    const m = new THREE.Mesh(mergeGeos(styleParts[st]), new THREE.MeshStandardMaterial({
      map: facadeTex[st], vertexColors: true, roughness: st === 'glass' ? 0.25 : 0.82, metalness: st === 'glass' ? 0.5 : 0.04
    }));
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }

  // Rooftop details
  const acGeos = [], waterGeos = [], heliGeos = [];
  for (const p of CITY.props) {
    if (p.type === 'ac') acGeos.push(box(1.5, 0.9, 1.2, p.x, p.y + 0.45, p.z));
    else if (p.type === 'waterTower') {
      waterGeos.push(cyl(1.1, 1.1, 1.8, 10, p.x, p.y + 2.4, p.z));
      waterGeos.push(cyl(0.12, 0.12, 1.6, 6, p.x - 0.6, p.y + 0.8, p.z));
      waterGeos.push(cyl(0.12, 0.12, 1.6, 6, p.x + 0.6, p.y + 0.8, p.z));
    } else if (p.type === 'helipad') {
      heliGeos.push(cyl(p.r, p.r, 0.06, 20, p.x, p.y, p.z));
    }
  }
  if (acGeos.length) group.add(new THREE.Mesh(mergeGeos(acGeos), new THREE.MeshStandardMaterial({ color: 0x7b818a, roughness: 0.7, metalness: 0.4 })));
  if (waterGeos.length) group.add(new THREE.Mesh(mergeGeos(waterGeos), new THREE.MeshStandardMaterial({ color: 0x6b5542, roughness: 0.85 })));
  if (heliGeos.length) group.add(new THREE.Mesh(mergeGeos(heliGeos), new THREE.MeshStandardMaterial({ color: 0xd8d4c4, roughness: 0.8 })));

  // Neon signs
  for (const s of signMeshes) {
    const tex = makeSignTexture(s.text, s.color);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(s.w, s.h),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
    );
    m.position.set(s.x, s.y, s.z);
    group.add(m);
  }

  // Streetlamps (instanced)
  const lampPositions = [];
  for (let j = 0; j <= GRID; j++) {
    for (let i = 0; i <= GRID; i++) {
      const cx = CITY.roadCenter(i), cz = CITY.roadCenter(j);
      lampPositions.push({ x: cx + ROAD / 2 + 1.2, z: cz + ROAD / 2 + 1.2 });
      lampPositions.push({ x: cx - ROAD / 2 - 1.2, z: cz - ROAD / 2 - 1.2 });
    }
  }
  CITY.lamps = lampPositions;
  const poleGeo = cyl(0.09, 0.12, 6.2, 6);
  const headGeo = box(0.55, 0.18, 0.3);
  const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.6, metalness: 0.6 }), lampPositions.length);
  const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshBasicMaterial({ color: 0xffdf9a }), lampPositions.length);
  const dm = new THREE.Matrix4();
  for (let i = 0; i < lampPositions.length; i++) {
    const l = lampPositions[i];
    dm.makeTranslation(l.x, 3.1, l.z); poles.setMatrixAt(i, dm);
    dm.makeTranslation(l.x, 6.25, l.z); heads.setMatrixAt(i, dm);
  }
  poles.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  group.add(poles, heads);

  // Trees (instanced)
  if (CITY.trees.length) {
    const trunks = new THREE.InstancedMesh(cyl(0.16, 0.22, 2.2, 6), new THREE.MeshStandardMaterial({ color: 0x5a4230, roughness: 0.9 }), CITY.trees.length);
    const crowns = new THREE.InstancedMesh(sph(1, 0, 0, 0), new THREE.MeshStandardMaterial({ color: 0x2f5d38, roughness: 0.9 }), CITY.trees.length);
    for (let i = 0; i < CITY.trees.length; i++) {
      const t = CITY.trees[i];
      dm.makeScale(1, 1, 1).setPosition(t.x, 1.1, t.z); trunks.setMatrixAt(i, dm);
      dm.makeScale(t.r, t.r * 1.15, t.r).setPosition(t.x, 2.7, t.z); crowns.setMatrixAt(i, dm);
    }
    trunks.instanceMatrix.needsUpdate = true; crowns.instanceMatrix.needsUpdate = true;
    crowns.castShadow = quality === 'ultra';
    group.add(trunks, crowns);
  }

  // Park grass & fountain
  const grassParts = [], fountainParts = [], containerParts = [];
  const containerColors = [0xa83b2a, 0x2b6792, 0xc19a32, 0x3c7a55];
  const containerMatList = [];
  for (const p of CITY.props) {
    if (p.type === 'park') grassParts.push(box(BLOCK - 3, 0.26, BLOCK - 3, p.x + BLOCK / 2, 0.13, p.z + BLOCK / 2));
    else if (p.type === 'fountain') {
      fountainParts.push(cyl(2.8, 3.0, 0.6, 16, p.x, 0.42, p.z));
      fountainParts.push(cyl(2.3, 2.3, 0.1, 16, p.x, 0.74, p.z));
    } else if (p.type === 'containers') {
      for (let i = 0; i < 3; i++) {
        const col = containerColors[i % containerColors.length];
        const g = box(p.w * 0.92, 2.2, p.d * 0.28, p.x + p.w / 2, 1.1 + i * 2.25, p.z + p.d * (0.16 + i * 0.3));
        containerParts.push({ g, col });
      }
    }
  }
  // Sky dome
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(WORLD * 1.6, 24, 16),
    new THREE.MeshBasicMaterial({ map: makeSkyTexture(), side: THREE.BackSide, fog: false, depthWrite: false })
  );
  sky.position.set(WORLD / 2, 0, WORLD / 2);
  group.add(sky);

  return group;
}

export function setupLighting(scene, quality) {
  const hemi = new THREE.HemisphereLight(0x9fb8d8, 0x4a3a2d, 1.05);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffcf9a, 1.7);
  sun.position.set(120, 160, 90);
  sun.castShadow = true;
  const sm = quality === 'ultra' ? 2048 : quality === 'alto' ? 1024 : 512;
  sun.shadow.mapSize.set(sm, sm);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 420;
  const d = quality === 'ultra' ? 95 : 65;
  sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
  sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  scene.add(sun.target);
  scene.fog = new THREE.FogExp2(0x6c5b62, quality === 'equilibrado' ? 0.0055 : 0.0042);
  return { hemi, sun };
}

export function updateSun(sun, px, pz) {
  sun.position.set(px + 95, 145, pz + 70);
  sun.target.position.set(px, 0, pz);
  sun.target.updateMatrixWorld();
}

export function collide(x, z, r) {
  let nx = x, nz = z;
  for (let i = 0; i < CITY.buildings.length; i++) {
    const b = CITY.buildings[i];
    const cx = Math.max(b.x, Math.min(nx, b.x + b.w));
    const cz = Math.max(b.z, Math.min(nz, b.z + b.d));
    const dx = nx - cx, dz = nz - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      if (d2 > 0.0001) {
        const d = Math.sqrt(d2), push = r - d;
        nx += dx / d * push; nz += dz / d * push;
      } else {
        const dl = nx - b.x, dr = b.x + b.w - nx, dt = nz - b.z, db = b.z + b.d - nz;
        const m = Math.min(dl, dr, dt, db);
        if (m === dl) nx = b.x - r;
        else if (m === dr) nx = b.x + b.w + r;
        else if (m === dt) nz = b.z - r;
        else nz = b.z + b.d + r;
      }
    }
  }
  nx = Math.max(r + 1, Math.min(WORLD - r - 1, nx));
  nz = Math.max(r + 1, Math.min(WORLD - r - 1, nz));
  return { x: nx, z: nz };
}

export function inBuilding(x, z) {
  for (let i = 0; i < CITY.buildings.length; i++) {
    const b = CITY.buildings[i];
    if (x >= b.x && x <= b.x + b.w && z >= b.z && z <= b.z + b.d) return b;
  }
  return null;
}

export function lineBlocked(x1, z1, x2, z2) {
  const d = Math.hypot(x2 - x1, z2 - z1);
  const n = Math.ceil(d / 2.5);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (inBuilding(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t)) return true;
  }
  return false;
}

export function nearSidewalk(x, z) {
  for (let i = 0; i < CITY.sidewalks.length; i++) {
    const s = CITY.sidewalks[i];
    if (x > s.x && x < s.x + s.w && z > s.z && z < s.z + s.d) return true;
  }
  return false;
}
