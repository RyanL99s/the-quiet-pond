// Interface that stays out of the water: a slim top bar, spot pills, the
// tension gauge during a fight, and two panels — the catch log and the
// tackle shop — that show what the day was worth. Buttons register their
// rectangles on state.buttons each frame for the input handler.

import { SPECIES, SPOTS, LURES, GEAR, phaseName, speciesById } from './pond-data.js';
import { drawFish, drawSilhouette } from './fish-art.js';
import { W, H } from './scene.js';
import { clamp } from './rng.js';

export const FONT = 'Georgia, "Times New Roman", serif';
export const SANS = '"Segoe UI", system-ui, -apple-system, sans-serif';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, fill = 'rgba(24,38,44,0.92)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  roundRect(ctx, x, y, w, h, 18);
  ctx.strokeStyle = 'rgba(233,196,106,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function button(ctx, state, id, x, y, w, h, label, opts = {}) {
  const hover = state.mouse.x >= x && state.mouse.x <= x + w && state.mouse.y >= y && state.mouse.y <= y + h;
  state.buttons.push({ id, x, y, w, h });
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = opts.primary ? (hover ? '#f0b84e' : '#e9a83e')
    : opts.active ? '#3f7d6b'
    : hover ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.12)';
  ctx.fill();
  if (opts.active || opts.primary) {
    ctx.strokeStyle = 'rgba(255,240,200,0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  ctx.fillStyle = opts.primary ? '#3a2a12' : '#f4f1e4';
  ctx.font = `600 ${opts.size || 17}px ${SANS}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  return hover;
}

export function formatClock(hour) {
  const h = Math.floor(hour);
  const m = Math.floor((hour - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function creelValue(state) {
  const bonus = state.gear.has('creel') ? 1.25 : 1;
  return Math.round(state.creel.reduce((sum, f) => sum + f.value, 0) * bonus);
}

export function drawHud(ctx, state, t) {
  // Top bar.
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(18,30,36,0.88)');
  grad.addColorStop(1, 'rgba(18,30,36,0.72)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 62);
  ctx.fillStyle = 'rgba(233,196,106,0.6)';
  ctx.fillRect(0, 62, W, 2);

  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  // Clock and phase.
  ctx.font = `700 27px ${FONT}`;
  ctx.fillStyle = '#fdf6e3';
  ctx.fillText(formatClock(state.hour), 22, 26);
  ctx.font = `600 14px ${SANS}`;
  ctx.fillStyle = '#cfe0d8';
  ctx.fillText(`Day ${state.day} · ${phaseName(state.hour)}`, 22, 48);
  // Day progress arc.
  const dayT = clamp((state.hour - 6) / 14, 0, 1);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(158, 31, 17, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
  ctx.strokeStyle = '#e9c46a';
  ctx.beginPath(); ctx.arc(158, 31, 17, Math.PI * 0.75, Math.PI * 0.75 + dayT * Math.PI * 1.5); ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(158, 31, 5, 0, Math.PI * 2); ctx.fill();

  // Market list (the day's three requests).
  ctx.font = `700 13px ${SANS}`;
  ctx.fillStyle = '#e9c46a';
  ctx.fillText('MARKET LIST', 206, 17);
  let qx = 206;
  for (const quest of state.quests) {
    const sp = speciesById(quest.speciesId);
    const label = `${sp.name} ${Math.min(quest.have, quest.need)}/${quest.need}`;
    ctx.font = `600 15px ${SANS}`;
    const w = ctx.measureText(label).width + (quest.done ? 58 : 42);
    roundRect(ctx, qx, 28, w, 26, 13);
    ctx.fillStyle = quest.done ? 'rgba(87,160,110,0.85)' : 'rgba(255,255,255,0.13)';
    ctx.fill();
    drawFish(ctx, { species: sp, x: qx + 17, y: 41, dir: 1, sizeRoll: 0.3, phase: 1 }, t, { length: 26 });
    ctx.fillStyle = '#f4f1e4';
    ctx.fillText(label, qx + 34, 42);
    if (quest.done) {
      ctx.fillStyle = '#d8ffd8';
      ctx.fillText('✓', qx + w - 16, 42);
    }
    qx += w + 10;
  }

  // Coins, creel, caught count.
  ctx.textAlign = 'right';
  ctx.font = `700 22px ${SANS}`;
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`◉ ${state.coins}`, 1058, 24);
  ctx.font = `600 14px ${SANS}`;
  ctx.fillStyle = '#cfe0d8';
  ctx.fillText(`creel ${creelValue(state)} · caught ${state.caughtTotal}`, 1058, 47);

  button(ctx, state, 'open-log', 1074, 12, 86, 38, 'Log  L', { size: 16 });
  button(ctx, state, 'open-shop', 1168, 12, 96, 38, 'Shop  B', { size: 16 });
  ctx.textBaseline = 'alphabetic';

  // Spot pills, bottom left.
  let sx = 18;
  for (const spot of SPOTS) {
    const active = state.spot === spot.id;
    const w = 168;
    button(ctx, state, `spot:${spot.id}`, sx, H - 96, w, 40,
      `${spot.key}  ${spot.name}`, { active, size: 16 });
    sx += w + 10;
  }
  // Current lure, bottom right.
  const lure = LURES.find((l) => l.id === state.lureId);
  ctx.textAlign = 'right';
  ctx.font = `600 15px ${SANS}`;
  ctx.fillStyle = 'rgba(244,241,228,0.92)';
  ctx.fillText(`Lure: ${lure.name}   ·   Wind ${state.wind < -0.25 ? '←' : state.wind > 0.25 ? '→' : '·'} ${Math.abs(Math.round(state.wind * 10))}`, W - 20, H - 70);

  // Contextual hint along the bottom.
  if (state.hint) {
    ctx.font = `600 18px ${SANS}`;
    const w = ctx.measureText(state.hint).width + 44;
    roundRect(ctx, (W - w) / 2, H - 48, w, 36, 18);
    ctx.fillStyle = 'rgba(18,30,36,0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(233,196,106,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fdf6e3';
    ctx.fillText(state.hint, W / 2, H - 24);
  }

  // Toast message.
  if (state.message && state.messageT > 0) {
    const alpha = clamp(state.messageT, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.font = `700 24px ${FONT}`;
    const w = ctx.measureText(state.message).width + 56;
    roundRect(ctx, (W - w) / 2, 78, w, 46, 23);
    ctx.fillStyle = 'rgba(24,38,44,0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(233,196,106,0.65)'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(state.message, W / 2, 109);
    ctx.globalAlpha = 1;
  }
}

export function drawPowerMeter(ctx, state) {
  const x = 64, y = 210, h = 210, w = 26;
  panel(ctx, x - 16, y - 44, 92, h + 84, 'rgba(24,38,44,0.85)');
  ctx.textAlign = 'center';
  ctx.font = `700 15px ${SANS}`;
  ctx.fillStyle = '#e9c46a';
  ctx.fillText('CAST', x + w / 2, y - 22);
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  const p = state.power;
  const grad = ctx.createLinearGradient(0, y + h, 0, y);
  grad.addColorStop(0, '#57a06e');
  grad.addColorStop(0.65, '#e9c46a');
  grad.addColorStop(1, '#e4572e');
  roundRect(ctx, x, y + h * (1 - p), w, h * p, 12);
  ctx.fillStyle = grad;
  ctx.fill();
  // Sweet band.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 4, y + h * 0.22, w + 8, h * 0.2);
  ctx.font = `700 19px ${SANS}`;
  ctx.fillStyle = '#fdf6e3';
  ctx.fillText(`${Math.round(p * 100)}%`, x + w / 2, y + h + 28);
}

export function drawTensionGauge(ctx, state, t) {
  const fight = state.fight;
  if (!fight) return;
  const x = W - 92, y = 150, h = 380, w = 34;
  panel(ctx, x - 34, y - 58, 112, h + 118, 'rgba(24,38,44,0.88)');
  ctx.textAlign = 'center';
  ctx.font = `700 16px ${SANS}`;
  ctx.fillStyle = '#e9c46a';
  ctx.fillText('TENSION', x + w / 2, y - 34);
  // Zones: slack (bottom), sweet, danger (top). Braided line widens sweet.
  const sweetTop = state.gear.has('line2') ? 0.9 : 0.82;
  const zones = [
    [0, 0.18, '#5d8aa8', 'SLACK'],
    [0.18, sweetTop, '#57a06e', 'SWEET'],
    [sweetTop, 1, '#e4572e', 'DANGER'],
  ];
  for (const [lo, hi, color] of zones) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(x, y + h * (1 - hi), w, h * (hi - lo));
    ctx.globalAlpha = 1;
  }
  roundRect(ctx, x, y, w, h, 10);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  // Marker.
  const my = y + h * (1 - clamp(fight.tension, 0, 1));
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(x - 12, my); ctx.lineTo(x - 2, my - 8); ctx.lineTo(x - 2, my + 8);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + w + 12, my); ctx.lineTo(x + w + 2, my - 8); ctx.lineTo(x + w + 2, my + 8);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(x - 2, my - 2, w + 4, 4);
  ctx.font = `700 12px ${SANS}`;
  ctx.fillStyle = '#f4f1e4';
  ctx.fillText('DANGER', x + w / 2, y + 16);
  ctx.fillText('SWEET', x + w / 2, y + h * 0.52);
  ctx.fillText('SLACK', x + w / 2, y + h - 12);

  // Fish stamina and distance, top centre.
  const bx = W / 2 - 230, bw = 460;
  panel(ctx, bx - 18, 128, bw + 36, 84, 'rgba(24,38,44,0.85)');
  ctx.font = `700 19px ${FONT}`;
  ctx.fillStyle = '#fdf6e3';
  const sp = fight.fish.species;
  ctx.fillText(fight.fish.gilded ? `Gilded ${sp.name}!` : sp.name, W / 2, 156);
  ctx.font = `600 13px ${SANS}`;
  ctx.fillStyle = '#cfe0d8';
  ctx.fillText('FISH STAMINA', bx + 58, 178);
  ctx.fillText('TO THE DOCK', bx + bw - 52, 178);
  roundRect(ctx, bx, 186, bw * 0.58, 14, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fill();
  roundRect(ctx, bx, 186, bw * 0.58 * clamp(fight.stamina, 0, 1), 14, 7);
  ctx.fillStyle = fight.stamina > 0.35 ? '#e9c46a' : '#e4572e'; ctx.fill();
  roundRect(ctx, bx + bw * 0.64, 186, bw * 0.36, 14, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fill();
  roundRect(ctx, bx + bw * 0.64, 186, bw * 0.36 * clamp(1 - fight.distance, 0, 1), 14, 7);
  ctx.fillStyle = '#57a06e'; ctx.fill();

  // Run direction: lean the other way.
  if (fight.runDir !== 0) {
    const pulse = 1 + Math.sin(t * 10) * 0.12;
    ctx.save();
    ctx.translate(W / 2, 248);
    ctx.scale(pulse, pulse);
    ctx.font = `800 30px ${SANS}`;
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = 'rgba(30,30,20,0.8)';
    ctx.lineWidth = 5;
    const text = fight.runDir > 0 ? 'IT RUNS RIGHT — LEAN ◀ A' : 'IT RUNS LEFT — LEAN D ▶';
    ctx.strokeText(text, 0, 0);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }
  // Line integrity warning.
  if (fight.integrity < 0.65) {
    ctx.font = `800 21px ${SANS}`;
    ctx.fillStyle = fight.integrity < 0.35 ? '#ff7a5c' : '#ffd166';
    ctx.fillText(`LINE ${Math.round(fight.integrity * 100)}% — EASE OFF!`, W / 2, 286);
  } else if (fight.slackMeter > 0.35) {
    ctx.font = `800 21px ${SANS}`;
    ctx.fillStyle = '#9fd4e8';
    ctx.fillText('TOO SLACK — IT WILL SPIT THE HOOK!', W / 2, 286);
  }
}

export function drawBiteMark(ctx, x, y, t, big) {
  const bounce = Math.abs(Math.sin(t * (big ? 11 : 7))) * (big ? 14 : 7);
  const s = big ? 1.5 : 0.95;
  ctx.save();
  ctx.translate(x, y - 58 - bounce);
  ctx.scale(s, s);
  ctx.fillStyle = big ? '#e4572e' : '#e9c46a';
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-9, -30); ctx.lineTo(9, -30); ctx.lineTo(4, 6); ctx.lineTo(-4, 6);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 17, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
  if (big) {
    ctx.font = `800 30px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(30,30,20,0.85)';
    ctx.lineWidth = 6;
    ctx.strokeText('STRIKE!', x, y - 118 - bounce);
    ctx.fillStyle = '#ffd166';
    ctx.fillText('STRIKE!', x, y - 118 - bounce);
  }
}

