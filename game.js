(() => {
  const CV = document.getElementById('game');
  const ctx = CV.getContext('2d');
  const MM = document.getElementById('minimap');
  const mm = MM.getContext('2d');
  const UI = {
    hud: document.getElementById('hud'),
    overlay: document.getElementById('overlay'),
    objective: document.getElementById('objective'),
    missionTag: document.getElementById('missionTag'),
    hpBar: document.getElementById('hpBar'),
    hpText: document.getElementById('hpText'),
    ammoText: document.getElementById('ammoText'),
    weaponText: document.getElementById('weaponText'),
    moneyText: document.getElementById('moneyText'),
    stars: document.getElementById('stars'),
    bossBar: document.getElementById('bossBar'),
    bossFill: document.getElementById('bossFill'),
    bossName: document.getElementById('bossName'),
    btnReload: document.getElementById('btnReload'),
    btnWeapon: document.getElementById('btnWeapon'),
    btnCar: document.getElementById('btnCar'),
    btnUltra: document.getElementById('btnUltra'),
    btnMute: document.getElementById('btnMute')
  };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const rnd = (a, b) => a + Math.random() * (b - a);
  function angLerp(a, b, t) {
    let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return a + d * t;
  }
  function lineBlocked(x1, y1, x2, y2) {
    const d = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.ceil(d / 22);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (CITY.inBuilding(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return true;
    }
    return false;
  }

  const SAVE_KEY = 'cobra_gta_save_v1';
  const G = {
    mode: 'title',
    ultra: true,
    time: 0,
    missionIdx: 0,
    phaseIdx: 0,
    phaseEnemies: [],
    phaseKills: 0,
    checkpointIdx: 0,
    missionWanted: 0,
    heat: 0,
    kills: 0,
    money: 0,
    shots: 0,
    hits: 0,
    shake: 0,
    cam: { x: 0, y: 0, w: 400, h: 800, scale: 0.85 },
    player: null,
    enemies: [],
    civilians: [],
    cars: [],
    pickups: [],
    lights: [],
    rain: [],
    keys: {},
    pointers: new Map(),
    mouse: { x: 0, y: 0, down: false },
    dialogue: null,
    dIdx: 0,
    policeTimer: 0,
    sirenTimer: 0,
    save: null
  };

  const BULLETS = Array.from({ length: 300 }, () => ({ active: false }));
  const PARTICLES = Array.from({ length: 520 }, () => ({ active: false }));
  let bulletCursor = 0, particleCursor = 0;
  function getBullet() {
    for (let i = 0; i < BULLETS.length; i++) {
      const b = BULLETS[(bulletCursor + i) % BULLETS.length];
      if (!b.active) { bulletCursor = (bulletCursor + i + 1) % BULLETS.length; return b; }
    }
    return BULLETS[bulletCursor];
  }
  function getParticle() {
    for (let i = 0; i < PARTICLES.length; i++) {
      const p = PARTICLES[(particleCursor + i) % PARTICLES.length];
      if (!p.active) { particleCursor = (particleCursor + i + 1) % PARTICLES.length; return p; }
    }
    return PARTICLES[particleCursor];
  }
  function spawnParticle(x, y, type, vx, vy, life, size, color) {
    const p = getParticle();
    p.active = true; p.x = x; p.y = y; p.type = type;
    p.vx = vx; p.vy = vy; p.life = life; p.maxLife = life;
    p.size = size; p.color = color || null; p.rot = Math.random() * 6.28;
    return p;
  }
  function bloodBurst(x, y, amount = 10, dir = 0) {
    for (let i = 0; i < amount; i++) {
      const a = dir + rnd(-1.3, 1.3), sp = rnd(40, 210);
      spawnParticle(x, y, 'blood', Math.cos(a) * sp, Math.sin(a) * sp, rnd(0.25, 0.65), rnd(1.5, 4.2), '#8e1018');
    }
    CITY.addDecal(x, y, 'blood', rnd(7, 13));
  }

  function loadSave() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { return null; }
  }
  function writeSave() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        missionIdx: G.missionIdx, money: G.money, kills: G.kills,
        bestMoney: Math.max(G.money, (G.save && G.save.bestMoney) || 0)
      }));
    } catch (e) {}
  }

  function makePlayer() {
    return {
      x: CITY.roadCenter(3), y: CITY.roadCenter(6),
      vx: 0, vy: 0, aim: 0, bodyAngle: 0, walkPhase: 0, moving: false,
      hp: 100, maxHp: 100, armor: 40,
      look: 'player', weapon: 'pistol',
      ammo: { pistol: 12, smg: 32, shotgun: 6, rifle: 30, lmg: 80 },
      owned: ['pistol'],
      cd: 0, reloadT: 0, flash: 0, recoilOff: 0, hitFlash: 0,
      dead: false, car: null
    };
  }

  function makeEnemy(cfg) {
    const p = CITY.collide(cfg.x, cfg.y, 11);
    return {
      x: p.x, y: p.y, vx: 0, vy: 0,
      aim: Math.atan2(G.player.y - p.y, G.player.x - p.x),
      bodyAngle: 0, walkPhase: Math.random() * 6, moving: false,
      hp: cfg.hp || 60, maxHp: cfg.hp || 60,
      look: cfg.look || 'lobo', weapon: cfg.weapon || 'pistol',
      faction: cfg.faction || 'lobo',
      name: cfg.name || null, isBoss: !!cfg.isBoss, isTarget: !!cfg.isBoss,
      cd: rnd(0.2, 0.8), reloadT: 0, flash: 0, recoilOff: 0, hitFlash: 0,
      dead: false, deadAngle: 0, alerted: false, strafe: Math.random() < 0.5 ? 1 : -1,
      wanderAngle: Math.random() * 6.28
    };
  }

  function makeCivilian(x, y) {
    const p = CITY.collide(x, y, 10);
    return {
      x: p.x, y: p.y, vx: 0, vy: 0,
      aim: Math.random() * 6.28, bodyAngle: 0, walkPhase: Math.random() * 6, moving: false,
      hp: 30, maxHp: 30,
      look: ['civ1', 'civ2', 'civ3', 'civ4'][Math.floor(Math.random() * 4)],
      weapon: null, faction: 'civ',
      cd: 0, flash: 0, recoilOff: 0, hitFlash: 0,
      dead: false, deadAngle: 0, fleeing: 0, wanderAngle: Math.random() * 6.28
    };
  }

  function makeCar(x, y, angle, color, police = false) {
    const p = CITY.collide(x, y, 22);
    return {
      x: p.x, y: p.y, angle: angle || 0, speed: 0, steer: 0,
      color: police ? '#223a5e' : (color || '#8c2d2d'),
      police: !!police, siren: Math.random() * 6,
      len: police ? 68 : 62, wid: 30,
      damage: 0, braking: false,
      driver: null, hp: 200
    };
  }

  function spawnWorldPopulation() {
    G.cars = [];
    for (let i = 0; i < CITY.parkedCars.length; i++) {
      const pc = CITY.parkedCars[i];
      G.cars.push(makeCar(pc.x, pc.y, pc.angle, pc.color, false));
    }
    G.civilians = [];
    for (let i = 0; i < 22; i++) {
      const side = Math.floor(Math.random() * 2);
      const roadI = Math.floor(Math.random() * (CITY.GRID + 1));
      const c = CITY.roadCenter(roadI) + rnd(-35, 35);
      const along = rnd(100, CITY.WORLD - 100);
      G.civilians.push(makeCivilian(side ? c : along, side ? along : c));
    }
  }

  function clearCombat() {
    G.enemies = [];
    for (let i = 0; i < BULLETS.length; i++) BULLETS[i].active = false;
    for (let i = 0; i < PARTICLES.length; i++) PARTICLES[i].active = false;
    CITY.clearDecals();
    G.lights.length = 0;
  }

  function fireWeapon(ent, isPlayer) {
    const cfg = ENT.WEAPONS[ent.weapon];
    if (!cfg || ent.reloadT > 0 || ent.cd > 0) return;
    if (isPlayer) {
      if (ent.ammo[ent.weapon] <= 0) { startReload(ent); return; }
      ent.ammo[ent.weapon]--;
      G.shots += cfg.pellets;
    }
    ent.cd = cfg.rate;
    ent.flash = 0.065;
    ent.recoilOff = -clamp(cfg.recoil * 0.016, 0.02, 0.18);
    if (isPlayer) G.shake = Math.min(9, G.shake + cfg.recoil * 0.65);

    const mx = ent.x + Math.cos(ent.aim) * 24;
    const my = ent.y + Math.sin(ent.aim) * 24;
    for (let i = 0; i < cfg.pellets; i++) {
      const a = ent.aim + rnd(-cfg.spread, cfg.spread);
      const b = getBullet();
      b.active = true;
      b.x = mx; b.y = my;
      b.vx = Math.cos(a) * cfg.speed;
      b.vy = Math.sin(a) * cfg.speed;
      b.dmg = cfg.dmg;
      b.life = cfg.range / cfg.speed;
      b.faction = isPlayer ? 'player' : ent.faction;
      b.color = isPlayer ? '#ffe49c' : '#ff9c6a';
    }
    const ea = ent.aim + Math.PI / 2 + rnd(-0.3, 0.3);
    spawnParticle(ent.x + Math.cos(ent.aim) * 14, ent.y + Math.sin(ent.aim) * 14, 'shell',
      Math.cos(ea) * rnd(40, 90), Math.sin(ea) * rnd(40, 90), 0.6, 2);
    G.lights.push({ x: mx, y: my, r: cfg.pellets > 1 ? 135 : 95, power: 1, life: 0.07, maxLife: 0.07, color: '255,205,110' });
    AUDIO.shot(ent.weapon);

    if (isPlayer) {
      G.heat = Math.min(5, G.heat + 0.22);
      alertNearby(mx, my, 520);
    } else {
      G.heat = Math.min(5, G.heat + 0.01);
    }
  }

  function startReload(ent) {
    const cfg = ENT.WEAPONS[ent.weapon];
    if (!cfg || ent.reloadT > 0) return;
    if (ent.ammo[ent.weapon] >= cfg.mag) return;
    ent.reloadT = cfg.reload;
    if (ent === G.player) AUDIO.reload();
  }

  function alertNearby(x, y, r) {
    for (let i = 0; i < G.enemies.length; i++) {
      const e = G.enemies[i];
      if (!e.dead && Math.hypot(e.x - x, e.y - y) < r) e.alerted = true;
    }
    for (let i = 0; i < G.civilians.length; i++) {
      const c = G.civilians[i];
      if (!c.dead && Math.hypot(c.x - x, c.y - y) < r * 0.75) c.fleeing = rnd(2.5, 5);
    }
  }

  function switchWeapon(dir = 1) {
    const p = G.player;
    const owned = p.owned;
    const i = owned.indexOf(p.weapon);
    p.weapon = owned[(i + dir + owned.length) % owned.length];
    p.reloadT = 0;
    UI.weaponText.textContent = ENT.WEAPONS[p.weapon].name;
    updateAmmo();
    AUDIO.click();
  }

  function damageEntity(e, dmg, fromX, fromY, byPlayer) {
    if (e.dead) return;
    e.hp -= dmg;
    e.hitFlash = 0.1;
    if (e.alerted !== undefined) e.alerted = true;
    if (e.faction === 'civ') e.fleeing = 5;
    const a = Math.atan2(e.y - fromY, e.x - fromX);
    bloodBurst(e.x, e.y, byPlayer ? 8 : 5, a);
    AUDIO.hit();
    if (byPlayer) G.hits++;
    if (e.hp <= 0) {
      e.dead = true;
      e.deadAngle = a + rnd(-0.5, 0.5);
      bloodBurst(e.x, e.y, 16, a);
      CITY.addDecal(e.x, e.y, 'blood', rnd(14, 22));
      if (byPlayer) {
        G.kills++;
        G.money += e.isBoss ? 850 : (e.faction === 'cop' ? 120 : 45);
      }
      if (e.faction !== 'civ' && byPlayer) {
        G.heat = Math.min(5, G.heat + (e.faction === 'cop' ? 0.7 : 0.28));
      }
      if (Math.random() < 0.45) {
        G.pickups.push({ x: e.x, y: e.y, type: Math.random() < 0.65 ? 'ammo' : 'cash', value: e.isBoss ? 500 : 60, life: 25 });
      }
    }
  }

  function spawnPolice() {
    const wanted = currentWanted();
    if (wanted <= 0) return;
    const cops = G.enemies.filter(e => !e.dead && e.faction === 'cop').length;
    const policeCars = G.cars.filter(c => c.police && !c.driver).length;
    if (cops < Math.min(7, wanted + 1)) {
      const a = Math.random() * Math.PI * 2;
      const d = rnd(560, 740);
      let x = clamp(G.player.x + Math.cos(a) * d, 40, CITY.WORLD - 40);
      let y = clamp(G.player.y + Math.sin(a) * d, 40, CITY.WORLD - 40);
      const p = CITY.collide(x, y, 12);
      const cop = makeEnemy({
        x: p.x, y: p.y, look: wanted >= 4 ? 'swat' : 'cop',
        weapon: wanted >= 3 ? 'rifle' : 'pistol',
        hp: wanted >= 4 ? 100 : 70, faction: 'cop'
      });
      cop.alerted = true;
      G.enemies.push(cop);
    }
    if (policeCars < Math.min(3, Math.ceil(wanted / 2))) {
      const a = Math.random() * Math.PI * 2;
      const d = rnd(620, 780);
      let x = clamp(G.player.x + Math.cos(a) * d, 60, CITY.WORLD - 60);
      let y = clamp(G.player.y + Math.sin(a) * d, 60, CITY.WORLD - 60);
      G.cars.push(makeCar(x, y, Math.atan2(G.player.y - y, G.player.x - x), '#223a5e', true));
    }
  }

  function currentWanted() {
    const h = G.heat >= 4.5 ? 5 : G.heat >= 3.2 ? 4 : G.heat >= 2.1 ? 3 : G.heat >= 1.1 ? 2 : G.heat >= 0.45 ? 1 : 0;
    return Math.max(G.missionWanted, h);
  }

  function enterCar(car) {
    if (!car || G.player.car) return;
    G.player.car = car;
    car.driver = G.player;
    car.speed = 0;
    AUDIO.click();
  }
  function exitCar() {
    const p = G.player;
    if (!p.car) return;
    const c = p.car;
    const nx = c.x - Math.cos(c.angle) * 42;
    const ny = c.y - Math.sin(c.angle) * 42;
    const pos = CITY.collide(nx, ny, 11);
    p.x = pos.x; p.y = pos.y;
    p.car = null;
    c.driver = null;
    c.braking = true;
    AUDIO.click();
  }
  function nearestCar(r = 70) {
    let best = null, bd = r;
    for (let i = 0; i < G.cars.length; i++) {
      const c = G.cars[i];
      const d = Math.hypot(c.x - G.player.x, c.y - G.player.y);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  function getStick(side) {
    let best = null;
    G.pointers.forEach(p => { if (p.side === side) best = p; });
    if (!best) return { x: 0, y: 0, mag: 0 };
    const dx = best.x - best.ox, dy = best.y - best.oy;
    const d = Math.hypot(dx, dy), m = Math.min(1, d / 52);
    if (d < 3) return { x: 0, y: 0, mag: 0 };
    return { x: dx / d * m, y: dy / d * m, mag: m };
  }

  function updatePlayer(dt) {
    const p = G.player;
    p.cd = Math.max(0, p.cd - dt);
    p.flash = Math.max(0, p.flash - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.recoilOff = lerp(p.recoilOff, 0, Math.min(1, dt * 14));
    if (p.reloadT > 0) {
      p.reloadT -= dt;
      if (p.reloadT <= 0) {
        p.reloadT = 0;
        p.ammo[p.weapon] = ENT.WEAPONS[p.weapon].mag;
      }
    }

    const L = getStick('left');
    const R = getStick('right');
    let mx = L.x, my = L.y, aimX = R.x, aimY = R.y, firing = R.mag > 0.24;

    if (G.keys['w'] || G.keys['arrowup']) my -= 1;
    if (G.keys['s'] || G.keys['arrowdown']) my += 1;
    if (G.keys['a'] || G.keys['arrowleft']) mx -= 1;
    if (G.keys['d'] || G.keys['arrowright']) mx += 1;
    if (G.mouse.down) firing = true;
    const ml = Math.hypot(mx, my);
    if (ml > 1) { mx /= ml; my /= ml; }
    if (G.mouse.down) {
      aimX = (G.mouse.x - (p.x - G.cam.x) * G.cam.scale);
      aimY = (G.mouse.y - (p.y - G.cam.y) * G.cam.scale);
    }

    if (p.car) {
      const c = p.car;
      const throttle = clamp(-my, -1, 1);
      c.steer = lerp(c.steer, mx, Math.min(1, dt * 10));
      const maxSpd = c.police ? 285 : 260;
      const accel = c.police ? 330 : 290;
      if (throttle > 0.05) c.speed += throttle * accel * dt;
      else if (throttle < -0.05) c.speed += throttle * accel * 0.85 * dt;
      else c.speed *= Math.pow(0.22, dt);
      c.speed = clamp(c.speed, -105, maxSpd);
      c.braking = throttle < -0.05 && c.speed > 0;
      c.angle += c.steer * 2.15 * (c.speed / maxSpd) * dt;
      const nx = c.x + Math.cos(c.angle) * c.speed * dt;
      const ny = c.y + Math.sin(c.angle) * c.speed * dt;
      const col = CITY.collide(nx, ny, 22);
      if (Math.hypot(col.x - nx, col.y - ny) > 1.5) {
        c.speed *= -0.25;
        c.damage = Math.min(1, c.damage + 0.08);
        G.shake = Math.min(10, G.shake + 4);
        for (let i = 0; i < 6; i++) spawnParticle(nx, ny, 'spark', rnd(-140,140), rnd(-140,140), 0.25, 2);
        AUDIO.impact();
      }
      c.x = col.x; c.y = col.y;
      p.x = c.x; p.y = c.y;
      p.moving = Math.abs(c.speed) > 10;
      p.walkPhase += Math.abs(c.speed) * dt * 0.05;
      p.bodyAngle = angLerp(p.bodyAngle, R.mag > 0.12 ? p.aim : c.angle, Math.min(1, dt * 10));
      if (Math.abs(c.speed) > 130 && Math.random() < 0.25) {
        CITY.addDecal(c.x, c.y, 'skid', 8);
        spawnParticle(c.x, c.y, 'dust', rnd(-20,20), rnd(-20,20), 0.35, 4);
      }
      if (Math.abs(c.speed) > 60 && Math.random() < 0.18) AUDIO.engine(Math.abs(c.speed));
      for (let i = 0; i < G.enemies.length; i++) {
        const e = G.enemies[i];
        if (e.dead) continue;
        if (Math.hypot(e.x - c.x, e.y - c.y) < 26 && Math.abs(c.speed) > 90) {
          damageEntity(e, 120, c.x, c.y, true);
          G.shake = Math.min(10, G.shake + 4);
        }
      }
      for (let i = 0; i < G.civilians.length; i++) {
        const e = G.civilians[i];
        if (e.dead) continue;
        if (Math.hypot(e.x - c.x, e.y - c.y) < 26 && Math.abs(c.speed) > 90) {
          damageEntity(e, 120, c.x, c.y, true);
          G.shake = Math.min(10, G.shake + 4);
        }
      }
      for (let i = 0; i < G.cars.length; i++) {
        const o = G.cars[i];
        if (o === c) continue;
        if (Math.hypot(o.x - c.x, o.y - c.y) < 44 && Math.abs(c.speed) > 50) {
          c.speed *= 0.4;
          o.speed = (o.speed || 0) + c.speed * 0.5;
          const push = Math.atan2(o.y - c.y, o.x - c.x);
          o.x += Math.cos(push) * 6; o.y += Math.sin(push) * 6;
          c.damage = Math.min(1, c.damage + 0.05);
          G.shake = Math.min(8, G.shake + 3);
          AUDIO.impact();
        }
      }
      if (c.police) c.siren += dt;
    } else {
      const spd = 168 + L.mag * 42;
      const tvx = mx * spd, tvy = my * spd;
      p.vx = lerp(p.vx, tvx, Math.min(1, dt * 14));
      p.vy = lerp(p.vy, tvy, Math.min(1, dt * 14));
      const col = CITY.collide(p.x + p.vx * dt, p.y + p.vy * dt, 10);
      p.x = col.x; p.y = col.y;
      p.moving = Math.hypot(p.vx, p.vy) > 12;
      if (p.moving) p.walkPhase += Math.hypot(p.vx, p.vy) * dt * 0.095;
      if (R.mag > 0.12) p.aim = Math.atan2(aimY, aimX);
      else if (G.mouse.down) p.aim = Math.atan2(aimY, aimX);
      else if (p.moving) p.aim = angLerp(p.aim, Math.atan2(p.vy, p.vx), Math.min(1, dt * 10));
      p.bodyAngle = angLerp(p.bodyAngle, p.aim, Math.min(1, dt * 18));
    }

    if (R.mag > 0.12) p.aim = Math.atan2(R.y, R.x);
    if (G.mouse.down) p.aim = Math.atan2(aimY, aimX);
    if (firing) fireWeapon(p, true);
  }

  function updateAI(dt) {
    const p = G.player;
    for (let i = 0; i < G.enemies.length; i++) {
      const e = G.enemies[i];
      if (e.dead) continue;
      e.cd = Math.max(0, e.cd - dt);
      e.flash = Math.max(0, e.flash - dt);
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.recoilOff = lerp(e.recoilOff, 0, Math.min(1, dt * 12));
      if (e.reloadT > 0) { e.reloadT -= dt; if (e.reloadT <= 0) e.reloadT = 0, e.ammoRestore = true; }

      const d = Math.hypot(p.x - e.x, p.y - e.y);
      const sees = d < 620 && !lineBlocked(e.x, e.y, p.x, p.y);
      if (sees) e.alerted = true;
      if (!e.alerted) {
        e.wanderAngle += rnd(-0.8, 0.8) * dt;
        const vx = Math.cos(e.wanderAngle) * 30, vy = Math.sin(e.wanderAngle) * 30;
        const col = CITY.collide(e.x + vx * dt, e.y + vy * dt, 11);
        e.x = col.x; e.y = col.y;
        e.moving = true;
        e.bodyAngle = angLerp(e.bodyAngle, e.wanderAngle, Math.min(1, dt * 6));
        e.walkPhase += dt * 4;
        continue;
      }

      const aimTarget = Math.atan2(p.y - e.y, p.x - e.x);
      e.aim = angLerp(e.aim, aimTarget, Math.min(1, dt * 8));
      e.bodyAngle = angLerp(e.bodyAngle, e.aim, Math.min(1, dt * 10));

      const pref = e.weapon === 'shotgun' ? 95 : 195;
      let mvx = 0, mvy = 0;
      if (d > pref + 40) { mvx = Math.cos(aimTarget); mvy = Math.sin(aimTarget); }
      else if (d < pref - 45) { mvx = -Math.cos(aimTarget); mvy = -Math.sin(aimTarget); }
      mvx += -Math.sin(aimTarget) * e.strafe * 0.55;
      mvy += Math.cos(aimTarget) * e.strafe * 0.55;
      if (Math.random() < 0.006) e.strafe *= -1;
      const ml = Math.hypot(mvx, mvy) || 1;
      const spd = e.isBoss ? 112 : (e.faction === 'cop' ? 118 : 98);
      const col = CITY.collide(e.x + mvx / ml * spd * dt, e.y + mvy / ml * spd * dt, 11);
      e.x = col.x; e.y = col.y;
      e.moving = true;
      e.walkPhase += spd * dt * 0.085;

      if (sees && d < 530 && e.cd <= 0) fireWeapon(e, false);
    }

    for (let i = 0; i < G.civilians.length; i++) {
      const c = G.civilians[i];
      if (c.dead) continue;
      c.hitFlash = Math.max(0, c.hitFlash - dt);
      c.fleeing = Math.max(0, c.fleeing - dt);
      let vx, vy, spd;
      if (c.fleeing > 0) {
        const a = Math.atan2(c.y - p.y, c.x - p.x);
        vx = Math.cos(a); vy = Math.sin(a); spd = 145;
      } else {
        c.wanderAngle += rnd(-1, 1) * dt;
        vx = Math.cos(c.wanderAngle); vy = Math.sin(c.wanderAngle); spd = 42;
      }
      const col = CITY.collide(c.x + vx * spd * dt, c.y + vy * spd * dt, 10);
      if (Math.hypot(col.x - c.x, col.y - c.y) < 0.2) c.wanderAngle += 2.2;
      c.x = col.x; c.y = col.y;
      c.aim = Math.atan2(vy, vx);
      c.bodyAngle = angLerp(c.bodyAngle, c.aim, Math.min(1, dt * 8));
      c.walkPhase += spd * dt * 0.085;
      c.moving = true;
    }

    for (let i = 0; i < G.cars.length; i++) {
      const c = G.cars[i];
      if (c.driver) continue;
      c.speed = (c.speed || 0) * Math.pow(0.1, dt);
      c.x += Math.cos(c.angle) * c.speed * dt;
      c.y += Math.sin(c.angle) * c.speed * dt;
      if (c.police) c.siren += dt;
    }
  }

  function updateBullets(dt) {
    const p = G.player;
    for (let i = 0; i < BULLETS.length; i++) {
      const b = BULLETS[i];
      if (!b.active) continue;
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < 0 || b.y < 0 || b.x > CITY.WORLD || b.y > CITY.WORLD) { b.active = false; continue; }
      if (CITY.inBuilding(b.x, b.y)) {
        b.active = false;
        for (let k = 0; k < 4; k++) spawnParticle(b.x, b.y, 'spark', rnd(-120, 120), rnd(-120, 120), 0.2, 2);
        AUDIO.impact();
        continue;
      }
      if (b.faction === 'player') {
        let hit = false;
        for (let j = 0; j < G.enemies.length; j++) {
          const e = G.enemies[j];
          if (!e.dead && Math.hypot(e.x - b.x, e.y - b.y) < 13) {
            damageEntity(e, b.dmg, b.x - b.vx * 0.02, b.y - b.vy * 0.02, true);
            hit = true; break;
          }
        }
        if (!hit) for (let j = 0; j < G.civilians.length; j++) {
          const e = G.civilians[j];
          if (!e.dead && Math.hypot(e.x - b.x, e.y - b.y) < 12) {
            damageEntity(e, b.dmg, b.x - b.vx * 0.02, b.y - b.vy * 0.02, true);
            hit = true; break;
          }
        }
        if (!hit) for (let j = 0; j < G.cars.length; j++) {
          const c = G.cars[j];
          if (c === p.car) continue;
          if (Math.abs(b.x - c.x) < c.len * 0.45 && Math.abs(b.y - c.y) < c.wid * 0.7) {
            c.damage = Math.min(1, c.damage + 0.08);
            for (let k = 0; k < 3; k++) spawnParticle(b.x, b.y, 'spark', rnd(-90, 90), rnd(-90, 90), 0.18, 2);
            AUDIO.impact();
            hit = true; break;
          }
        }
        if (hit) b.active = false;
      } else {
        if (!p.dead && Math.hypot(p.x - b.x, p.y - b.y) < (p.car ? 22 : 12)) {
          if (p.car) {
            p.car.damage = Math.min(1, p.car.damage + 0.03);
            for (let k = 0; k < 3; k++) spawnParticle(b.x, b.y, 'spark', rnd(-90, 90), rnd(-90, 90), 0.18, 2);
          } else {
            if (p.armor > 0) {
              const absorbed = Math.min(p.armor, b.dmg * 0.6);
              p.armor -= absorbed;
              p.hp -= (b.dmg - absorbed);
            } else p.hp -= b.dmg;
            p.hitFlash = 0.12;
            G.shake = Math.min(10, G.shake + 2.5);
            bloodBurst(p.x, p.y, 5, Math.atan2(b.vy, b.vx));
            AUDIO.hit();
            if (p.hp <= 0) playerDied();
          }
          b.active = false;
        }
      }
    }
  }

  function updateParticles(dt) {
    for (let i = 0; i < PARTICLES.length; i++) {
      const p = PARTICLES[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= Math.pow(0.08, dt); p.vy *= Math.pow(0.08, dt);
      p.rot += dt * 9;
      if (p.type === 'smoke' || p.type === 'fire') p.y -= 18 * dt;
    }
    for (let i = G.lights.length - 1; i >= 0; i--) {
      G.lights[i].life -= dt;
      if (G.lights[i].life <= 0) G.lights.splice(i, 1);
    }
    for (let i = G.pickups.length - 1; i >= 0; i--) {
      const pk = G.pickups[i];
      pk.life -= dt;
      if (pk.life <= 0) { G.pickups.splice(i, 1); continue; }
      if (Math.hypot(pk.x - G.player.x, pk.y - G.player.y) < 26) {
        if (pk.type === 'cash') G.money += pk.value;
        else {
          const w = G.player.owned[Math.floor(Math.random() * G.player.owned.length)];
          G.player.ammo[w] = Math.min(ENT.WEAPONS[w].mag * 2, G.player.ammo[w] + ENT.WEAPONS[w].mag);
        }
        AUDIO.pickup();
        G.pickups.splice(i, 1);
      }
    }
  }

  function playerDied() {
    if (G.mode !== 'playing') return;
    G.player.dead = true;
    G.mode = 'dead';
    AUDIO.fail();
    showScreen('dead');
  }

  function currentPhase() {
    const m = MISSIONS[G.missionIdx];
    return m && m.phases[G.phaseIdx];
  }

  function enterPhase(i) {
    G.phaseIdx = i;
    const m = MISSIONS[G.missionIdx];
    const ph = m.phases[i];
    G.phaseKills = 0;
    G.checkpointIdx = 0;
    G.phaseEnemies = [];
    if (ph.wantedOnStart !== undefined) G.heat = Math.max(G.heat, ph.wantedOnStart);
    if (ph.wantedSet !== undefined) G.missionWanted = Math.max(G.missionWanted, ph.wantedSet);
    if (ph.spawns) {
      for (let j = 0; j < ph.spawns.length; j++) {
        const e = makeEnemy(ph.spawns[j]);
        e.alerted = true;
        G.enemies.push(e);
        G.phaseEnemies.push(e);
      }
    }
    if (ph.giveWeapon && !G.player.owned.includes(ph.giveWeapon)) {
      G.player.owned.push(ph.giveWeapon);
      G.player.weapon = ph.giveWeapon;
      G.player.ammo[ph.giveWeapon] = ENT.WEAPONS[ph.giveWeapon].mag;
      UI.weaponText.textContent = ENT.WEAPONS[ph.giveWeapon].name;
      updateAmmo();
    }
    if (ph.type === 'kill') {
      for (let k = 0; k < G.enemies.length; k++) {
        if (!G.phaseEnemies.includes(G.enemies[k]) && Math.hypot(G.enemies[k].x - G.player.x, G.player.y - G.enemies[k].y) < 400) {
          G.enemies[k].alerted = true;
        }
      }
    }
    updateHUD();
  }

  function updatePhase(dt) {
    const m = MISSIONS[G.missionIdx];
    const ph = currentPhase();
    if (!ph) return;
    if (ph.type === 'goto' || ph.type === 'pickup') {
      if (dist(G.player, ph.target) < ph.radius) {
        if (ph.type === 'pickup') AUDIO.pickup();
        advancePhase();
      }
    } else if (ph.type === 'kill') {
      G.phaseKills = G.phaseEnemies.filter(e => e.dead).length;
      if (G.phaseKills >= G.phaseEnemies.length) advancePhase();
    } else if (ph.type === 'enterCar') {
      if (G.player.car) advancePhase();
    } else if (ph.type === 'checkpoints') {
      const cp = ph.checkpoints[G.checkpointIdx];
      if (cp && dist(G.player, cp) < 85) {
        G.checkpointIdx++;
        G.money += 250;
        AUDIO.pickup();
        if (G.checkpointIdx >= ph.checkpoints.length) advancePhase();
      }
    }
  }

  function advancePhase() {
    const m = MISSIONS[G.missionIdx];
    AUDIO.mission();
    if (G.phaseIdx + 1 < m.phases.length) {
      enterPhase(G.phaseIdx + 1);
    } else {
      G.money += m.reward;
      showDialogue(m.outro, 'outro');
    }
  }

  function startMission(idx) {
    G.missionIdx = idx;
    G.phaseIdx = 0;
    G.missionWanted = 0;
    G.heat = 0;
    G.player = makePlayer();
    clearCombat();
    spawnWorldPopulation();
    const start = CITY.roadCenter(3);
    G.cam.x = start - G.cam.w / (2 * G.cam.scale);
    G.cam.y = CITY.roadCenter(6) - G.cam.h / (2 * G.cam.scale);
    writeSave();
    showBriefing(idx);
  }

  function showBriefing(idx) {
    G.mode = 'briefing';
    const m = MISSIONS[idx];
    showScreen('briefing', m);
  }
  function beginMissionPlay() {
    G.mode = 'playing';
    hideOverlay();
    enterPhase(0);
    showObjectiveToast(MISSIONS[G.missionIdx].title);
  }
  function showDialogue(lines, kind) {
    G.dialogue = { lines, kind };
    G.dIdx = 0;
    G.mode = 'dialogue';
    renderDialogue();
  }
  function renderDialogue() {
    const d = G.dialogue;
    const line = d.lines[G.dIdx];
    const portrait = portraitData(line.look);
    const last = G.dIdx === d.lines.length - 1;
    UI.overlay.style.display = 'flex';
    UI.overlay.innerHTML = `
      <div class="dialogue-box">
        <img class="portrait" src="${portrait}" alt="">
        <div class="dialogue-body">
          <div class="speaker">${line.who}</div>
          <div class="line">${line.text}</div>
          <button class="btn primary" id="dlgNext">${last ? (d.kind === 'outro' ? 'CONTINUAR' : 'COMEÇAR') : 'PRÓXIMO'}</button>
        </div>
      </div>`;
    document.getElementById('dlgNext').onclick = () => {
      AUDIO.click();
      G.dIdx++;
      if (G.dIdx < d.lines.length) renderDialogue();
      else if (d.kind === 'intro') beginMissionPlay();
      else {
        const m = MISSIONS[G.missionIdx];
        if (m.ending) { G.mode = 'ending'; writeSave(); showScreen('ending'); }
        else startMission(G.missionIdx + 1);
      }
    };
  }

  const portraitCache = {};
  function portraitData(look) {
    if (portraitCache[look]) return portraitCache[look];
    const cv = document.createElement('canvas');
    cv.width = 120; cv.height = 120;
    const c = cv.getContext('2d');
    const gr = c.createLinearGradient(0, 0, 120, 120);
    gr.addColorStop(0, '#2a1f24'); gr.addColorStop(1, '#11141b');
    c.fillStyle = gr; c.fillRect(0, 0, 120, 120);
    c.save();
    c.translate(52, 62); c.scale(2.7, 2.7);
    ENT.drawCharacter(c, { x: 0, y: 0, look, aim: 0.2, bodyAngle: 0.2, walkPhase: 0, moving: false, weapon: ENT.LOOKS[look] && look !== 'marco' ? 'pistol' : null, flash: 0, hitFlash: 0 }, false, 0);
    c.restore();
    const url = cv.toDataURL();
    portraitCache[look] = url;
    return url;
  }

  function showScreen(kind, extra) {
    UI.hud.style.display = (kind === 'dead' || kind === 'ending' || kind === 'title') ? 'none' : 'flex';
    UI.overlay.style.display = 'flex';
    if (kind === 'title') {
      const hasSave = G.save && G.save.missionIdx > 0;
      UI.overlay.innerHTML = `
        <div class="menu">
          <div class="badge">BAIXA MANHATTAN</div>
          <h1>COBRA<span>:</span> SANGUE NA RUA</h1>
          <p class="tag">5 missões. Uma cidade. Nenhuma saída limpa.</p>
          <button class="btn primary" id="btnNew">${hasSave ? 'NOVO JOGO' : 'JOGAR'}</button>
          ${hasSave ? '<button class="btn" id="btnCont">CONTINUAR • MISSÃO ' + (G.save.missionIdx + 1) + '</button>' : ''}
          <div class="gfxRow">
            <button class="btn small" id="btnGfxTitle">GRÁFICOS: ${G.ultra ? 'ULTRA' : 'CLÁSSICO'}</button>
          </div>
          <div class="hint">Joystick esquerdo: andar / dirigir &nbsp;•&nbsp; Joystick direito: mirar e atirar</div>
        </div>`;
      document.getElementById('btnNew').onclick = () => { AUDIO.click(); G.save = null; startMission(0); };
      if (hasSave) document.getElementById('btnCont').onclick = () => {
        AUDIO.click();
        const saved = G.save;
        G.money = saved.money || 0; G.kills = saved.kills || 0;
        startMission(Math.min(saved.missionIdx, MISSIONS.length - 1));
      };
      document.getElementById('btnGfxTitle').onclick = () => { toggleUltra(); showScreen('title'); };
    } else if (kind === 'briefing') {
      UI.overlay.innerHTML = `
        <div class="menu briefing">
          <div class="badge">MISSÃO ${extra.id} DE ${MISSIONS.length}</div>
          <h2>${extra.title}</h2>
          <div class="sub">${extra.subtitle}</div>
          <div class="reward">RECOMPENSA &nbsp; R$ ${extra.reward.toLocaleString('pt-BR')}</div>
          <button class="btn primary" id="btnGo">INICIAR MISSÃO</button>
        </div>`;
      document.getElementById('btnGo').onclick = () => {
        AUDIO.click();
        showDialogue(extra.intro, 'intro');
      };
    } else if (kind === 'dead') {
      UI.overlay.innerHTML = `
        <div class="menu">
          <div class="badge red">VOCÊ FOI ABATIDO</div>
          <h2>FIM DE LINHA</h2>
          <p class="tag">A Baixa não perdoa. Tenta de novo, Cobra.</p>
          <button class="btn primary" id="btnRetry">TENTAR MISSÃO DE NOVO</button>
        </div>`;
      document.getElementById('btnRetry').onclick = () => { AUDIO.click(); startMission(G.missionIdx); };
    } else if (kind === 'ending') {
      UI.overlay.innerHTML = `
        <div class="menu">
          <div class="badge">FIM DA HISTÓRIA</div>
          <h2>REI DA BAIXA</h2>
          <p class="tag">Dom Luciano caiu. Marco foi vingado. A cidade agora é sua.</p>
          <div class="stats">
            <div><span>ABATES</span><b>${G.kills}</b></div>
            <div><span>DINHEIRO</span><b>R$ ${G.money.toLocaleString('pt-BR')}</b></div>
            <div><span>PRECISÃO</span><b>${G.shots ? Math.round(G.hits / G.shots * 100) : 0}%</b></div>
          </div>
          <button class="btn primary" id="btnAgain">JOGAR DE NOVO</button>
        </div>`;
      document.getElementById('btnAgain').onclick = () => { AUDIO.click(); G.save = null; startMission(0); };
    }
  }

  function hideOverlay() { UI.overlay.style.display = 'none'; }
  let toastT = 0, toastText = '';
  function showObjectiveToast(t) { toastText = t; toastT = 2.4; }

  function objectiveLabel() {
    const ph = currentPhase();
    if (!ph) return '';
    if (ph.type === 'kill') return `${ph.objective} (${G.phaseKills}/${G.phaseEnemies.length})`;
    if (ph.type === 'checkpoints') return `${ph.objective} (${G.checkpointIdx}/${ph.checkpoints.length})`;
    return ph.objective;
  }
  function objectiveTarget() {
    const ph = currentPhase();
    if (!ph) return null;
    if (ph.type === 'checkpoints') return ph.checkpoints[G.checkpointIdx] || null;
    if (ph.target) return ph.target;
    const alive = G.phaseEnemies.filter(e => !e.dead);
    return alive.length ? alive[0] : null;
  }

  function updateAmmo() {
    const p = G.player, cfg = ENT.WEAPONS[p.weapon];
    UI.ammoText.textContent = p.reloadT > 0 ? 'RECARREGANDO...' : `${p.ammo[p.weapon]} / ${cfg.mag}`;
  }

  function updateHUD() {
    const p = G.player;
    UI.missionTag.textContent = `MISSÃO ${G.missionIdx + 1} • ${MISSIONS[G.missionIdx].title}`;
    UI.objective.textContent = objectiveLabel();
    UI.hpBar.style.width = `${clamp(p.hp / p.maxHp * 100, 0, 100)}%`;
    UI.hpText.textContent = `${Math.max(0, Math.ceil(p.hp))} HP${p.armor > 0 ? ' + ' + Math.ceil(p.armor) : ''}`;
    const cfg = ENT.WEAPONS[p.weapon];
    UI.weaponText.textContent = cfg.name;
    updateAmmo();
    UI.moneyText.textContent = `R$ ${G.money.toLocaleString('pt-BR')}`;
    const w = currentWanted();
    UI.stars.textContent = '★'.repeat(w) + '☆'.repeat(5 - w);
    const boss = G.enemies.find(e => e.isBoss && !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 700);
    if (boss) {
      UI.bossBar.style.display = 'block';
      UI.bossName.textContent = boss.name || 'CHEFE';
      UI.bossFill.style.width = `${clamp(boss.hp / boss.maxHp * 100, 0, 100)}%`;
    } else UI.bossBar.style.display = 'none';
    UI.btnCar.style.opacity = nearestCar(70) || p.car ? '1' : '0.45';
  }

  function toggleUltra() {
    G.ultra = !G.ultra;
    UI.btnUltra.textContent = G.ultra ? 'ULTRA' : 'CLÁSSICO';
    UI.btnUltra.classList.toggle('on', G.ultra);
  }

  function updateCamera(dt) {
    const c = G.cam;
    const base = clamp(c.w / 460, 0.72, 1.12);
    const spd = G.player.car ? Math.abs(G.player.car.speed) : 0;
    const targetScale = base * (1 - Math.min(0.14, spd / 2200));
    c.scale = lerp(c.scale, targetScale, Math.min(1, dt * 4));
    const lookX = Math.cos(G.player.aim) * (G.player.car ? 30 : 38);
    const lookY = Math.sin(G.player.aim) * (G.player.car ? 30 : 38);
    const tx = G.player.x + lookX - c.w / (2 * c.scale);
    const ty = G.player.y + lookY - c.h / (2 * c.scale);
    c.x = lerp(c.x, tx, Math.min(1, dt * 7));
    c.y = lerp(c.y, ty, Math.min(1, dt * 7));
  }

  function updateRain(dt) {
    if (!G.ultra) return;
    for (let i = 0; i < G.rain.length; i++) {
      const r = G.rain[i];
      r.x += r.vx * dt; r.y += r.vy * dt;
      if (r.y > G.cam.h + 20) { r.y = -20; r.x = Math.random() * (G.cam.w + 100); }
      if (r.x > G.cam.w + 40) r.x = -20;
    }
  }

  function step(dt) {
    G.time += dt;
    if (toastT > 0) toastT -= dt;
    G.shake = Math.max(0, G.shake - dt * 28);
    if (G.mode !== 'playing') return;
    updatePlayer(dt);
    updateAI(dt);
    updateBullets(dt);
    updateParticles(dt);
    updatePhase(dt);
    updateCamera(dt);
    updateRain(dt);

    if (G.heat > 0) G.heat = Math.max(0, G.heat - dt * 0.055);
    G.policeTimer -= dt;
    if (G.policeTimer <= 0) {
      G.policeTimer = 3.2;
      if (currentWanted() > 0) spawnPolice();
    }
    G.sirenTimer -= dt;
    if (G.sirenTimer <= 0 && currentWanted() > 0) {
      G.sirenTimer = rnd(2.0, 3.6);
      AUDIO.siren();
    }
    updateHUD();
  }

  const lightCanvas = document.createElement('canvas');
  const lightCtx = lightCanvas.getContext('2d');

  function drawLighting() {
    const c = G.cam, w = c.w, h = c.h;
    if (lightCanvas.width !== w || lightCanvas.height !== h) { lightCanvas.width = w; lightCanvas.height = h; }
    const l = lightCtx;
    l.clearRect(0, 0, w, h);
    l.fillStyle = 'rgba(5,10,24,0.62)';
    l.fillRect(0, 0, w, h);
    l.globalCompositeOperation = 'destination-out';
    function hole(wx, wy, r, strength = 1) {
      const sx = (wx - c.x) * c.scale, sy = (wy - c.y) * c.scale;
      if (sx < -r || sy < -r || sx > w + r || sy > h + r) return;
      const rr = r * c.scale;
      const g = l.createRadialGradient(sx, sy, 0, sx, sy, rr);
      g.addColorStop(0, `rgba(0,0,0,${0.92 * strength})`);
      g.addColorStop(0.55, `rgba(0,0,0,${0.42 * strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      l.fillStyle = g;
      l.beginPath(); l.arc(sx, sy, rr, 0, Math.PI * 2); l.fill();
    }
    for (let i = 0; i < CITY.lamps.length; i++) {
      const lp = CITY.lamps[i];
      hole(lp.x, lp.y, 115, 0.82);
    }
    hole(G.player.x, G.player.y, 135, 0.9);
    for (let i = 0; i < G.cars.length; i++) {
      const car = G.cars[i];
      hole(car.x + Math.cos(car.angle) * 40, car.y + Math.sin(car.angle) * 40, 90, 0.55);
      if (car.police) hole(car.x, car.y, 110, 0.7);
    }
    for (let i = 0; i < CITY.buildings.length; i++) {
      const b = CITY.buildings[i];
      if (b.neon) hole(b.x + b.w / 2, b.y - 4, 95, 0.6);
    }
    for (let i = 0; i < G.lights.length; i++) {
      const lt = G.lights[i];
      hole(lt.x, lt.y, lt.r * (0.5 + lt.life / lt.maxLife), 1.2);
    }
    l.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCanvas, 0, 0);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < CITY.lamps.length; i++) {
      const lp = CITY.lamps[i];
      const sx = (lp.x - c.x) * c.scale, sy = (lp.y - c.y) * c.scale;
      if (sx < -80 || sy < -80 || sx > w + 80 || sy > h + 80) continue;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 52 * c.scale);
      g.addColorStop(0, 'rgba(255,205,120,0.22)');
      g.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, sy, 52 * c.scale, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < G.lights.length; i++) {
      const lt = G.lights[i];
      const sx = (lt.x - c.x) * c.scale, sy = (lt.y - c.y) * c.scale;
      const a = lt.life / lt.maxLife;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, lt.r * c.scale);
      g.addColorStop(0, `rgba(${lt.color},${0.45 * a})`);
      g.addColorStop(1, `rgba(${lt.color},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, sy, lt.r * c.scale, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawMarker(ctx2, x, y, kind, t) {
    const sx = (x - G.cam.x) * G.cam.scale, sy = (y - G.cam.y) * G.cam.scale;
    const pulse = 0.6 + 0.4 * Math.sin(t * 5);
    ctx2.save();
    ctx2.translate(sx, sy);
    if (kind === 'briefcase') {
      ctx2.fillStyle = 'rgba(255,200,60,0.25)';
      ctx2.beginPath(); ctx2.arc(0, 0, 28 * pulse, 0, Math.PI * 2); ctx2.fill();
      ctx2.fillStyle = '#d9a83c';
      ctx2.fillRect(-10, -7, 20, 14);
      ctx2.fillStyle = '#3a2b12';
      ctx2.fillRect(-3, -9, 6, 4);
    } else if (kind === 'car') {
      ctx2.strokeStyle = `rgba(90,210,255,${pulse})`;
      ctx2.lineWidth = 3;
      ctx2.beginPath(); ctx2.arc(0, 0, 26 + pulse * 8, 0, Math.PI * 2); ctx2.stroke();
    } else if (kind === 'safehouse') {
      ctx2.strokeStyle = `rgba(90,240,150,${pulse})`;
      ctx2.lineWidth = 3;
      ctx2.beginPath(); ctx2.arc(0, 0, 26 + pulse * 8, 0, Math.PI * 2); ctx2.stroke();
    } else {
      ctx2.strokeStyle = `rgba(255,210,70,${pulse})`;
      ctx2.lineWidth = 3;
      ctx2.beginPath(); ctx2.arc(0, 0, 20 + pulse * 10, 0, Math.PI * 2); ctx2.stroke();
      ctx2.fillStyle = `rgba(255,210,70,${0.18 * pulse})`;
      ctx2.beginPath(); ctx2.arc(0, 0, 22, 0, Math.PI * 2); ctx2.fill();
    }
    ctx2.restore();
  }

  function drawObjectiveArrow() {
    const t = objectiveTarget();
    if (!t || G.mode !== 'playing') return;
    const p = G.player;
    const sx = (p.x - G.cam.x) * G.cam.scale, sy = (p.y - G.cam.y) * G.cam.scale;
    const tx = (t.x - G.cam.x) * G.cam.scale, ty = (t.y - G.cam.y) * G.cam.scale;
    if (tx > 24 && ty > 24 && tx < G.cam.w - 24 && ty < G.cam.h - 24) return;
    const a = Math.atan2(ty - sy, tx - sx);
    const r = 62;
    ctx.save();
    ctx.translate(clamp(sx + Math.cos(a) * r, 30, G.cam.w - 30), clamp(sy + Math.sin(a) * r, 80, G.cam.h - 80));
    ctx.rotate(a);
    ctx.fillStyle = '#ffd25a';
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -8); ctx.lineTo(-4, 0); ctx.lineTo(-8, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawMinimap() {
    const w = MM.width, h = MM.height, s = Math.min(w, h) / CITY.WORLD;
    mm.clearRect(0, 0, w, h);
    mm.fillStyle = '#14181e';
    mm.fillRect(0, 0, w, h);
    mm.fillStyle = '#2a313b';
    for (let i = 0; i < CITY.buildings.length; i++) {
      const b = CITY.buildings[i];
      mm.fillRect(b.x * s, b.y * s, Math.max(1, b.w * s), Math.max(1, b.h * s));
    }
    const t = objectiveTarget();
    if (t) {
      mm.fillStyle = '#ffd25a';
      mm.beginPath(); mm.arc(t.x * s, t.y * s, 3.5, 0, Math.PI * 2); mm.fill();
    }
    mm.fillStyle = '#e5484d';
    for (let i = 0; i < G.enemies.length; i++) {
      const e = G.enemies[i];
      if (e.dead) continue;
      mm.fillRect(e.x * s - 1.5, e.y * s - 1.5, 3, 3);
    }
    mm.fillStyle = '#ffffff';
    mm.beginPath();
    mm.arc(G.player.x * s, G.player.y * s, 3.2, 0, Math.PI * 2);
    mm.fill();
    mm.strokeStyle = '#ffd25a'; mm.lineWidth = 1.5;
    mm.beginPath();
    mm.moveTo(G.player.x * s, G.player.y * s);
    mm.lineTo(G.player.x * s + Math.cos(G.player.aim) * 8, G.player.y * s + Math.sin(G.player.aim) * 8);
    mm.stroke();
  }

  function drawSticks() {
    const colors = { left: 'rgba(255,255,255,0.13)', right: 'rgba(255,90,90,0.14)' };
    G.pointers.forEach(p => {
      ctx.save();
      ctx.strokeStyle = colors[p.side];
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.ox, p.oy, 52, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = p.side === 'left' ? 'rgba(255,255,255,0.25)' : 'rgba(255,80,80,0.35)';
      ctx.beginPath(); ctx.arc(p.x, p.y, 21, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    if (G.pointers.size === 0 && G.mode === 'playing') {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(90, G.cam.h - 100, 52, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(G.cam.w - 90, G.cam.h - 100, 52, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  function render() {
    const c = G.cam, w = c.w, h = c.h;
    ctx.setTransform(Math.min(window.devicePixelRatio || 1, 2), 0, 0, Math.min(window.devicePixelRatio || 1, 2), 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#11141a';
    ctx.fillRect(0, 0, w, h);

    const shakeX = G.shake ? rnd(-G.shake, G.shake) : 0;
    const shakeY = G.shake ? rnd(-G.shake, G.shake) : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    ctx.scale(c.scale, c.scale);
    ctx.translate(-c.x, -c.y);

    CITY.draw(ctx, c, G.ultra);

    for (let i = 0; i < G.pickups.length; i++) {
      const pk = G.pickups[i];
      ctx.save();
      ctx.translate(pk.x, pk.y);
      ctx.fillStyle = pk.type === 'cash' ? '#4ec46b' : '#e5b83c';
      ctx.fillRect(-7, -5, 14, 10);
      ctx.fillStyle = '#1a1a1a';
      ctx.fillRect(-2, -7, 4, 3);
      ctx.restore();
    }

    const drawables = [];
    for (let i = 0; i < G.cars.length; i++) {
      const o = G.cars[i];
      if (o.x < c.x - 80 || o.x > c.x + c.w / c.scale + 80 || o.y < c.y - 80 || o.y > c.y + c.h / c.scale + 80) continue;
      drawables.push({ y: o.y, fn: () => ENT.drawCar(ctx, o, G.ultra) });
    }
    for (let i = 0; i < G.civilians.length; i++) {
      const e = G.civilians[i];
      if (e.x < c.x - 40 || e.x > c.x + c.w / c.scale + 40 || e.y < c.y - 40 || e.y > c.y + c.h / c.scale + 40) continue;
      drawables.push({ y: e.y, fn: () => ENT.drawCharacter(ctx, e, G.ultra, G.time) });
    }
    for (let i = 0; i < G.enemies.length; i++) {
      const e = G.enemies[i];
      if (e.x < c.x - 40 || e.x > c.x + c.w / c.scale + 40 || e.y < c.y - 40 || e.y > c.y + c.h / c.scale + 40) continue;
      drawables.push({ y: e.y, fn: () => ENT.drawCharacter(ctx, e, G.ultra, G.time) });
    }
    if (G.player && !G.player.car) drawables.push({ y: G.player.y, fn: () => ENT.drawCharacter(ctx, G.player, G.ultra, G.time) });
    drawables.sort((a, b) => a.y - b.y);
    for (let i = 0; i < drawables.length; i++) drawables[i].fn();

    for (let i = 0; i < BULLETS.length; i++) if (BULLETS[i].active) ENT.drawBullet(ctx, BULLETS[i], G.ultra);
    for (let i = 0; i < PARTICLES.length; i++) if (PARTICLES[i].active) ENT.drawParticle(ctx, PARTICLES[i]);

    const ph = currentPhase();
    if (ph && G.mode === 'playing') {
      if (ph.type === 'goto' || ph.type === 'pickup') drawMarker(ctx, ph.target.x, ph.target.y, ph.marker || 'waypoint', G.time);
      else if (ph.type === 'enterCar') drawMarker(ctx, ph.target.x, ph.target.y, 'car', G.time);
      else if (ph.type === 'checkpoints' && ph.checkpoints[G.checkpointIdx]) drawMarker(ctx, ph.checkpoints[G.checkpointIdx].x, ph.checkpoints[G.checkpointIdx].y, 'waypoint', G.time);
    }
    ctx.restore();

    if (G.ultra) {
      drawLighting();
      ctx.save();
      ctx.strokeStyle = 'rgba(180,215,255,0.28)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < G.rain.length; i++) {
        const r = G.rain[i];
        ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - 3, r.y + r.len); ctx.stroke();
      }
      const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.78);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    if (G.mode === 'playing' || G.mode === 'dialogue' || G.mode === 'briefing') {
      drawObjectiveArrow();
      drawSticks();
      drawMinimap();
      if (toastT > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, toastT);
        ctx.fillStyle = 'rgba(12,14,20,0.82)';
        ctx.fillRect(w / 2 - 140, 88, 280, 40);
        ctx.fillStyle = '#ffd25a';
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(toastText, w / 2, 108);
        ctx.restore();
      }
    }
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    G.cam.w = window.innerWidth;
    G.cam.h = window.innerHeight;
    CV.width = G.cam.w * dpr;
    CV.height = G.cam.h * dpr;
    CV.style.width = G.cam.w + 'px';
    CV.style.height = G.cam.h + 'px';
    G.rain = Array.from({ length: Math.floor(G.cam.w / 2.8) }, () => ({
      x: Math.random() * G.cam.w, y: Math.random() * G.cam.h,
      vx: -45, vy: rnd(560, 820), len: rnd(8, 16)
    }));
  }

  function bindInput() {
    CV.addEventListener('pointerdown', e => {
      AUDIO.unlock();
      if (G.mode !== 'playing') return;
      CV.setPointerCapture(e.pointerId);
      const side = e.clientX < G.cam.w / 2 ? 'left' : 'right';
      G.pointers.set(e.pointerId, { side, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY });
    });
    CV.addEventListener('pointermove', e => {
      const p = G.pointers.get(e.pointerId);
      if (p) { p.x = e.clientX; p.y = e.clientY; }
      G.mouse.x = e.clientX; G.mouse.y = e.clientY;
    });
    const up = e => { G.pointers.delete(e.pointerId); };
    CV.addEventListener('pointerup', up);
    CV.addEventListener('pointercancel', up);

    window.addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      G.keys[k] = true;
      AUDIO.unlock();
      if (k === 'r') startReload(G.player);
      if (k === 'q') switchWeapon(-1);
      if (k === 'e') switchWeapon(1);
      if (k === 'f') G.player.car ? exitCar() : (nearestCar(70) && enterCar(nearestCar(70)));
      if (k === 'm') toggleMute();
      if (k === 'g') toggleUltra();
    });
    window.addEventListener('keyup', e => { G.keys[e.key.toLowerCase()] = false; });
    CV.addEventListener('mousedown', () => { G.mouse.down = true; });
    window.addEventListener('mouseup', () => { G.mouse.down = false; });

    UI.btnReload.onclick = e => { e.stopPropagation(); AUDIO.unlock(); startReload(G.player); };
    UI.btnWeapon.onclick = e => { e.stopPropagation(); AUDIO.unlock(); switchWeapon(1); };
    UI.btnCar.onclick = e => {
      e.stopPropagation(); AUDIO.unlock();
      if (G.player && G.player.car) exitCar();
      else { const c = nearestCar(70); if (c) enterCar(c); }
    };
    UI.btnUltra.onclick = e => { e.stopPropagation(); AUDIO.unlock(); toggleUltra(); };
    UI.btnMute.onclick = e => { e.stopPropagation(); AUDIO.unlock(); toggleMute(); };

    document.addEventListener('visibilitychange', () => {
      last = performance.now();
      if (document.hidden && G.mode === 'playing') {
        G.pointers.clear(); G.keys = {}; G.mouse.down = false;
      }
    });
    window.addEventListener('resize', resize);
  }

  function toggleMute() {
    AUDIO.setMuted(!AUDIO.isMuted());
    UI.btnMute.textContent = AUDIO.isMuted() ? 'SOM OFF' : 'SOM ON';
    UI.btnMute.classList.toggle('on', !AUDIO.isMuted());
  }

  let last = performance.now(), acc = 0;
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    acc += dt;
    while (acc >= 1 / 60) { step(1 / 60); acc -= 1 / 60; }
    render();
    requestAnimationFrame(loop);
  }

  CITY.init(2027);
  G.save = loadSave();
  G.player = makePlayer();
  resize();
  bindInput();
  showScreen('title');
  requestAnimationFrame(loop);
})();
