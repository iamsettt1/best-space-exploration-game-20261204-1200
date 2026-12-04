// hud.js — the star-chart HUD: mission clock and storm countdown, fuel and hull
// gauges, the three resource figures, the discovery log panel, the sector minimap,
// on-screen buttons, discovery banners, the title screen and the results screen.
// All text is drawn large enough to read when a screenshot is shrunk.

import { formatMissionTime, rankTitle } from './config.js';

const PANEL = 'rgba(6,12,26,0.78)';
const PANEL_EDGE = 'rgba(140,180,255,0.35)';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label, valueText) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0) {
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(4, w * frac), h, 4);
    ctx.fill();
  }
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#eaf2ff';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w - 6, y + h / 2 + 0.5);
}

// Button rects, shared by drawing and click hit-testing.
export function layoutButtons(game, viewW, viewH) {
  const buttons = [];
  const bw = 118;
  const bh = 40;
  const y = viewH - 56;
  if (game.phase === 'title') {
    buttons.push({ id: 'launch', x: viewW / 2 - 90, y: viewH / 2 + 118, w: 180, h: 52, label: '▶  LAUNCH' });
    return buttons;
  }
  if (game.phase === 'results') {
    buttons.push({ id: 'restart', x: viewW / 2 - 90, y: viewH / 2 + 158, w: 180, h: 52, label: '↻  FLY AGAIN' });
    return buttons;
  }
  buttons.push({ id: 'scan', x: viewW - 420, y, w: bw, h: bh, label: '◉  SCAN [E]' });
  buttons.push({ id: 'mute', x: viewW - 288, y, w: bw, h: bh, label: game.audio.muted ? '♪  MUTED' : '♪  SOUND' });
  buttons.push({ id: 'restart', x: viewW - 156, y, w: bw, h: bh, label: '↻  RESTART' });
  return buttons;
}

