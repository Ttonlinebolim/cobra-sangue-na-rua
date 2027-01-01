import * as THREE from 'three';
import { WEAPONS } from './models.js';
import { CITY, buildCity, setupLighting, updateSun, collide, inBuilding } from './world.js';
import { CrowdSystem, VehicleSystem, createHero } from './actors.js';
import { Combat } from './combat.js';
import { FX } from './fx.js';
import { getMissions, DIFFICULTY } from './missions.js';
import { AUDIO } from './audio.js';
import { UI } from './ui.js';

const QUALITY = {
  ultra:      { crowd: 130, traffic: 40, shadow: true,  dpr: 2 },
  alto:       { crowd: 95,  traffic: 30, shadow: true,  dpr: 1.6 },
  equilibrado: { crowd: 60,  traffic: 18, shadow: false, dpr: 1.25 }
};

class Game {
  constructor() {
    this.container = document.getElementById('app');
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.2, 900);
    this.time = 0;
    this.quality = 'alto';
    this._builtQuality = 'alto';
    this.difficulty = 'tranquilo';
    this.diffCfg = DIFFICULTY[this.difficulty];
    this.audioOn = true;
    this.menuOpen = true;
    this.inDialogue = false;
    this.inWheel = false;
    this.firing = false;
    this.cover = false;
    this.aimDown = false;
    this.camYaw = 0;
    this.camYawTarget = 0;
    this.camPitch = 0.24;
    this.camPitchTarget = 0.24;
    this.camDist = 6.2;
    this.camLook = new THREE.Vector3();
    this.keys = {};
    this.money = 0;
    this.wanted = 0;
    this.wantedTimer = 0;
    this.copTimer = 0;
    this.missions = getMissions(CITY);
    this.missionIdx = 0;
    this.missionState = 'idle';
    this.phaseIdx = 0;
    this.phaseEnemies = [];
    this.checkpointIdx = 0;
    this.dialogueLines = [];
    this.dialogueIdx = 0;
    this.dialogueAfter = null;
    this.activeMarker = null;
    this.promptAction = null;
    this.promptLabel = '';
    this.shakeT = 0;

    this.player = createHero(this.scene, 'player', true);
    this.player.maxHp = this.diffCfg.playerHp;
    this.player.maxArmor = this.diffCfg.playerArmor;
    this.player.hp = this.player.maxHp;
    this.player.armor = this.player.maxArmor;
    this.player.ammoByWeapon = {};
    for (const k in WEAPONS) this.player.ammoByWeapon[k] = WEAPONS[k].mag;
    this.player.reserve = 240;
    this.player.reloadT = 0;
    this.player.lastShot = -10;
    Object.defineProperty(this.player, 'ammo', {
      get() { return this.ammoByWeapon[this.weapon]; },
      set(v) { this.ammoByWeapon[this.weapon] = v; }
    });
    this.player.setWeapon('pistol');

    this.buildWorld();
    this.combat = new Combat(this.scene, this);
    this.fx = new FX(this.scene);
    this.dayTime = 0.35;
    this.weather = 'clear';
    this.weatherT = 0;
    this.ui = new UI(this);
    this.ui.syncOptions();

