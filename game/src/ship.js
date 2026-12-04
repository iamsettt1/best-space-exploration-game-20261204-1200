// ship.js — the survey skiff Kestrel: rotation, thrust, braking, inertia and drift,
// Ember Prime's gravity well (a slingshot if you ride it right), collisions with
// worlds, asteroids and the star, fuel burn and hull damage.

import { SECTOR, SHIP_TUNING, MISSION } from './config.js';

export function createShip() {
  return {
    x: 770,
    y: 1250,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose up, away from home
    fuel: SHIP_TUNING.fuelMax,
    hull: SHIP_TUNING.hullMax,
    thrusting: false,
    braking: false,
    damageCooldown: 0,
    docked: null, // station id while docked
    scooping: false,
    mining: false,
  };
}

function clampSpeed(ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_TUNING.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP_TUNING.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP_TUNING.maxSpeed;
  }
}

// Step the ship one frame. `controls` is {left, right, thrust, brake}.
// Returns a list of event strings for the frame ('asteroid-hit', 'world-bump', ...).
export function stepShip(ship, sector, controls, dt) {
  const events = [];
  ship.thrusting = false;
  ship.braking = false;
  ship.scooping = false;
  ship.mining = false;

  if (controls.left) ship.angle -= SHIP_TUNING.turnRate * dt;
  if (controls.right) ship.angle += SHIP_TUNING.turnRate * dt;

  // Ember Prime's gravity well bends the path — fly close and it slingshots you.
  const dxStar = sector.star.x - ship.x;
  const dyStar = sector.star.y - ship.y;
  const distStar = Math.hypot(dxStar, dyStar);
  if (distStar < sector.star.gravityRange && distStar > sector.star.radius) {
    const pull = sector.star.gravityStrength * (1 - distStar / sector.star.gravityRange);
    ship.vx += (dxStar / distStar) * pull * dt;
    ship.vy += (dyStar / distStar) * pull * dt;
  }

  if (controls.thrust && ship.fuel > 0) {
    ship.thrusting = true;
    ship.vx += Math.cos(ship.angle) * SHIP_TUNING.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP_TUNING.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP_TUNING.thrustBurn * dt);
  }
  if (controls.brake) {
    ship.braking = true;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const decel = Math.min(speed, SHIP_TUNING.brakeAccel * dt);
      ship.vx -= (ship.vx / speed) * decel;
      ship.vy -= (ship.vy / speed) * decel;
    }
  }
  // Gentle drag keeps drift controllable without killing the feeling of inertia.
  ship.vx *= 1 - SHIP_TUNING.drag * dt;
  ship.vy *= 1 - SHIP_TUNING.drag * dt;
  clampSpeed(ship);

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The sector has soft walls: bounce back in, slightly bruised.
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > SECTOR.width - 20) { ship.x = SECTOR.width - 20; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > SECTOR.height - 20) { ship.y = SECTOR.height - 20; ship.vy = -Math.abs(ship.vy) * 0.5; }

  ship.damageCooldown = Math.max(0, ship.damageCooldown - dt);

  // Collisions: worlds and the star bump the hull; asteroids hit harder.
  for (const w of sector.worlds) {
    const d = Math.hypot(w.x - ship.x, w.y - ship.y);
    if (d < w.radius + SHIP_TUNING.radius) {
      const nx = (ship.x - w.x) / (d || 1);
      const ny = (ship.y - w.y) / (d || 1);
      ship.x = w.x + nx * (w.radius + SHIP_TUNING.radius + 1);
      ship.y = w.y + ny * (w.radius + SHIP_TUNING.radius + 1);
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.6 * into * nx;
        ship.vy -= 1.6 * into * ny;
      }
      if (ship.damageCooldown <= 0) {
        ship.hull = Math.max(0, ship.hull - MISSION.worldBumpDamage);
        ship.damageCooldown = 1;
        events.push('world-bump');
      }
    }
  }
  if (distStar < sector.star.radius + SHIP_TUNING.radius) {
    const nx = (ship.x - sector.star.x) / (distStar || 1);
    const ny = (ship.y - sector.star.y) / (distStar || 1);
    ship.x = sector.star.x + nx * (sector.star.radius + SHIP_TUNING.radius + 1);
    ship.y = sector.star.y + ny * (sector.star.radius + SHIP_TUNING.radius + 1);
    if (ship.damageCooldown <= 0) {
      ship.hull = Math.max(0, ship.hull - MISSION.worldBumpDamage * 3);
      ship.damageCooldown = 1;
      events.push('star-burn');
    }
  }
  for (const a of sector.asteroids) {
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < a.r + SHIP_TUNING.radius) {
      const nx = (ship.x - a.x) / (d || 1);
      const ny = (ship.y - a.y) / (d || 1);
      ship.x = a.x + nx * (a.r + SHIP_TUNING.radius + 1);
      ship.y = a.y + ny * (a.r + SHIP_TUNING.radius + 1);
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.8 * into * nx;
        ship.vy -= 1.8 * into * ny;
      }
      if (ship.damageCooldown <= 0) {
        ship.hull = Math.max(0, ship.hull - MISSION.asteroidDamage);
        ship.damageCooldown = 1;
        events.push('asteroid-hit');
      }
    }
  }

  // Docking: slow drift near a station refuels. Scooping: fly Vess's ring for fuel + He3.
  ship.docked = null;
  for (const s of sector.stations) {
    const d = Math.hypot(s.x - ship.x, s.y - ship.y);
    if (d < MISSION.dockRange) {
      ship.docked = s.id;
      ship.fuel = Math.min(SHIP_TUNING.fuelMax, ship.fuel + MISSION.stationRefuelRate * dt);
    }
  }
  const vess = sector.worlds.find((w) => w.id === 'vess');
  if (vess) {
    const d = Math.hypot(vess.x - ship.x, vess.y - ship.y);
    if (d > vess.radius + 20 && d < MISSION.scoopRange) {
      ship.scooping = true;
      ship.fuel = Math.min(SHIP_TUNING.fuelMax, ship.fuel + MISSION.scoopFuelRate * dt);
    }
  }
  // Mining: drift slowly through the belt and ferrum trickles in.
  const speed = Math.hypot(ship.vx, ship.vy);
  const beltDx = ship.x - 3200;
  const beltDy = ship.y - 1500;
  if (Math.hypot(beltDx / 1.25, beltDy) < 430 && speed < MISSION.beltMineMaxSpeed) {
    ship.mining = true;
  }
  return events;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
