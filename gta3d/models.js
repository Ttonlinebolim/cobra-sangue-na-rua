import * as THREE from 'three';

export const faceYaw = angle => Math.PI / 2 - angle;

export function mergeGeos(parts) {
  let total = 0;
  let hasCol = false;
  const list = parts.map(p => {
    const geo = p && (p.geo || p.g) ? (p.geo || p.g) : p;
    const matrix = p && p.matrix;
    const col = p && p.col;
    if (col !== undefined) hasCol = true;
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    g.computeVertexNormals();
    total += g.attributes.position.count;
    return { g, col };
  });
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  const colArr = hasCol ? new Float32Array(total * 3) : null;
  const cTmp = new THREE.Color();
  let o3 = 0, o2 = 0;
  for (const { g, col } of list) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, o3);
    nor.set(g.attributes.normal.array, o3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o2);
    if (colArr) {
      cTmp.setHex(col === undefined ? 0xffffff : col);
      for (let i = 0; i < n; i++) {
        colArr[o3 + i * 3] = cTmp.r;
        colArr[o3 + i * 3 + 1] = cTmp.g;
        colArr[o3 + i * 3 + 2] = cTmp.b;
      }
    }
    o3 += n * 3;
    o2 += n * 2;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (colArr) out.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  return out;
}

export function box(w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(1, 1, 1)
  );
  g.applyMatrix4(m);
  return g;
}
export function cyl(rt, rb, h, seg, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(1, 1, 1)
  );
  g.applyMatrix4(m);
  return g;
}
export function sph(r, x = 0, y = 0, z = 0) {
  const g = new THREE.SphereGeometry(r, 10, 8);
  g.translate(x, y, z);
  return g;
}

function texFromCanvas(cv, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 4;
  return t;
}

function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

export function makeFacadeTexture(style, seed = 1) {
  const [c, g] = cv(256, 512);
  let s = seed * 7919 + 13;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const cols = style === 'glass' ? 8 : 6, rows = 16;
  const cw = 256 / cols, ch = 512 / rows;

  const base = {
    glass: '#2f4658', brick: '#6a4a42', deco: '#8a8375', warehouse: '#66594b', club: '#2c2235'
  }[style] || '#666';
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 512);

  if (style === 'brick' || style === 'deco') {
    for (let y = 0; y < 512; y += 6) {
      g.fillStyle = 'rgba(0,0,0,0.08)';
      g.fillRect(0, y, 256, 1);
      for (let x = (y % 12 === 0 ? 0 : 9); x < 256; x += 18) g.fillRect(x, y, 1, 6);
    }
  }
  if (style === 'glass') {
    for (let x = 0; x < 256; x += cw) {
      g.fillStyle = 'rgba(180,215,235,0.08)';
      g.fillRect(x, 0, 2, 512);
    }
  }

  for (let r = 0; r < rows; r++) {
    g.fillStyle = style === 'glass' ? 'rgba(18,30,40,0.65)' : 'rgba(0,0,0,0.22)';
    g.fillRect(0, r * ch + ch - 4, 256, 4);
    for (let col = 0; col < cols; col++) {
      const wx = col * cw + cw * 0.16, wy = r * ch + ch * 0.14;
      const ww = cw * 0.68, wh = ch * 0.62;
      const lit = rnd() < (style === 'club' ? 0.62 : style === 'warehouse' ? 0.18 : 0.36);
      g.fillStyle = style === 'glass'
        ? (lit ? '#d8c58c' : '#1c3445')
        : (lit ? '#f2cf7c' : '#1d242c');
      g.fillRect(wx, wy, ww, wh);
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.fillRect(wx + ww * 0.48, wy, 1.5, wh);
      g.fillRect(wx, wy + wh * 0.5, ww, 1.2);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(wx, wy, ww, 2);
      g.strokeStyle = 'rgba(0,0,0,0.45)';
      g.lineWidth = 1.5;
      g.strokeRect(wx, wy, ww, wh);
    }
  }
  if (style === 'deco') {
    g.fillStyle = '#b5a98f';
    g.fillRect(0, 0, 256, 8);
    g.fillRect(0, 250, 256, 6);
  }
  return texFromCanvas(c, 1, 1);
}

export function makeRoadTexture() {
  const [c, g] = cv(256, 256);
  g.fillStyle = '#272b32';
  g.fillRect(0, 0, 256, 256);
  let s = 42;
  for (let i = 0; i < 9000; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const x = (s / 4294967296) * 256;
    s = (s * 1664525 + 1013904223) >>> 0;
    const y = (s / 4294967296) * 256;
    g.fillStyle = (i % 3 === 0) ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    g.fillRect(x, y, 2, 2);
  }
  g.strokeStyle = 'rgba(0,0,0,0.18)';
  g.lineWidth = 1;
  g.beginPath(); g.moveTo(40, 10); g.lineTo(70, 90); g.lineTo(52, 170); g.stroke();
  return texFromCanvas(c, 1, 1);
}

export function makeSidewalkTexture() {
  const [c, g] = cv(256, 256);
  g.fillStyle = '#8c8b84';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(0,0,0,0.16)';
  g.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
  }
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = 'rgba(0,0,0,0.025)';
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  return texFromCanvas(c, 1, 1);
}

