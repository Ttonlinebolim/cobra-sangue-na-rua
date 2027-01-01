import * as THREE from 'three';
import { WEAPONS } from './models.js';
import { createHero } from './actors.js';
import { CITY, collide, lineBlocked } from './world.js';
import { AUDIO } from './audio.js';

const TRACER_GEO = new THREE.CylinderGeometry(0.025, 0.025, 1, 5);
TRACER_GEO.translate(0, 0.5, 0);
TRACER_GEO.rotateX(Math.PI / 2);
const TRACER_MAT = new THREE.MeshBasicMaterial({ color: 0xffdf8a, transparent: true, opacity: 0.85 });

const PICKUP_MATS = {
  armor: new THREE.MeshStandardMaterial({ color: 0x3b8fd4, emissive: 0x164a78, emissiveIntensity: 0.6, roughness: 0.35 }),
  health: new THREE.MeshStandardMaterial({ color: 0xe03b3b, emissive: 0x6e1414, emissiveIntensity: 0.6, roughness: 0.35 }),
  ammo: new THREE.MeshStandardMaterial({ color: 0xd9b23c, emissive: 0x6b4e10, emissiveIntensity: 0.6, roughness: 0.35 })
};

export class Combat {
  constructor(scene, game) {
    this.scene = scene;
    this.game = game;
    this.enemies = [];
    this.tracers = [];
    this.pickups = [];
    this.rockets = [];
    this.shake = 0;
    this.regenTimer = 0;
    this.player = game.player;
  }

  spawnEnemy(spec) {
    const actor = createHero(this.scene, spec.look || 'lobo', false);
    actor.x = spec.x; actor.z = spec.z;
    actor.bodyAngle = Math.atan2(this.player.z - spec.z, this.player.x - spec.x);
    actor.angle = actor.bodyAngle;
    actor.hp = spec.hp || 55;
    actor.maxHp = actor.hp;
    actor.isBoss = !!spec.isBoss;
    actor.name = spec.name || null;
    actor.setWeapon(spec.weapon || 'pistol');
    const e = {
      actor, rate: spec.rate || 1.5, cd: 0.6 + Math.random() * 1.2,
      spread: spec.spread || 0.15, faction: spec.faction || 'lobo',
      strafe: Math.random() < 0.5 ? 1 : -1, strafeT: 1 + Math.random() * 2,
      alerted: false, deathT: 0, isCop: spec.look === 'cop' || spec.look === 'swat'
    };
    this.enemies.push(e);
    return e;
  }
  spawnCop(x, z, wanted) {
    return this.spawnEnemy({
      x, z, look: wanted >= 3 ? 'swat' : 'cop',
      weapon: wanted >= 3 ? 'm4' : 'pistol',
      hp: 65 + wanted * 12, rate: 1.7 - wanted * 0.1, spread: 0.2,
      faction: 'police'
    });
  }
  clearEnemies() {
    for (const e of this.enemies) e.actor.dispose();
    this.enemies.length = 0;
  }
  clearPickups() {
    for (const p of this.pickups) this.scene.remove(p.mesh);
    this.pickups.length = 0;
  }

  tracer(ax, ay, az, bx, by, bz) {
    const m = new THREE.Mesh(TRACER_GEO, TRACER_MAT);
    m.position.set(ax, ay, az);
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    m.scale.z = len;
    m.lookAt(bx, by, bz);
    this.scene.add(m);
    this.tracers.push({ mesh: m, t: 0.065 });
  }

