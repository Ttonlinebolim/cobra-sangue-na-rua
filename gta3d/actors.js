import * as THREE from 'three';
import { box, cyl, sph, mergeGeos, faceYaw, buildHumanoid, buildLightHumanoid, buildWeaponModel, animateHumanoid, LOOKS, WEAPONS } from './models.js';
import { CITY, collide, inBuilding, nearSidewalk } from './world.js';

const DUMMY = new THREE.Object3D();
const CIV_JACKETS = [0x3f6d7a, 0x8a7048, 0x7a4a6b, 0x47694c, 0xb25a4a, 0x4a5b7a, 0x9c8b62, 0x5c4a6b, 0xd0c8b4, 0x2f4d4a];
const CIV_PANTS = [0x343a42, 0x2b3036, 0x3d3a35, 0x22262c];
const CIV_SKINS = [0xe2b48f, 0xc48b63, 0x8d5d42, 0xd9a57a, 0xa36b4b, 0xe8c3a2];
const CIV_HAIRS = [0x1d1918, 0x5b3a24, 0xb48a4a, 0x3a2820, 0x9c9a95];
const CAR_COLORS = [0xb8342a, 0x2b5d8f, 0xc7a52a, 0x3e8a5a, 0xd8d8d6, 0x30363f, 0x8a4f2a, 0x74468c];

const carGeoCache = new Map();
export function getCarGeometry(type, color) {
  const key = type + '_' + color;
  if (carGeoCache.has(key)) return carGeoCache.get(key);
  const C = { sedan: [4.4, 1.9, 1.45, 2.2], sports: [4.5, 1.95, 1.22, 1.9], taxi: [4.4, 1.9, 1.5, 2.2], van: [5.1, 2.05, 2.1, 3.3], police: [4.7, 1.95, 1.5, 2.3] }[type] || [4.4, 1.9, 1.45, 2.2];
  const [L, W, H, cab] = C;
  const paint = [], glass = [], dark = [], lights = [];
  paint.push(box(W, H * 0.48, L, 0, H * 0.42, 0));
  paint.push(box(W * 0.96, H * 0.14, L * 0.3, 0, H * 0.68, L * 0.32));
  paint.push(box(W * 0.86, H * 0.44, cab, 0, H * 0.88, -L * 0.04));
  paint.push(box(0.18, 0.1, 0.34, -W / 2 - 0.08, H * 0.78, L * 0.22));
  paint.push(box(0.18, 0.1, 0.34, W / 2 + 0.08, H * 0.78, L * 0.22));
  glass.push(box(W * 0.8, H * 0.36, 0.06, 0, H * 0.9, -L * 0.04 + cab / 2 + 0.01, -0.28));
  glass.push(box(W * 0.8, H * 0.34, 0.06, 0, H * 0.9, -L * 0.04 - cab / 2 - 0.01, 0.28));
  glass.push(box(0.05, H * 0.34, cab * 0.84, -W * 0.435, H * 0.9, -L * 0.04));
  glass.push(box(0.05, H * 0.34, cab * 0.84, W * 0.435, H * 0.9, -L * 0.04));
  dark.push(box(W * 0.96, 0.18, 0.14, 0, 0.34, L / 2 + 0.04));
  dark.push(box(W * 0.96, 0.18, 0.14, 0, 0.34, -L / 2 - 0.04));
  dark.push(box(W * 0.4, 0.14, 0.04, 0, 0.52, L / 2 + 0.08));
  const wr = type === 'van' ? 0.42 : 0.36;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    dark.push(cyl(wr, wr, 0.24, 10, sx * (W / 2 - 0.02), wr, sz * (L * 0.33), 0, 0, Math.PI / 2));
    lights.push(cyl(wr * 0.52, wr * 0.52, 0.26, 8, sx * (W / 2 - 0.02), wr, sz * (L * 0.33), 0, 0, Math.PI / 2));
  }
  lights.push(box(0.34, 0.12, 0.06, -W * 0.34, H * 0.58, L / 2 + 0.06));
  lights.push(box(0.34, 0.12, 0.06, W * 0.34, H * 0.58, L / 2 + 0.06));
  const out = {
    paint: mergeGeos(paint), glass: mergeGeos(glass), dark: mergeGeos(dark), lights: mergeGeos(lights),
    len: L, wid: W
  };
  carGeoCache.set(key, out);
  return out;
}