export function makeSkyTexture() {
  const [c, g] = cv(16, 256);
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0.0, '#101d36');
  gr.addColorStop(0.35, '#294264');
  gr.addColorStop(0.62, '#7b6474');
  gr.addColorStop(0.80, '#d98a5f');
  gr.addColorStop(0.94, '#f0b074');
  gr.addColorStop(1.0, '#c98a63');
  g.fillStyle = gr;
  g.fillRect(0, 0, 16, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeSignTexture(text, color = '#ff3b88') {
  const [c, g] = cv(256, 64);
  g.fillStyle = '#120e18';
  g.fillRect(0, 0, 256, 64);
  g.strokeStyle = color;
  g.lineWidth = 3;
  g.strokeRect(4, 4, 248, 56);
  g.shadowColor = color;
  g.shadowBlur = 14;
  g.fillStyle = color;
  g.font = 'bold 30px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const LOOKS = {
  player:  { skin: 0xd9a57a, hair: 0x1a1617, jacket: 0x8f2229, pants: 0x24262d, accent: 0xe0b64a, style: 'buzz', shades: true, chain: true, h: 1.0 },
  marco:   { skin: 0xc08d68, hair: 0x9c9a95, jacket: 0x4e5a45, pants: 0x2b2b2b, accent: 0xc9b896, style: 'hat', beard: true, h: 0.98 },
  lobo:    { skin: 0xc48b63, hair: 0x241c1c, jacket: 0x4a2b52, pants: 0x222329, accent: 0xb81d4a, style: 'bandana', h: 0.99 },
  lobo2:   { skin: 0xe0b18c, hair: 0x3a2820, jacket: 0x2f4054, pants: 0x252730, accent: 0x9a2233, style: 'beanie', h: 1.02 },
  lobo3:   { skin: 0x8d5d42, hair: 0x181415, jacket: 0x5c3a2e, pants: 0x262422, accent: 0xd4422a, style: 'mohawk', h: 0.97 },
  cop:     { skin: 0xd3a17c, hair: 0x2b2523, jacket: 0x1f3557, pants: 0x17253d, accent: 0xe0c15a, style: 'cap', badge: true, h: 1.01 },
  swat:    { skin: 0xc59470, hair: 0x1b1b1b, jacket: 0x242b33, pants: 0x1c2229, accent: 0x7f8c9a, style: 'helmet', badge: true, shades: true, h: 1.04 },
  vira:    { skin: 0xb9805b, hair: 0x181415, jacket: 0x2c2029, pants: 0x1c1b20, accent: 0xd4213e, style: 'mohawk', shades: true, chain: true, h: 1.03 },
  luciano: { skin: 0xe0b99a, hair: 0x3d3735, jacket: 0xe5e0d3, pants: 0xd8d2c4, accent: 0xb8923e, style: 'slick', cigar: true, h: 1.02 },
  civ:     { skin: 0xd3a17c, hair: 0x3a2a22, jacket: 0x3f6d7a, pants: 0x343a42, accent: 0xd6c9a8, h: 1.0 }
};

const mat = (color, roughness = 0.72, metalness = 0.05) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

export function buildHumanoid(lookKey = 'civ', detailed = true) {
  const L = LOOKS[lookKey] || LOOKS.civ;
  const root = new THREE.Group();
  const scale = L.h || 1;
  root.scale.setScalar(scale);

  const skin = mat(L.skin, 0.82);
  const jacket = mat(0x8a8f98, 0.62);
  const pants = mat(0x1f3a5f, 0.85);
  const hair = mat(L.hair, 0.85);
  const accent = mat(L.accent, 0.35, 0.5);
  const shoe = mat(0xf0f0f0, 0.7);
  const dark = mat(0x14161a, 0.3, 0.4);

  const body = new THREE.Group();
  body.position.y = 0.92;
  root.add(body);

  const pelvis = new THREE.Mesh(box(0.36, 0.2, 0.24, 0, 0, 0), pants);
  body.add(pelvis);

  const torso = new THREE.Mesh(box(0.44, 0.56, 0.26, 0, 0.34, 0), jacket);
  torso.castShadow = true;
  body.add(torso);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), jacket);
  hood.position.set(0, 0.02, -0.03);
  hood.scale.set(1, 1.25, 1);
  body.add(hood);
  const cordMat = mat(0x4a4f57, 0.8);
  for (const sx of [-1, 1]) {
    const cord = new THREE.Mesh(cyl(0.008, 0.008, 0.18, 6, sx * 0.06, 0.0, -0.1), cordMat);
    body.add(cord);
  }

  if (detailed) {
    const shirt = new THREE.Mesh(box(0.16, 0.46, 0.275, 0, 0.35, 0.005), mat(0xe6e2d8, 0.8));
    body.add(shirt);
    const lapelL = new THREE.Mesh(box(0.09, 0.42, 0.02, -0.11, 0.36, 0.135), jacket);
    const lapelR = new THREE.Mesh(box(0.09, 0.42, 0.02, 0.11, 0.36, 0.135), jacket);
    lapelL.rotation.z = -0.16; lapelR.rotation.z = 0.16;
    body.add(lapelL, lapelR);
    if (L.badge) {
      const bd = new THREE.Mesh(box(0.07, 0.07, 0.015, -0.14, 0.48, 0.14), accent);
      body.add(bd);
    }
  }

  const head = new THREE.Group();
  head.position.set(0, 0.72, 0);
  body.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), skin);
  skull.scale.set(1, 1.12, 1);
  skull.castShadow = true;
  head.add(skull);
  const nose = new THREE.Mesh(box(0.035, 0.05, 0.05, 0, -0.01, 0.145), skin);
  head.add(nose);

  if (L.style === 'hat') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 14), hair);
    brim.position.y = 0.09;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.14, 12), hair);
    crown.position.y = 0.16;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.152, 0.03, 12), accent);
    band.position.y = 0.11;
    head.add(brim, crown, band);
  } else if (L.style === 'cap') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.155, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), hair);
    cap.position.y = 0.045;
    const visor = new THREE.Mesh(box(0.22, 0.02, 0.13, 0, 0.04, 0.14), accent);
    head.add(cap, visor);
  } else if (L.style === 'helmet') {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), mat(0x3a444f, 0.45, 0.35));
    helm.position.y = 0.03;
    head.add(helm);
  } else if (L.style === 'bandana') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.152, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
    cap.position.y = 0.03;
    const knot = new THREE.Mesh(box(0.18, 0.04, 0.03, 0, 0.05, -0.15), accent);
    head.add(cap, knot);
  } else if (L.style === 'beanie') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), accent);
    cap.position.y = 0.03;
    head.add(cap);
  } else if (L.style === 'mohawk') {
    const m = new THREE.Mesh(box(0.05, 0.11, 0.24, 0, 0.15, 0), hair);
    head.add(m);
  } else if (L.style === 'slick') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), hair);
    cap.position.y = 0.035;
    head.add(cap);
  } else {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.152, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
    cap.position.y = 0.035;
    head.add(cap);
  }
  if (L.beard) {
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), hair);
    beard.position.set(0, -0.06, 0.035);
    head.add(beard);
  }
  if (L.shades) {
    const gl = new THREE.Mesh(box(0.25, 0.05, 0.03, 0, 0.02, 0.135), dark);
    head.add(gl);
  }
  if (L.cigar) {
    const cg = new THREE.Mesh(cyl(0.012, 0.012, 0.11, 6, 0.08, -0.06, 0.16, Math.PI / 2, 0, 0.2), mat(0x6b4a30));
    const ember = new THREE.Mesh(sph(0.014, 0.09, -0.06, 0.215), new THREE.MeshBasicMaterial({ color: 0xff7a33 }));
    head.add(cg, ember);
  }

  function limb(w, h, d, material, px, py, pz) {
    const pivot = new THREE.Group();
    pivot.position.set(px, py, pz);
    const m = new THREE.Mesh(box(w, h, d, 0, -h / 2, 0), material);
    m.castShadow = true;
    pivot.add(m);
    return pivot;
  }
  const armL = limb(0.13, 0.28, 0.13, jacket, -0.28, 0.56, 0);
  const armR = limb(0.13, 0.28, 0.13, jacket, 0.28, 0.56, 0);
  const foreL = limb(0.11, 0.26, 0.11, jacket, 0, -0.27, 0);
  const foreR = limb(0.11, 0.26, 0.11, jacket, 0, -0.27, 0);
  foreL.position.set(0, -0.27, 0); armL.add(foreL);
  foreR.position.set(0, -0.27, 0); armR.add(foreR);
  const handL = new THREE.Mesh(sph(0.055, 0, -0.27, 0), skin);
  const handR = new THREE.Mesh(sph(0.055, 0, -0.27, 0), skin);
  foreL.add(handL); foreR.add(handR);
  for (const f of [handL, handR]) {
    for (let i = -1; i <= 1; i++) {
      const finger = new THREE.Mesh(sph(0.012, i * 0.03, -0.27 - 0.02, 0), skin);
      f.add(finger);
    }
  }
  body.add(armL, armR);

  const legL = limb(0.16, 0.42, 0.17, pants, -0.115, -0.04, 0);
  const legR = limb(0.16, 0.42, 0.17, pants, 0.115, -0.04, 0);
  const shinL = limb(0.14, 0.4, 0.15, pants, 0, -0.41, 0);
  const shinR = limb(0.14, 0.4, 0.15, pants, 0, -0.41, 0);
  legL.add(shinL); legR.add(shinR);
  const footL = new THREE.Mesh(box(0.15, 0.09, 0.25, 0, -0.42, 0.045), shoe);
  const footR = new THREE.Mesh(box(0.15, 0.09, 0.25, 0, -0.42, 0.045), shoe);
  shinL.add(footL); shinR.add(footR);
  body.add(legL, legR);

  if (detailed) {
    const eyeWhite = mat(0xf3efe8, 0.35);
    const iris = mat(0x25201c, 0.25);
    const lips = mat(0xa36257, 0.75);
    const shade = mat(0x121418, 0.18, 0.55);
    const stubble = new THREE.MeshStandardMaterial({ color: 0x2a211d, roughness: 0.9, transparent: true, opacity: 0.24, depthWrite: false });

    head.add(new THREE.Mesh(box(0.125, 0.08, 0.11, 0, -0.088, 0.048), skin));
    for (const sx of [-1, 1]) {
      head.add(new THREE.Mesh(sph(0.03, sx * 0.14, -0.008, -0.012), skin));
      const ew = new THREE.Mesh(sph(0.021, sx * 0.052, 0.022, 0.126), eyeWhite);
      ew.scale.set(1, 0.72, 0.55);
      head.add(ew);
      head.add(new THREE.Mesh(sph(0.011, sx * 0.052, 0.022, 0.139), iris));
      head.add(new THREE.Mesh(sph(0.004, sx * 0.048, 0.027, 0.144), eyeWhite));
      const brow = new THREE.Mesh(box(0.052, 0.012, 0.018, sx * 0.052, 0.052, 0.132), hair);
      brow.rotation.z = sx * 0.08;
      head.add(brow);
    }
    head.add(new THREE.Mesh(box(0.026, 0.055, 0.032, 0, -0.005, 0.143), skin));
    head.add(new THREE.Mesh(sph(0.017, 0, -0.034, 0.158), skin));
    head.add(new THREE.Mesh(box(0.06, 0.013, 0.014, 0, -0.074, 0.132), lips));
    if (lookKey === 'player' || lookKey === 'marco') {
      const st = new THREE.Mesh(new THREE.SphereGeometry(0.142, 10, 8, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), stubble);
      st.position.set(0, -0.022, 0.012);
      st.scale.set(0.99, 0.92, 0.99);
      head.add(st);
    }
    if (L.shades) {
      for (const sx of [-1, 1]) {
        const lens = new THREE.Mesh(box(0.088, 0.052, 0.018, sx * 0.06, 0.024, 0.142), shade);
        lens.rotation.z = -sx * 0.06;
        head.add(lens);
      }
      head.add(new THREE.Mesh(box(0.045, 0.012, 0.016, 0, 0.03, 0.144), shade));
      head.add(new THREE.Mesh(box(0.28, 0.009, 0.012, 0, 0.047, 0.132), dark));
    }
    if (L.style === 'buzz') {
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.152, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.46), hair);
      top.position.y = 0.028;
      top.scale.set(1, 0.92, 1);
      head.add(top);
      for (const sx of [-1, 1]) {
        head.add(new THREE.Mesh(box(0.018, 0.11, 0.14, sx * 0.145, 0.045, -0.01), mat(L.hair, 0.9)));
      }
    }

    for (const sx of [-1, 1]) {
      const sh = new THREE.Mesh(sph(0.115, sx * 0.225, 0.53, 0), jacket);
      sh.scale.set(1.05, 0.78, 0.95);
      sh.castShadow = true;
      body.add(sh);
      const lap = new THREE.Mesh(box(0.075, 0.26, 0.03, sx * 0.085, 0.55, 0.132), jacket);
      lap.rotation.z = -sx * 0.28;
      body.add(lap);
      const pocket = new THREE.Mesh(box(0.095, 0.085, 0.02, sx * 0.135, 0.4, 0.138), mat(L.jacket, 0.75));
      body.add(pocket, new THREE.Mesh(box(0.1, 0.018, 0.024, sx * 0.135, 0.445, 0.14), accent));
    }
    body.add(new THREE.Mesh(box(0.015, 0.52, 0.014, 0, 0.32, 0.142), accent));
    if (L.chain) {
      const ch = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 6, 12, Math.PI), accent);
      ch.position.set(0, 0.56, 0.142);
      ch.rotation.x = Math.PI / 2;
      body.add(ch, new THREE.Mesh(sph(0.022, 0, 0.47, 0.158), accent));
    }
    body.add(new THREE.Mesh(box(0.38, 0.065, 0.265, 0, -0.075, 0), dark));
    body.add(new THREE.Mesh(box(0.075, 0.055, 0.022, 0, -0.075, 0.14), accent));
    for (const f of [foreL, foreR]) {
      f.add(new THREE.Mesh(box(0.115, 0.045, 0.115, 0, -0.225, 0), dark));
    }
    for (const s of [shinL, shinR]) {
      s.add(new THREE.Mesh(box(0.16, 0.028, 0.27, 0, -0.46, 0.045), mat(0x0e0f11, 0.85)));
    }
  }

  root.userData = { body, head, armL, armR, foreL, foreR, legL, legR, shinL, shinR, weaponMount: handR };
  return root;
}