function drawButton(ctx, b, highlighted) {
  ctx.fillStyle = highlighted ? 'rgba(80,140,255,0.9)' : 'rgba(24,44,80,0.9)';
  ctx.strokeStyle = highlighted ? '#bfe3ff' : 'rgba(140,180,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#eaf2ff';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function drawHud(ctx, game, viewW, viewH) {
  const { ship, sector, resources, log, score } = game;
  const charted = sector.worlds.filter((w) => w.charted).length;

  // Top bar: title, mission clock, storm countdown, charted count.
  ctx.fillStyle = 'rgba(4,8,18,0.88)';
  ctx.fillRect(0, 0, viewW, 46);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.beginPath();
  ctx.moveTo(0, 46);
  ctx.lineTo(viewW, 46);
  ctx.stroke();
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('★ STARLIGHT CARTOGRAPHER', 16, 24);
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = '#9fb8dd';
  ctx.fillText('— the Vermilion Reach', 268, 24);

  const timeLeft = Math.max(0, game.stormAfter - game.missionTime);
  const stormMin = Math.floor(timeLeft / 60);
  const stormSec = Math.floor(timeLeft % 60);
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = timeLeft < 90 ? '#ff8a7a' : '#eaf2ff';
  ctx.fillText(`${formatMissionTime(game.missionTime)}   ·   STORM IN ${stormMin}:${String(stormSec).padStart(2, '0')}`, viewW / 2, 24);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8ff0a8';
  ctx.fillText(`CHARTED ${charted}/8`, viewW - 16, 24);

  // Left gauges: fuel, hull, speed.
  panel(ctx, 16, 58, 236, 96);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  bar(ctx, 28, 68, 212, 22, ship.fuel / 100, ship.fuel < 25 ? '#ff7a5c' : '#5cb8ff', 'FUEL', `${Math.round(ship.fuel)}%`);
  bar(ctx, 28, 96, 212, 22, ship.hull / 100, ship.hull < 30 ? '#ff7a5c' : '#8ff0a8', 'HULL', `${Math.round(ship.hull)}%`);
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = '#c8d8f0';
  ctx.textAlign = 'left';
  const speed = Math.hypot(ship.vx, ship.vy);
  const status = ship.docked ? 'DOCKED' : ship.scooping ? 'SCOOPING' : ship.mining ? 'MINING' : ship.thrusting ? 'THRUST' : 'DRIFT';
  ctx.fillText(`SPD ${Math.round(speed)} u/s   ·   ${status}`, 28, 140);

  // Right panel: discovery log, then resources.
  const px = viewW - 268;
  panel(ctx, px, 58, 252, 330);
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd98a';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', px + 14, 78);
  ctx.font = '500 12.5px system-ui, sans-serif';
  if (log.length === 0) {
    ctx.fillStyle = '#8fa8c8';
    ctx.fillText('No discoveries yet.', px + 14, 106);
    ctx.fillText('Fly to a world and press', px + 14, 124);
    ctx.fillText('SCAN [Space] to chart it.', px + 14, 142);
  } else {
    // Render each entry as timestamp + up to 3 wrapped lines, then drop the
    // oldest entries until the whole block fits inside the panel.
    const blocks = log.slice(-5).map((entry) => {
      ctx.font = '500 12.5px system-ui, sans-serif';
      const lines = wrapText(ctx, entry.text, 224).slice(0, 3);
      return { entry, lines, height: 16 + lines.length * 16 + 12 };
    });
    let total = blocks.reduce((sum, b) => sum + b.height, 0);
    while (blocks.length > 1 && 100 + total > 378) {
      total -= blocks.shift().height;
    }
    let y = 100;
    for (const block of blocks) {
      ctx.fillStyle = '#8ff0a8';
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.fillText(formatMissionTime(block.entry.time), px + 14, y);
      ctx.font = '500 12.5px system-ui, sans-serif';
      ctx.fillStyle = '#eaf2ff';
      for (const line of block.lines) {
        y += 16;
        ctx.fillText(line, px + 14, y);
      }
      y += 12;
    }
  }
  const ry = 58 + 330 + 12;
  panel(ctx, px, ry, 252, 128);
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('RESOURCES', px + 14, ry + 20);
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = '#eaf2ff';
  ctx.fillText(`Helium-3   ${resources.he3}`, px + 14, ry + 46);
  ctx.fillText(`Ferrum     ${resources.ferrum}`, px + 14, ry + 68);
  ctx.fillText(`Xenodata   ${resources.xenodata}`, px + 14, ry + 90);
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(`SCORE      ${score}`, px + 14, ry + 114);

  // Sector minimap, bottom left.
  drawMinimap(ctx, game, 16, viewH - 168, 216, 150);

  // Controls hint, bottom centre, above the buttons so nothing overlaps it.
  ctx.font = '500 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(200,220,255,0.75)';
  ctx.fillText('W thrust · A/D steer · S brake · SPACE scan · R restart · M mute', viewW / 2, viewH - 72);

  // Buttons.
  const scanTarget = game.scanTarget;
  for (const b of layoutButtons(game, viewW, viewH)) {
    drawButton(ctx, b, b.id === 'scan' && !!scanTarget);
  }

  // Discovery banner: the moment a discovery lands.
  if (game.banner && game.banner.alpha > 0) {
    const b = game.banner;
    ctx.save();
    ctx.globalAlpha = Math.min(1, b.alpha);
    ctx.fillStyle = 'rgba(6,12,26,0.85)';
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 2;
    const bw = 620;
    const bh = 92;
    ctx.beginPath();
    ctx.roundRect(viewW / 2 - bw / 2, 120, bw, bh, 12);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd98a';
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText(`✦ DISCOVERED — ${b.title.toUpperCase()}`, viewW / 2, 152);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '500 15px system-ui, sans-serif';
    ctx.fillText(b.subtitle, viewW / 2, 182);
    ctx.restore();
  }

  if (game.phase === 'title') drawTitleScreen(ctx, game, viewW, viewH);
  if (game.phase === 'results') drawResultsScreen(ctx, game, viewW, viewH);
}