const CAR_MATS = {
  paint: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.55 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x1b2c38, roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.82 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.8 }),
  lights: new THREE.MeshStandardMaterial({ color: 0xd8d8d0, roughness: 0.25, metalness: 0.7, emissive: 0x332a12, emissiveIntensity: 0.4 })
};

export function buildCarVisual(type, color) {
  const g = getCarGeometry(type, color);
  const group = new THREE.Group();
  const paint = new THREE.Mesh(g.paint, CAR_MATS.paint);
  paint.castShadow = true; paint.receiveShadow = true;
  group.add(paint);
  group.add(new THREE.Mesh(g.glass, CAR_MATS.glass));
  group.add(new THREE.Mesh(g.dark, CAR_MATS.dark));
  group.add(new THREE.Mesh(g.lights, CAR_MATS.lights));
  if (type === 'taxi') {
    group.add(new THREE.Mesh(box(0.7, 0.22, 0.28, 0, 1.78, -0.18), new THREE.MeshBasicMaterial({ color: 0xffd24a })));
  }
  if (type === 'police') {
    group.add(new THREE.Mesh(box(1.0, 0.14, 0.26, 0, 1.82, -0.18), CAR_MATS.dark));
    const red = new THREE.Mesh(box(0.42, 0.16, 0.24, -0.26, 1.88, -0.18), new THREE.MeshBasicMaterial({ color: 0xff2233 }));
    const blue = new THREE.Mesh(box(0.42, 0.16, 0.24, 0.26, 1.88, -0.18), new THREE.MeshBasicMaterial({ color: 0x2288ff }));
    group.add(red, blue);
    group.userData.lightbar = [red, blue];
  }
  return group;
}