export function animateHumanoid(root, walkPhase, moveAmt, aimAmt, recoil = 0, idleTime = 0) {
  const u = root.userData;
  const s = Math.sin(walkPhase) * moveAmt;
  const c = Math.cos(walkPhase) * moveAmt;
  const breath = Math.sin(idleTime * 2.1) * 0.012 * (1 - moveAmt);
  u.legL.rotation.x = s * 0.55;
  u.legR.rotation.x = -s * 0.55;
  if (u.shinL) u.shinL.rotation.x = Math.max(0, -s) * 0.55 + 0.04;
  if (u.shinR) u.shinR.rotation.x = Math.max(0, s) * 0.55 + 0.04;
  u.armL.rotation.x = -s * 0.42 - aimAmt * (Math.PI / 2 * 0.78);
  u.armR.rotation.x = aimAmt ? -Math.PI / 2 + recoil : s * 0.42;
  u.armL.rotation.z = -0.06 - aimAmt * 0.14;
  u.armR.rotation.z = 0.06 + aimAmt * 0.14;
  if (u.foreL) u.foreL.rotation.x = -0.22 - aimAmt * 0.25;
  if (u.foreR) u.foreR.rotation.x = aimAmt ? 0.06 : -0.22;
  u.body.position.y = 0.92 + Math.abs(c) * 0.022 * moveAmt + breath;
  u.body.rotation.z = s * 0.025;
  u.body.rotation.x = moveAmt * 0.05 + aimAmt * 0.02;
  if (u.head) u.head.rotation.y = -s * 0.04;
}