function drawMinimap(ctx, game, x, y, w, h) {
  const { sector, ship } = game;
  panel(ctx, x, y, w, h);
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('SECTOR MAP', x + 10, y + 14);
  const sx = (wx) => x + 10 + (wx / sector.width) * (w - 20);
  const sy = (wy) => y + 26 + (wy / sector.height) * (h - 38);
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(sx(sector.star.x), sy(sector.star.y), 4, 0, Math.PI * 2);
  ctx.fill();
  for (const wd of sector.worlds) {
    ctx.fillStyle = wd.charted ? '#8ff0a8' : '#ffe9b0';
    ctx.beginPath();
    ctx.arc(sx(wd.x), sy(wd.y), wd.charted ? 3.5 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const a of sector.anomalies) {
    ctx.fillStyle = a.charted ? '#d8b4ff' : '#c9a0ff';
    ctx.beginPath();
    ctx.arc(sx(a.x), sy(a.y), 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of sector.stations) {
    ctx.strokeStyle = '#9fd8ff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx(s.x) - 3, sy(s.y) - 3, 6, 6);
  }
  // The ship, bright and unmistakable.
  ctx.save();
  ctx.translate(sx(ship.x), sy(ship.y));
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-5, -4.5);
  ctx.lineTo(-5, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTitleScreen(ctx, game, viewW, viewH) {
  ctx.fillStyle = 'rgba(3,6,16,0.45)';
  ctx.fillRect(0, 0, viewW, viewH);
  const bw = 720;
  const bh = 330;
  const bx = viewW / 2 - bw / 2;
  const by = viewH / 2 - bh / 2 - 20;
  panel(ctx, bx, by, bw, bh);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a';
  ctx.font = '700 44px system-ui, sans-serif';
  ctx.fillText('STARLIGHT CARTOGRAPHER', viewW / 2, by + 62);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('Chart the unmapped Vermilion Reach before the solar storm', viewW / 2, by + 98);
  ctx.font = '500 16px system-ui, sans-serif';
  ctx.fillStyle = '#c8d8f0';
  ctx.fillText('Survey skiff Kestrel · 8 worlds to chart · 3 anomalies to find', viewW / 2, by + 132);
  ctx.fillText('Fuel burns on thrust — refuel at stations or scoop Vess’s rings.', viewW / 2, by + 158);
  ctx.fillText('Scan a world to reveal what it hides. Chart all eight, then come home.', viewW / 2, by + 184);
  ctx.fillStyle = '#8fa8c8';
  ctx.font = '500 14px system-ui, sans-serif';
  ctx.fillText('W thrust · A/D steer · S brake · SPACE scan · M mute — or let the autopilot fly', viewW / 2, by + 216);
  ctx.fillStyle = '#ffd98a';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('Launching automatically…', viewW / 2, by + 246);
  for (const b of layoutButtons(game, viewW, viewH)) drawButton(ctx, b, true);
}

function drawResultsScreen(ctx, game, viewW, viewH) {
  ctx.fillStyle = 'rgba(3,6,16,0.6)';
  ctx.fillRect(0, 0, viewW, viewH);
  const bw = 680;
  const bh = 420;
  const bx = viewW / 2 - bw / 2;
  const by = viewH / 2 - bh / 2 - 10;
  panel(ctx, bx, by, bw, bh);
  const won = game.result === 'win';
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#8ff0a8' : '#ff8a7a';
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.fillText(won ? 'SURVEY COMPLETE' : 'MISSION FAILED', viewW / 2, by + 52);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText(won ? 'All eight worlds charted — the Kestrel is home.' : game.failReason || 'The survey is over.', viewW / 2, by + 86);
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(rankTitle(game.score).toUpperCase(), viewW / 2, by + 126);
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = '#eaf2ff';
  const charted = game.sector.worlds.filter((w) => w.charted).length;
  const lines = [
    `Worlds charted      ${charted} / 8`,
    `Discoveries found   ${game.sector.worlds.filter((w) => w.charted).length + game.sector.anomalies.filter((a) => a.charted).length}`,
    `Helium-3  ${game.resources.he3}    Ferrum  ${game.resources.ferrum}    Xenodata  ${game.resources.xenodata}`,
    `Mission time        ${formatMissionTime(game.missionTime)}`,
    `FINAL SCORE         ${game.score}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, viewW / 2, by + 168 + i * 30));
  ctx.fillStyle = '#8fa8c8';
  ctx.font = '500 14px system-ui, sans-serif';
  ctx.fillText('Press R or FLY AGAIN to chart the Reach once more.', viewW / 2, by + 336);
  for (const b of layoutButtons(game, viewW, viewH)) drawButton(ctx, b, true);
}
