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

  // Ground asphalt
  const roadTex = makeRoadTexture();
  roadTex.repeat.set(WORLD / 12, WORLD / 12);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD + 60, WORLD + 60),
    new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.86, metalness: 0.04 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(WORLD / 2, 0, WORLD / 2);
  ground.receiveShadow = true;
  group.add(ground);

  const facadeStyles = ['glass', 'brick', 'deco', 'warehouse', 'club'];
  const facadeTex = {};
  for (const st of facadeStyles) facadeTex[st] = makeFacadeTexture(st, st.length * 11);
  const styleParts = {};
  for (const st of facadeStyles) styleParts[st] = [];
  const roofParts = [];
  const trimParts = [];
  const signMeshes = [];

  function addBuilding(x, z, w, d, h, style, opts = {}) {
    const b = { x, z, w, d, h, style, neon: opts.neon || null, helipad: !!opts.helipad };
    CITY.buildings.push(b);
    const g = box(w, h, d, x + w / 2, h / 2, z + d / 2);
    scaleBoxUV(g, w, h, d);
    styleParts[style].push(g);
    roofParts.push(box(w + 0.25, 0.3, d + 0.25, x + w / 2, h + 0.15, z + d / 2));
    trimParts.push(box(w + 0.35, 0.35, d + 0.35, x + w / 2, h - 0.25, z + d / 2));
    trimParts.push(box(w + 0.3, 0.5, d + 0.3, x + w / 2, 0.28, z + d / 2));
    if (opts.waterTower) {
      CITY.props.push({ type: 'waterTower', x: x + w * 0.72, y: h, z: z + d * 0.3 });
    }
    if (opts.ac) {
      for (let i = 0; i < 2; i++) CITY.props.push({ type: 'ac', x: x + w * (0.25 + i * 0.45), y: h, z: z + d * 0.65 });
    }
    if (opts.neon) {
      signMeshes.push({ text: opts.neon, color: opts.neonColor || '#ff3b88', x: x + w / 2, y: h * 0.4 + 2, z: z - 0.12, w: Math.min(w * 0.8, 9), h: 1.8 });
    }
    if (opts.helipad) {
      CITY.props.push({ type: 'helipad', x: x + w / 2, y: h + 0.32, z: z + d / 2, r: Math.min(w, d) * 0.3 });
    }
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

  for (const st of facadeStyles) {
    const m = new THREE.Mesh(mergeGeos(styleParts[st]), new THREE.MeshStandardMaterial({
      map: facadeTex[st], roughness: st === 'glass' ? 0.25 : 0.82, metalness: st === 'glass' ? 0.5 : 0.04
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
  if (grassParts.length) group.add(new THREE.Mesh(mergeGeos(grassParts), new THREE.MeshStandardMaterial({ color: 0x2e5436, roughness: 0.95 })));
  if (fountainParts.length) group.add(new THREE.Mesh(mergeGeos(fountainParts), new THREE.MeshStandardMaterial({ color: 0xa8a69c, roughness: 0.7 })));
  for (const c of containerParts) group.add(new THREE.Mesh(c.g, new THREE.MeshStandardMaterial({ color: c.col, roughness: 0.7, metalness: 0.35 })));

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
