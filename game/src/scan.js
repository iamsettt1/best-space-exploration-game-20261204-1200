// scan.js — scanning and discovery: a deliberate action (Space/E or the Scan button)
// that costs a little fuel, reveals what a body hides, and marks it CHARTED.
// The scan ring is the game's answer; the discovery banner and log entry are its landing.

import { MISSION } from './config.js';

// Find the nearest scannable body within range of the ship, if any.
export function scanTarget(sector, ship) {
  let best = null;
  let bestDist = Infinity;
  const consider = (body, kind) => {
    if (body.charted) return;
    const d = Math.hypot(body.x - ship.x, body.y - ship.y);
    if (d < MISSION.scanRange && d < bestDist) {
      bestDist = d;
      best = { body, kind, dist: d };
    }
  };
  for (const w of sector.worlds) consider(w, 'world');
  for (const a of sector.anomalies) consider(a, 'anomaly');
  return best;
}

// Perform a scan. Returns null when nothing is in range or fuel is too low;
// otherwise marks the body charted and returns the discovery it revealed.
export function performScan(sector, ship, missionTime) {
  const target = scanTarget(sector, ship);
  if (!target) return null;
  if (ship.fuel < MISSION.scanCost) return { error: 'not-enough-fuel' };
  ship.fuel = Math.max(0, ship.fuel - MISSION.scanCost);
  const body = target.body;
  body.charted = true;
  if (body.scanned !== undefined) body.scanned = true;
  return {
    body,
    kind: target.kind,
    discovery: body.discovery,
    text: body.discoveryText,
    he3: body.he3 || 0,
    ferrum: body.ferrum || 0,
    xenodata: body.xenodata || 0,
    time: missionTime,
  };
}

export function createScanFx() {
  return { active: false, x: 0, y: 0, radius: 0, maxRadius: 260, alpha: 1 };
}

export function startScanFx(fx, x, y) {
  fx.active = true;
  fx.x = x;
  fx.y = y;
  fx.radius = 10;
  fx.alpha = 1;
}

export function stepScanFx(fx, dt) {
  if (!fx.active) return;
  fx.radius += 320 * dt;
  fx.alpha = Math.max(0, 1 - fx.radius / fx.maxRadius);
  if (fx.radius >= fx.maxRadius) fx.active = false;
}
