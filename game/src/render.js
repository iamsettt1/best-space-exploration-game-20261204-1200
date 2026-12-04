// render.js — canvas drawing: parallax starfield, nebula clouds, Ember Prime,
// the eight worlds (each a place you can read in one frame), stations, anomalies,
// the Kestrel skiff with its thrust flame, particles and the expanding scan ring.

export function createCamera() {
  return { x: 1800, y: 1300, zoom: 1 };
}

export function worldToScreen(camera, wx, wy, viewW, viewH) {
  return {
    x: (wx - camera.x) * camera.zoom + viewW / 2,
    y: (wy - camera.y) * camera.zoom + viewH / 2,
  };
}

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function drawWorld(ctx, game, viewW, viewH) {
  const { sector, ship, camera, particles, scanFx, time } = game;
  // Deep space.
  const bg = ctx.createLinearGradient(0, 0, 0, viewH);
  bg.addColorStop(0, '#05070f');
  bg.addColorStop(1, '#0a0d1f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, viewW, viewH);

  const toScreen = (x, y) => worldToScreen(camera, x, y, viewW, viewH);

  // Nebula clouds (parallax 0.15: they drift slowly against the camera).
  for (const n of sector.nebulae) {
    const p = toScreen(n.x, n.y);
    const r = n.r * camera.zoom;
    if (p.x < -r || p.x > viewW + r || p.y < -r || p.y > viewH + r) continue;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    g.addColorStop(0, hexAlpha(n.color, n.alpha));
    g.addColorStop(1, hexAlpha(n.color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Parallax starfield: three layers, each moving a little less than the camera.
  for (const s of sector.starfield) {
    const par = 0.25 + s.layer * 0.25;
    const sx = ((s.x - camera.x * par) * camera.zoom + viewW / 2) % (viewW + 40);
    const sy = ((s.y - camera.y * par) * camera.zoom + viewH / 2) % (viewH + 40);
    const x = sx < 0 ? sx + viewW + 40 : sx;
    const y = sy < 0 ? sy + viewH + 40 : sy;
    const tw = 0.6 + 0.4 * Math.sin(time * 1.5 + s.twinkle);
    ctx.fillStyle = `rgba(255,255,255,${(0.35 + s.layer * 0.2) * tw})`;
    ctx.beginPath();
    ctx.arc(x - 20, y - 20, s.r * (0.7 + camera.zoom * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }

  // Ember Prime, the sector's star, with a glow and a gravity-well hint ring.
  const starP = toScreen(sector.star.x, sector.star.y);
  const starR = sector.star.radius * camera.zoom;
  const glow = ctx.createRadialGradient(starP.x, starP.y, 0, starP.x, starP.y, starR * 3.2);
  glow.addColorStop(0, 'rgba(255,190,80,0.55)');
  glow.addColorStop(0.4, 'rgba(255,120,40,0.18)');
  glow.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(starP.x, starP.y, starR * 3.2, 0, Math.PI * 2);
  ctx.fill();
  const starGrad = ctx.createRadialGradient(starP.x - starR * 0.3, starP.y - starR * 0.3, starR * 0.1, starP.x, starP.y, starR);
  starGrad.addColorStop(0, '#fff3c4');
  starGrad.addColorStop(0.55, '#ffb347');
  starGrad.addColorStop(1, '#e2542a');
  ctx.fillStyle = starGrad;
  ctx.beginPath();
  ctx.arc(starP.x, starP.y, starR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,90,0.35)';
  ctx.setLineDash([6, 8]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(starP.x, starP.y, sector.star.gravityRange * camera.zoom, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  drawLabel(ctx, starP.x, starP.y - starR - 14, 'EMBER PRIME', '#ffcf7a', camera.zoom);

  // Asteroid belt rocks.
  for (const a of sector.asteroids) {
    const p = toScreen(a.x, a.y);
    const r = a.r * camera.zoom;
    if (p.x < -r - 20 || p.x > viewW + r + 20 || p.y < -r - 20 || p.y > viewH + r + 20) continue;
    ctx.fillStyle = '#8a8178';
    ctx.strokeStyle = '#5c564e';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const ang = a.rot + (i / 7) * Math.PI * 2;
      const rr = r * (0.75 + 0.25 * hash(a.x + i * 13));
      const px = p.x + Math.cos(ang) * rr;
      const py = p.y + Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  for (const w of sector.worlds) drawPlanet(ctx, w, toScreen, camera, time);
  for (const s of sector.stations) drawStation(ctx, s, toScreen, camera);
  for (const a of sector.anomalies) drawAnomaly(ctx, a, toScreen, camera, time);

  // Scan ring: the answer to a scan, expanding and fading.
  if (scanFx.active) {
    const p = toScreen(scanFx.x, scanFx.y);
    ctx.strokeStyle = `rgba(120,220,255,${scanFx.alpha})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, scanFx.radius * camera.zoom, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(120,220,255,${scanFx.alpha * 0.5})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, scanFx.radius * 0.7 * camera.zoom, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Thrust particles, then the ship.
  for (const pt of particles) {
    const p = toScreen(pt.x, pt.y);
    ctx.fillStyle = `rgba(${pt.color},${Math.max(0, pt.life / pt.maxLife)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, pt.size * camera.zoom, 0, Math.PI * 2);
    ctx.fill();
  }
  drawShip(ctx, ship, toScreen, camera, time);
}

function hexAlpha(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function drawLabel(ctx, x, y, text, color, zoom) {
  const size = Math.max(11, Math.round(15 * Math.min(1.4, zoom + 0.35)));
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(3,6,16,0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawPlanet(ctx, w, toScreen, camera, time) {
  const p = toScreen(w.x, w.y);
  const r = Math.max(3, w.radius * camera.zoom);
  if (p.x < -r - 120 || p.x > 1280 + r + 120 || p.y < -r - 120 || p.y > 720 + r + 120) return;
  const grad = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
  grad.addColorStop(0, w.accent);
  grad.addColorStop(0.45, w.color);
  grad.addColorStop(1, w.dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();

  // Surface character per kind, drawn deterministically from the body's position.
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.clip();
  if (w.kind === 'ringed gas giant') {
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = Math.max(2, r * 0.12);
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.arc(p.x, p.y + i * r * 0.22, r * 0.95, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(242,213,160,0.9)';
    ctx.lineWidth = Math.max(2, r * 0.10);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 1.7, r * 0.34, -0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(180,140,80,0.7)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 1.45, r * 0.26, -0.28, 0, Math.PI * 2);
    ctx.stroke();
  } else if (w.kind === 'lava world' || w.kind === 'volcanic moon') {
    ctx.strokeStyle = 'rgba(255,122,60,0.9)';
    ctx.lineWidth = Math.max(1.5, r * 0.06);
    for (let i = 0; i < 5; i++) {
      const a0 = hash(w.x + i * 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(a0) * r * 0.2, p.y + Math.sin(a0) * r * 0.2);
      ctx.lineTo(p.x + Math.cos(a0 + 0.7) * r * 0.8, p.y + Math.sin(a0 + 0.7) * r * 0.8);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,180,90,0.85)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(p.x + (hash(w.x + i * 31) - 0.5) * r * 1.2, p.y + (hash(w.y + i * 17) - 0.5) * r * 1.2, Math.max(1.5, r * 0.08), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (w.kind === 'ice world') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - r * 0.55, r * 0.7, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(p.x - r * 0.8, p.y + (i - 1) * r * 0.4);
      ctx.lineTo(p.x + r * 0.8, p.y + (i - 1) * r * 0.4 + r * 0.15);
      ctx.stroke();
    }
  } else if (w.kind === 'ocean world') {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(p.x + (hash(w.x + i * 11) - 0.5) * r * 1.1, p.y + (hash(w.y + i * 23) - 0.5) * r * 1.1, r * 0.35, r * 0.12, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (w.kind === 'asteroid cluster') {
    ctx.fillStyle = '#6e675e';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(p.x + (hash(w.x + i * 5) - 0.5) * r * 1.5, p.y + (hash(w.y + i * 9) - 0.5) * r * 1.5, r * (0.18 + hash(i * 3) * 0.14), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (w.kind === 'desert world') {
    ctx.strokeStyle = 'rgba(150,112,47,0.7)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(p.x, p.y + r * 0.9, r * (0.5 + i * 0.3), Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  } else {
    // home world: green seas and white clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(p.x + (hash(w.x + i * 13) - 0.5) * r, p.y + (hash(w.y + i * 7) - 0.5) * r, r * 0.3, r * 0.1, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Charted worlds wear a green ring; uncharted ones a dashed amber ring.
  ctx.lineWidth = 2;
  if (w.charted) {
    ctx.strokeStyle = 'rgba(110,231,140,0.9)';
    ctx.setLineDash([]);
  } else {
    ctx.strokeStyle = 'rgba(255,200,90,0.75)';
    ctx.setLineDash([5, 5]);
  }
  ctx.beginPath();
  ctx.arc(p.x, p.y, r + 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const labelColor = w.charted ? '#8ff0a8' : '#ffe9b0';
  const tag = w.charted ? ' ✓ CHARTED' : '';
  drawLabel(ctx, p.x, p.y - r - 10, `${w.name.toUpperCase()}${tag}`, labelColor, camera.zoom);
  if (camera.zoom > 0.5) {
    ctx.font = `500 ${Math.max(10, Math.round(12 * camera.zoom))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(200,220,255,0.8)';
    ctx.fillText(w.kind, p.x, p.y + r + 18);
  }
}

function drawStation(ctx, s, toScreen, camera) {
  const p = toScreen(s.x, s.y);
  const r = 12 * camera.zoom + 4;
  ctx.strokeStyle = s.home ? '#8ff0a8' : '#9fd8ff';
  ctx.fillStyle = '#101a2e';
  ctx.lineWidth = 2;
  // A small ring station with a docking arm.
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(p.x + r, p.y);
  ctx.lineTo(p.x + r + 12, p.y);
  ctx.stroke();
  ctx.fillStyle = s.home ? '#8ff0a8' : '#9fd8ff';
  ctx.beginPath();
  ctx.arc(p.x + r + 14, p.y, 2.5, 0, Math.PI * 2);
  ctx.fill();
  drawLabel(ctx, p.x, p.y - r - 12, `⬡ ${s.name.toUpperCase()}${s.home ? ' — HOME' : ''}`, s.home ? '#8ff0a8' : '#bfe3ff', camera.zoom);
}

function drawAnomaly(ctx, a, toScreen, camera, time) {
  const p = toScreen(a.x, a.y);
  const pulse = 0.6 + 0.4 * Math.sin(time * 2 + a.x);
  const r = 16 * camera.zoom + 6;
  const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.4);
  glow.addColorStop(0, `rgba(190,120,255,${0.35 * pulse})`);
  glow.addColorStop(1, 'rgba(190,120,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9a0ff';
  ctx.strokeStyle = '#e8d5ff';
  ctx.lineWidth = 2;
  if (a.id === 'monolith') {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(0.2);
    ctx.fillRect(-r * 0.35, -r, r * 0.7, r * 2);
    ctx.strokeRect(-r * 0.35, -r, r * 0.7, r * 2);
    ctx.restore();
  } else if (a.id === 'ark') {
    ctx.beginPath();
    ctx.moveTo(p.x - r, p.y + r * 0.4);
    ctx.lineTo(p.x - r * 0.4, p.y - r * 0.7);
    ctx.lineTo(p.x + r * 0.7, p.y - r * 0.3);
    ctx.lineTo(p.x + r, p.y + r * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + r * 0.55);
    ctx.lineTo(p.x - r * 0.5, p.y + r * 1.4);
    ctx.moveTo(p.x, p.y + r * 0.55);
    ctx.lineTo(p.x + r * 0.5, p.y + r * 1.4);
    ctx.stroke();
  }
  const tag = a.charted ? ' ✓ FOUND' : ' ? ANOMALY';
  drawLabel(ctx, p.x, p.y - r * 1.8, `${a.name.toUpperCase()}${tag}`, a.charted ? '#d8b4ff' : '#e0c8ff', camera.zoom);
}

function drawShip(ctx, ship, toScreen, camera, time) {
  const p = toScreen(ship.x, ship.y);
  const scale = camera.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);
  // Engine flame when thrusting.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 5;
    const flame = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
    flame.addColorStop(0, 'rgba(255,220,120,0.95)');
    flame.addColorStop(0.5, 'rgba(255,140,50,0.8)');
    flame.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // The Kestrel: a dart-shaped survey skiff with a sensor dish.
  ctx.fillStyle = '#dfe8f2';
  ctx.strokeStyle = '#5a6b80';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18 * scale, 0);
  ctx.lineTo(-10 * scale, -11 * scale);
  ctx.lineTo(-6 * scale, 0);
  ctx.lineTo(-10 * scale, 11 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7fb069';
  ctx.beginPath();
  ctx.arc(4 * scale, 0, 3.5 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(8 * scale, 0, 5 * scale, -0.9, 0.9);
  ctx.stroke();
  ctx.restore();

  // Docked / scooping / mining status ring under the ship.
  if (ship.docked || ship.scooping || ship.mining) {
    const label = ship.docked ? 'DOCKED — REFUELLING' : ship.scooping ? 'SCOOPING He-3' : 'MINING FERRUM';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8ff0a8';
    ctx.fillText(label, p.x, p.y + 30);
  }
}