export function buildLightHumanoid(lookKey = 'lobo') {
  const L = LOOKS[lookKey] || LOOKS.lobo;
  const root = new THREE.Group();
  root.scale.setScalar(L.h || 1);
  const body = new THREE.Group();
  body.position.y = 0.92;
  root.add(body);
  const skin = mat(L.skin, 0.82);
  const jacket = mat(0x8a8f98, 0.65);
  const pants = mat(0x1f3a5f, 0.85);
  const hair = mat(L.hair, 0.85);
  const torso = new THREE.Mesh(box(0.44, 0.76, 0.26, 0, 0.18, 0), jacket);
  torso.castShadow = true;
  body.add(torso);
  const head = new THREE.Mesh(sph(0.15, 0, 0.73, 0), skin);
  head.castShadow = true;
  body.add(head);
  const cap = new THREE.Mesh(sph(0.158, 0, 0.78, 0), L.style === 'bandana' ? mat(L.accent) : hair);
  cap.scale.y = 0.55;
  body.add(cap);
  const armL = new THREE.Group(); armL.position.set(-0.29, 0.5, 0);
  const armR = new THREE.Group(); armR.position.set(0.29, 0.5, 0);
  armL.add(new THREE.Mesh(box(0.13, 0.56, 0.13, 0, -0.28, 0), jacket));
  armR.add(new THREE.Mesh(box(0.13, 0.56, 0.13, 0, -0.28, 0), jacket));
  body.add(armL, armR);
  const legL = new THREE.Group(); legL.position.set(-0.115, -0.04, 0);
  const legR = new THREE.Group(); legR.position.set(0.115, -0.04, 0);
  legL.add(new THREE.Mesh(box(0.16, 0.84, 0.17, 0, -0.42, 0), pants));
  legR.add(new THREE.Mesh(box(0.16, 0.84, 0.17, 0, -0.42, 0), pants));
  body.add(legL, legR);
  const mount = new THREE.Group(); mount.position.set(0, -0.5, 0.06);
  armR.add(mount);
  root.userData = { body, head, armL, armR, legL, legR, weaponMount: mount };
  return root;
}