export function drawTitle(ctx, state, t) {
  ctx.fillStyle = 'rgba(16,28,34,0.16)';
  ctx.fillRect(0, 0, W, H);
  const cx = W / 2;
  ctx.textAlign = 'center';
  ctx.font = `700 30px ${SANS}`;
  ctx.fillStyle = '#ffe9a8';
  ctx.strokeStyle = 'rgba(30,40,40,0.7)'; ctx.lineWidth = 5;
  ctx.strokeText('· A DAY ON THE WATER ·', cx, 168);
  ctx.fillText('· A DAY ON THE WATER ·', cx, 168);
  ctx.font = `700 104px ${FONT}`;
  ctx.strokeStyle = 'rgba(24,38,44,0.85)';
  ctx.lineWidth = 12;
  ctx.strokeText('The Quiet Pond', cx, 268);
  const grad = ctx.createLinearGradient(0, 190, 0, 275);
  grad.addColorStop(0, '#fffaf0');
  grad.addColorStop(1, '#f2d492');
  ctx.fillStyle = grad;
  ctx.fillText('The Quiet Pond', cx, 268);
  ctx.font = `italic 600 25px ${FONT}`;
  ctx.fillStyle = '#fdf6e3';
  ctx.strokeStyle = 'rgba(24,38,44,0.8)'; ctx.lineWidth = 6;
  const sub = 'Cast at dawn. Read the nibble. Mind the tension. Fill the log.';
  ctx.strokeText(sub, cx, 312);
  ctx.fillText(sub, cx, 312);

  panel(ctx, cx - 330, 348, 660, 196, 'rgba(24,38,44,0.88)');
  ctx.font = `600 20px ${SANS}`;
  ctx.fillStyle = '#f4f1e4';
  const lines = [
    'HOLD mouse / Space to charge the cast — release to throw',
    'Aim with the mouse · spots 1 / 2 / 3 · W/S set lure depth',
    'Click the instant the red ! flashes to strike',
    'Reel in the SWEET zone, lean A / D against the run',
    'Log L · Shop B · Pause P · Sound M',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 390 + i * 32));

  button(ctx, state, 'play', cx - 150, 576, 300, 64, '▶  Start fishing', { primary: true, size: 26 });
  ctx.font = `600 16px ${SANS}`;
  ctx.fillStyle = 'rgba(244,241,228,0.9)';
  ctx.fillText('Twelve species. Three spots. One legend at dawn.', cx, 682);
}