export class BloodDecals {
  constructor(scene, max = 220) {
    this.max = max;
    this.idx = 0;
    const geo = new THREE.CircleGeometry(1, 10);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0x750a10, transparent: true, opacity: 0.78, depthWrite: false }), max);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    DUMMY.scale.set(0, 0, 0);
    DUMMY.updateMatrix();
    for (let i = 0; i < max; i++) this.mesh.setMatrixAt(i, DUMMY.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  add(x, z, size = 0.45) {
    DUMMY.position.set(x, 0.045 + (this.idx % 5) * 0.002, z);
    DUMMY.rotation.set(0, Math.random() * 6.28, 0);
    DUMMY.scale.set(size * (0.8 + Math.random() * 0.5), 1, size * (0.8 + Math.random() * 0.5));
    DUMMY.updateMatrix();
    this.mesh.setMatrixAt(this.idx % this.max, DUMMY.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.idx++;
  }
  clear() {
    DUMMY.scale.set(0, 0, 0); DUMMY.updateMatrix();
    for (let i = 0; i < this.max; i++) this.mesh.setMatrixAt(i, DUMMY.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.idx = 0;
  }
}

export class CrowdSystem {
  constructor(scene, count) {
    this.npcs = [];
    this.count = count;
    const partGeo = {
      head: sph(0.145),
      hair: sph(0.158),
      torso: box(0.42, 0.64, 0.25),
      armL: box(0.12, 0.56, 0.12),
      armR: box(0.12, 0.56, 0.12),
      legL: box(0.15, 0.82, 0.16),
      legR: box(0.15, 0.82, 0.16),
      hat: cyl(0.16, 0.17, 0.08, 8)
    };
    this.parts = {};
    for (const k in partGeo) {
      const m = new THREE.InstancedMesh(partGeo[k], new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), count);
      m.frustumCulled = false;
      m.castShadow = false;
      scene.add(m);
      this.parts[k] = m;
    }
    this.decals = new BloodDecals(scene, 180);
    for (let i = 0; i < count; i++) this.npcs.push(this.newNPC(i));
    this.syncColors();
  }
  newNPC(i) {
    const side = Math.floor(Math.random() * 2);
    const roadI = Math.floor(Math.random() * (CITY.GRID + 1));
    const c = CITY.roadCenter(roadI) + (Math.random() < 0.5 ? -CITY.ROAD / 2 - 1.2 : CITY.ROAD / 2 + 1.2);
    const along = 12 + Math.random() * (CITY.WORLD - 24);
    const p = collide(side ? c : along, side ? along : c, 0.4);
    return {
      x: p.x, z: p.z, angle: Math.random() * 6.28, walk: Math.random() * 6.28,
      speed: 1.15 + Math.random() * 0.55,
      state: 'walk', timer: Math.random() * 8, flee: 0, dead: 0,
      h: 0.92 + Math.random() * 0.18,
      skin: CIV_SKINS[Math.floor(Math.random() * CIV_SKINS.length)],
      jacket: CIV_JACKETS[Math.floor(Math.random() * CIV_JACKETS.length)],
      pants: CIV_PANTS[Math.floor(Math.random() * CIV_PANTS.length)],
      hair: CIV_HAIRS[Math.floor(Math.random() * CIV_HAIRS.length)],
      hat: Math.random() < 0.28,
      turn: Math.random() < 0.5 ? 1 : -1,
      idx: i
    };
  }
  syncColors() {
    for (let i = 0; i < this.npcs.length; i++) this.syncOne(i);
  }
  syncOne(i) {
    const n = this.npcs[i];
    this.parts.head.setColorAt(i, new THREE.Color(n.skin));
    this.parts.hair.setColorAt(i, new THREE.Color(n.hair));
    this.parts.torso.setColorAt(i, new THREE.Color(n.jacket));
    this.parts.armL.setColorAt(i, new THREE.Color(n.jacket));
    this.parts.armR.setColorAt(i, new THREE.Color(n.jacket));
    this.parts.legL.setColorAt(i, new THREE.Color(n.pants));
    this.parts.legR.setColorAt(i, new THREE.Color(n.pants));
    this.parts.hat.setColorAt(i, new THREE.Color(n.hair));
    for (const k in this.parts) if (this.parts[k].instanceColor) this.parts[k].instanceColor.needsUpdate = true;
  }
  alert(x, z, radius = 22) {
    for (const n of this.npcs) {
      if (n.dead) continue;
      const d = Math.hypot(n.x - x, n.z - z);
      if (d < radius) {
        n.flee = 3 + Math.random() * 3;
        n.state = 'flee';
        n.angle = Math.atan2(n.z - z, n.x - x);
      }
    }
  }
  killNear(x, z, radius = 1.6) {
    for (const n of this.npcs) {
      if (n.dead) continue;
      if (Math.hypot(n.x - x, n.z - z) < radius) {
        n.dead = 12 + Math.random() * 6;
        this.decals.add(n.x, n.z, 0.5);
        return true;
      }
    }
    return false;
  }
  update(dt) {
    for (let i = 0; i < this.npcs.length; i++) {
      const n = this.npcs[i];
      if (n.dead > 0) {
        n.dead -= dt;
        if (n.dead <= 0) { this.npcs[i] = this.newNPC(i); this.syncOne(i); }
        continue;
      }
      n.timer -= dt;
      if (n.flee > 0) {
        n.flee -= dt;
        if (n.flee <= 0) n.state = 'walk';
      } else if (n.state === 'idle' && n.timer <= 0) {
        n.state = 'walk';
        n.angle += (Math.random() - 0.5) * Math.PI;
      } else if (n.state === 'walk' && n.timer <= 0 && Math.random() < 0.015) {
        n.state = 'idle';
        n.timer = 1.5 + Math.random() * 4;
      }
      const moving = n.state !== 'idle';
      const spd = n.flee > 0 ? n.speed * 2.7 : n.speed;
      if (moving) {
        const nx = n.x + Math.cos(n.angle) * spd * dt;
        const nz = n.z + Math.sin(n.angle) * spd * dt;
        const p = collide(nx, nz, 0.4);
        if (Math.hypot(p.x - nx, p.z - nz) > 0.05) n.angle += n.turn * 1.4;
        n.x = p.x; n.z = p.z;
        n.walk += spd * dt * 6;
        if (Math.random() < 0.02) n.angle += (Math.random() - 0.5) * 0.4;
      }
      this.writeMatrices(n, moving ? Math.sin(n.walk) : 0);
    }
    for (const k in this.parts) this.parts[k].instanceMatrix.needsUpdate = true;
  }
  writeMatrices(n, swing) {
    const i = n.idx;
    const yaw = faceYaw(n.angle);
    const ca = Math.cos(yaw), sa = Math.sin(yaw);
    const h = n.h;
    const dead = n.dead > 0;
    function set(key, lx, ly, lz, rx = 0, sx = 1, sy = 1, sz = 1, hide = false) {
      const wx = n.x + lx * ca + lz * sa;
      const wz = n.z - lx * sa + lz * ca;
      DUMMY.position.set(wx, ly * h, wz);
      DUMMY.rotation.set(dead ? -Math.PI / 2 + rx : rx, yaw, 0);
      DUMMY.scale.set(hide ? 0 : sx * h, hide ? 0 : sy * h, hide ? 0 : sz * h);
      DUMMY.updateMatrix();
      this.parts[key].setMatrixAt(i, DUMMY.matrix);
    }
    const bind = set.bind(this);
    const yBase = dead ? 0.28 : 0;
    bind('head', 0, yBase + 1.64, 0);
    bind('hair', 0, yBase + 1.71, 0, 0, 1, 0.55, 1);
    bind('torso', 0, yBase + 1.24, 0);
    bind('armL', -0.28, yBase + 1.22, 0, swing * 0.55);
    bind('armR', 0.28, yBase + 1.22, 0, -swing * 0.55);
    bind('legL', -0.115, yBase + 0.82, 0, -swing * 0.6);
    bind('legR', 0.115, yBase + 0.82, 0, swing * 0.6);
    bind('hat', 0, yBase + 1.78, 0, 0, 1, 1, 1, !n.hat || dead);
  }
}

export function createHero(scene, lookKey, detailed = true) {
  const root = detailed ? buildHumanoid(lookKey, true) : buildLightHumanoid(lookKey);
  scene.add(root);
  const actor = {
    root, model: root, x: 0, z: 0, angle: 0, bodyAngle: 0,
    hp: 100, maxHp: 100, armor: 0, dead: false, deadT: 0,
    weapon: 'pistol', flash: 0, recoil: 0, hitFlash: 0, walk: 0, idle: Math.random() * 6,
    weaponMesh: null, flashMesh: null, isBoss: false, name: null,
    setWeapon(key) {
      if (this.weaponMesh) { this.root.userData.weaponMount.remove(this.weaponMesh); this.weaponMesh = null; }
      if (this.flashMesh) { this.root.userData.weaponMount.remove(this.flashMesh); this.flashMesh = null; }
      this.weapon = key;
      if (WEAPONS[key] && !WEAPONS[key].melee) {
        const m = buildWeaponModel(key);
        m.position.set(0, 0.02, 0.06);
        this.root.userData.weaponMount.add(m);
        this.weaponMesh = m;
        const f = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffdc78, transparent: true }));
        f.position.set(0, 0.02, WEAPONS[key].len + 0.12);
        f.visible = false;
        this.root.userData.weaponMount.add(f);
        this.flashMesh = f;
      }
    },
    animate(dt, moveAmt, aimAmt) {
      const u = this.root.userData;
      this.root.position.set(this.x, 0, this.z);
      this.root.rotation.y = faceYaw(this.bodyAngle);
      if (this.dead) {
        this.deadT += dt;
        u.body.rotation.x = Math.min(Math.PI / 2, this.deadT * 4);
        u.body.position.y = 0.35;
        return;
      }
      this.flash = Math.max(0, this.flash - dt);
      this.recoil = Math.max(0, this.recoil - dt * 4);
      this.hitFlash = Math.max(0, this.hitFlash - dt);
      this.idle += dt;
      animateHumanoid(this.root, this.walk, moveAmt, aimAmt, this.recoil, this.idle);
      if (this.flashMesh) {
        this.flashMesh.visible = this.flash > 0;
        this.flashMesh.scale.setScalar(0.7 + Math.random() * 0.7);
      }
    },
    dispose() { scene.remove(this.root); }
  };
  actor.muzzle = new THREE.Object3D();
  actor.muzzle.position.set(0, 0.02, (WEAPONS.pistol.len || 0.4) + 0.12);
  actor.root.userData.weaponMount.add(actor.muzzle);
  actor.getMuzzleWorld = (out = new THREE.Vector3()) => {
    actor.root.updateMatrixWorld(true);
    return actor.muzzle.getWorldPosition(out);
  };
  const _setWeapon = actor.setWeapon.bind(actor);
  actor.setWeapon = (key) => {
    _setWeapon(key);
    const W = WEAPONS[key] || { len: 0.4 };
    actor.muzzle.position.set(0, 0.02, (W.len || 0.4) + 0.12);
    if (actor.flashMesh) actor.flashMesh.position.copy(actor.muzzle.position);
  };
  actor.setWeapon('pistol');
  return actor;
}