export const WEAPONS = {
  fist:    { name: 'PUNHOS', cat: 'Corpo a Corp', mag: 0, dmg: 18, rate: 0.42, spread: 0, speed: 0, pellets: 0, reload: 0, range: 2.4, len: 0, melee: true, auto: false, recoil: 0, desc: 'Sem munição. Rápido e silencioso.' },
  knife:   { name: 'FACA DE COMBATE', cat: 'Corpo a Corp', mag: 0, dmg: 42, rate: 0.48, spread: 0, speed: 0, pellets: 0, reload: 0, range: 2.8, len: 0.32, melee: true, auto: false, recoil: 0, desc: 'Lâmina de aço. Letal de perto.' },
  pistol:  { name: 'PISTOLA 9MM', cat: 'Pistolas', mag: 15, dmg: 26, rate: 0.24, spread: 0.025, speed: 115, pellets: 1, reload: 1.0, range: 68, len: 0.34, auto: false, recoil: 0.12, desc: 'Equilibrada, precisa e confiável.' },
  deagle:  { name: 'DESERT EAGLE .50', cat: 'Pistolas', mag: 7, dmg: 58, rate: 0.46, spread: 0.018, speed: 140, pellets: 1, reload: 1.3, range: 80, len: 0.42, auto: false, recoil: 0.3, desc: 'Poder bruto. Recuo forte.' },
  mp5:     { name: 'MP5', cat: 'Submetralhadoras', mag: 32, dmg: 15, rate: 0.075, spread: 0.065, speed: 108, pellets: 1, reload: 1.35, range: 60, len: 0.62, auto: true, recoil: 0.06, desc: 'Rajada controlada, ótima na cidade.' },
  uzi:     { name: 'UZI', cat: 'Submetralhadoras', mag: 40, dmg: 12, rate: 0.06, spread: 0.095, speed: 100, pellets: 1, reload: 1.4, range: 48, len: 0.5, auto: true, recoil: 0.07, desc: 'Cadência altíssima de perto.' },
  shotgun: { name: 'ESCOPETA 12', cat: 'Escopetas', mag: 8, dmg: 14, rate: 0.72, spread: 0.19, speed: 95, pellets: 7, reload: 1.7, range: 36, len: 0.86, auto: false, recoil: 0.38, desc: 'Devastadora a curta distância.' },
  ak47:    { name: 'AK-47', cat: 'Rifles', mag: 30, dmg: 30, rate: 0.12, spread: 0.045, speed: 130, pellets: 1, reload: 1.65, range: 95, len: 0.92, auto: true, recoil: 0.16, desc: 'Clássica, potente e resistente.' },
  m4:      { name: 'M4 CARABINA', cat: 'Rifles', mag: 30, dmg: 27, rate: 0.095, spread: 0.035, speed: 138, pellets: 1, reload: 1.55, range: 105, len: 0.9, auto: true, recoil: 0.11, desc: 'Precisão militar com mira óptica.' },
  sniper:  { name: 'RIFLE SNIPER', cat: 'Rifles', mag: 5, dmg: 110, rate: 1.25, spread: 0.006, speed: 190, pellets: 1, reload: 2.0, range: 160, len: 1.25, auto: false, recoil: 0.42, desc: 'Um tiro, um fim. Longo alcance.' },
  lmg:     { name: 'METRALHADORA M249', cat: 'Pesadas', mag: 100, dmg: 22, rate: 0.072, spread: 0.075, speed: 125, pellets: 1, reload: 2.7, range: 92, len: 1.02, auto: true, recoil: 0.14, desc: 'Fogo contínuo, caixa de 100 balas.' },
  rpg:     { name: 'LANÇA-FOGUETES RPG-7', cat: 'Explosivos', mag: 1, dmg: 160, rate: 1.6, spread: 0.015, speed: 48, pellets: 1, reload: 2.4, range: 90, len: 1.15, auto: false, recoil: 0.5, explosive: true, desc: 'Explosão em área. Cuidado com a casa.' }
};

