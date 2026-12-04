// input.js — keyboard + mouse, and the autopilot bot. The bot pilots the Kestrel
// when nobody has touched the controls for ~4 s: it steers toward the nearest
// uncharted world, scans on arrival, refuels at a station when fuel runs low, and
// heads home once all eight worlds are charted — so a full mission always completes.

import { MISSION, SHIP_TUNING } from './config.js';
import { nearestUncharted, nearestStation, allCharted } from './sector.js';
import { layoutButtons } from './hud.js';

export function createInput() {
  return {
    keys: new Set(),
    lastInputAt: 0, // seconds of game time of the last human input
    mouseX: 0,
    mouseY: 0,
  };
}

export function attachInput(canvas, input, callbacks) {
  const markInput = () => {
    input.lastInputAt = callbacks.now();
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    input.keys.add(e.code);
    markInput();
    if (e.code === 'Space' || e.code === 'KeyE') callbacks.onScan();
    if (e.code === 'KeyR') callbacks.onRestart();
    if (e.code === 'Enter') callbacks.onConfirm();
    if (e.code === 'KeyM') callbacks.onMute();
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  canvas.addEventListener('mousedown', (e) => {
    markInput();
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    input.mouseX = x;
    input.mouseY = y;
    const buttons = layoutButtons(callbacks.game(), canvas.width, canvas.height);
    for (const b of buttons) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        callbacks.onButton(b.id);
        return;
      }
    }
    // Clicking near a world while flying sets it as the bot's next target is not
    // needed — a click anywhere else just counts as input.
  });
  window.addEventListener('blur', () => input.keys.clear());
}

export function readControls(input) {
  const k = input.keys;
  return {
    left: k.has('ArrowLeft') || k.has('KeyA'),
    right: k.has('ArrowRight') || k.has('KeyD'),
    thrust: k.has('ArrowUp') || k.has('KeyW'),
    brake: k.has('ArrowDown') || k.has('KeyS'),
  };
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// The autopilot: a PD-style velocity controller. Returns {left, right, thrust, brake, scan}.
export function botControls(game) {
  const { ship, sector } = game;
  const out = { left: false, right: false, thrust: false, brake: false, scan: false };
  const speed = Math.hypot(ship.vx, ship.vy);

  // Choose the destination: home when the survey is done, a station when fuel is
  // low, otherwise the nearest uncharted body.
  let target;
  let targetKind = 'world';
  if (allCharted(sector)) {
    const home = sector.stations.find((s) => s.home);
    target = { x: home.x, y: home.y };
    targetKind = 'home';
  } else if (ship.fuel < 38) {
    const near = nearestStation(sector, ship.x, ship.y);
    target = { x: near.station.x, y: near.station.y };
    targetKind = 'station';
  } else {
    const near = nearestUncharted(sector, ship.x, ship.y);
    if (!near) return out;
    target = { x: near.body.x, y: near.body.y };
    targetKind = near.kind;
  }

  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);

  // Scan when close, slow and in range of an uncharted body.
  if ((targetKind === 'world' || targetKind === 'anomaly') && dist < MISSION.scanRange - 20 && speed < 140) {
    out.scan = true;
    out.brake = speed > 40;
    return out;
  }

  // Docking approach: crawl the last stretch so the dock catches us.
  const desiredSpeed = targetKind === 'home' || targetKind === 'station'
    ? Math.min(300, Math.max(40, dist * 0.45))
    : Math.min(300, Math.max(90, dist * 0.5));
  const desiredVx = (dx / (dist || 1)) * desiredSpeed;
  const desiredVy = (dy / (dist || 1)) * desiredSpeed;

  // Steer the nose toward the desired velocity.
  const wantAngle = Math.atan2(desiredVy, desiredVx);
  const diff = angleDiff(wantAngle, ship.angle);
  if (diff > 0.12) out.right = true;
  else if (diff < -0.12) out.left = true;

  const velError = Math.hypot(desiredVx - ship.vx, desiredVy - ship.vy);
  if (Math.abs(diff) < 0.7 && velError > 25) out.thrust = true;
  if (speed > desiredSpeed + 60) out.brake = true;
  return out;
}