export function drawCatchCard(ctx, state, t) {
  const card = state.catchCard;
  if (!card) return;
  const { fish, kg, cm, value } = card;
  const sp = fish.species;
  ctx.fillStyle = 'rgba(16,28,34,0.45)';
  ctx.fillRect(0, 0, W, H);
  const x = W / 2 - 340, y = 120, w = 680, h = 520;
  panel(ctx, x, y, w, h, 'rgba(26,42,48,0.96)');
  ctx.textAlign = 'center';
  ctx.font = `700 19px ${SANS}`;
  ctx.fillStyle = '#e9c46a';
  ctx.fillText(card.perfect ? '★ PERFECT HOOK ★' : 'CAUGHT!', W / 2, y + 44);
  ctx.font = `700 52px ${FONT}`;
  ctx.fillStyle = fish.gilded ? '#ffd166' : '#fdf6e3';
  ctx.fillText(fish.gilded ? `Gilded ${sp.name}` : sp.name, W / 2, y + 102);

  // The fish, large and flopping gently.
  const flop = Math.sin(t * 5) * 0.05;
  ctx.save();
  ctx.translate(W / 2, y + 212);
  ctx.rotate(flop);
  ctx.translate(-W / 2, -(y + 212));
  drawFish(ctx, { ...fish, x: W / 2, y: y + 212, dir: 1, angle: 0 }, t,
    { length: 380, wagSpeed: 9, mouthOpen: Math.sin(t * 3) > 0.3 });
  ctx.restore();
  // Sparkles for a rare one.
  if (fish.gilded || sp.rarity < 0.35) {
    ctx.fillStyle = '#ffe9a8';
    for (let i = 0; i < 14; i++) {
      const sx = W / 2 - 220 + ((i * 67) % 440);
      const sy = y + 140 + ((i * 41) % 150) + Math.sin(t * 3 + i) * 6;
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.4 + i * 1.3));
      ctx.beginPath();
      ctx.moveTo(sx, sy - 8); ctx.lineTo(sx + 2.5, sy - 2.5); ctx.lineTo(sx + 8, sy);
      ctx.lineTo(sx + 2.5, sy + 2.5); ctx.lineTo(sx, sy + 8); ctx.lineTo(sx - 2.5, sy + 2.5);
      ctx.lineTo(sx - 8, sy); ctx.lineTo(sx - 2.5, sy - 2.5);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  ctx.font = `italic 600 21px ${FONT}`;
  ctx.fillStyle = '#cfe0d8';
  ctx.fillText(`“${sp.note}”`, W / 2, y + 318);
  ctx.font = `700 30px ${SANS}`;
  ctx.fillStyle = '#fdf6e3';
  ctx.fillText(`${kg.toFixed(2)} kg   ·   ${cm} cm   ·   worth ◉ ${value}`, W / 2, y + 366);
  ctx.font = `600 17px ${SANS}`;
  ctx.fillStyle = '#a9c4ba';
  const entry = state.log[sp.id];
  ctx.fillText(entry && entry.count > 1
    ? `Log: ${entry.count} caught · best ${entry.bestKg.toFixed(2)} kg`
    : 'New species for the log!', W / 2, y + 398);

  button(ctx, state, 'keep', W / 2 - 272, y + 428, 258, 58, `Keep in creel  (◉ ${value})`, { primary: true, size: 20 });
  button(ctx, state, 'release', W / 2 + 14, y + 428, 258, 58, 'Release  (+luck)', { size: 20 });
}