export class VehicleSystem {
  constructor(scene, count) {
    this.scene = scene;
    this.cars = [];
    this.count = count;
    for (let i = 0; i < count; i++) this.spawnTrafficCar();
  }
  spawnTrafficCar(police = false) {
    const roadI = Math.floor(Math.random() * (CITY.GRID + 1));
    const dir = Math.random() < 0.5 ? 1 : -1;
    const laneOff = dir > 0 ? -3.6 : 3.6;
    const axis = Math.random() < 0.5 ? 'x' : 'z';
    const c = CITY.roadCenter(roadI) + laneOff;
    const along = 10 + Math.random() * (CITY.WORLD - 20);
    const x = axis === 'x' ? along : c;
    const z = axis === 'x' ? c : along;
    const type = police ? 'police' : ['sedan', 'sedan', 'sports', 'taxi', 'van'][Math.floor(Math.random() * 5)];
    const color = police ? 0x223a5e : CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
    const visual = buildCarVisual(type, color);
    this.scene.add(visual);
    const car = {
      x, z, angle: axis === 'x' ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2),
      speed: 7 + Math.random() * 5,
      axis, dir, roadI, lane: c,
      type, color, visual, police,
      driver: null, hp: 180, damage: 0, siren: Math.random() * 6,
      brake: false, steer: 0
    };
    this.cars.push(car);
    return car;
  }
  remove(car) {
    this.scene.remove(car.visual);
    const i = this.cars.indexOf(car);
    if (i >= 0) this.cars.splice(i, 1);
  }
  update(dt, wanted, player) {
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.driver) {
        c.visual.position.set(c.x, 0, c.z);
        c.visual.rotation.y = faceYaw(c.angle);
        continue;
      }
      if (c.police && wanted > 0) {
        const a = Math.atan2(player.z - c.z, player.x - c.x);
        let diff = ((a - c.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        c.angle += Math.max(-2.2 * dt, Math.min(2.2 * dt, diff));
        c.speed = Math.min(20, c.speed + 12 * dt);
        const p = collide(c.x + Math.cos(c.angle) * c.speed * dt, c.z + Math.sin(c.angle) * c.speed * dt, 1.3);
        c.x = p.x; c.z = p.z;
      } else if (!c.police) {
        c.speed += (11 - c.speed) * Math.min(1, dt * 1.5);
        const nx = c.x + Math.cos(c.angle) * c.speed * dt;
        const nz = c.z + Math.sin(c.angle) * c.speed * dt;
        for (let j = 0; j < this.cars.length; j++) {
          if (j === i) continue;
          const o = this.cars[j];
          if (Math.hypot(o.x - nx, o.z - nz) < 7 && Math.cos(o.angle - c.angle) > 0.6) { c.speed = Math.max(2, c.speed - 22 * dt); c.brake = true; break; }
        }
        const p = collide(nx, nz, 1.3);
        if (Math.hypot(p.x - nx, p.z - nz) > 0.08) { c.angle += Math.PI; c.speed = 8; }
        c.x = p.x; c.z = p.z;
        if (c.x < 4 || c.x > CITY.WORLD - 4 || c.z < 4 || c.z > CITY.WORLD - 4) {
          c.angle += Math.PI;
          c.x = Math.max(6, Math.min(CITY.WORLD - 6, c.x));
          c.z = Math.max(6, Math.min(CITY.WORLD - 6, c.z));
        }
      }
      if (c.police) {
        c.siren += dt;
        const bar = c.visual.userData.lightbar;
        if (bar) {
          const on = Math.sin(c.siren * 14) > 0;
          bar[0].material.color.setHex(on ? 0xff2233 : 0x440a10);
          bar[1].material.color.setHex(on ? 0x0a1a44 : 0x2288ff);
        }
      }
      c.visual.position.set(c.x, 0, c.z);
      c.visual.rotation.y = faceYaw(c.angle);
    }
  }
}
