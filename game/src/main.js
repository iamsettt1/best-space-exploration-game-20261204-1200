// main.js — Starlight Cartographer: game loop, mission state machine, and the
// window.__game handle the harness reads. The game starts on its own (title for
// ~2.5 s, then flight), the autopilot flies when the player is idle, and every
// mission ends on a results screen with a restart.

import { MISSION, SHIP_TUNING } from './config.js';
import { buildSector, chartedCount, discoveryCount, allCharted } from './sector.js';
import { createShip, stepShip } from './ship.js';
import { scanTarget, performScan, createScanFx, startScanFx, stepScanFx } from './scan.js';
import { createResources, addResources, computeScore, createLog, addLogEntry } from './resources.js';
import { createCamera, drawWorld } from './render.js';
import { drawHud, layoutButtons } from './hud.js';
import { createInput, attachInput, readControls, botControls } from './input.js';
import { createAudio, ensureAudio, playScanPing, playDiscoveryChime, playThud, setEngineHum, toggleMute } from './audio.js';
import { applyShot } from './shots.js';

const VIEW_W = 1280;
const VIEW_H = 720;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shot = params.get('shot') || '';
const timescale = Math.max(0.25, Math.min(20, Number(params.get('timescale') || 1) || 1));

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

function newGame() {
  const sector = buildSector(seed);
  return {
    phase: 'title', // title -> play -> results
    titleTimer: 2.5,
    missionTime: 0,
    stormAfter: MISSION.stormAfterSeconds,
    time: 0,
    sector,
    ship: createShip(),
    resources: createResources(),
    log: createLog(),
    score: 0,
    particles: [],
    scanFx: createScanFx(),
    camera: createCamera(),
    banner: null,
    result: null,
    failReason: null,
    audio: createAudio(),
    input: createInput(),
    scanTarget: null,
    frozen: false, // shot modes hold the frame still
    timescale,
  };
}

let game = newGame();
game.camera.x = game.ship.x;
game.camera.y = game.ship.y;

function launch() {
  if (game.phase !== 'title') return;
  game.phase = 'play';
  game.input.lastInputAt = game.time;
  addLogEntry(game.log, 0, 'Kestrel away from home — the Reach is uncharted. Good hunting.');
}

function doScan() {
  if (game.phase !== 'play') return;
  const result = performScan(game.sector, game.ship, game.missionTime);
  if (!result || result.error) return;
  ensureAudio(game.audio);
  addResources(game.resources, result);
  addLogEntry(game.log, result.time, `${result.discovery} — ${result.text}`);
  game.banner = {
    title: result.discovery,
    subtitle: `${result.text}  ·  +${result.he3} He-3  +${result.ferrum} Ferrum  +${result.xenodata} Xenodata`,
    alpha: 1,
    age: 0,
  };
  startScanFx(game.scanFx, result.body.x, result.body.y);
  playScanPing(game.audio);
  playDiscoveryChime(game.audio);
  game.score = computeScore(
    chartedCount(game.sector), discoveryCount(game.sector), game.resources,
    game.stormAfter - game.missionTime, false,
  );
}

function endMission(result, failReason) {
  if (game.phase !== 'play') return;
  game.phase = 'results';
  game.result = result;
  game.failReason = failReason || null;
  setEngineHum(game.audio, false);
  game.score = computeScore(
    chartedCount(game.sector), discoveryCount(game.sector), game.resources,
    game.stormAfter - game.missionTime, result === 'win',
  );
}

function restart() {
  const keepInput = game.input;
  const keepAudio = game.audio;
  game = newGame();
  game.input = keepInput;
  game.audio = keepAudio;
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
  game.input.lastInputAt = 0;
  if (shot) applyShot(game, shot);
}

attachInput(canvas, game.input, {
  now: () => game.time,
  game: () => game,
  onScan: () => { ensureAudio(game.audio); doScan(); },
  onRestart: () => restart(),
  onConfirm: () => { ensureAudio(game.audio); launch(); },
  onMute: () => { ensureAudio(game.audio); toggleMute(game.audio); },
  onButton: (id) => {
    ensureAudio(game.audio);
    if (id === 'launch') launch();
    if (id === 'scan') doScan();
    if (id === 'restart') restart();
    if (id === 'mute') toggleMute(game.audio);
  },
});

if (shot) applyShot(game, shot);

function spawnThrustParticles(dt) {
  const ship = game.ship;
  if (!ship.thrusting) return;
  for (let i = 0; i < 3; i++) {
    const back = ship.angle + Math.PI;
    const spread = (Math.random() - 0.5) * 0.5;
    game.particles.push({
      x: ship.x + Math.cos(back) * 14,
      y: ship.y + Math.sin(back) * 14,
      vx: Math.cos(back + spread) * 90 + ship.vx * 0.3,
      vy: Math.sin(back + spread) * 90 + ship.vy * 0.3,
      life: 0.5,
      maxLife: 0.5,
      size: 2.5 + Math.random() * 2,
      color: '255,170,60',
    });
  }
}

