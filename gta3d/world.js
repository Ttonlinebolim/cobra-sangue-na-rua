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

  // Minimal road markers / props kept light (NYC GLB is the visual city)
  // Sidewalk/collision data already baked from NYC quadras.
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