    this.beacon = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 30, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd34a, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
    beam.position.y = 15;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.12, 8, 28), new THREE.MeshBasicMaterial({ color: 0xffd34a }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.15;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.08, 8, 24), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    ring2.rotation.x = Math.PI / 2;
    ring2.position.y = 0.18;
    this.beacon.add(beam, ring, ring2);
    this.beacon.visible = false;
    this.scene.add(this.beacon);

    this.bindInput();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.renderer.setAnimationLoop(t => this.loop(t));
  }

  buildWorld() {
    while (this.scene.children.length) this.scene.remove(this.scene.children[0]);
    const q = QUALITY[this.quality];
    this.scene.add(buildCity(this.scene, this.quality));
    this.lights = setupLighting(this.scene, this.quality);
    this.renderer.shadowMap.enabled = q.shadow;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.dpr));
    this.crowd = new CrowdSystem(this.scene, q.crowd);
    this.vehicles = new VehicleSystem(this.scene, q.traffic);
    this.enemies = [];
    this.combat = null;
    this.fx = new FX(this.scene);
    this.scene.add(this.player.root);
    const W = CITY.roadCenter(3), Z = CITY.roadCenter(6);
    this.player.x = W + 2; this.player.z = Z + 2;
    this.player.angle = 0; this.player.bodyAngle = 0;
    this.camYaw = 0; this.camYawTarget = 0;
    this.camPitch = 0.24; this.camPitchTarget = 0.24;
    this.camLook.set(this.player.x + 5, 1.74, this.player.z);
    this.camera.position.set(this.player.x - 6, 3.6, this.player.z);
    this.camera.lookAt(this.camLook);
  }

  rebuildQuality(q) {
    this.quality = q;
    this.wanted = 0;
    this.buildWorld();
    this.combat = new Combat(this.scene, this);
    this.missionState = 'idle';
    this.missionIdx = Math.min(this.missionIdx, this.missions.length - 1);
    this.clearDialogueNPC();
    this.scene.add(this.beacon);
    this.beacon.visible = false;
    this.syncTriggerNPC();
    this.ui.syncOptions();
    this.ui.notify('GRÁFICOS: ' + q.toUpperCase());
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setQuality(q) {
    if (!QUALITY[q] || q === this._builtQuality) return;
    this._builtQuality = q;
    this.rebuildQuality(q);
    AUDIO.click();
  }
  setDifficulty(d) {
    if (!DIFFICULTY[d]) return;
    this.difficulty = d;
    this.diffCfg = DIFFICULTY[d];
    this.player.maxHp = this.diffCfg.playerHp;
    this.player.maxArmor = this.diffCfg.playerArmor;
    this.player.hp = this.player.maxHp;
    this.player.armor = this.player.maxArmor;
    this.ui.syncOptions();
    AUDIO.click();
  }
  toggleAudio() {
    this.audioOn = !this.audioOn;
    AUDIO.setMuted(!this.audioOn);
    this.ui.syncOptions();
  }
  toggleFullscreen() {
    const el = document.documentElement;
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
    } else {
      (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
    }
  }

  bindInput() {
    window.addEventListener('keydown', e => {
      this.keys[e.code] = true;
      if (e.code === 'KeyF') this.toggleCar();
      if (e.code === 'KeyQ' && !this.menuOpen && !this.inWheel && !this.inDialogue) { this.cover = !this.cover; }
      if (e.code === 'Tab') { e.preventDefault(); this.ui.toggleWheel(); }
      if (e.code === 'KeyR' && !this.menuOpen && !this.inWheel && !this.inDialogue) {
        const p = this.player;
        if (!this.car && p.ammo <= 0 && !WEAPONS[p.weapon].melee && p.reserve > 0) {
          p.reloadT = WEAPONS[p.weapon].reload;
        }
      }
      if (e.code === 'Escape') { if (this.inWheel) this.ui.toggleWheel(false); else this.toggleMenu(); }
      if (e.code === 'KeyE' && this.promptAction) this.acceptPrompt();
      if (e.code === 'Space' && this.inDialogue) this.nextDialogue();
      if (/^Digit[1-9]$/.test(e.code)) {
        const order = ['pistol', 'deagle', 'mp5', 'uzi', 'shotgun', 'ak47', 'm4', 'sniper', 'lmg'];
        this.selectWeapon(order[+e.code.slice(5) - 1]);
      }
    });
    window.addEventListener('keyup', e => { this.keys[e.code] = false; });
    this.renderer.domElement.addEventListener('pointerdown', e => {
      if (this.menuOpen || this.inWheel || this.inDialogue) return;
      if (e.button === 2) this.aimDown = true;
      else if (e.button === 0) this.firing = true;
    });
    window.addEventListener('pointerup', e => { if (e.button === 2) this.aimDown = false; });
    this.renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
  }
  lookDelta(dx, dy) {
    if (this.aimDown) return;
    this.camYawTarget += dx * 0.0042;
    this.camPitchTarget = Math.max(-0.06, Math.min(0.72, this.camPitchTarget + dy * 0.0032));
  }
  toggleMenu() {
    this.menuOpen = !this.menuOpen;
    this.ui.setMenu(this.menuOpen);
  }
  start() {
    this.menuOpen = false;
    this.ui.setMenu(false);
    AUDIO.unlock();
    this.syncTriggerNPC();
    this.ui.notify('VÁ ATÉ O PONTO AMARELO PARA INICIAR A MISSÃO');
  }

  selectWeapon(k) {
    if (!WEAPONS[k]) return;
    this.player.setWeapon(k);
    this.player.reloadT = 0;
    AUDIO.click();
    this.ui.notify(WEAPONS[k].name);
  }
  notify(t) { this.ui.notify(t); }
  objectiveText() {
    if (this.inDialogue) return 'Diálogo em andamento...';
    const m = this.missions[this.missionIdx];
    if (!m) return 'Cidade livre • Baixa Manhattan é sua';
    if (this.missionState === 'idle') return m.trigger.label;
    if (this.missionState === 'intro' || this.missionState === 'outro') return m.title;
    const ph = m.phases[this.phaseIdx];
    if (!ph) return m.title;
    if (ph.type === 'checkpoints') return `${ph.objective} (${this.checkpointIdx + 1}/${ph.checkpoints.length})`;
    if (ph.type === 'kill') {
      const alive = this.phaseEnemies.filter(e => !e.actor.dead).length;
      return `${ph.objective} (${alive})`;
    }
    return ph.objective;
  }
  missionTitle() {
    const m = this.missions[this.missionIdx];
    return m ? `MISSÃO ${m.id} • ${m.title}` : 'BAIXA MANHATTAN • LIVRE';
  }
  missionSub() {
    const m = this.missions[this.missionIdx];
    return m ? m.subtitle : 'Cobra Sangue na Rua • 3D';
  }

  clearDialogueNPC() {
    if (this.talkNPC) { this.talkNPC.dispose(); this.talkNPC = null; }
  }
  syncTriggerNPC() {
    this.clearDialogueNPC();
    if (this.missionState !== 'idle') return;
    const m = this.missions[this.missionIdx];
    if (!m) return;
    const t = m.trigger;
    const look = t.npcLook === 'player' ? 'player' : t.npcLook;
    const npc = createHero(this.scene, look, true);
    npc.x = t.x + 3.2; npc.z = t.z + 1.4;
    npc.bodyAngle = npc.angle = Math.atan2(this.player.z - npc.z, this.player.x - npc.x);
    npc.animate(0, 0, 0);
    this.talkNPC = npc;
    this.activeMarker = { x: t.x, z: t.z };
  }

  acceptPrompt() {
    if (!this.promptAction || this.inDialogue || this.menuOpen) return;
    if (this.promptAction.kind === 'mission') this.startMission();
  }
  startMission() {
    const m = this.missions[this.missionIdx];
    if (!m) return;
    AUDIO.mission();
    this.missionState = 'intro';
    this.promptAction = null;
    this.wanted = 0;
    this.combat.clearEnemies();
    this.startDialogue(m.intro, () => this.beginPhase(0));
  }
  startDialogue(lines, after) {
    this.dialogueLines = lines;
    this.dialogueIdx = 0;
    this.dialogueAfter = after;
    this.inDialogue = true;
    this.ui.showDialogue(lines[0]);
    AUDIO.blip();
  }
  nextDialogue() {
    if (!this.inDialogue) return;
    this.dialogueIdx++;
    if (this.dialogueIdx < this.dialogueLines.length) {
      this.ui.showDialogue(this.dialogueLines[this.dialogueIdx]);
      AUDIO.blip();
    } else {
      this.inDialogue = false;
      this.ui.hideDialogue();
      const fn = this.dialogueAfter;
      this.dialogueAfter = null;
      if (fn) fn();
    }
  }

  beginPhase(idx) {
    const m = this.missions[this.missionIdx];
    if (!m) return;
    this.phaseIdx = idx;
    const ph = m.phases[idx];
    if (!ph) { this.showOutro(); return; }
    this.missionState = 'playing';
    this.phaseEnemies = [];
    this.checkpointIdx = 0;
    if (ph.wanted !== undefined) this.wanted = Math.max(this.wanted, ph.wanted);
    if (ph.giveWeapon) {
      this.player.setWeapon(ph.giveWeapon);
      this.player.ammo = WEAPONS[ph.giveWeapon].mag;
      this.player.reserve += 90;
      this.ui.notify('ARMADURA / ARMA: ' + WEAPONS[ph.giveWeapon].name);
    }
    if (ph.dropArmor && idx === 0) this.combat.spawnPickup(this.player.x + 3, this.player.z + 2, 'armor');
    if (ph.type === 'kill') {
      for (const s of ph.spawns) this.phaseEnemies.push(this.combat.spawnEnemy(s));
      this.activeMarker = null;
      this.ui.notify(ph.objective);
    } else if (ph.type === 'checkpoints' && ph.spawnPickups) {
      this.combat.spawnPickup(ph.checkpoints[1].x, ph.checkpoints[1].z, 'armor');
      this.combat.spawnPickup(ph.checkpoints[2].x, ph.checkpoints[2].z, 'health');
      this.activeMarker = ph.checkpoints[0];
    } else {
      this.activeMarker = ph.target || null;
    }
  }
  onEnemyKilled(e) {
    if (this.missionState !== 'playing') return;
    const m = this.missions[this.missionIdx];
    const ph = m?.phases[this.phaseIdx];
    if (ph && ph.type === 'kill' && this.phaseEnemies.includes(e)) {
      if (this.phaseEnemies.every(x => x.actor.dead)) {
        setTimeout(() => { if (this.missionState === 'playing') this.beginPhase(this.phaseIdx + 1); }, 900);
      }
    }
    if (e.isCop) this.wanted = Math.min(5, this.wanted + 1);
    else this.wantedTimer = 0;
  }
  onShotFired() {
    this.wantedTimer = 0;
    if (this.wanted === 0 && this.missionState === 'playing' && this.combat.enemies.some(e => !e.actor.dead && !e.isCop)) {
      this.wanted = Math.min(5, Math.max(this.wanted, this.missions[this.missionIdx].phases[this.phaseIdx].wanted || 0));
    }
  }
  onPlayerDeath() {
    this.wanted = 0;
    this.ui.notify('VOCÊ CAIU • RECOMEÇANDO MISSÃO');
    setTimeout(() => this.respawn(), 1800);
  }
  respawn() {
    this.player.dead = false;
    this.player.deadT = 0;
    this.player.root.userData.body.rotation.x = 0;
    this.player.root.userData.body.position.y = 0.92;
    this.player.hp = this.player.maxHp;
    this.player.armor = this.player.maxArmor;
    this.player.reserve = Math.max(this.player.reserve, 120);
    for (const k in this.player.ammoByWeapon) this.player.ammoByWeapon[k] = Math.max(this.player.ammoByWeapon[k], WEAPONS[k].mag);
    const W = CITY.roadCenter(3), Z = CITY.roadCenter(6);
    this.player.x = W; this.player.z = Z;
    if (this.car) { this.car.driver = null; this.car = null; this.player.root.visible = true; }
    this.combat.clearEnemies();
    this.wanted = 0;
    if (this.missionState === 'playing') this.beginPhase(this.phaseIdx);
  }
  showOutro() {
    const m = this.missions[this.missionIdx];
    this.missionState = 'outro';
    this.activeMarker = null;
    this.wanted = 0;
    this.combat.clearEnemies();
    this.startDialogue(m.outro, () => this.finishMission());
  }
  finishMission() {
    const m = this.missions[this.missionIdx];
    this.money += m.reward;
    AUDIO.mission();
    this.ui.notify(`MISSÃO CONCLUÍDA • +$${m.reward.toLocaleString('pt-BR')}`);
    this.missionIdx++;
    this.missionState = 'idle';
    this.clearDialogueNPC();
    if (this.missionIdx < this.missions.length) {
      setTimeout(() => this.syncTriggerNPC(), 600);
    } else {
      this.activeMarker = null;
      this.clearDialogueNPC();
    }
  }

  toggleCar() {
    const p = this.player;
    if (this.car) {
      this.car.driver = null;
      const nx = this.car.x + Math.cos(this.car.angle + Math.PI / 2) * 2.4;
      const nz = this.car.z + Math.sin(this.car.angle + Math.PI / 2) * 2.4;
      const pos = collide(nx, nz, 0.5);
      p.x = pos.x; p.z = pos.z;
      p.root.visible = true;
      this.car = null;
      AUDIO.click();
      return;
    }
    let best = null, bd = 6;
    for (const c of this.vehicles.cars) {
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      if (d < bd && !c.driver) { best = c; bd = d; }
    }
    if (best) {
      best.driver = p;
      this.car = best;
      p.root.visible = false;
      AUDIO.click();
      this.ui.notify('DIREÇÃO: WASD / ANALÓGICO • F PARA SAIR');
    }
  }

  update(dt) {
    this.time += dt;
    const camSmooth = 1 - Math.exp(-13 * dt);
    this.camYaw += (((this.camYawTarget - this.camYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * camSmooth;
    this.camPitch += (this.camPitchTarget - this.camPitch) * camSmooth;
    const p = this.player;
    const joy = this.ui.joy;
    let ix = (this.keys.KeyD || this.keys.ArrowRight ? 1 : 0) - (this.keys.KeyA || this.keys.ArrowLeft ? 1 : 0) + joy.dx;
    let iy = (this.keys.KeyS || this.keys.ArrowDown ? 1 : 0) - (this.keys.KeyW || this.keys.ArrowUp ? 1 : 0) + joy.dy;
    if (this.cover) { ix = 0; iy = 0; }
    const mag = Math.hypot(ix, iy);
    if (mag > 1) { ix /= mag; iy /= mag; }
    // aceleração suave (menos 'deslize' robótico)
    this._mvx = (this._mvx || 0) + (ix - (this._mvx || 0)) * Math.min(1, dt * 10);
    this._mvy = (this._mvy || 0) + (iy - (this._mvy || 0)) * Math.min(1, dt * 10);
    const smx = this._mvx, smy = this._mvy;

    if (this.car) {
      const c = this.car;
      const throttle = -iy;
      const steer = ix;
      c.speed = Math.max(-8, Math.min(28, c.speed + throttle * 22 * dt - Math.sign(c.speed) * 3 * dt));
      if (this.keys.Space) c.speed *= 0.9;
      c.angle += steer * (Math.abs(c.speed) > 1 ? 2.0 : 0) * dt * Math.sign(c.speed || 1);
      const p2 = collide(c.x + Math.cos(c.angle) * c.speed * dt, c.z + Math.sin(c.angle) * c.speed * dt, 1.3);
      if (Math.hypot(p2.x - (c.x + Math.cos(c.angle) * c.speed * dt), p2.z - (c.z + Math.sin(c.angle) * c.speed * dt)) > 0.1) c.speed *= -0.25;
      c.x = p2.x; c.z = p2.z;
      p.x = c.x; p.z = c.z; p.angle = c.angle; p.bodyAngle = c.angle;
      let yawDiff = ((c.angle - this.camYawTarget + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      this.camYawTarget += yawDiff * Math.min(1, dt * 2.2);
      if (Math.abs(c.speed) > 12) this.crowd.alert(c.x, c.z, 8);
    } else if (!p.dead && !this.inDialogue && !this.inWheel) {
      const fwdX = Math.cos(this.camYaw), fwdZ = Math.sin(this.camYaw);
      const rgtX = -Math.sin(this.camYaw), rgtZ = Math.cos(this.camYaw);
      const mx = fwdX * (-iy) + rgtX * ix;
      const mz = fwdZ * (-iy) + rgtZ * ix;
      const mm = Math.hypot(mx, mz);
      const spd = (this.keys.ShiftLeft ? 7.2 : 5.1) * Math.min(1, mm);
      this.actualMove = 0;
      if (mm > 0.02) {
        const ox = p.x, oz = p.z;
        const pos = collide(p.x + mx / mm * spd * dt, p.z + mz / mm * spd * dt, 0.48);
        p.x = pos.x; p.z = pos.z;
        const moved = Math.hypot(p.x - ox, p.z - oz);
        this.actualMove = Math.min(1, moved / Math.max(0.0001, spd * dt));
        p.walk += moved * 2.0;
        if (!this.firing) {
          const want = Math.atan2(mz, mx);
          let diff = ((want - p.bodyAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          p.bodyAngle += Math.max(-9 * dt, Math.min(9 * dt, diff));
        }
        p.angle = p.bodyAngle;
      }
      if (this.firing) {
        const aim = this.camYaw;
        p.bodyAngle = aim; p.angle = aim;
        this.combat.firePlayer(Math.cos(aim), Math.sin(aim));
      }
    }

    if (p.reloadT > 0) {
      p.reloadT -= dt;
      if (p.reloadT <= 0) {
        const need = WEAPONS[p.weapon].mag - p.ammo;
        const take = Math.min(need, p.reserve);
        p.ammo += take; p.reserve -= take;
        AUDIO.reload();
      }
    } else if (p.ammo <= 0 && !WEAPONS[p.weapon].melee && p.reserve > 0) {
      p.reloadT = WEAPONS[p.weapon].reload;
    }

    if (this.talkNPC) {
      this.talkNPC.bodyAngle = Math.atan2(p.z - this.talkNPC.z, p.x - this.talkNPC.x);
      this.talkNPC.animate(dt, 0, 0);
    }
    p.animate(dt, this.car ? 0 : (this.actualMove || 0), this.firing ? 1 : 0);

    this.crowd.update(dt);
    this.vehicles.update(dt, this.wanted, p);
    this.updatePolice(dt);
    this.combat.update(dt, this.wanted);

    this.updateMissionFlow(dt);
    // ciclo de dia/noite e clima
    this.dayTime = (this.dayTime + dt * 0.005) % 1;
    const t = this.dayTime;
    const sunAngle = t * Math.PI * 2;
    const sunY = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle);
    if (this.lights.sun) {
      this.lights.sun.position.set(p.x + sunX * 120, Math.max(10, sunY * 150), p.z + 60);
      this.lights.sun.intensity = sunY > 0 ? 1.2 * sunY + 0.2 : 0.05;
      this.lights.sun.color.setHSL(0.1, 0.3, sunY > 0 ? 0.95 : 0.6);
    }
    if (this.lights.hemi) this.lights.hemi.intensity = sunY > 0 ? 0.45 + sunY * 0.35 : 0.08;
    if (this.scene.background && this.scene.background.isColor) {
      const day = new THREE.Color(0x7fb2e6), night = new THREE.Color(0x050913), dusk = new THREE.Color(0x8a4d3a);
      const k = Math.max(0, sunY);
      const col = night.clone().lerp(day, k);
      if (sunY < 0.2 && sunY > -0.1) col.lerp(dusk, 0.4 * (1 - Math.abs(sunY - 0.05) / 0.15));
      if (this.weather === 'rain') col.lerp(new THREE.Color(0x6b7785), 0.45);
      if (this.weather === 'storm') col.lerp(new THREE.Color(0x3f4650), 0.65);
      this.scene.background.copy(col);
      if (this.scene.fog) this.scene.fog.color.copy(col);
    }
    this.weatherT -= dt;
    if (this.weatherT <= 0) {
      const pool = ['clear','clear','cloudy','rain','clear','storm'];
      this.weather = pool[Math.floor(Math.random()*pool.length)];
      this.weatherT = 45 + Math.random()*60;
      this.notify('Clima: ' + (this.weather==='clear'?'céu limpo':this.weather==='cloudy'?'nublado':this.weather==='rain'?'chuva':'tempestade'));
    }
    if (this.fx) this.fx.update(dt, p, (this.weather==='rain'||this.weather==='storm')?'rain':'clear');

    if (this.beacon.visible && this.activeMarker) {
      const b = this.activeMarker;
      this.beacon.position.set(b.x, 0, b.z);
      const pulse = 1 + Math.sin(this.time * 4) * 0.12;
      this.beacon.children[1].scale.setScalar(pulse);
      this.beacon.children[2].rotation.z += dt * 1.2;
    }

    this.updateCamera(dt);
    this.ui.update();
  }

  updatePolice(dt) {
    if (this.wanted <= 0) { this.copTimer = 0; return; }
    this.wantedTimer += dt;
    if (this.wantedTimer > 28) { this.wanted = Math.max(0, this.wanted - 1); this.wantedTimer = 0; }
    this.copTimer -= dt;
    const cops = this.combat.enemies.filter(e => !e.actor.dead && e.isCop).length;
    if (this.copTimer <= 0 && cops < Math.min(7, this.wanted * 2)) {
      const a = Math.random() * Math.PI * 2;
      const pos = collide(this.player.x + Math.cos(a) * 38, this.player.z + Math.sin(a) * 38, 1);
      this.combat.spawnCop(pos.x, pos.z, this.wanted);
      this.copTimer = Math.max(5, 13 - this.wanted * 1.5);
    }
  }

  updateMissionFlow(dt) {
    const p = this.player;
    this.promptAction = null;
    this.promptLabel = '';
    const m = this.missions[this.missionIdx];
    if (this.missionState === 'idle' && m) {
      const t = m.trigger;
      this.activeMarker = { x: t.x, z: t.z };
      this.beacon.visible = true;
      if (Math.hypot(p.x - t.x, p.z - t.z) < t.radius) {
        this.promptAction = { kind: 'mission', label: 'INICIAR MISSÃO' };
        this.promptLabel = t.label;
      }
    } else if (this.missionState === 'playing' && m) {
      const ph = m.phases[this.phaseIdx];
      if (!ph) return;
      this.beacon.visible = !!this.activeMarker;
      if (ph.type === 'goto' && this.activeMarker) {
        if (Math.hypot(p.x - this.activeMarker.x, p.z - this.activeMarker.z) < ph.radius) {
          AUDIO.blip();
          this.beginPhase(this.phaseIdx + 1);
        }
      } else if (ph.type === 'pickup' && this.activeMarker) {
        if (Math.hypot(p.x - this.activeMarker.x, p.z - this.activeMarker.z) < ph.radius) {
          AUDIO.pickup();
          this.beginPhase(this.phaseIdx + 1);
        }
      } else if (ph.type === 'enterCar') {
        const t = ph.target;
        if (this.car || Math.hypot(p.x - t.x, p.z - t.z) < ph.radius) {
          if (!this.car) {
            let best = null, bd = 12;
            for (const c of this.vehicles.cars) {
              if (c.driver) continue;
              const d = Math.hypot(c.x - p.x, c.z - p.z);
              if (d < bd) { best = c; bd = d; }
            }
            if (best) { best.driver = p; this.car = best; p.root.visible = false; AUDIO.click(); }
          }
          AUDIO.blip();
          this.beginPhase(this.phaseIdx + 1);
        }
      } else if (ph.type === 'checkpoints') {
        const cp = ph.checkpoints[this.checkpointIdx];
        this.activeMarker = cp;
        if (Math.hypot(p.x - cp.x, p.z - cp.z) < 9) {
          this.checkpointIdx++;
          AUDIO.blip();
          if (this.checkpointIdx >= ph.checkpoints.length) this.beginPhase(this.phaseIdx + 1);
        }
      }
    } else {
      this.beacon.visible = false;
    }
  }

  updateCamera(dt) {
    const p = this.player;
    const fx = Math.cos(this.camYaw), fz = Math.sin(this.camYaw);
    const rx = -fz, rz = fx;
    const shoulder = this.car ? 0 : (this.firing ? 0.85 : 0.3);
    const target = new THREE.Vector3(p.x + rx * shoulder, this.car ? 1.7 : 1.42, p.z + rz * shoulder);
    const dist = this.car ? 10.2 : this.camDist;
    const horiz = Math.cos(this.camPitch) * dist;
    const desired = new THREE.Vector3(
      target.x - fx * horiz,
      Math.max(0.85, target.y + Math.sin(this.camPitch) * dist + 1.0),
      target.z - fz * horiz
    );
    const dir = desired.clone().sub(target);
    const len = dir.length();
    for (let s = 1; s <= 6; s++) {
      const t = s / 6;
      if (inBuilding(target.x + dir.x * t, target.z + dir.z * t)) {
        desired.copy(target).addScaledVector(dir, Math.max(0.22, (s - 1) / 6));
        desired.y = Math.max(0.85, desired.y);
        break;
      }
    }
    this.camera.position.lerp(desired, 1 - Math.exp(-10 * dt));
    const look = new THREE.Vector3(target.x + fx * 5, target.y + (this.firing ? 0.15 : 0.32), target.z + fz * 5);
    this.camLook.lerp(look, 1 - Math.exp(-14 * dt));
    this.camera.lookAt(this.camLook);
    const speed = this.car ? Math.abs(this.car.speed) : (this.keys.ShiftLeft && !this.car ? 6 : 0);
    const targetFov = 44 + Math.min(8, speed * 0.3);
    this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-4 * dt));
    this.camera.updateProjectionMatrix();
    const sh = Math.min(0.32, this.combat.shake || 0);
    if (sh > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * sh;
      this.camera.position.y += (Math.random() - 0.5) * sh;
    }
  }

  loop(t) {
    const dt = Math.min(0.05, (t - (this._last || t)) / 1000);
    this._last = t;
    if (!this.menuOpen && !this.inWheel) this.update(dt);
    else { this.ui.update(); }
    this.renderer.render(this.scene, this.camera);
  }
}

window.game = new Game();
