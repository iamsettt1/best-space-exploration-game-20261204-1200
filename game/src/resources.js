// resources.js — the three resource figures and the score. Helium-3 comes from
// scooping Vess's rings and from caches; Ferrum from the belt and caches; Xenodata
// from anomalies and discoveries. The score is charting + discoveries + resources,
// with a time bonus for bringing the survey home early.

import { SCORE } from './config.js';

export function createResources() {
  return { he3: 0, ferrum: 0, xenodata: 0 };
}

export function addResources(resources, gain) {
  resources.he3 += gain.he3 || 0;
  resources.ferrum += gain.ferrum || 0;
  resources.xenodata += gain.xenodata || 0;
}

export function resourceTotal(resources) {
  return resources.he3 + resources.ferrum + resources.xenodata;
}

export function computeScore(charted, discoveries, resources, timeLeft, won) {
  let score = charted * SCORE.perCharted + discoveries * SCORE.perDiscovery + resourceTotal(resources);
  if (won) score += Math.floor(Math.max(0, timeLeft)) * SCORE.timeBonusPerSecond;
  return Math.floor(score); // a score is always a whole number on screen
}

export function createLog() {
  return [];
}

// A log entry: mission timestamp + what was found. The panel keeps the last 6.
export function addLogEntry(log, missionTime, text) {
  log.push({ time: missionTime, text });
  if (log.length > 6) log.shift();
  return log[log.length - 1];
}