export function drawDayEnd(ctx, state, t) {
  ctx.fillStyle = 'rgba(14,20,34,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = W / 2 - 360, y = 110, w = 720, h = 560;
  panel(ctx, x, y, w, h, 'rgba(26,36,52,0.96)');
  ctx.textAlign = 'center';
  ctx.font = `700 54px ${FONT}`;
  ctx.fillStyle = '#fdf6e3';
  ctx.fillText(`Day ${state.day} is done`, W / 2, y + 74);
  ctx.font = `italic 600 22px ${FONT}`;
  ctx.fillStyle = '#c9d4ea';
  ctx.fillText('The lantern is lit, the pond is keeping its secrets.', W / 2, y + 114);

  const rows = [
    ['Fish caught today', `${state.dayCaught}`],
    ['Species in the log', `${Object.values(state.log).filter((e) => e.count > 0).length} / ${SPECIES.length}`],
    ['Creel sold at dusk', `◉ ${state.dayCreelValue}`],
    ['Market list bonuses', `◉ ${state.dayQuestCoins}`],
    ['Coins in pocket', `◉ ${state.coins}`],
  ];
  ctx.font = `600 24px ${SANS}`;
  rows.forEach(([label, value], i) => {
    const ry = y + 182 + i * 52;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cfe0d8';
    ctx.fillText(label, x + 90, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(value, x + w - 90, ry);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.moveTo(x + 90, ry + 16); ctx.lineTo(x + w - 90, ry + 16); ctx.stroke();
  });
  ctx.textAlign = 'center';
  button(ctx, state, 'next-day', W / 2 - 170, y + h - 92, 340, 60, `▶  Begin day ${state.day + 1}`, { primary: true, size: 23 });
}

function drawLogPanel(ctx, state, t, x, y, w, h) {
  const found = SPECIES.filter((s) => state.log[s.id]?.count > 0).length;
  ctx.textAlign = 'left';
  ctx.font = `700 30px ${FONT}`;
  ctx.fillStyle = '#fdf6e3';
  ctx.fillText('Catch Log', x + 36, y + 96);
  ctx.font = `600 18px ${SANS}`;
  ctx.fillStyle = '#cfe0d8';
  ctx.fillText(`${found} of ${SPECIES.length} species · ${state.caughtTotal} caught · ${state.released} released`, x + 210, y + 96);

  const cols = 3, cellW = (w - 72) / cols, cellH = 104;
  SPECIES.forEach((sp, i) => {
    const cx = x + 36 + (i % cols) * cellW;
    const cy = y + 118 + Math.floor(i / cols) * cellH;
    const entry = state.log[sp.id];
    roundRect(ctx, cx + 4, cy + 4, cellW - 8, cellH - 8, 14);
    ctx.fillStyle = entry?.count ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.04)';
    ctx.fill();
    if (entry?.count) {
      drawFish(ctx, { species: sp, x: cx + 80, y: cy + 40, dir: 1, sizeRoll: 0.55, phase: i, gilded: entry.gilded > 0 }, t, { length: 104 });
      ctx.font = `700 19px ${SANS}`;
      ctx.fillStyle = '#fdf6e3';
      ctx.fillText(sp.name, cx + 142, cy + 36);
      ctx.font = `600 15px ${SANS}`;
      ctx.fillStyle = '#a9c4ba';
      ctx.fillText(`× ${entry.count} · best ${entry.bestKg.toFixed(2)} kg`, cx + 142, cy + 60);
      ctx.fillText(`◉ ${sp.value} base${entry.gilded ? ' · ★ gilded' : ''}`, cx + 142, cy + 82);
    } else {
      drawSilhouette(ctx, sp, cx + 80, cy + 40, 104);
      ctx.font = `700 19px ${SANS}`;
      ctx.fillStyle = '#7d8f96';
      ctx.fillText('???', cx + 142, cy + 36);
      ctx.font = `600 14px ${SANS}`;
      const hint = `${SPOTS.find((s) => s.id === sp.spots[0]).name} · ${formatClock(sp.hours[0])}–${formatClock(sp.hours[1])}`;
      ctx.fillText(hint, cx + 142, cy + 60);
      ctx.fillText(sp.depth > 0.75 ? 'deep water' : sp.depth < 0.3 ? 'near the surface' : 'mid-water', cx + 142, cy + 82);
    }
  });

  // Creel summary and sell.
  const sy = y + h - 64;
  ctx.textAlign = 'left';
  ctx.font = `700 20px ${SANS}`;
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`Creel: ${state.creel.length} fish worth ◉ ${creelValue(state)}`, x + 36, sy + 8);
  button(ctx, state, 'sell', x + w - 276, sy - 20, 240, 48,
    state.creel.length ? `Sell creel  ◉ ${creelValue(state)}` : 'Creel is empty',
    { primary: state.creel.length > 0, size: 19 });
}