  spawnPickup(x, z, type = 'armor') {
    const grp = new THREE.Group();
    const mat = PICKUP_MATS[type] || PICKUP_MATS.armor;
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), mat);
    core.position.y = 0.6;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 6, 16), new THREE.MeshBasicMaterial({ color: mat.color }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.1;
    grp.add(core, ring);
    grp.position.set(x, 0, z);
    this.scene.add(grp);
    this.pickups.push({ x, z, type, mesh: grp, core, t: 0 });
  }

  damagePlayer(amount) {
    const p = this.player;
    if (p.dead) return;
    const diff = this.game.diffCfg;
    let dmg = amount * diff.enemyDmg;
    if (p.armor > 0) {
      const absorbed = Math.min(p.armor, dmg * 0.65);
      p.armor -= absorbed;
      dmg -= absorbed;
    }
    p.hp -= dmg;
    p.hitFlash = 0.35;
    this.regenTimer = 6.5;
    this.shake = Math.min(0.5, this.shake + 0.12);
    AUDIO.hit();
    if (p.hp <= 0) {
      p.hp = 0; p.dead = true; p.deadT = 0;
      this.game.onPlayerDeath();
    }
  }

  firePlayer(dirX, dirZ) {
    const p = this.player;
    if (p.dead || this.game.inDialogue || this.game.inWheel) return;
    const W = WEAPONS[p.weapon];
    if (!W || W.melee) { AUDIO.click(); return; }
    if (p.ammo <= 0) { AUDIO.click(); this.game.notify('Sem munição! Troque de arma (Q / roda de armas)'); return; }
    if (p.reloadT > 0) return;
    if (this.game.time - p.lastShot < W.rate) return;
    p.lastShot = this.game.time;
    p.ammo--;
    p.flash = 0.06;
    p.recoil = 1;
    this.shake = Math.min(0.35, this.shake + (W.dmg >= 25 ? 0.1 : 0.035));
    AUDIO.shot(p.weapon);

    const muzzle = p.getMuzzleWorld(new THREE.Vector3());
    const ox = muzzle.x, oy = muzzle.y, oz = muzzle.z;

    if (p.weapon === 'rpg') {
      const rocket = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.75, 7), new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.45, metalness: 0.6 }));
      rocket.position.set(ox, oy, oz);
      rocket.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dirX, 0, dirZ).normalize());
      this.scene.add(rocket);
      this.rockets.push({ mesh: rocket, x: ox, y: oy, z: oz, dx: dirX, dz: dirZ, life: 4, speed: 34 });
      return;
    }

    const aimAngle = Math.atan2(dirZ, dirX);
    let best = null, bestScore = Infinity;
    const range = W.range || 65;
    for (const e of this.enemies) {
      if (e.actor.dead) continue;
      const d = Math.hypot(e.actor.x - p.x, e.actor.z - p.z);
      if (d > range) continue;
      const a = Math.atan2(e.actor.z - p.z, e.actor.x - p.x);
      let diff = Math.abs(((a - aimAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (lineBlocked(p.x, p.z, e.actor.x, e.actor.z)) continue;
      const score = diff * 22 + d * 0.35;
      if (diff < 0.75 && score < bestScore) { bestScore = score; best = e; }
    }
    let tx = ox + dirX * range, tz = oz + dirZ * range, ty = oy;
    if (best) {
      tx = best.actor.x; tz = best.actor.z; ty = 1.3;
      const hitChance = Math.min(0.95, 0.86 - Math.hypot(tx - p.x, tz - p.z) / (range * 2.5));
      if (Math.random() < hitChance) {
        const dmg = W.dmg * (0.85 + Math.random() * 0.3);
        best.actor.hp -= dmg;
        best.actor.hitFlash = 0.2;
        best.alerted = true;
        this.game.crowd.decals.add(best.actor.x + (Math.random() - 0.5), best.actor.z + (Math.random() - 0.5), 0.32);
        AUDIO.impact();
        if (best.actor.hp <= 0) this.killEnemy(best);
      } else {
        tx += (Math.random() - 0.5) * 3; tz += (Math.random() - 0.5) * 3;
      }
    } else {
      const hitNPC = this.game.crowd.killNear(ox + dirX * 5, oz + dirZ * 5, 2.5);
      if (hitNPC) this.game.addWanted(1);
    }
    this.tracer(ox, oy, oz, tx, ty, tz);
    this.game.crowd.alert(p.x, p.z, 18);
    this.game.onShotFired();
  }

  killEnemy(e) {
    if (e.actor.dead) return;
    e.actor.dead = true;
    e.actor.deadT = 0;
    e.deathT = 0;
    this.game.crowd.decals.add(e.actor.x, e.actor.z, 0.75);
    AUDIO.hit();
    this.game.onEnemyKilled(e);
    if (Math.random() < 0.38) {
      const t = Math.random() < 0.5 ? 'armor' : (Math.random() < 0.6 ? 'ammo' : 'health');
      this.spawnPickup(e.actor.x, e.actor.z, t);
    }
  }

  fireEnemy(e, dist) {
    const a = e.actor;
    const W = WEAPONS[a.weapon] || WEAPONS.pistol;
    if (lineBlocked(a.x, a.z, this.player.x, this.player.z)) return;
    const diff = this.game.diffCfg;
    const aim = Math.atan2(this.player.z - a.z, this.player.x - a.x);
    const spread = (e.spread + dist * 0.002) / diff.enemyAcc;
    const shotA = aim + (Math.random() - 0.5) * spread * 2;
    const muzzle = a.getMuzzleWorld(new THREE.Vector3());
    const ox = muzzle.x, oz = muzzle.z;
    const hitChance = Math.max(0.14, (0.55 - dist * 0.006) * diff.enemyAcc);
    const hit = Math.random() < hitChance;
    const tx = hit ? this.player.x : ox + Math.cos(shotA) * Math.min(dist, 50) + (Math.random() - 0.5) * 4;
    const tz = hit ? this.player.z : oz + Math.sin(shotA) * Math.min(dist, 50) + (Math.random() - 0.5) * 4;
    this.tracer(ox, 1.35, oz, tx, 1.25, tz);
    a.flash = 0.06;
    a.recoil = 1;
    AUDIO.shot(a.weapon);
    if (hit) this.damagePlayer(W.dmg * (W.dmg >= 35 ? 1 : 0.65));
  }

  explode(x, z, radius = 7) {
    AUDIO.explosion();
    this.shake = 0.75;
    this.game.crowd.alert(x, z, 50);
    if (this.game.fx && this.game.fx.burst) this.game.fx.burst(x, 1.0, z);
    for (const e of this.enemies) {
      if (e.actor.dead) continue;
      const d = Math.hypot(e.actor.x - x, e.actor.z - z);
      if (d < radius) {
        const k = 1 - d / radius;
        e.actor.hp -= k * 150;
        e.actor.x += ((e.actor.x - x) / (d || 1)) * k * 2.2;
        e.actor.z += ((e.actor.z - z) / (d || 1)) * k * 2.2;
        if (e.actor.hp <= 0) this.killEnemy(e);
      }
    }
    const pd = Math.hypot(this.player.x - x, this.player.z - z);
    if (pd < radius) this.damagePlayer((1 - pd / radius) * 45);
    for (let i = 0; i < 14; i++) this.game.crowd.decals.add(x + (Math.random() - 0.5) * 6, z + (Math.random() - 0.5) * 6, 0.7);
  }

  update(dt, wanted) {
    const p = this.player;
    if (!p.dead && this.regenTimer > 0) {
      this.regenTimer -= dt;
      if (this.regenTimer <= 0) {
        p.hp = Math.min(p.maxHp, p.hp + 5 * dt);
        p.armor = Math.min(p.maxArmor, p.armor + 2 * dt);
      }
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.t -= dt;
      if (t.t <= 0) { this.scene.remove(t.mesh); this.tracers.splice(i, 1); }
    }
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      const step = (r.speed || 34) * dt;
      const nx = r.x + r.dx * step;
      const nz = r.z + r.dz * step;
      const hitWall = lineBlocked(r.x, r.z, nx, nz);
      let hitActor = null;
      for (const e of this.enemies) {
        if (e.actor.dead) continue;
        if (Math.hypot(e.actor.x - nx, e.actor.z - nz) < 1.2) { hitActor = e; break; }
      }
      r.x = nx; r.z = nz; r.life -= dt;
      r.mesh.position.set(r.x, r.y, r.z);
      if (r.life <= 0 || hitWall || hitActor) {
        this.scene.remove(r.mesh);
        this.explode(r.x, r.z);
        this.rockets.splice(i, 1);
      }
    }
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.t += dt;
      pk.core.rotation.y += dt * 2;
      pk.core.position.y = 0.6 + Math.sin(pk.t * 3) * 0.1;
      if (!p.dead && Math.hypot(p.x - pk.x, p.z - pk.z) < 1.9) {
        if (pk.type === 'armor') p.armor = Math.min(p.maxArmor, p.armor + 35);
        else if (pk.type === 'health') p.hp = Math.min(p.maxHp, p.hp + 40);
        else if (pk.type === 'ammo') { p.reserve = Math.min(999, p.reserve + 90); for (const k in p.ammoByWeapon) p.ammoByWeapon[k] += 60; }
        AUDIO.pickup();
        this.game.notify(pk.type === 'armor' ? '+35 COLETE' : pk.type === 'health' ? '+40 VIDA' : '+MUNIÇÃO');
        this.scene.remove(pk.mesh);
        this.pickups.splice(i, 1);
      }
    }
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const a = e.actor;
      if (a.dead) {
        e.deathT += dt;
        a.animate(dt, 0, 0);
        if (e.deathT > 20 && !a.isBoss) { a.dispose(); this.enemies.splice(i, 1); }
        continue;
      }
      const dx = p.x - a.x, dz = p.z - a.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const wantA = Math.atan2(dz, dx);
      let diff = ((wantA - a.bodyAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      a.bodyAngle += Math.max(-5 * dt, Math.min(5 * dt, diff));
      a.angle = a.bodyAngle;
      e.cd -= dt;
      e.strafeT -= dt;
      if (e.strafeT <= 0) { e.strafe *= -1; e.strafeT = 1 + Math.random() * 2.5; }
      const W = WEAPONS[a.weapon] || WEAPONS.pistol;
      const ideal = W.range > 40 ? 28 : (W.dmg >= 35 ? 11 : 17);
      let move = 0;
      if (!p.dead && !this.game.inDialogue && dist < 58) {
        e.alerted = true;
        if (dist > ideal + 3) move = 1;
        else if (dist < ideal - 4) move = -0.7;
        const strafeA = wantA + Math.PI / 2 * e.strafe;
        const vx = (Math.cos(wantA) * move + Math.cos(strafeA) * 0.45) * 3.1 * dt;
        const vz = (Math.sin(wantA) * move + Math.sin(strafeA) * 0.45) * 3.1 * dt;
        const np = collide(a.x + vx, a.z + vz, 0.45);
        a.x = np.x; a.z = np.z;
        if (e.cd <= 0 && dist < (W.range || 45) && !lineBlocked(a.x, a.z, p.x, p.z)) {
          this.fireEnemy(e, dist);
          e.cd = e.rate * (0.8 + Math.random() * 0.5);
        }
      }
      a.walk += Math.abs(move) * dt * 7;
      a.animate(dt, Math.abs(move), e.alerted ? 1 : 0);
    }
    this.shake = Math.max(0, this.shake - dt * 2.2);
  }
}