const steel = new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.32, metalness: 0.85 });
const chrome = new THREE.MeshStandardMaterial({ color: 0x9aa4ae, roughness: 0.18, metalness: 0.95 });
const gunmetal = new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.45, metalness: 0.7 });
const wood = new THREE.MeshStandardMaterial({ color: 0x6b4429, roughness: 0.65, metalness: 0.05 });
const polymer = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.7, metalness: 0.1 });

export function buildWeaponModel(key) {
  const g = new THREE.Group();
  const add = (geo, material) => { const m = new THREE.Mesh(geo, material); m.castShadow = true; g.add(m); return m; };
  if (key === 'fist') return g;
  if (key === 'knife') {
    add(box(0.03, 0.035, 0.18, 0, 0, 0.06), polymer);
    const blade = add(box(0.012, 0.05, 0.28, 0, 0, 0.28), chrome);
    blade.rotation.x = 0.04;
    return g;
  }
  if (key === 'pistol' || key === 'deagle') {
    const big = key === 'deagle';
    const w = big ? 1.25 : 1;
    add(box(0.05 * w, 0.075 * w, 0.3 * w, 0, 0.035, 0.08), big ? chrome : steel);
    add(box(0.04, 0.04, 0.07, 0, 0.035, 0.25 * w), gunmetal);
    const grip = add(box(0.045 * w, 0.15 * w, 0.07 * w, 0, -0.07, -0.02), polymer);
    grip.rotation.x = -0.24;
    add(box(0.05, 0.02, 0.08, 0, -0.01, 0.06), gunmetal);
    add(box(0.012, 0.018, 0.014, 0, 0.08, 0.21 * w), gunmetal);
    add(box(0.012, 0.018, 0.014, 0, 0.08, -0.06), gunmetal);
    return g;
  }
  if (key === 'mp5') {
    add(box(0.065, 0.1, 0.36, 0, 0.02, 0.06), gunmetal);
    add(box(0.055, 0.075, 0.22, 0, 0.01, 0.32), polymer);
    add(cyl(0.016, 0.016, 0.1, 8, 0, 0.01, 0.45, Math.PI / 2), steel);
    const mag = add(box(0.04, 0.22, 0.06, 0, -0.12, 0.05), polymer);
    mag.rotation.x = 0.14;
    const grip = add(box(0.045, 0.14, 0.06, 0, -0.09, -0.1), polymer);
    grip.rotation.x = -0.2;
    add(box(0.04, 0.07, 0.18, 0, 0, -0.2), polymer);
    add(box(0.03, 0.02, 0.08, 0, 0.08, 0.1), steel);
    return g;
  }
  if (key === 'uzi') {
    add(box(0.06, 0.1, 0.26, 0, 0.02, 0.05), steel);
    add(cyl(0.018, 0.018, 0.1, 8, 0, 0.02, 0.22, Math.PI / 2), gunmetal);
    add(box(0.035, 0.24, 0.045, 0, -0.12, 0.02), gunmetal);
    add(box(0.04, 0.13, 0.055, 0, -0.08, -0.06), polymer);
    add(box(0.05, 0.04, 0.14, 0, -0.02, 0.14), polymer);
    return g;
  }
  if (key === 'shotgun') {
    add(box(0.065, 0.1, 0.32, 0, 0.02, 0.02), steel);
    add(cyl(0.022, 0.022, 0.62, 10, 0, 0.045, 0.38, Math.PI / 2), gunmetal);
    add(cyl(0.02, 0.02, 0.56, 10, 0, 0.005, 0.36, Math.PI / 2), steel);
    add(box(0.06, 0.075, 0.22, 0, -0.005, 0.34), wood);
    const stock = add(box(0.06, 0.1, 0.28, 0, -0.035, -0.24), wood);
    stock.rotation.x = 0.12;
    return g;
  }
  if (key === 'ak47' || key === 'm4') {
    const isAk = key === 'ak47';
    const bodyMat = isAk ? steel : gunmetal;
    add(box(0.07, 0.11, 0.36, 0, 0.02, 0.02), bodyMat);
    add(box(0.06, 0.08, 0.26, 0, 0.01, 0.31), isAk ? wood : polymer);
    add(cyl(0.016, 0.016, 0.34, 8, 0, 0.045, 0.48, Math.PI / 2), steel);
    add(cyl(0.012, 0.012, 0.24, 8, 0, 0.075, 0.36, Math.PI / 2), gunmetal);
    const mag = add(box(0.045, isAk ? 0.26 : 0.22, 0.075, 0, -0.14, 0.07), isAk ? gunmetal : polymer);
    mag.rotation.x = isAk ? 0.28 : 0.06;
    const grip = add(box(0.045, 0.14, 0.06, 0, -0.09, -0.09), isAk ? wood : polymer);
    grip.rotation.x = -0.22;
    add(box(0.055, 0.09, 0.24, 0, -0.01, -0.26), isAk ? wood : polymer);
    if (!isAk) {
      add(box(0.04, 0.045, 0.1, 0, 0.11, 0.1), gunmetal);
      add(box(0.03, 0.03, 0.03, 0, 0.135, 0.1), chrome);
    } else {
      add(box(0.012, 0.06, 0.012, 0, 0.095, 0.55), steel);
    }
    return g;
  }
  if (key === 'sniper') {
    add(box(0.07, 0.1, 0.42, 0, 0.02, 0.02), polymer);
    add(cyl(0.016, 0.02, 0.85, 10, 0, 0.04, 0.6, Math.PI / 2), gunmetal);
    add(cyl(0.026, 0.026, 0.09, 10, 0, 0.04, 1.0, Math.PI / 2), steel);
    const scope = add(cyl(0.032, 0.032, 0.34, 10, 0, 0.14, 0.1, Math.PI / 2), gunmetal);
    scope.castShadow = true;
    add(cyl(0.04, 0.04, 0.04, 10, 0, 0.14, 0.28, Math.PI / 2), chrome);
    add(box(0.055, 0.11, 0.3, 0, -0.03, -0.26), polymer);
    add(box(0.04, 0.14, 0.06, 0, -0.1, -0.08), polymer);
    add(box(0.02, 0.14, 0.02, -0.05, -0.06, 0.5), steel);
    add(box(0.02, 0.14, 0.02, 0.05, -0.06, 0.5), steel);
    return g;
  }
  if (key === 'lmg') {
    add(box(0.1, 0.13, 0.46, 0, 0.02, 0.04), gunmetal);
    add(cyl(0.022, 0.022, 0.5, 10, 0, 0.04, 0.45, Math.PI / 2), steel);
    add(box(0.13, 0.17, 0.2, 0, -0.13, 0.09), polymer);
    add(box(0.08, 0.08, 0.26, 0, 0.12, 0.02), gunmetal);
    add(box(0.04, 0.14, 0.06, 0, -0.1, -0.16), polymer);
    add(box(0.06, 0.1, 0.22, 0, -0.02, -0.24), polymer);
    return g;
  }
  if (key === 'rpg') {
    add(cyl(0.055, 0.055, 1.1, 12, 0, 0.03, 0.25, Math.PI / 2), mat(0x3d5238, 0.6, 0.35));
    add(cyl(0.075, 0.03, 0.24, 12, 0, 0.03, 0.85, Math.PI / 2), gunmetal);
    add(box(0.05, 0.14, 0.06, 0, -0.1, -0.02), polymer);
    add(box(0.05, 0.12, 0.06, 0, -0.09, 0.25), polymer);
    add(box(0.03, 0.09, 0.04, 0.04, 0.11, 0.1), steel);
    return g;
  }
  return g;
}

