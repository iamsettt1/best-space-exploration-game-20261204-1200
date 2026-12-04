// shots.js — the deterministic ?shot= modes. Each one sets up a complete, legible
// frame of the game's own state (no screenshot editing, ever): the title/overview,
// a mid-flight scan near ringed Vess, a discovery moment at the Singing Monolith,
// and the finished-survey results screen.

import { addLogEntry, addResources, computeScore } from './resources.js';
import { startScanFx } from './scan.js';

function chartWorld(sector, id) {
  const w = sector.worlds.find((x) => x.id === id);
  if (w) w.charted = true;
  return w;
}

function chartAnomaly(sector, id) {
  const a = sector.anomalies.find((x) => x.id === id);
  if (a) a.charted = true;
  return a;
}

export function applyShot(game, shot) {
  const { sector, ship } = game;
  game.frozen = true; // shot frames hold still: no physics, no autopilot, no clock
  game.banner = null;

  if (shot === 'start') {
    // Title screen over a full sector overview: every world labelled, HUD visible.
    game.phase = 'title';
    game.titleTimer = 9999;
    game.camera.x = 1800;
    game.camera.y = 1300;
    game.camera.zoom = 0.27;
    ship.x = 770;
    ship.y = 1250;
    ship.angle = -Math.PI / 2;
    ship.vx = 0;
    ship.vy = 0;
    return;
  }

  if (shot === 'play') {
    // Mid-flight: thrusting through Vess's rings with the scan ring out, two
    // discoveries already logged, two worlds charted.
    game.phase = 'play';
    game.missionTime = 134; // T+02:14
    const threnody = chartWorld(sector, 'threnody');
    const halcyon = chartWorld(sector, 'halcyon');
    addResources(game.resources, { he3: 20, ferrum: 10, xenodata: 14 });
    addLogEntry(game.log, 74, 'Threnody — Frozen Relic Vault: a cryo-vault hums beneath the ice');
    addLogEntry(game.log, 128, 'Halcyon — Abyssal Biosignature: something vast moves under the seas');
    const vess = sector.worlds.find((w) => w.id === 'vess');
    ship.x = vess.x + 150;
    ship.y = vess.y + 60;
    ship.vx = -40;
    ship.vy = -25;
    ship.angle = Math.atan2(vess.y - ship.y, vess.x - ship.x);
    ship.thrusting = true;
    ship.fuel = 71;
    ship.hull = 96;
    game.camera.x = ship.x;
    game.camera.y = ship.y;
    game.camera.zoom = 1;
    startScanFx(game.scanFx, vess.x, vess.y);
    game.scanFx.radius = 150;
    game.scanTarget = { body: vess, kind: 'world', dist: 160 };
    game.score = computeScore(2, 2, game.resources, game.stormAfter - game.missionTime, false);
    return;
  }

  if (shot === 'scan') {
    // The discovery moment: the Singing Monolith answers the scan — banner, fresh
    // log entry, scan ring still expanding.
    game.phase = 'play';
    game.missionTime = 203; // T+03:23
    chartWorld(sector, 'threnody');
    chartWorld(sector, 'halcyon');
    chartWorld(sector, 'embermere');
    const monolith = chartAnomaly(sector, 'monolith');
    addResources(game.resources, { he3: 26, ferrum: 24, xenodata: 49 });
    addLogEntry(game.log, 74, 'Threnody — Frozen Relic Vault: a cryo-vault hums beneath the ice');
    addLogEntry(game.log, 128, 'Halcyon — Abyssal Biosignature: something vast moves under the seas');
    addLogEntry(game.log, 187, 'Embermere — Magma Forge Cache: a forge-city sleeps in the lava');
    addLogEntry(game.log, 203, 'Singing Monolith — a harmonic signal repeats your ship’s name');
    ship.x = monolith.x - 190;
    ship.y = monolith.y + 90;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = Math.atan2(monolith.y - ship.y, monolith.x - ship.x);
    ship.thrusting = false;
    ship.fuel = 58;
    ship.hull = 92;
    game.camera.x = ship.x + 60;
    game.camera.y = ship.y - 20;
    game.camera.zoom = 1;
    startScanFx(game.scanFx, monolith.x, monolith.y);
    game.scanFx.radius = 120;
    game.banner = {
      title: 'Singing Monolith',
      subtitle: 'a harmonic signal repeats your ship’s name, in your own voice  ·  +25 Xenodata',
      alpha: 1,
      age: 0,
    };
    game.score = computeScore(3, 4, game.resources, game.stormAfter - game.missionTime, false);
    return;
  }

  if (shot === 'end') {
    // Results: survey complete, full log, score and rank title.
    game.phase = 'results';
    game.result = 'win';
    game.missionTime = 342; // T+05:42
    for (const w of sector.worlds) w.charted = true;
    for (const a of sector.anomalies) a.charted = true;
    addResources(game.resources, { he3: 61, ferrum: 62, xenodata: 99 });
    addLogEntry(game.log, 74, 'Threnody — Frozen Relic Vault: a cryo-vault hums beneath the ice');
    addLogEntry(game.log, 128, 'Halcyon — Abyssal Biosignature: something vast moves under the seas');
    addLogEntry(game.log, 187, 'Embermere — Magma Forge Cache: a forge-city sleeps in the lava');
    addLogEntry(game.log, 203, 'Singing Monolith — a harmonic signal repeats your ship’s name');
    addLogEntry(game.log, 261, 'Derelict Ark — a generation ship, empty, its gardens still growing');
    addLogEntry(game.log, 318, 'Meridian — Buried Archive Dome: star charts of a vanished fleet');
    ship.x = 770;
    ship.y = 1250;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.fuel = 44;
    ship.hull = 88;
    game.camera.x = 1800;
    game.camera.y = 1300;
    game.camera.zoom = 0.27;
    game.score = computeScore(8, 11, game.resources, game.stormAfter - game.missionTime, true);
    return;
  }
}
