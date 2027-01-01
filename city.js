const CITY = (() => {
  const ROAD = 112;
  const BLOCK = 312;
  const STEP = ROAD + BLOCK;
  const GRID = 8;
  const PAD = 140;
  const CHUNK = 560;
  const WORLD = ROAD + GRID * STEP + ROAD;

  let rngState = 1337;
  function seed(s) { rngState = s >>> 0 || 1; }
  function rnd() {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return rngState / 4294967296;
  }
  function pick(a) { return a[Math.floor(rnd() * a.length)]; }
  function range(a, b) { return a + rnd() * (b - a); }

  const buildings = [];
  const props = [];
  const lamps = [];
  const parkedCars = [];
  const chunks = new Map();
  const decals = new Map();

  const LANDMARKS = {
    garage:   { bx: 3, by: 6, name: 'GARAGEM DO SUL' },
    alley:    { bx: 4, by: 6, name: 'BECO DO MARCO' },
    financial:{ bx: 6, by: 2, name: 'DISTRITO FINANCEIRO' },
    club:     { bx: 2, by: 2, name: 'CLUBE LOBO' },
    tower:    { bx: 6, by: 0, name: 'TORRE LUCIANO' },
    docks:    { bx: 6, by: 6, name: 'DOCAS DE BROOKLYN' },
    park1:    { bx: 1, by: 4, name: 'PRAÇA UNION' },
    park2:    { bx: 4, by: 3, name: 'JARDIM DO SUL' }
  };

  function blockOrigin(bx, by) {
    return { x: ROAD + bx * STEP, y: ROAD + by * STEP };
  }
  function roadCenter(i) { return ROAD / 2 + i * STEP; }
  function blockCenter(bx, by) {
    const o = blockOrigin(bx, by);
    return { x: o.x + BLOCK / 2, y: o.y + BLOCK / 2 };
  }
  function landmarkPos(key) {
    const l = LANDMARKS[key];
    return blockCenter(l.bx, l.by);
  }

  function makeBuilding(x, y, w, h, opts = {}) {
    const b = {
      x, y, w, h,
      type: opts.type || 'brick',
      height: opts.height || range(16, 46),
      wall: opts.wall || '#4b525e',
      roof: opts.roof || '#2b303a',
      trim: opts.trim || '#666f7e',
      neon: opts.neon || null,
      label: opts.label || null,
      litProb: opts.litProb ?? 0.42,
      winCols: Math.max(2, Math.floor(w / 26)),
      winRows: Math.max(2, Math.floor(h / 26)),
      seed: Math.floor(rnd() * 100000),
      fireEscape: !!opts.fireEscape,
      waterTower: !!opts.waterTower,
      helipad: !!opts.helipad
    };
    buildings.push(b);
    return b;
  }

  function genBlock(bx, by) {
    const o = blockOrigin(bx, by);
    const x = o.x, y = o.y;
    const SW = 17;
    const ix = x + SW, iy = y + SW, iw = BLOCK - SW * 2, ih = BLOCK - SW * 2;

    let special = null;
    for (const k in LANDMARKS) {
      if (LANDMARKS[k].bx === bx && LANDMARKS[k].by === by) special = k;
    }

    if (special === 'park1' || special === 'park2') {
      props.push({ type: 'park', x, y, w: BLOCK, h: BLOCK });
      for (let i = 0; i < 7; i++) {
        props.push({ type: 'tree', x: x + SW + rnd() * (BLOCK - SW * 2), y: y + SW + rnd() * (BLOCK - SW * 2), r: range(13, 20) });
      }
      props.push({ type: 'fountain', x: x + BLOCK / 2, y: y + BLOCK / 2, r: 26 });
      return;
    }

    if (special === 'garage') {
      makeBuilding(ix, iy, iw * 0.62, ih * 0.46, { type: 'garage', height: 14, wall: '#5c534a', roof: '#3a342e', label: 'GARAGEM', litProb: 0.25 });
      props.push({ type: 'parking', x: ix + iw * 0.64, y: iy, w: iw * 0.36, h: ih });
      for (let i = 0; i < 3; i++) {
        parkedCars.push({ x: ix + iw * 0.82, y: iy + 38 + i * 62, angle: Math.PI / 2, color: pick(['#b8342a','#2b5d8f','#c7a52a','#3e8a5a']) });
      }
      return;
    }

    if (special === 'alley') {
      const gap = 54;
      makeBuilding(ix, iy, iw * 0.42 - gap / 2, ih, { type: 'brick', height: 30, wall: '#6b4a42', roof: '#382a26', fireEscape: true, label: 'MOTEL' });
      makeBuilding(ix + iw * 0.42 + gap / 2, iy, iw * 0.58 - gap / 2, ih, { type: 'brick', height: 36, wall: '#4c5865', roof: '#2d333c', fireEscape: true, waterTower: true });
      props.push({ type: 'alley', x: ix + iw * 0.42 - gap / 2, y: iy, w: gap, h: ih });
      return;
    }

    if (special === 'club') {
      makeBuilding(ix, iy, iw, ih * 0.68, { type: 'club', height: 28, wall: '#2f2338', roof: '#1a1422', neon: 'LOBO CLUB', neonColor: '#ff2e88', litProb: 0.7 });
      makeBuilding(ix, iy + ih * 0.74, iw * 0.45, ih * 0.26, { type: 'brick', height: 18, wall: '#554246', roof: '#302428', litProb: 0.4 });
      return;
    }

    if (special === 'financial') {
      makeBuilding(ix, iy, iw * 0.46 - 5, ih * 0.62, { type: 'glass', height: 70, wall: '#3a566c', roof: '#223645', litProb: 0.55, label: 'BANCO' });
      makeBuilding(ix + iw * 0.46 + 5, iy, iw * 0.54 - 5, ih, { type: 'glass', height: 84, wall: '#3f5f75', roof: '#253c4c', litProb: 0.6, helipad: true });
      makeBuilding(ix, iy + ih * 0.62 + 6, iw * 0.46 - 5, ih * 0.38 - 6, { type: 'glass', height: 44, wall: '#40525f', roof: '#26333d', litProb: 0.45 });
      return;
    }

    if (special === 'tower') {
      makeBuilding(ix + 8, iy + 8, iw - 16, ih * 0.74, { type: 'glass', height: 96, wall: '#2d3a4a', roof: '#1b2430', trim: '#b78a3c', litProb: 0.5, neon: 'LUCIANO', neonColor: '#e8b84b', helipad: true });
      makeBuilding(ix + 8, iy + ih * 0.8, iw * 0.44, ih * 0.2 - 8, { type: 'brick', height: 20, wall: '#463d3a', roof: '#2a2321', litProb: 0.3 });
      return;
    }

    if (special === 'docks') {
      makeBuilding(ix, iy, iw * 0.48, ih * 0.52, { type: 'warehouse', height: 18, wall: '#645348', roof: '#3d332c', label: 'DOCAS' });
      props.push({ type: 'containers', x: ix + iw * 0.54, y: iy, w: iw * 0.46, h: ih * 0.52 });
      props.push({ type: 'parking', x: ix, y: iy + ih * 0.58, w: iw, h: ih * 0.42 });
      for (let i = 0; i < 2; i++) {
        parkedCars.push({ x: ix + 50 + i * 130, y: iy + ih * 0.8, angle: 0, color: pick(['#8c2d2d','#2f4d7a']) });
      }
      return;
    }

    const kind = rnd();
    if (kind < 0.16) {
      const gap = 44;
      makeBuilding(ix, iy, iw * 0.45 - gap / 2, ih, { type: 'brick', height: range(22, 38), wall: pick(['#6b4a42','#5a534b','#4b5a54']), fireEscape: rnd() < 0.7 });
      makeBuilding(ix + iw * 0.45 + gap / 2, iy, iw * 0.55 - gap / 2, ih, { type: 'brick', height: range(20, 40), wall: pick(['#4c5865','#61524b','#545c66']), waterTower: rnd() < 0.3 });
      props.push({ type: 'alley', x: ix + iw * 0.45 - gap / 2, y: iy, w: gap, h: ih });
    } else if (kind < 0.34) {
      makeBuilding(ix, iy, iw, ih * 0.46 - 6, { type: rnd() < 0.35 ? 'glass' : 'brick', height: range(34, 62), wall: pick(['#3a566c','#4b525e','#5c4f49']), helipad: rnd() < 0.12 });
      makeBuilding(ix, iy + ih * 0.46 + 6, iw, ih * 0.54 - 6, { type: 'brick', height: range(20, 36), wall: pick(['#6b4a42','#4c5865','#5c534a']), fireEscape: true });
    } else if (kind < 0.5) {
      makeBuilding(ix, iy, iw * 0.48 - 6, ih, { type: 'glass', height: range(40, 74), wall: '#3d5a70', litProb: 0.5 });
      makeBuilding(ix + iw * 0.48 + 6, iy, iw * 0.52 - 6, ih * 0.72, { type: 'brick', height: range(18, 32), wall: '#5d4a44', fireEscape: true });
      props.push({ type: 'parking', x: ix + iw * 0.48 + 6, y: iy + ih * 0.72 + 4, w: iw * 0.52 - 6, h: ih * 0.28 - 4 });
    } else {
      makeBuilding(ix, iy, iw, ih, {
        type: pick(['brick','brick','glass','warehouse']),
        height: range(18, 52),
        wall: pick(['#4b525e','#6b4a42','#5c534a','#4c5865','#3f5a6b']),
        fireEscape: rnd() < 0.4,
        waterTower: rnd() < 0.22,
        neon: rnd() < 0.12 ? pick(['BAR','CAFÉ','HOTEL','LOJA 24H','PIZZA','TAXI']) : null,
        neonColor: pick(['#ff3b7f','#35d0ff','#ffbe3d','#5bff9d'])
      });
    }
  }

  function genProps() {
    for (let j = 0; j <= GRID; j++) {
      const cy = roadCenter(j);
      for (let i = 0; i <= GRID; i++) {
        const cx = roadCenter(i);
        lamps.push({ x: cx + ROAD / 2 + 6, y: cy + ROAD / 2 + 6 });
        lamps.push({ x: cx - ROAD / 2 - 6, y: cy - ROAD / 2 - 6 });
        if (rnd() < 0.42) {
          props.push({ type: pick(['hydrant','trash','bench','newspaper']), x: cx + ROAD / 2 + 12, y: cy + range(-80, 80) });
        }
      }
    }
    for (let i = 0; i < 26; i++) {
      const bx = Math.floor(rnd() * GRID), by = Math.floor(rnd() * GRID);
      const o = blockOrigin(bx, by);
      parkedCars.push({
        x: o.x + (rnd() < 0.5 ? -10 : BLOCK + 10),
        y: o.y + range(40, BLOCK - 40),
        angle: Math.PI / 2,
        color: pick(['#b8342a','#2b5d8f','#c7a52a','#3e8a5a','#d9d9d9','#333a44','#8a4f2a'])
      });
    }
  }

  function init(seedVal = 2027) {
    seed(seedVal);
    buildings.length = 0; props.length = 0; lamps.length = 0; parkedCars.length = 0;
    chunks.clear(); decals.clear();
    for (let by = 0; by < GRID; by++) {
      for (let bx = 0; bx < GRID; bx++) genBlock(bx, by);
    }
    genProps();
  }

  function rectOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  function collide(x, y, r) {
    let nx = x, ny = y;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      const cx = Math.max(b.x, Math.min(nx, b.x + b.w));
      const cy = Math.max(b.y, Math.min(ny, b.y + b.h));
      const dx = nx - cx, dy = ny - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 < r * r) {
        if (d2 > 0.0001) {
          const d = Math.sqrt(d2), push = r - d;
          nx += dx / d * push; ny += dy / d * push;
        } else {
          const dl = nx - b.x, dr = b.x + b.w - nx, dt = ny - b.y, db = b.y + b.h - ny;
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) nx = b.x - r;
          else if (m === dr) nx = b.x + b.w + r;
          else if (m === dt) ny = b.y - r;
          else ny = b.y + b.h + r;
        }
      }
    }
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.type === 'park' || p.type === 'parking' || p.type === 'alley' || p.type === 'containers') continue;
      if (p.r) {
        const dx = nx - p.x, dy = ny - p.y, d2 = dx * dx + dy * dy;
        const rr = r + p.r * 0.6;
        if (d2 < rr * rr && d2 > 0.0001) {
          const d = Math.sqrt(d2);
          nx += dx / d * (rr - d); ny += dy / d * (rr - d);
        }
      }
    }
    nx = Math.max(r + 8, Math.min(WORLD - r - 8, nx));
    ny = Math.max(r + 8, Math.min(WORLD - r - 8, ny));
    return { x: nx, y: ny };
  }

  function inBuilding(x, y) {
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
    }
    return null;
  }

  function visibleRoadNear(x, y) {
    for (let i = 0; i <= GRID; i++) {
      if (Math.abs(x - roadCenter(i)) < ROAD / 2 + 4 || Math.abs(y - roadCenter(i)) < ROAD / 2 + 4) return true;
    }
    return false;
  }

  function drawAsphalt(ctx, x0, y0, w, h, ultra) {
    ctx.fillStyle = ultra ? '#22262d' : '#2d323a';
    ctx.fillRect(x0, y0, w, h);
    if (!ultra) return;
    const s = 37;
    ctx.fillStyle = 'rgba(255,255,255,0.015)';
    for (let gx = Math.floor(x0 / s) * s; gx < x0 + w; gx += s) {
      for (let gy = Math.floor(y0 / s) * s; gy < y0 + h; gy += s) {
        if (((gx * 73 + gy * 151) >>> 3) % 7 === 0) ctx.fillRect(gx, gy, 2, 2);
      }
    }
  }

  function drawChunk(cx, cy, ultra) {
    const key = `${cx},${cy},${ultra ? 1 : 0}`;
    if (chunks.has(key)) return chunks.get(key);
    const cv = document.createElement('canvas');
    cv.width = CHUNK + PAD * 2;
    cv.height = CHUNK + PAD * 2;
    const ctx = cv.getContext('2d');
    const ox = cx * CHUNK - PAD, oy = cy * CHUNK - PAD;
    ctx.translate(-ox, -oy);

    const x0 = Math.max(0, ox), y0 = Math.max(0, oy);
    const x1 = Math.min(WORLD, ox + cv.width), y1 = Math.min(WORLD, oy + cv.height);

    drawAsphalt(ctx, x0, y0, x1 - x0, y1 - y0, ultra);

    for (let by = 0; by < GRID; by++) {
      for (let bx = 0; bx < GRID; bx++) {
        const o = blockOrigin(bx, by);
        if (!rectOverlap(o.x, o.y, BLOCK, BLOCK, x0, y0, x1 - x0, y1 - y0)) continue;
        ctx.fillStyle = ultra ? '#8d8b84' : '#9b9a93';
        ctx.fillRect(o.x - 4, o.y - 4, BLOCK + 8, BLOCK + 8);
        ctx.fillStyle = ultra ? '#777670' : '#85847e';
        ctx.fillRect(o.x + 10, o.y + 10, BLOCK - 20, BLOCK - 20);
        if (ultra) {
          ctx.strokeStyle = 'rgba(0,0,0,0.12)';
          ctx.lineWidth = 1;
          for (let t = o.x + 10; t < o.x + BLOCK - 10; t += 22) {
            ctx.beginPath(); ctx.moveTo(t, o.y + 10); ctx.lineTo(t, o.y + BLOCK - 10); ctx.stroke();
          }
          for (let t = o.y + 10; t < o.y + BLOCK - 10; t += 22) {
            ctx.beginPath(); ctx.moveTo(o.x + 10, t); ctx.lineTo(o.x + BLOCK - 10, t); ctx.stroke();
          }
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          ctx.fillRect(o.x - 4, o.y + BLOCK, BLOCK + 8, 4);
          ctx.fillRect(o.x + BLOCK, o.y - 4, 4, BLOCK + 8);
        }
      }
    }

    ctx.lineWidth = 2;
    ctx.setLineDash([16, 18]);
    ctx.strokeStyle = ultra ? 'rgba(236,214,140,0.45)' : 'rgba(230,220,170,0.5)';
    for (let i = 0; i <= GRID; i++) {
      const c = roadCenter(i);
      if (c > x0 - 20 && c < x1 + 20) {
        ctx.beginPath(); ctx.moveTo(c, y0); ctx.lineTo(c, y1); ctx.stroke();
      }
      if (c > y0 - 20 && c < y1 + 20) {
        ctx.beginPath(); ctx.moveTo(x0, c); ctx.lineTo(x1, c); ctx.stroke();
      }
    }
    ctx.setLineDash([]);

    for (let j = 0; j <= GRID; j++) {
      for (let i = 0; i <= GRID; i++) {
        const cx2 = roadCenter(i), cy2 = roadCenter(j);
        if (cx2 < x0 - ROAD || cx2 > x1 + ROAD || cy2 < y0 - ROAD || cy2 > y1 + ROAD) continue;
        if (i > 0 && i < GRID && j > 0 && j < GRID) {
          ctx.fillStyle = 'rgba(235,235,225,0.28)';
          for (let k = -2; k <= 1; k++) {
            ctx.fillRect(cx2 - ROAD / 2 + 6 + (k + 2) * 14, cy2 - ROAD / 2 + 3, 9, 12);
            ctx.fillRect(cx2 - ROAD / 2 + 6 + (k + 2) * 14, cy2 + ROAD / 2 - 15, 9, 12);
            ctx.fillRect(cx2 - ROAD / 2 + 3, cy2 - ROAD / 2 + 6 + (k + 2) * 14, 12, 9);
            ctx.fillRect(cx2 + ROAD / 2 - 15, cy2 - ROAD / 2 + 6 + (k + 2) * 14, 12, 9);
          }
        }
      }
    }

    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.w !== undefined && !rectOverlap(p.x, p.y, p.w, p.h, x0, y0, x1 - x0, y1 - y0)) continue;
      if (p.r !== undefined && (p.x < x0 - 40 || p.x > x1 + 40 || p.y < y0 - 40 || p.y > y1 + 40)) continue;
      drawProp(ctx, p, ultra);
    }

    const visibleBuildings = buildings.filter(b => rectOverlap(b.x - b.height * 0.3, b.y - b.height * 0.45, b.w + b.height * 0.6, b.h + b.height * 0.75, x0, y0, x1 - x0, y1 - y0));
    visibleBuildings.sort((a, b) => (a.y + a.h) - (b.y + b.h));
    for (let i = 0; i < visibleBuildings.length; i++) drawBuilding(ctx, visibleBuildings[i], ultra);

    for (let i = 0; i < lamps.length; i++) {
      const l = lamps[i];
      if (l.x < x0 - 20 || l.x > x1 + 20 || l.y < y0 - 20 || l.y > y1 + 20) continue;
      ctx.fillStyle = '#1a1d22';
      ctx.beginPath(); ctx.arc(l.x, l.y, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ultra ? '#ffe2a0' : '#c9b98a';
      ctx.beginPath(); ctx.arc(l.x, l.y, 1.8, 0, Math.PI * 2); ctx.fill();
    }

    chunks.set(key, cv);
    return cv;
  }

  function drawProp(ctx, p, ultra) {
    if (p.type === 'park') {
      ctx.fillStyle = ultra ? '#2c4d34' : '#3a6542';
      ctx.fillRect(p.x + 10, p.y + 10, p.w - 20, p.h - 20);
      ctx.strokeStyle = 'rgba(220,215,190,0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(p.x + 24, p.y + 24); ctx.lineTo(p.x + p.w - 24, p.y + p.h - 24);
      ctx.moveTo(p.x + p.w - 24, p.y + 24); ctx.lineTo(p.x + 24, p.y + p.h - 24);
      ctx.stroke();
    } else if (p.type === 'parking') {
      ctx.fillStyle = ultra ? '#30343b' : '#3b4048';
      ctx.fillRect(p.x + 4, p.y + 4, p.w - 8, p.h - 8);
      ctx.strokeStyle = 'rgba(235,235,220,0.28)';
      ctx.lineWidth = 1.5;
      for (let yy = p.y + 14; yy < p.y + p.h - 20; yy += 56) {
        ctx.strokeRect(p.x + 10, yy, 44, 46);
      }
    } else if (p.type === 'containers') {
      const cols = ['#a83b2a','#2b6792','#c19a32','#3c7a55'];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(p.x + 8 + i * 4, p.y + 14 + i * 42, p.w - 16, 34);
        ctx.fillStyle = cols[i % cols.length];
        ctx.fillRect(p.x + 4, p.y + 10 + i * 42, p.w - 16, 34);
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 1;
        for (let s = 10; s < p.w - 20; s += 9) {
          ctx.beginPath(); ctx.moveTo(p.x + s, p.y + 10 + i * 42); ctx.lineTo(p.x + s, p.y + 44 + i * 42); ctx.stroke();
        }
      }
    } else if (p.type === 'alley') {
      ctx.fillStyle = ultra ? '#1e2126' : '#26292f';
      ctx.fillRect(p.x, p.y, p.w, p.h);
    } else if (p.type === 'tree') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.arc(p.x + 5, p.y + 6, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ultra ? '#234429' : '#2e5b36';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ultra ? '#35683c' : '#3d7546';
      ctx.beginPath(); ctx.arc(p.x - p.r * 0.25, p.y - p.r * 0.25, p.r * 0.65, 0, Math.PI * 2); ctx.fill();
    } else if (p.type === 'fountain') {
      ctx.fillStyle = '#a9a69c';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ultra ? '#2e6a86' : '#3a84a2';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r - 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d7d4c8';
      ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
    } else if (p.type === 'hydrant') {
      ctx.fillStyle = '#b8322a';
      ctx.fillRect(p.x - 3, p.y - 5, 6, 10);
      ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
    } else if (p.type === 'trash') {
      ctx.fillStyle = ultra ? '#3b4038' : '#4a5046';
      ctx.fillRect(p.x - 6, p.y - 6, 12, 12);
      ctx.strokeStyle = '#222'; ctx.lineWidth = 1; ctx.strokeRect(p.x - 6, p.y - 6, 12, 12);
    } else if (p.type === 'bench') {
      ctx.fillStyle = '#6b4f38';
      ctx.fillRect(p.x - 10, p.y - 4, 20, 8);
    } else if (p.type === 'newspaper') {
      ctx.fillStyle = '#c9c4b2';
      ctx.fillRect(p.x - 8, p.y - 5, 16, 10);
      ctx.fillStyle = '#555';
      ctx.fillRect(p.x - 6, p.y - 3, 12, 2);
    }
  }

  function drawBuilding(ctx, b, ultra) {
    const ex = -b.height * 0.16, ey = -b.height * 0.34;
    const rx = b.x + ex, ry = b.y + ey;

    if (ultra) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.moveTo(b.x + b.w, b.y);
      ctx.lineTo(b.x + b.w + b.height * 0.42, b.y + b.height * 0.26);
      ctx.lineTo(b.x + b.w + b.height * 0.42, b.y + b.h + b.height * 0.26);
      ctx.lineTo(b.x, b.y + b.h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = shade(b.wall, -18);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y + b.h);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(rx, ry);
    ctx.lineTo(rx + b.w, ry);
    ctx.lineTo(b.x + b.w, b.y);
    ctx.lineTo(b.x + b.w, b.y + b.h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = shade(b.wall, -32);
    ctx.beginPath();
    ctx.moveTo(b.x + b.w, b.y);
    ctx.lineTo(rx + b.w, ry);
    ctx.lineTo(rx + b.w, ry + b.h);
    ctx.lineTo(b.x + b.w, b.y + b.h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = b.wall;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y + b.h);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(rx, ry);
    ctx.lineTo(rx + b.w, ry);
    ctx.lineTo(rx + b.w, ry + b.h);
    ctx.lineTo(b.x + b.w, b.y + b.h);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = b.trim || shade(b.wall, 18);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rx, ry, b.w, b.h);

    const winW = b.w / b.winCols, winH = b.h / b.winRows;
    let s = b.seed;
    for (let r = 0; r < b.winRows; r++) {
      for (let c = 0; c < b.winCols; c++) {
        s = (s * 1664525 + 1013904223) >>> 0;
        const lit = (s / 4294967296) < b.litProb;
        const wx = rx + c * winW + winW * 0.22;
        const wy = ry + r * winH + winH * 0.22;
        const ww = winW * 0.56, wh = winH * 0.52;
        ctx.fillStyle = b.type === 'glass'
          ? (lit ? '#d8c88e' : '#203746')
          : (lit ? '#f0cf7c' : '#1c222b');
        ctx.fillRect(wx, wy, ww, wh);
        if (ultra && lit) {
          ctx.fillStyle = 'rgba(255,225,150,0.14)';
          ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
        }
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(wx, wy + wh * 0.5, ww, wh * 0.5);
      }
    }

    if (b.type === 'glass' && ultra) {
      ctx.strokeStyle = 'rgba(180,220,240,0.15)';
      ctx.lineWidth = 1;
      for (let c = 1; c < b.winCols; c++) {
        ctx.beginPath(); ctx.moveTo(rx + c * winW, ry); ctx.lineTo(rx + c * winW, ry + b.h); ctx.stroke();
      }
    }

    if (b.fireEscape) {
      ctx.strokeStyle = '#2b2e33';
      ctx.lineWidth = 2;
      for (let r = 1; r < b.winRows; r += 2) {
        const yy = ry + r * winH;
        ctx.strokeRect(rx + 6, yy, b.w - 12, winH * 0.55);
      }
    }

    if (b.waterTower) {
      const tx = rx + b.w * 0.7, ty = ry + b.h * 0.3;
      ctx.fillStyle = '#4a3b2e';
      ctx.beginPath(); ctx.arc(tx, ty, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6b5542';
      ctx.beginPath(); ctx.arc(tx, ty, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2b241d'; ctx.lineWidth = 1; ctx.stroke();
    }

    if (b.helipad) {
      const hx = rx + b.w / 2, hy = ry + b.h / 2;
      ctx.strokeStyle = 'rgba(235,235,220,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(hx, hy, Math.min(b.w, b.h) * 0.28, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(235,235,220,0.7)';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('H', hx, hy);
    }

    if (b.label) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(rx + 6, ry + 6, Math.min(b.w - 12, b.label.length * 8 + 14), 17);
      ctx.fillStyle = '#e8e2cf';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(b.label, rx + 12, ry + 15);
    }

    if (b.neon) {
      const nx = b.x + b.w / 2, ny = b.y - 4;
      ctx.save();
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (ultra) {
        ctx.shadowColor = b.neonColor;
        ctx.shadowBlur = 16;
        ctx.fillStyle = b.neonColor;
        ctx.fillText(b.neon, nx, ny);
        ctx.shadowBlur = 6;
        ctx.fillText(b.neon, nx, ny);
      } else {
        ctx.fillStyle = b.neonColor;
        ctx.fillText(b.neon, nx, ny);
      }
      ctx.restore();
    }

    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amt));
    const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (n & 255) + amt));
    return `rgb(${r},${g},${b})`;
  }

  function addDecal(x, y, type = 'blood', size = 8) {
    const cx = Math.floor(x / CHUNK), cy = Math.floor(y / CHUNK);
    const key = `${cx},${cy}`;
    let cv = decals.get(key);
    if (!cv) {
      cv = document.createElement('canvas');
      cv.width = CHUNK; cv.height = CHUNK;
      decals.set(key, cv);
    }
    const ctx = cv.getContext('2d');
    const lx = x - cx * CHUNK, ly = y - cy * CHUNK;
    if (type === 'blood') {
      ctx.fillStyle = `rgba(${90 + Math.floor(Math.random() * 35)},8,12,${0.55 + Math.random() * 0.35})`;
      ctx.beginPath(); ctx.arc(lx, ly, size, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 5; i++) {
        const a = Math.random() * Math.PI * 2, d = size * (0.6 + Math.random() * 1.6);
        ctx.beginPath(); ctx.arc(lx + Math.cos(a) * d, ly + Math.sin(a) * d, size * 0.16 + Math.random() * size * 0.22, 0, Math.PI * 2); ctx.fill();
      }
    } else if (type === 'skid') {
      ctx.strokeStyle = 'rgba(12,12,14,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(lx, ly, size, 0, Math.PI * 2); ctx.stroke();
    } else if (type === 'scorch') {
      const gr = ctx.createRadialGradient(lx, ly, 0, lx, ly, size * 2);
      gr.addColorStop(0, 'rgba(10,8,8,0.75)');
      gr.addColorStop(1, 'rgba(10,8,8,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(lx, ly, size * 2, 0, Math.PI * 2); ctx.fill();
    }
  }

  function draw(ctx, cam, ultra) {
    const x0 = Math.max(0, cam.x - 20), y0 = Math.max(0, cam.y - 20);
    const x1 = Math.min(WORLD, cam.x + cam.w + 20), y1 = Math.min(WORLD, cam.y + cam.h + 20);
    const c0x = Math.floor(x0 / CHUNK), c1x = Math.floor(x1 / CHUNK);
    const c0y = Math.floor(y0 / CHUNK), c1y = Math.floor(y1 / CHUNK);
    for (let cy = c0y; cy <= c1y; cy++) {
      for (let cx = c0x; cx <= c1x; cx++) {
        const cv = drawChunk(cx, cy, ultra);
        ctx.drawImage(cv, cx * CHUNK - PAD, cy * CHUNK - PAD);
      }
    }
    for (let cy = c0y; cy <= c1y; cy++) {
      for (let cx = c0x; cx <= c1x; cx++) {
        const cv = decals.get(`${cx},${cy}`);
        if (cv) ctx.drawImage(cv, cx * CHUNK, cy * CHUNK);
      }
    }
  }

  function clearDecals() { decals.clear(); }

  return {
    ROAD, BLOCK, STEP, GRID, WORLD, CHUNK,
    init, collide, inBuilding, draw, addDecal, clearDecals,
    blockOrigin, blockCenter, roadCenter, landmarkPos, LANDMARKS,
    buildings, props, lamps, parkedCars
  };
})();