export function muzzleLength(key) {
  return (WEAPONS[key] && WEAPONS[key].len) || 0.35;
}

export const CAR_TYPES = {
  sedan:  { len: 4.4, wid: 1.9, h: 1.45, cabin: 2.2 },
  sports: { len: 4.5, wid: 1.95, h: 1.22, cabin: 1.9 },
  taxi:   { len: 4.4, wid: 1.9, h: 1.5, cabin: 2.2 },
  van:    { len: 5.1, wid: 2.05, h: 2.1, cabin: 3.3 },
  police: { len: 4.7, wid: 1.95, h: 1.5, cabin: 2.3 }
};

export function buildCarModel(type = 'sedan', color = 0xb8342a) {
  const C = CAR_TYPES[type] || CAR_TYPES.sedan;
  const root = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.55 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1b2c38, roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.82 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.8 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xb8c0c8, roughness: 0.2, metalness: 0.9 });
  const head = new THREE.MeshBasicMaterial({ color: 0xfff2c0 });
  const tail = new THREE.MeshBasicMaterial({ color: 0xff2b2b });

  const L = C.len, W = C.wid, H = C.h;
  const body = new THREE.Mesh(box(W, H * 0.48, L, 0, H * 0.42, 0), paint);
  body.castShadow = true; body.receiveShadow = true;
  root.add(body);
  const hood = new THREE.Mesh(box(W * 0.96, H * 0.14, L * 0.3, 0, H * 0.68, L * 0.32), paint);
  hood.castShadow = true;
  root.add(hood);
  const cabin = new THREE.Mesh(box(W * 0.86, H * 0.44, C.cabin, 0, H * 0.88, -L * 0.04), paint);
  cabin.castShadow = true;
  root.add(cabin);
  const frontGlass = new THREE.Mesh(box(W * 0.8, H * 0.36, 0.06, 0, H * 0.9, -L * 0.04 + C.cabin / 2 + 0.01, -0.28), glass);
  const rearGlass = new THREE.Mesh(box(W * 0.8, H * 0.34, 0.06, 0, H * 0.9, -L * 0.04 - C.cabin / 2 - 0.01, 0.28), glass);
  const sideGL = new THREE.Mesh(box(0.05, H * 0.34, C.cabin * 0.84, -W * 0.435, H * 0.9, -L * 0.04), glass);
  const sideGR = new THREE.Mesh(box(0.05, H * 0.34, C.cabin * 0.84, W * 0.435, H * 0.9, -L * 0.04), glass);
  root.add(frontGlass, rearGlass, sideGL, sideGR);

  root.add(new THREE.Mesh(box(W * 0.96, 0.18, 0.14, 0, 0.34, L / 2 + 0.04), chrome));
  root.add(new THREE.Mesh(box(W * 0.96, 0.18, 0.14, 0, 0.34, -L / 2 - 0.04), chrome));
  root.add(new THREE.Mesh(box(W * 0.4, 0.14, 0.04, 0, 0.52, L / 2 + 0.08), dark));
  root.add(new THREE.Mesh(box(0.34, 0.12, 0.06, -W * 0.34, H * 0.58, L / 2 + 0.06), head));
  root.add(new THREE.Mesh(box(0.34, 0.12, 0.06, W * 0.34, H * 0.58, L / 2 + 0.06), head));
  root.add(new THREE.Mesh(box(0.32, 0.12, 0.06, -W * 0.34, H * 0.58, -L / 2 - 0.06), tail));
  root.add(new THREE.Mesh(box(0.32, 0.12, 0.06, W * 0.34, H * 0.58, -L / 2 - 0.06), tail));
  root.add(new THREE.Mesh(box(0.18, 0.1, 0.34, -W / 2 - 0.08, H * 0.78, L * 0.22), paint));
  root.add(new THREE.Mesh(box(0.18, 0.1, 0.34, W / 2 + 0.08, H * 0.78, L * 0.22), paint));

  const wheels = [];
  const wr = type === 'van' ? 0.42 : 0.36;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * (W / 2 - 0.04), wr, sz * (L * 0.33));
    const tire = new THREE.Mesh(cyl(wr, wr, 0.24, 12, 0, 0, 0, 0, 0, Math.PI / 2), dark);
    const rim = new THREE.Mesh(cyl(wr * 0.55, wr * 0.55, 0.26, 10, 0, 0, 0, 0, 0, Math.PI / 2), chrome);
    pivot.add(tire, rim);
    root.add(pivot);
    wheels.push(pivot);
  }
  root.userData = { wheels, type, len: L, wid: W, head, tail, paint };

  if (type === 'taxi') {
    const sign = new THREE.Mesh(box(0.7, 0.22, 0.28, 0, H * 1.18, -L * 0.04), new THREE.MeshBasicMaterial({ color: 0xffd24a }));
    root.add(sign);
  }
  if (type === 'police') {
    root.add(new THREE.Mesh(box(W * 0.52, 0.14, 0.26, 0, H * 1.18, -L * 0.04), dark));
    const red = new THREE.Mesh(box(W * 0.22, 0.14, 0.24, -W * 0.13, H * 1.22, -L * 0.04), new THREE.MeshBasicMaterial({ color: 0xff2233 }));
    const blue = new THREE.Mesh(box(W * 0.22, 0.14, 0.24, W * 0.13, H * 1.22, -L * 0.04), new THREE.MeshBasicMaterial({ color: 0x2288ff }));
    root.add(red, blue);
    root.userData.lightbar = [red, blue];
  }
  return root;
}
