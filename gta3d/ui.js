import { WEAPONS } from './models.js';
import { CITY } from './world.js';

const WEAPON_ORDER = ['fist', 'knife', 'pistol', 'deagle', 'mp5', 'uzi', 'shotgun', 'ak47', 'm4', 'sniper', 'lmg', 'rpg'];
const WEAPON_LABEL = {
  fist: 'PUNHO', knife: 'FACA', pistol: 'PISTOLA 9mm', deagle: 'DEAGLE .50',
  mp5: 'MP5', uzi: 'UZI', shotgun: 'ESCOPETA', ak47: 'AK-47',
  m4: 'M4 CARABINA', sniper: 'RIFLE SNIPER', lmg: 'METRALHADORA', rpg: 'LANÇA-FOGUETE'
};

export class UI {
  constructor(game) {
    this.game = game;
    this.root = document.getElementById('ui');
    this.injectStyle();
    this.build();
    this.syncZones();
    this.joy = { active: false, dx: 0, dy: 0, id: null };
    this.look = { active: false, id: null, lx: 0, ly: 0 };
    this.bindTouch();
  }
  injectStyle() {
    const s = document.createElement('style');
    s.textContent = `
    .ui-layer{position:fixed;inset:0;pointer-events:none;font-family:'Segoe UI',system-ui,sans-serif;color:#f4f1ea;user-select:none;-webkit-user-select:none;z-index:10}
    .pe{pointer-events:auto}
    .hud-tl{position:absolute;top:14px;left:14px;display:flex;flex-direction:column;gap:8px;max-width:52vw;z-index:5}
    .mission-card{background:linear-gradient(135deg,rgba(12,15,20,.88),rgba(26,20,18,.82));border-left:3px solid #e05a2b;border-radius:8px;padding:10px 14px;box-shadow:0 8px 26px rgba(0,0,0,.45);backdrop-filter:blur(6px)}
    .mission-title{font-size:12px;letter-spacing:.14em;color:#f0884a;font-weight:800;text-transform:uppercase}
    .mission-obj{font-size:15px;font-weight:600;margin-top:3px;line-height:1.25}
    .mission-sub{font-size:11px;color:#a8a49c;margin-top:3px}
    .stats-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
    .pill{background:rgba(10,12,16,.78);border:1px solid rgba(255,255,255,.12);border-radius:20px;padding:5px 12px;font-size:13px;font-weight:700;backdrop-filter:blur(6px)}
    .money{color:#8ee08a}
    .stars{color:#ffd34a;letter-spacing:2px;font-size:15px}
    .hud-bl{position:absolute;bottom:18px;left:18px;width:210px;display:flex;flex-direction:column;gap:6px;z-index:5}
    .bar-wrap{background:rgba(10,12,16,.72);border:1px solid rgba(255,255,255,.14);border-radius:8px;height:16px;overflow:hidden;position:relative}
    .bar-fill{height:100%;transition:width .12s linear}
    .bar-hp{background:linear-gradient(90deg,#c62828,#ef5350)}
    .bar-ar{background:linear-gradient(90deg,#1565c0,#42a5f5)}
    .bar-label{position:absolute;left:8px;top:0;font-size:10px;font-weight:800;line-height:16px;text-shadow:0 1px 2px #000;letter-spacing:.08em}
    .hud-br{position:absolute;bottom:18px;right:18px;display:flex;flex-direction:column;align-items:flex-end;gap:8px;z-index:5}
    .weapon-box{background:rgba(10,12,16,.78);border:1px solid rgba(255,255,255,.14);border-radius:8px;padding:8px 14px;text-align:right;backdrop-filter:blur(6px)}
    .weapon-name{font-size:12px;font-weight:800;letter-spacing:.1em;color:#f0884a}
    .ammo{font-size:22px;font-weight:900;font-variant-numeric:tabular-nums}
    .ammo small{font-size:12px;color:#a8a49c;font-weight:600}
    .btn-row{display:flex;gap:8px}
    .btn{background:rgba(20,24,30,.82);border:1px solid rgba(255,255,255,.2);border-radius:10px;color:#fff;font-weight:800;font-size:12px;padding:10px 14px;min-height:44px;cursor:pointer;backdrop-filter:blur(6px);letter-spacing:.05em;touch-action:manipulation}
    .btn:active{transform:scale(.95);background:rgba(224,90,43,.75)}
    .btn-accent{background:linear-gradient(135deg,#d94e24,#a83216);border-color:#ff8a5c}
    .btn-fire{width:76px;height:76px;border-radius:50%;font-size:14px;background:radial-gradient(circle at 35% 30%,#f06434,#a82d12);border:2px solid #ff9a6a;box-shadow:0 6px 20px rgba(0,0,0,.5)}
    .crosshair{position:absolute;left:50%;top:50%;width:18px;height:18px;transform:translate(-50%,-50%);opacity:.8}
    .crosshair:before,.crosshair:after{content:'';position:absolute;background:#fff;box-shadow:0 0 3px #000}
    .crosshair:before{left:8px;top:0;width:2px;height:18px}
    .crosshair:after{top:8px;left:0;height:2px;width:18px}
    .prompt{position:absolute;left:50%;bottom:130px;transform:translateX(-50%);text-align:center;display:none;z-index:6}
    .prompt .btn{font-size:14px;padding:12px 22px;box-shadow:0 8px 30px rgba(0,0,0,.55)}
    .prompt-label{font-size:11px;letter-spacing:.1em;color:#ffd34a;font-weight:800;margin-bottom:6px;text-shadow:0 2px 4px #000}
    .toast{position:absolute;left:50%;top:22%;transform:translateX(-50%);background:rgba(12,15,20,.9);border:1px solid rgba(255,255,255,.16);border-radius:8px;padding:10px 20px;font-weight:800;font-size:14px;letter-spacing:.06em;opacity:0;transition:opacity .25s;white-space:nowrap}
    .wheel{position:absolute;inset:0;background:rgba(4,6,10,.78);display:none;align-items:center;justify-content:center;backdrop-filter:blur(8px);z-index:7}
    .wheel-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;width:min(92vw,560px)}
    .wslot{background:rgba(18,22,30,.92);border:2px solid rgba(255,255,255,.16);border-radius:12px;padding:12px 10px;min-height:60px;cursor:pointer;text-align:center}
    .wslot.sel{border-color:#f0884a;background:rgba(60,32,20,.92);box-shadow:0 0 18px rgba(224,90,43,.45)}
    .wslot .wn{font-size:12px;font-weight:800;color:#f0884a;letter-spacing:.06em}
    .wslot .wa{font-size:13px;color:#c9c5bc;margin-top:4px}
    .dialogue{position:absolute;left:50%;bottom:24px;transform:translateX(-50%);width:min(92vw,680px);background:linear-gradient(135deg,rgba(10,13,18,.96),rgba(24,18,16,.94));border:2px solid rgba(224,90,43,.55);border-radius:12px;padding:16px 20px;display:none;box-shadow:0 14px 40px rgba(0,0,0,.65);z-index:7}
    .dlg-who{font-size:13px;font-weight:900;letter-spacing:.14em;color:#f0884a;text-transform:uppercase}
    .dlg-text{font-size:16px;line-height:1.45;margin:8px 0 12px}
    .dlg-next{float:right;min-height:44px}
    .menu{position:absolute;inset:0;background:radial-gradient(circle at 50% 35%,rgba(30,20,18,.92),rgba(4,6,10,.97));display:flex;align-items:center;justify-content:center;flex-direction:column;gap:18px;text-align:center;padding:24px;overflow-y:auto;z-index:8}
    .menu h1{font-size:clamp(28px,7vw,54px);font-weight:900;letter-spacing:.12em;margin:0;color:#f4f1ea;text-shadow:0 4px 24px rgba(224,90,43,.45)}
    .menu h1 span{color:#e05a2b}
    .menu p{max-width:460px;color:#b5b0a6;font-size:14px;line-height:1.5;margin:0}
    .menu-row{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;align-items:center}
    .menu-row label{font-size:12px;color:#a8a49c;letter-spacing:.1em;font-weight:700}
    .opt{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:8px;padding:8px 14px;min-height:44px;color:#ddd;font-weight:700;font-size:13px;cursor:pointer}
    .opt.on{background:#d94e24;border-color:#ff9a6a;color:#fff}
    .minimap{position:absolute;top:14px;right:14px;width:132px;height:132px;border-radius:10px;border:2px solid rgba(255,255,255,.18);background:rgba(8,12,18,.82);overflow:hidden;box-shadow:0 6px 20px rgba(0,0,0,.45);z-index:5}
    .joy-zone{position:absolute;left:0;bottom:0;width:44vw;height:48vh;pointer-events:auto;z-index:1;display:none}
    .joy-base{position:absolute;width:110px;height:110px;border-radius:50%;border:2px solid rgba(255,255,255,.22);background:rgba(255,255,255,.06);transform:translate(-50%,-50%);display:none}
    .joy-knob{position:absolute;left:50%;top:50%;width:46px;height:46px;border-radius:50%;background:rgba(224,90,43,.8);border:2px solid #ffb088;transform:translate(-50%,-50%)}
    .look-zone{position:absolute;right:0;top:0;width:56vw;height:70vh;pointer-events:auto;z-index:1;display:none}
    .damage-flash{position:absolute;inset:0;background:radial-gradient(circle,transparent 45%,rgba(190,10,20,.65));opacity:0;pointer-events:none;transition:opacity .1s}
    .hint{position:absolute;bottom:6px;left:50%;transform:translateX(-50%);font-size:10px;color:#9a958c;letter-spacing:.06em}
    `;
    document.head.appendChild(s);
  }
  build() {
    const r = this.root;
    r.className = 'ui-layer';
    r.innerHTML = `
      <div class="damage-flash" id="dmgflash"></div>
      <div class="hud-tl">
        <div class="mission-card" id="mcard">
          <div class="mission-title" id="mtitle">BAIXA MANHATTAN</div>
          <div class="mission-obj" id="mobj">Vá até o ponto marcado para iniciar a missão</div>
          <div class="mission-sub" id="msub">Cobra Sangue na Rua • 3D</div>
        </div>
        <div class="stats-row">
          <div class="pill money" id="money">$ 0</div>
          <div class="pill stars" id="stars"></div>
        </div>
      </div>
      <div class="minimap"><canvas id="minimap" width="132" height="132"></canvas></div>
      <div class="hud-bl">
        <div class="bar-wrap"><div class="bar-fill bar-hp" id="hpbar" style="width:100%"></div><div class="bar-label" id="hplabel">VIDA 100</div></div>
        <div class="bar-wrap"><div class="bar-fill bar-ar" id="arbar" style="width:100%"></div><div class="bar-label" id="arlabel">COLETE 50</div></div>
      </div>
      <div class="hud-br">
        <div class="weapon-box"><div class="weapon-name" id="wname">PISTOLA 9mm</div><div class="ammo" id="ammo">12 <small>/ 96</small></div></div>
        <div class="btn-row">
          <button class="btn pe" id="bwheel">RODA [TAB]</button>
          <button class="btn pe" id="bcar">CARRO [F]</button>
          <button class="btn btn-fire pe" id="bfire">ATIRAR</button>
        </div>
      </div>
      <div class="crosshair" id="cross"></div>
      <div class="prompt pe" id="prompt"><div class="prompt-label" id="promptlabel"></div><button class="btn btn-accent" id="bprompt">INICIAR MISSÃO</button></div>
      <div class="toast" id="toast"></div>
      <div class="wheel pe" id="wheel"><div class="wheel-grid" id="wheelgrid"></div></div>
      <div class="dialogue pe" id="dialogue">
        <div class="dlg-who" id="dlgwho"></div>
        <div class="dlg-text" id="dlgtext"></div>
        <button class="btn btn-accent dlg-next" id="dlgnext">CONTINUAR ▸</button>
      </div>
      <div class="menu pe" id="menu">
        <h1>COBRA <span>SANGUE NA RUA</span></h1>
        <p>Você é Vito "Cobra", um soldado da Baixa Manhattan. Cinco missões conectadas, uma cidade viva e uma guerra para reclaimar o território.</p>
        <div class="menu-row">
          <label>GRÁFICOS</label>
          <button class="opt" data-q="ultra">ULTRA</button>
          <button class="opt" data-q="alto">ALTO</button>
          <button class="opt" data-q="equilibrado">EQUILIBRADO</button>
        </div>
        <div class="menu-row">
          <label>DIFICULDADE</label>
          <button class="opt" data-d="tranquilo">TRANQUILA</button>
          <button class="opt" data-d="normal">NORMAL</button>
          <button class="opt" data-d="dificil">DIFÍCIL</button>
        </div>
        <div class="menu-row">
          <button class="btn btn-accent" id="bstart">INICIAR JOGO</button>
          <button class="btn" id="bfull">TELA CHEIA</button>
          <button class="btn" id="baudio">SOM: ON</button>
        </div>
        <p style="font-size:12px">WASD / analógico esquerdo: mover • arrastar direita: câmera • clique ou ATIRAR: atirar • F: entrar/sair do carro • Q: cobrir • Tab: roda de armas • R: recarregar • ESC: menu</p>
      </div>
      <div class="joy-zone" id="joyzone"><div class="joy-base" id="joybase"><div class="joy-knob" id="joyknob"></div></div></div>
      <div class="look-zone" id="lookzone"></div>
      <div class="hint" id="hint"></div>
    `;
    this.el = id => document.getElementById(id);
    this.mm = this.el('minimap').getContext('2d');
    this.el('bstart').onclick = () => this.game.start();
    this.el('bfull').onclick = () => this.game.toggleFullscreen();
    this.el('baudio').onclick = () => this.game.toggleAudio();
    this.el('bwheel').onclick = () => this.toggleWheel();
    this.el('bcar').onclick = () => this.game.toggleCar();
    const fire = this.el('bfire');
    fire.addEventListener('pointerdown', e => { e.preventDefault(); this.game.firing = true; });
    window.addEventListener('pointerup', () => { this.game.firing = false; });
    this.el('bprompt').onclick = () => this.game.acceptPrompt();
    this.el('dlgnext').onclick = () => this.game.nextDialogue();
    document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => this.game.setQuality(b.dataset.q));
    document.querySelectorAll('[data-d]').forEach(b => b.onclick = () => this.game.setDifficulty(b.dataset.d));
    this.buildWheel();
  }
  buildWheel() {
    const g = this.el('wheelgrid');
    g.innerHTML = '';
    WEAPON_ORDER.forEach(k => {
      const W = WEAPONS[k];
      const b = document.createElement('div');
      b.className = 'wslot';
      b.dataset.k = k;
      b.innerHTML = `<div class="wn">${WEAPON_LABEL[k]}</div><div class="wa">${W.melee ? 'CORPO A CORPO' : 'DANO ' + W.dmg}</div>`;
      b.onclick = () => { this.game.selectWeapon(k); this.toggleWheel(false); };
      g.appendChild(b);
    });
  }
  toggleWheel(force) {
    const show = force !== undefined ? force : !this.game.inWheel;
    this.game.inWheel = show;
    this.el('wheel').style.display = show ? 'flex' : 'none';
    if (show) this.syncWheel();
    this.syncZones();
  }
  syncWheel() {
    document.querySelectorAll('.wslot').forEach(b => {
      b.classList.toggle('sel', b.dataset.k === this.game.player.weapon);
      const n = this.game.player.ammoByWeapon[b.dataset.k];
      const wa = b.querySelector('.wa');
      wa.textContent = WEAPONS[b.dataset.k].melee ? 'CORPO A CORPO' : `${WEAPONS[b.dataset.k].dmg} DMG • ${n}`;
    });
  }
  bindTouch() {
    const jz = this.el('joyzone'), jb = this.el('joybase'), jk = this.el('joyknob');
    const lz = this.el('lookzone');
    jz.addEventListener('pointerdown', e => {
      if (this.game.menuOpen || this.game.inWheel || this.game.inDialogue || this.el('dialogue').style.display === 'block') return;
      if (this.joy.active) return;
      this.joy.active = true; this.joy.id = e.pointerId;
      this.joy.cx = e.clientX; this.joy.cy = e.clientY;
      jb.style.display = 'block';
      jb.style.left = e.clientX + 'px'; jb.style.top = e.clientY + 'px';
      jz.setPointerCapture(e.pointerId);
    });
    jz.addEventListener('pointermove', e => {
      if (!this.joy.active || e.pointerId !== this.joy.id) return;
      const dx = e.clientX - this.joy.cx, dy = e.clientY - this.joy.cy;
      const d = Math.hypot(dx, dy), max = 52;
      const s = Math.min(1, d / max);
      this.joy.dx = d > 4 ? (dx / d) * s : 0;
      this.joy.dy = d > 4 ? (dy / d) * s : 0;
      jk.style.transform = `translate(calc(-50% + ${dx * Math.min(1, max / (d || 1))}px), calc(-50% + ${dy * Math.min(1, max / (d || 1))}px))`;
    });
    const endJoy = e => {
      if (e.pointerId !== this.joy.id) return;
      this.joy.active = false; this.joy.dx = 0; this.joy.dy = 0;
      jb.style.display = 'none';
      jk.style.transform = 'translate(-50%,-50%)';
    };
    jz.addEventListener('pointerup', endJoy);
    jz.addEventListener('pointercancel', endJoy);
    lz.addEventListener('pointerdown', e => {
      if (this.game.menuOpen || this.game.inWheel || this.game.inDialogue || this.el('dialogue').style.display === 'block') return;
      if (this.look.active) return;
      this.look.active = true; this.look.id = e.pointerId;
      this.look.lx = e.clientX; this.look.ly = e.clientY;
      lz.setPointerCapture(e.pointerId);
    });
    lz.addEventListener('pointermove', e => {
      if (!this.look.active || e.pointerId !== this.look.id) return;
      const dx = e.clientX - this.look.lx, dy = e.clientY - this.look.ly;
      this.look.lx = e.clientX; this.look.ly = e.clientY;
      this.game.lookDelta(dx, dy);
    });
    const endLook = e => { if (e.pointerId === this.look.id) this.look.active = false; };
    lz.addEventListener('pointerup', endLook);
    lz.addEventListener('pointercancel', endLook);
  }
  notify(text) {
    const t = this.el('toast');
    t.textContent = text;
    t.style.opacity = '1';
    clearTimeout(this._tt);
    this._tt = setTimeout(() => { t.style.opacity = '0'; }, 2200);
  }
  showDialogue(line) {
    const d = this.el('dialogue');
    d.style.display = 'block';
    this.el('dlgwho').textContent = line.who;
    this.el('dlgtext').textContent = line.text;
    this.syncZones();
  }
  hideDialogue() { this.el('dialogue').style.display = 'none'; this.syncZones(); }
  setMenu(show) {
    this.el('menu').style.display = show ? 'flex' : 'none';
    this.syncZones();
  }
  syncZones() {
    const g = this.game;
    const on = !g.menuOpen && !g.inWheel && !g.inDialogue && this.el('dialogue').style.display !== 'block';
    this.el('joyzone').style.display = on ? 'block' : 'none';
    this.el('lookzone').style.display = on ? 'block' : 'none';
  }
  syncOptions() {
    document.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === this.game.quality));
    document.querySelectorAll('[data-d]').forEach(b => b.classList.toggle('on', b.dataset.d === this.game.difficulty));
    this.el('baudio').textContent = 'SOM: ' + (this.game.audioOn ? 'ON' : 'OFF');
  }
  drawMinimap() {
    const c = this.mm, S = 132, W = CITY.WORLD;
    const sc = S / W;
    c.clearRect(0, 0, S, S);
    c.fillStyle = '#11161d'; c.fillRect(0, 0, S, S);
    c.fillStyle = '#1c242e';
    for (let i = 0; i < CITY.GRID; i++) for (let j = 0; j < CITY.GRID; j++) {
      c.fillRect((CITY.roadCenter(i) + CITY.ROAD / 2) * sc, (CITY.roadCenter(j) + CITY.ROAD / 2) * sc, CITY.BLOCK * sc, CITY.BLOCK * sc);
    }
    c.strokeStyle = '#3a4654'; c.lineWidth = 2;
    for (let i = 0; i <= CITY.GRID; i++) {
      const p = CITY.roadCenter(i) * sc;
      c.beginPath(); c.moveTo(p, 0); c.lineTo(p, S); c.stroke();
      c.beginPath(); c.moveTo(0, p); c.lineTo(S, p); c.stroke();
    }
    const g = this.game;
    for (const car of g.vehicles.cars) {
      c.fillStyle = car.police ? '#3b8ff5' : '#9aa4b0';
      c.fillRect(car.x * sc - 1.5, car.z * sc - 1.5, 3, 3);
    }
    for (const e of g.combat.enemies) {
      if (e.actor.dead) continue;
      c.fillStyle = e.isCop ? '#3b8ff5' : '#e0453a';
      c.beginPath(); c.arc(e.actor.x * sc, e.actor.z * sc, 2.4, 0, 6.28); c.fill();
    }
    const mk = g.activeMarker;
    if (mk) {
      c.fillStyle = '#ffd34a';
      c.beginPath(); c.arc(mk.x * sc, mk.z * sc, 4, 0, 6.28); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 1; c.stroke();
    }
    const p = g.player;
    c.save();
    c.translate(p.x * sc, p.z * sc);
    c.rotate(p.angle);
    c.fillStyle = '#ffffff';
    c.beginPath(); c.moveTo(5, 0); c.lineTo(-4, -3.5); c.lineTo(-4, 3.5); c.closePath(); c.fill();
    c.restore();
  }
  update() {
    const g = this.game, p = g.player;
    this.el('money').textContent = '$ ' + g.money.toLocaleString('pt-BR');
    this.el('stars').textContent = '★'.repeat(Math.min(5, g.wanted)) + '☆'.repeat(Math.max(0, 5 - g.wanted));
    const hpPct = Math.max(0, p.hp / p.maxHp * 100);
    const arPct = Math.max(0, p.armor / p.maxArmor * 100);
    this.el('hpbar').style.width = hpPct + '%';
    this.el('arbar').style.width = arPct + '%';
    this.el('hplabel').textContent = 'VIDA ' + Math.ceil(p.hp);
    this.el('arlabel').textContent = 'COLETE ' + Math.ceil(p.armor);
    this.el('dmgflash').style.opacity = p.hitFlash > 0 ? String(Math.min(0.9, p.hitFlash * 2.2)) : '0';
    const W = WEAPONS[p.weapon];
    this.el('wname').textContent = WEAPON_LABEL[p.weapon] || p.weapon.toUpperCase();
    this.el('ammo').innerHTML = W.melee ? '∞' : `${p.ammo} <small>/ ${p.reserve}</small>`;
    const obj = g.objectiveText();
    this.el('mtitle').textContent = g.missionTitle();
    this.el('mobj').textContent = obj;
    this.el('msub').textContent = g.missionSub();
    const prompt = this.el('prompt');
    if (g.promptAction && !g.inDialogue && !g.inWheel && !g.menuOpen) {
      prompt.style.display = 'block';
      this.el('promptlabel').textContent = g.promptLabel || '';
      this.el('bprompt').textContent = g.promptAction.label || 'INICIAR MISSÃO';
    } else prompt.style.display = 'none';
    this.drawMinimap();
  }
}
