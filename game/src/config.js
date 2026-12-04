// config.js — sector definition, world roster and tuning for Starlight Cartographer.
// Every number here is a design decision: fuel, time and distances are tuned so a good
// run charts all eight worlds and returns home in about four to six minutes.

export const SECTOR = { width: 3600, height: 2600 };

export const SHIP_TUNING = {
  thrustAccel: 260, // px/s^2 while the main engine burns
  turnRate: 3.4, // rad/s
  brakeAccel: 300, // px/s^2 while braking
  maxSpeed: 320, // px/s
  drag: 0.12, // gentle space drag so drift stays controllable
  fuelMax: 100,
  thrustBurn: 1.2, // fuel per second at full thrust
  hullMax: 100,
  radius: 14,
};

export const MISSION = {
  stormAfterSeconds: 480, // solar storm arrives at T+08:00
  scanRange: 240, // px from a body's centre
  scanCost: 2, // fuel per scan
  dockRange: 80, // px from a station centre to dock and refuel
  stationRefuelRate: 30, // fuel per second while docked
  scoopRange: 220, // px from Vess centre to scoop helium-3
  scoopFuelRate: 12, // fuel per second while scooping
  scoopHe3Rate: 3, // helium-3 per second while scooping
  beltMineRate: 2, // ferrum per second while drifting slowly through the belt
  beltMineMaxSpeed: 80,
  asteroidDamage: 4,
  worldBumpDamage: 2,
  starHeatRange: 170, // px from Ember Prime where the hull starts to cook
};

export const STAR = {
  name: 'Ember Prime',
  x: 1800,
  y: 1300,
  radius: 95,
  gravityRange: 520, // px; inside this the star bends the ship's path
  gravityStrength: 90, // px/s^2 at the surface, falling off with distance
};

// The eight chartable worlds of the Vermilion Reach. Each hides one discovery that a
// scan reveals, plus a small resource cache. Positions are fixed so screenshots are
// reproducible from the same seed.
export const WORLDS = [
  {
    id: 'threnody', name: 'Threnody', kind: 'ice world',
    x: 520, y: 480, radius: 46,
    color: '#bfe6f2', dark: '#6fa8c4', accent: '#eaf9ff',
    discovery: 'Frozen Relic Vault',
    discoveryText: 'a cryo-vault hums beneath the ice, older than the Guild',
    he3: 12, ferrum: 6, xenodata: 4,
  },
  {
    id: 'halcyon', name: 'Halcyon', kind: 'ocean world',
    x: 1500, y: 700, radius: 58,
    color: '#3fa7d6', dark: '#1d5f8a', accent: '#8fd8f2',
    discovery: 'Abyssal Biosignature',
    discoveryText: 'something vast and slow moves under the Halcyon seas',
    he3: 8, ferrum: 4, xenodata: 10,
  },
  {
    id: 'embermere', name: 'Embermere', kind: 'lava world',
    x: 2900, y: 560, radius: 52,
    color: '#e2542a', dark: '#7a1f08', accent: '#ffb347',
    discovery: 'Magma Forge Cache',
    discoveryText: 'a forge-city sleeps in the lava flows, its doors still warm',
    he3: 6, ferrum: 14, xenodata: 4,
  },
  {
    id: 'vess', name: 'Vess', kind: 'ringed gas giant',
    x: 950, y: 1750, radius: 78,
    color: '#d9a05b', dark: '#8a5a24', accent: '#f2d5a0',
    discovery: 'Ring Helium-3 Fields',
    discoveryText: 'the rings are rich in helium-3 — scoopable fuel, free for the taking',
    he3: 20, ferrum: 2, xenodata: 6,
  },
  {
    id: 'caldera9', name: 'Caldera-9', kind: 'volcanic moon',
    x: 2550, y: 1900, radius: 34,
    color: '#8a7f74', dark: '#4a4038', accent: '#ff7a3c',
    discovery: 'Obsidian Signal Array',
    discoveryText: 'a black-glass array repeats a prime-number countdown',
    he3: 4, ferrum: 10, xenodata: 12,
  },
  {
    id: 'shallows', name: 'The Shallows', kind: 'asteroid cluster',
    x: 3200, y: 1500, radius: 60,
    color: '#9a938a', dark: '#5c564e', accent: '#d8d2c8',
    discovery: 'Shattered Freighter Wreck',
    discoveryText: 'a freighter torn open, its manifest naming worlds not on any chart',
    he3: 5, ferrum: 16, xenodata: 6,
  },
  {
    id: 'meridian', name: 'Meridian', kind: 'desert world',
    x: 2100, y: 2150, radius: 50,
    color: '#d9b06a', dark: '#96702f', accent: '#f5e0a8',
    discovery: 'Buried Archive Dome',
    discoveryText: 'a dome under the dunes holds star charts of a vanished fleet',
    he3: 7, ferrum: 9, xenodata: 10,
  },
  {
    id: 'kestrels-rest', name: "Kestrel's Rest", kind: 'home world',
    x: 700, y: 1250, radius: 44,
    color: '#7fb069', dark: '#3f6b34', accent: '#c8e6a8',
    discovery: 'Guild Beacon Archive',
    discoveryText: 'the Guild beacon sings the first chart ever drawn of this Reach',
    he3: 6, ferrum: 6, xenodata: 8,
  },
];

// Stations: refuel by docking (slow drift inside dockRange). Kestrel's Rest is home;
// returning there with all eight worlds charted wins the mission.
export const STATIONS = [
  { id: 'home', name: "Kestrel's Rest", x: 700, y: 1250, home: true },
  { id: 'orro', name: 'Waypoint Orro', x: 1900, y: 1000, home: false },
  { id: 'tarn', name: 'Beacon Tarn', x: 3050, y: 2100, home: false },
];

// Anomalies: far off-route, each a big Xenodata discovery. Scanning one is the
// highest-value single action in the game.
export const ANOMALIES = [
  {
    id: 'monolith', name: 'Singing Monolith', x: 3000, y: 1100,
    discovery: 'Singing Monolith',
    discoveryText: "a harmonic signal repeats your ship's name, in your own voice",
    he3: 0, ferrum: 0, xenodata: 25,
  },
  {
    id: 'ark', name: 'Derelict Ark', x: 1200, y: 2300,
    discovery: 'Derelict Ark',
    discoveryText: 'a generation ship, empty, its gardens still growing in the dark',
    he3: 4, ferrum: 8, xenodata: 22,
  },
  {
    id: 'probe', name: 'Old Earth Probe', x: 2600, y: 300,
    discovery: 'Old Earth Probe',
    discoveryText: 'a probe from Old Earth, still transmitting a greeting nobody answered',
    he3: 2, ferrum: 2, xenodata: 20,
  },
];

export const SCORE = {
  perCharted: 100,
  perDiscovery: 150,
  timeBonusPerSecond: 2, // remaining seconds when the survey completes
};

export function rankTitle(score) {
  if (score >= 2500) return 'Master Cartographer';
  if (score >= 1800) return 'Senior Cartographer';
  if (score >= 1200) return 'Journeyman Cartographer';
  return 'Novice Cartographer';
}

export function formatMissionTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