function drawShopPanel(ctx, state, t, x, y, w, h) {
  ctx.textAlign = 'left';
  ctx.font = `700 30px ${FONT}`;
  ctx.fillStyle = '#fdf6e3';
  ctx.fillText('Tackle Shop', x + 36, y + 96);
  ctx.font = `700 22px ${SANS}`;
  ctx.fillStyle = '#ffd166';
  ctx.textAlign = 'right';
  ctx.fillText(`◉ ${state.coins}`, x + w - 36, y + 96);
  ctx.textAlign = 'left';

  ctx.font = `700 16px ${SANS}`;
  ctx.fillStyle = '#e9c46a';
  ctx.fillText('LURES — click to tie one on', x + 36, y + 130);
  LURES.forEach((lure, i) => {
    ctx.textAlign = 'left';
    const ry = y + 144 + i * 76;
    const owned = state.ownedLures.has(lure.id);
    const active = state.lureId === lure.id;
    roundRect(ctx, x + 36, ry, w / 2 - 52, 66, 14);
    ctx.fillStyle = active ? 'rgba(87,160,110,0.35)' : 'rgba(255,255,255,0.07)';
    ctx.fill();
    ctx.font = `700 20px ${SANS}`;
    ctx.fillStyle = '#fdf6e3';
    ctx.fillText(lure.name, x + 56, ry + 28);
    ctx.font = `600 14.5px ${SANS}`;
    ctx.fillStyle = '#a9c4ba';
    ctx.fillText(lure.blurb, x + 56, ry + 52);
    button(ctx, state, `lure:${lure.id}`, x + w / 2 - 176, ry + 12, 150, 42,
      active ? 'Tied on ✓' : owned ? 'Tie on' : `Buy ◉ ${lure.price}`,
      { active, primary: !owned && state.coins >= lure.price, size: 17 });
  });

  ctx.font = `700 16px ${SANS}`;
  ctx.fillStyle = '#e9c46a';
  ctx.fillText('GEAR — yours for good', x + w / 2 + 16, y + 130);
  GEAR.forEach((gear, i) => {
    ctx.textAlign = 'left';
    const ry = y + 144 + i * 58;
    const owned = state.gear.has(gear.id);
    const blocked = gear.id === 'rod3' && !state.gear.has('rod2');
    roundRect(ctx, x + w / 2 + 16, ry, w / 2 - 52, 50, 12);
    ctx.fillStyle = owned ? 'rgba(87,160,110,0.3)' : 'rgba(255,255,255,0.07)';
    ctx.fill();
    ctx.font = `700 18px ${SANS}`;
    ctx.fillStyle = '#fdf6e3';
    ctx.fillText(gear.name, x + w / 2 + 34, ry + 22);
    ctx.font = `600 13.5px ${SANS}`;
    ctx.fillStyle = '#a9c4ba';
    ctx.fillText(blocked ? 'Needs the Willow Rod first.' : gear.blurb, x + w / 2 + 34, ry + 41);
    button(ctx, state, `gear:${gear.id}`, x + w - 176, ry + 6, 140, 38,
      owned ? 'Owned ✓' : `◉ ${gear.price}`,
      { active: owned, primary: !owned && !blocked && state.coins >= gear.price, size: 16 });
  });

  const sy = y + h - 64;
  ctx.font = `700 20px ${SANS}`;
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`Creel: ${state.creel.length} fish worth ◉ ${creelValue(state)}`, x + 36, sy + 8);
  button(ctx, state, 'sell', x + w - 276, sy - 20, 240, 48,
    state.creel.length ? `Sell creel  ◉ ${creelValue(state)}` : 'Creel is empty',
    { primary: state.creel.length > 0, size: 19 });
}