function stepParticles(dt) {
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

function update(dt) {
  game.time += dt;
  const ship = game.ship;

  if (game.phase === 'title') {
    game.titleTimer -= dt;
    if (game.titleTimer <= 0) launch();
  }

  if (game.phase === 'play') {
    game.missionTime += dt;

    // Human controls, or the autopilot when the player has been idle ~4 s.
    const idleFor = game.time - game.input.lastInputAt;
    const human = readControls(game.input);
    const humanActive = human.left || human.right || human.thrust || human.brake;
    let controls = human;
    let botScan = false;
    if (!humanActive && idleFor > 4) {
      const bot = botControls(game);
      controls = bot;
      botScan = bot.scan;
    }
    const events = stepShip(ship, game.sector, controls, dt);
    for (const e of events) {
      if (e === 'asteroid-hit' || e === 'world-bump' || e === 'star-burn') playThud(game.audio);
    }
    spawnThrustParticles(dt);
    setEngineHum(game.audio, ship.thrusting);

    // Scooping Vess's rings and mining the belt trickle resources in.
    if (ship.scooping) {
      game.resources.he3 += MISSION.scoopHe3Rate * dt;
    }
    if (ship.mining) {
      game.resources.ferrum += MISSION.beltMineRate * dt;
    }

    if (botScan) doScan();
    game.scanTarget = scanTarget(game.sector, ship);

    // Mission end conditions.
    if (allCharted(game.sector) && ship.docked === 'home') {
      endMission('win');
    } else if (ship.fuel <= 0) {
      endMission('fail', 'Out of fuel — the Kestrel drifts dark in the Reach.');
    } else if (ship.hull <= 0) {
      endMission('fail', 'Hull breached — the rescue beacon is lit. The survey ends here.');
    } else if (game.missionTime >= game.stormAfter) {
      endMission('fail', 'The solar storm arrived before the survey was done.');
    }
    game.score = computeScore(
      chartedCount(game.sector), discoveryCount(game.sector), game.resources,
      game.stormAfter - game.missionTime, false,
    );
  }

  stepScanFx(game.scanFx, dt);
  stepParticles(dt);

  // Camera: overview zoom on title/results, chase the ship in flight.
  if (game.phase === 'play' && !game.frozen) {
    const targetZoom = 1;
    game.camera.zoom += (targetZoom - game.camera.zoom) * Math.min(1, dt * 2);
    game.camera.x += (ship.x - game.camera.x) * Math.min(1, dt * 3);
    game.camera.y += (ship.y - game.camera.y) * Math.min(1, dt * 3);
  } else if ((game.phase === 'title' || game.phase === 'results') && !game.frozen) {
    game.camera.zoom += (0.27 - game.camera.zoom) * Math.min(1, dt * 2);
    game.camera.x += (1800 - game.camera.x) * Math.min(1, dt * 2);
    game.camera.y += (1300 - game.camera.y) * Math.min(1, dt * 2);
  }

  if (game.banner) {
    game.banner.age += dt;
    game.banner.alpha = game.banner.age < 2.5 ? 1 : Math.max(0, 1 - (game.banner.age - 2.5) / 1.2);
    if (game.banner.alpha <= 0) game.banner = null;
  }

  // The harness handle: everything a play-test needs to read.
  window.__game = {
    phase: game.phase,
    result: game.result,
    fuel: Math.round(ship.fuel * 10) / 10,
    hull: Math.round(ship.hull * 10) / 10,
    timeLeft: Math.round((game.stormAfter - game.missionTime) * 10) / 10,
    missionTime: Math.round(game.missionTime * 10) / 10,
    charted: chartedCount(game.sector),
    chartedTotal: game.sector.worlds.length,
    discoveries: discoveryCount(game.sector),
    resources: {
      he3: Math.floor(game.resources.he3),
      ferrum: Math.floor(game.resources.ferrum),
      xenodata: Math.floor(game.resources.xenodata),
    },
    score: game.score,
  };
}

function render() {
  drawWorld(ctx, game, VIEW_W, VIEW_H);
  drawHud(ctx, game, VIEW_W, VIEW_H);
}

let last = performance.now();
function frame(now) {
  const rawDt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const dt = game.frozen ? Math.min(rawDt, 0.05) : rawDt * game.timescale;
  if (game.frozen) {
    // Shot frames hold still but still animate the scan ring, banner and twinkle.
    game.time += rawDt;
    stepScanFx(game.scanFx, rawDt);
    // Loop the scan ring so it is always mid-expansion when the shot is taken.
    if (!game.scanFx.active && (shot === 'play' || shot === 'scan')) {
      startScanFx(game.scanFx, game.scanFx.x, game.scanFx.y);
    }
    if (game.banner) {
      game.banner.age += rawDt;
      game.banner.alpha = game.banner.age < 2.5 ? 1 : Math.max(0, 1 - (game.banner.age - 2.5) / 1.2);
      if (game.banner.alpha <= 0) game.banner = null;
    }
    window.__game = {
      phase: game.phase,
      result: game.result,
      fuel: Math.round(game.ship.fuel * 10) / 10,
      hull: Math.round(game.ship.hull * 10) / 10,
      timeLeft: Math.round((game.stormAfter - game.missionTime) * 10) / 10,
      missionTime: Math.round(game.missionTime * 10) / 10,
      charted: chartedCount(game.sector),
      chartedTotal: game.sector.worlds.length,
      discoveries: discoveryCount(game.sector),
      resources: {
        he3: Math.floor(game.resources.he3),
        ferrum: Math.floor(game.resources.ferrum),
        xenodata: Math.floor(game.resources.xenodata),
      },
      score: game.score,
    };
  } else {
    update(dt);
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
