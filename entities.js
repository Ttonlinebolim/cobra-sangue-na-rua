const ENT = (() => {
  const WEAPONS = {
    pistol:  { name: 'PISTOLA 9MM', mag: 12, dmg: 25, rate: 0.26, spread: 0.03, speed: 940, pellets: 1, reload: 1.0, recoil: 2, range: 640, len: 15 },
    smg:     { name: 'MP5',         mag: 32, dmg: 14, rate: 0.082, spread: 0.075, speed: 880, pellets: 1, reload: 1.4, recoil: 1.2, range: 590, len: 20 },
    shotgun: { name: 'ESCOPETA 12', mag: 6,  dmg: 16, rate: 0.78, spread: 0.23, speed: 800, pellets: 6, reload: 1.6, recoil: 7, range: 420, len: 26 },
    rifle:   { name: 'AK-47',       mag: 30, dmg: 27, rate: 0.125, spread: 0.048, speed: 1000, pellets: 1, reload: 1.7, recoil: 3, range: 720, len: 27 },
    lmg:     { name: 'M249',        mag: 80, dmg: 21, rate: 0.072, spread: 0.085, speed: 960, pellets: 1, reload: 2.4, recoil: 2.5, range: 700, len: 32 }
  };

  const LOOKS = {
    player:  { skin: '#d9a57a', hair: '#1b1718', jacket: '#8f2229', pants: '#24262d', accent: '#e0b64a', hairStyle: 'buzz', shades: true, chain: true },
    marco:   { skin: '#c08d68', hair: '#9c9a95', jacket: '#4e5a45', pants: '#2b2b2b', accent: '#c9b896', hairStyle: 'hat', beard: true },
    lobo:    { skin: '#c48b63', hair: '#241c1c', jacket: '#4a2b52', pants: '#222329', accent: '#b81d4a', hairStyle: 'bandana' },
    lobo2:   { skin: '#e0b18c', hair: '#3a2820', jacket: '#2f4054', pants: '#252730', accent: '#9a2233', hairStyle: 'beanie' },
    lobo3:   { skin: '#8d5d42', hair: '#181415', jacket: '#5c3a2e', pants: '#262422', accent: '#d4422a', hairStyle: 'mohawk' },
    cop:     { skin: '#d3a17c', hair: '#2b2523', jacket: '#1f3557', pants: '#17253d', accent: '#e0c15a', hairStyle: 'cap', badge: true },
    swat:    { skin: '#c59470', hair: '#1b1b1b', jacket: '#242b33', pants: '#1c2229', accent: '#7f8c9a', hairStyle: 'helmet', badge: true, shades: true },
    civ1:    { skin: '#e2b48f', hair: '#5b3a24', jacket: '#3f6d7a', pants: '#343a42', accent: '#d6c9a8' },
    civ2:    { skin: '#a36b4b', hair: '#1d1918', jacket: '#8a7048', pants: '#2f333a', accent: '#e3d9bd' },
    civ3:    { skin: '#e8c3a2', hair: '#b48a4a', jacket: '#7a4a6b', pants: '#30343d', accent: '#f0e2c4', hairStyle: 'ponytail' },
    civ4:    { skin: '#c48e65', hair: '#2b2625', jacket: '#47694c', pants: '#2b3036', accent: '#c8b78f' },
    vira:    { skin: '#b9805b', hair: '#181415', jacket: '#2c2029', pants: '#1c1b20', accent: '#d4213e', hairStyle: 'mohawk', shades: true, chain: true },
    luciano: { skin: '#e0b99a', hair: '#3d3735', jacket: '#e5e0d3', pants: '#d8d2c4', accent: '#b8923e', hairStyle: 'slick', cigar: true }
  };

  function drawWeapon(ctx, key, ultra, flash) {
    const c = {
      pistol:  { body: '#3a3e45', slide: '#6a7078', grip: '#222428', barrel: 16, w: 4.5 },
      smg:     { body: '#272b30', slide: '#4b5158', grip: '#1c1e22', barrel: 20, w: 5.5 },
      shotgun: { body: '#4a3224', slide: '#353a40', grip: '#3a261b', barrel: 26, w: 6 },
      rifle:   { body: '#4a3325', slide: '#2c3036', grip: '#332319', barrel: 27, w: 5.5 },
      lmg:     { body: '#2f3439', slide: '#4d545c', grip: '#202327', barrel: 32, w: 7.5 }
    }[key] || { body: '#3a3e45', slide: '#6a7078', grip: '#222428', barrel: 16, w: 4.5 };

    ctx.fillStyle = c.grip;
    ctx.fillRect(2, -2, 6, 4);
    ctx.fillStyle = c.body;
    ctx.fillRect(6, -c.w / 2, c.barrel * 0.55, c.w);
    ctx.fillStyle = c.slide;
    ctx.fillRect(9, -c.w / 2 + 0.8, c.barrel * 0.42, c.w - 1.6);
    ctx.fillStyle = '#1b1d21';
    ctx.fillRect(7 + c.barrel * 0.5, -1.6, c.barrel * 0.5, 3.2);
    if (key === 'rifle' || key === 'lmg' || key === 'smg') {
      ctx.fillStyle = c.body;
      ctx.beginPath();
      ctx.moveTo(11, c.w / 2); ctx.lineTo(15, c.w / 2 + (key === 'lmg' ? 7 : 5));
      ctx.lineTo(19, c.w / 2 + (key === 'lmg' ? 7 : 5)); ctx.lineTo(17, c.w / 2);
      ctx.closePath(); ctx.fill();
    }
    if (key === 'shotgun') {
      ctx.fillStyle = '#5a3d2b';
      ctx.fillRect(6, -c.w / 2, 8, c.w);
    }
    if (key === 'lmg') {
      ctx.fillStyle = '#3c4a32';
      ctx.fillRect(13, -c.w / 2 - 5, 9, 5);
    }
    if (flash > 0) {
      ctx.save();
      ctx.translate(7 + c.barrel, 0);
      if (ultra) { ctx.shadowColor = '#ffcf5c'; ctx.shadowBlur = 18; }
      ctx.fillStyle = `rgba(255,220,110,${Math.min(1, flash * 8)})`;
      ctx.beginPath();
      ctx.moveTo(0, -3); ctx.lineTo(14 + flash * 60, 0); ctx.lineTo(0, 3);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff8dc';
      ctx.beginPath(); ctx.arc(2, 0, 4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawCharacter(ctx, e, ultra, time) {
    const look = LOOKS[e.look] || LOOKS.civ1;
    ctx.save();
    ctx.translate(e.x, e.y);

    if (e.dead) {
      ctx.rotate(e.deadAngle || 0);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(2, 3, 16, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = look.pants;
      ctx.fillRect(-14, -6, 12, 5); ctx.fillRect(-14, 2, 12, 5);
      ctx.fillStyle = look.jacket;
      ctx.beginPath(); ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = look.skin;
      ctx.beginPath(); ctx.arc(13, 0, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = look.hair;
      ctx.beginPath(); ctx.arc(12, -1, 6, Math.PI, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }

    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath(); ctx.ellipse(1, 4, 10, 7, 0, 0, Math.PI * 2); ctx.fill();

    const swing = Math.sin(e.walkPhase) * (e.moving ? 5 : 0);
    const body = e.bodyAngle !== undefined ? e.bodyAngle : e.aim;

    ctx.save();
    ctx.rotate(body);

    ctx.fillStyle = look.pants;
    ctx.save(); ctx.translate(-2, -4); ctx.rotate(swing * 0.045);
    ctx.fillRect(-5, -3, 10, 5); ctx.restore();
    ctx.save(); ctx.translate(-2, 4); ctx.rotate(-swing * 0.045);
    ctx.fillRect(-5, -2, 10, 5); ctx.restore();

    ctx.fillStyle = e.hitFlash > 0 ? '#ffdede' : look.jacket;
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
    ctx.stroke();

    if (look.badge) {
      ctx.fillStyle = look.accent;
      ctx.beginPath(); ctx.arc(3, -5, 1.8, 0, Math.PI * 2); ctx.fill();
    }
    if (look.chain) {
      ctx.strokeStyle = look.accent; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(4, 0, 4, -1, 1); ctx.stroke();
    }

    ctx.fillStyle = look.jacket;
    ctx.beginPath(); ctx.ellipse(6, -6 + swing * 0.18, 6, 2.8, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(6, 6 - swing * 0.18, 6, 2.8, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = look.skin;
    ctx.beginPath(); ctx.arc(10, -6 + swing * 0.18, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(10, 6 - swing * 0.18, 2.6, 0, Math.PI * 2); ctx.fill();

    if (e.weapon) {
      ctx.save();
      ctx.translate(11, -3);
      ctx.rotate(e.recoilOff || 0);
      drawWeapon(ctx, e.weapon, ultra, e.flash || 0);
      ctx.restore();
    }
    ctx.restore();

    ctx.save();
    ctx.rotate(body);
    ctx.fillStyle = look.skin;
    ctx.beginPath(); ctx.arc(1.5, 0, 6.4, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = look.hair;
    if (look.hairStyle === 'hat' || look.hairStyle === 'cap') {
      ctx.beginPath(); ctx.arc(0, 0, 6.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = look.accent;
      ctx.beginPath(); ctx.ellipse(6, 0, 4, 5, 0, 0, Math.PI * 2); ctx.fill();
    } else if (look.hairStyle === 'helmet') {
      ctx.beginPath(); ctx.arc(0, 0, 7.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4b5560';
      ctx.beginPath(); ctx.arc(1, 0, 5.4, 0, Math.PI * 2); ctx.fill();
    } else if (look.hairStyle === 'bandana') {
      ctx.beginPath(); ctx.arc(0, 0, 6.7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = look.accent;
      ctx.fillRect(-1, -6.7, 4, 13.4);
    } else if (look.hairStyle === 'beanie') {
      ctx.beginPath(); ctx.arc(0, 0, 6.9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = look.accent;
      ctx.beginPath(); ctx.arc(0, 0, 6.9, -0.9, 0.9); ctx.fill();
    } else if (look.hairStyle === 'mohawk') {
      ctx.fillRect(-4, -2, 9, 4);
      ctx.fillStyle = look.accent;
      ctx.fillRect(-3, -1.5, 8, 3);
    } else if (look.hairStyle === 'slick') {
      ctx.beginPath(); ctx.arc(0, -1, 6.4, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    } else if (look.hairStyle === 'ponytail') {
      ctx.beginPath(); ctx.arc(-1, 0, 6.5, Math.PI * 0.7, Math.PI * 1.3); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-8, 0, 4, 3, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(0, -0.6, 6.5, Math.PI, Math.PI * 2); ctx.fill();
    }
    if (look.beard) {
      ctx.fillStyle = look.hair;
      ctx.beginPath(); ctx.arc(4, 0, 3.2, -1.1, 1.1); ctx.fill();
    }
    if (look.shades) {
      ctx.fillStyle = '#14171c';
      ctx.fillRect(4, -5, 2.5, 4);
      ctx.fillRect(4, 1, 2.5, 4);
      ctx.fillRect(4.5, -1, 1.5, 2);
    }
    if (look.cigar) {
      ctx.strokeStyle = '#6b4a30'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(6, 2); ctx.lineTo(12, 3); ctx.stroke();
      ctx.fillStyle = '#ff7a33';
      ctx.beginPath(); ctx.arc(12.5, 3, 1.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    if (e.isBoss || e.isTarget) {
      const pulse = 0.6 + 0.4 * Math.sin(time * 6);
      ctx.strokeStyle = `rgba(255,60,60,${pulse})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.stroke();
    }
    if (e.isAlly) {
      ctx.strokeStyle = 'rgba(90,210,255,0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawCar(ctx, c, ultra) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    const L = c.len || 62, W = c.wid || 30;

    if (ultra) {
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath(); ctx.roundRect(-L / 2 + 5, -W / 2 + 6, L, W, 6); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(-L / 2 + 4, -W / 2 + 4, L, W);
    }

    ctx.fillStyle = '#141619';
    ctx.fillRect(-L * 0.34 + c.steer * 5, -W / 2 - 3, 14, 5);
    ctx.fillRect(-L * 0.34 + c.steer * 5, W / 2 - 2, 14, 5);
    ctx.fillRect(L * 0.24, -W / 2 - 3, 14, 5);
    ctx.fillRect(L * 0.24, W / 2 - 2, 14, 5);

    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.roundRect(-L / 2, -W / 2, L, W, 5); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(-L / 2, W / 2 - 5, L, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.fillRect(-L / 2 + 2, -W / 2 + 2, L - 4, 3);

    if (c.police) {
      ctx.fillStyle = '#e8e8e8';
      ctx.fillRect(-L * 0.08, -W / 2 + 1, L * 0.26, W - 2);
      ctx.fillStyle = '#1f3557';
      ctx.fillRect(-L / 2, -W / 2 + 1, L * 0.18, W - 2);
      ctx.fillStyle = '#d8322d';
      ctx.fillRect(-4, -W / 2 + 1, 8, W - 2);
    }

    ctx.fillStyle = '#1b2730';
    ctx.beginPath(); ctx.roundRect(-L * 0.1, -W / 2 + 4, L * 0.42, W - 8, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(190,220,235,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(L * 0.13, -W / 2 + 4); ctx.lineTo(L * 0.13, W / 2 - 4);
    ctx.stroke();

    ctx.fillStyle = '#2c3740';
    ctx.beginPath(); ctx.roundRect(-L * 0.36, -W / 2 + 5, L * 0.22, W - 10, 3); ctx.fill();

    ctx.fillStyle = '#fff3c4';
    ctx.fillRect(L / 2 - 3, -W / 2 + 3, 3, 6);
    ctx.fillRect(L / 2 - 3, W / 2 - 9, 3, 6);
    ctx.fillStyle = c.braking ? '#ff2e2e' : '#9a2222';
    ctx.fillRect(-L / 2, -W / 2 + 3, 3, 6);
    ctx.fillRect(-L / 2, W / 2 - 9, 3, 6);

    if (c.police && c.siren) {
      ctx.save();
      if (ultra) { ctx.shadowColor = '#ff3040'; ctx.shadowBlur = 16; }
      ctx.fillStyle = Math.sin(c.siren * 18) > 0 ? '#ff2b3d' : '#2b8bff';
      ctx.beginPath(); ctx.arc(-2, -5, 3.5, 0, Math.PI * 2); ctx.arc(-2, 5, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (c.damage > 0.4) {
      ctx.fillStyle = `rgba(0,0,0,${c.damage * 0.35})`;
      ctx.beginPath(); ctx.arc(0, -4, 7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawBullet(ctx, b, ultra) {
    ctx.save();
    if (ultra) {
      ctx.strokeStyle = 'rgba(255,205,95,0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - b.vx * 0.022, b.y - b.vy * 0.022);
      ctx.stroke();
    }
    ctx.strokeStyle = b.color || '#ffe49c';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.014, b.y - b.vy * 0.014);
    ctx.stroke();
    ctx.restore();
  }

  function drawParticle(ctx, p) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = a;
    if (p.type === 'blood') {
      ctx.fillStyle = p.color || '#8e1018';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2); ctx.fill();
    } else if (p.type === 'shell') {
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = '#d9b34a';
      ctx.fillRect(-2, -1, 4, 2);
    } else if (p.type === 'spark') {
      ctx.strokeStyle = '#ffd97a';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.02, p.y - p.vy * 0.02); ctx.stroke();
    } else if (p.type === 'smoke') {
      ctx.fillStyle = 'rgba(90,92,96,0.55)';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2); ctx.fill();
    } else if (p.type === 'fire') {
      ctx.fillStyle = a > 0.5 ? '#ffb733' : '#e8471c';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2); ctx.fill();
    } else if (p.type === 'dust') {
      ctx.fillStyle = 'rgba(200,190,170,0.35)';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  return { WEAPONS, LOOKS, drawCharacter, drawCar, drawBullet, drawParticle, drawWeapon };
})();