export function drawPanel(ctx, state, t) {
  if (!state.overlay || state.overlay === 'help') {
    if (state.overlay === 'help') drawHelp(ctx, state);
    return;
  }
  ctx.fillStyle = 'rgba(16,28,34,0.45)';
  ctx.fillRect(0, 0, W, H);
  const x = 110, y = 66, w = W - 220, h = H - 132;
  panel(ctx, x, y, w, h, 'rgba(24,38,44,0.97)');
  button(ctx, state, 'tab-log', x + 36, y + 18, 150, 42, 'Catch Log', { active: state.overlay === 'log', size: 18 });
  button(ctx, state, 'tab-shop', x + 198, y + 18, 150, 42, 'Tackle Shop', { active: state.overlay === 'shop', size: 18 });
  button(ctx, state, 'close-panel', x + w - 66, y + 14, 48, 48, '✕', { size: 20 });
  if (state.overlay === 'log') drawLogPanel(ctx, state, t, x, y, w, h);
  else drawShopPanel(ctx, state, t, x, y, w, h);
}

function drawHelp(ctx, state) {
  ctx.fillStyle = 'rgba(16,28,34,0.5)';
  ctx.fillRect(0, 0, W, H);
  const x = W / 2 - 380, y = 92, w = 760, h = 600;
  panel(ctx, x, y, w, h, 'rgba(24,38,44,0.97)');
  ctx.textAlign = 'center';
  ctx.font = `700 38px ${FONT}`;
  ctx.fillStyle = '#fdf6e3';
  ctx.fillText('How to fish the Quiet Pond', W / 2, y + 62);
  const rows = [
    ['Cast', 'Aim with the mouse. Hold mouse / Space to charge, release to throw. The white band is the sweet power; wind pushes the lure.'],
    ['Spots & time', 'Reed Shallows (1), Sunken Arch (2), Deep Hollow (3). Species keep hours — Emberfin at dawn, Moonperch at dusk, Old Bram only just after sunrise.'],
    ['Depth', 'W / S or ↑ / ↓ raise and sink the bait. Match the fish: surface, mid-water, or the floor. Reel gently with a hold to draw it in.'],
    ['The bite', 'Grey ! is a nibble — wait. Red ! and STRIKE is the real bite: click at once. Early clicks scare it; late ones lose it.'],
    ['The fight', 'Hold to reel, release to ease. Keep tension in the green SWEET zone. Lean A / D against the run. Red line snaps; slack line spits the hook.'],
    ['The day', 'Keep fish in the creel and sell them, or release for luck. Finish the Market List for bonuses. Buy lures and gear in the shop (B).'],
  ];
  let ry = y + 112;
  for (const [head, body] of rows) {
    ctx.textAlign = 'left';
    ctx.font = `700 20px ${SANS}`;
    ctx.fillStyle = '#e9c46a';
    ctx.fillText(head, x + 44, ry);
    ctx.font = `600 17px ${SANS}`;
    ctx.fillStyle = '#e8e4d2';
    // Simple word wrap.
    const words = body.split(' ');
    let line = '', ly = ry + 26;
    for (const word of words) {
      if (ctx.measureText(`${line} ${word}`).width > w - 88) {
        ctx.fillText(line, x + 44, ly); ly += 24; line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    ctx.fillText(line, x + 44, ly);
    ry = ly + 40;
  }
  button(ctx, state, 'close-panel', W / 2 - 110, y + h - 76, 220, 52, 'Back to the pond', { primary: true, size: 19 });
}
