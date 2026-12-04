// sector.js — builds the sector from the config: the star, the eight worlds, the three
// stations, the three anomalies, the asteroid belt and the seeded starfield/nebulae.
// The layout is fixed; only the decorative scatter is random, and it is seeded.

import { SECTOR, STAR, WORLDS, STATIONS, ANOMALIES } from './config.js';
import { createRng, range } from './random.js';

export function buildSector(seed) {
  const rng = createRng(seed);
  const starfield = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = layer === 0 ? 260 : layer === 1 ? 160 : 90;
    for (let i = 0; i < count; i++) {
      starfield.push({
        x: range(rng, 0, SECTOR.width),
        y: range(rng, 0, SECTOR.height),
        r: range(rng, 0.6, layer === 0 ? 1.1 : layer === 1 ? 1.7 : 2.4),
        layer,
        twinkle: range(rng, 0, Math.PI * 2),
      });
    }
  }
  const nebulae = [];
  const nebulaColors = ['#3b2a6e', '#6e2a4a', '#1d4a6e', '#4a2a6e', '#2a5a4a'];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: range(rng, 150, SECTOR.width - 150),
      y: range(rng, 150, SECTOR.height - 150),
      r: range(rng, 220, 520),
      color: nebulaColors[i % nebulaColors.length],
      alpha: range(rng, 0.10, 0.20),
    });
  }
  // The asteroid belt: a band of rocks around The Shallows, the sector's mining ground.
  const asteroids = [];
  const beltCx = 3200;
  const beltCy = 1500;
  for (let i = 0; i < 46; i++) {
    const angle = range(rng, 0, Math.PI * 2);
    const dist = range(rng, 120, 430);
    asteroids.push({
      x: beltCx + Math.cos(angle) * dist * 1.25,
      y: beltCy + Math.sin(angle) * dist,
      r: range(rng, 7, 22),
      rot: range(rng, 0, Math.PI * 2),
      spin: range(rng, -0.3, 0.3),
    });
  }
  return {
    width: SECTOR.width,
    height: SECTOR.height,
    star: { ...STAR },
    worlds: WORLDS.map((w) => ({ ...w, charted: false, scanned: false })),
    stations: STATIONS.map((s) => ({ ...s })),
    anomalies: ANOMALIES.map((a) => ({ ...a, charted: false })),
    asteroids,
    starfield,
    nebulae,
  };
}

// Nearest uncharted body (world or anomaly) to a point, for the autopilot bot.
export function nearestUncharted(sector, x, y) {
  let best = null;
  let bestDist = Infinity;
  const consider = (body, kind) => {
    const d = Math.hypot(body.x - x, body.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = { body, kind, dist: d };
    }
  };
  for (const w of sector.worlds) if (!w.charted) consider(w, 'world');
  for (const a of sector.anomalies) if (!a.charted) consider(a, 'anomaly');
  return best;
}

export function nearestStation(sector, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const s of sector.stations) {
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = { station: s, dist: d };
    }
  }
  return best;
}

export function chartedCount(sector) {
  return sector.worlds.filter((w) => w.charted).length;
}

// Discoveries found: every charted body (world or anomaly) is one discovery.
// (The log can also hold non-discovery lines, so this counts bodies, not log rows.)
export function discoveryCount(sector) {
  return sector.worlds.filter((w) => w.charted).length
    + sector.anomalies.filter((a) => a.charted).length;
}

export function allCharted(sector) {
  return sector.worlds.every((w) => w.charted);
}
