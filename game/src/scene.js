// The pond itself: sky that turns with the clock, layered hills, water with
// light in it, three spots dressed differently, a dock and the angler.
// Everything is drawn each frame from state; there are no image assets.

import { clamp, lerp, mixColor, smooth } from './rng.js';

export const W = 1280;
export const H = 800;
export const WATER_Y = 302;
export const FLOOR_Y = 764;
export const DOCK_END = 268;
export const ANGLER = { x: 196, y: WATER_Y - 6 };

// Sky keyframes by hour: [hour, top, horizon, waterTop, waterDeep, sun]
const SKY = [
  [6, '#7d94c4', '#ffd9a8', '#8fb6c2', '#2b5264', '#ffd9a0'],
  [8, '#7db3d9', '#f7e3b4', '#74b0c2', '#265463', '#ffe9b8'],
  [11, '#5ea9dd', '#cfe8ef', '#57a3ba', '#1f4d5e', '#fff3c4'],
  [15, '#5d9fd2', '#d8e6da', '#539db2', '#1e4a5a', '#ffedb5'],
  [17.5, '#6d8fc0', '#f4bd83', '#6b97ab', '#24485a', '#ffcf8f'],
  [19, '#5d5f9e', '#f0966e', '#5d7f99', '#1f3d52', '#ffb37a'],
  [20, '#33355e', '#c96f63', '#41597a', '#16283e', '#ff9a6e'],
];

export function skyAt(hour) {
  let a = SKY[0], b = SKY[SKY.length - 1];
  for (let i = 0; i < SKY.length - 1; i++) {
    if (hour >= SKY[i][0] && hour <= SKY[i + 1][0]) { a = SKY[i]; b = SKY[i + 1]; break; }
  }
  const t = a === b ? 0 : smooth(clamp((hour - a[0]) / (b[0] - a[0]), 0, 1));
  return {
    top: mixColor(a[1], b[1], t),
    horizon: mixColor(a[2], b[2], t),
    waterTop: mixColor(a[3], b[3], t),
    waterDeep: mixColor(a[4], b[4], t),
    sun: mixColor(a[5], b[5], t),
    dusk: clamp((hour - 17.5) / 2.5, 0, 1),
  };
}

function hillPath(ctx, baseY, amp, seed, t) {
  ctx.beginPath();
  ctx.moveTo(-20, WATER_Y + 4);
  for (let x = -20; x <= W + 20; x += 40) {
    const y = baseY
      - Math.sin(x * 0.004 + seed) * amp
      - Math.sin(x * 0.011 + seed * 2.7) * amp * 0.35;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W + 20, WATER_Y + 4);
  ctx.closePath();
}

function drawTree(ctx, x, y, s, color, t, phase) {
  const sway = Math.sin(t * 0.7 + phase) * 2 * s;
  ctx.strokeStyle = '#4a3a2c';
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + sway * 0.4, y - 34 * s, x + sway, y - 62 * s);
  ctx.stroke();
  ctx.fillStyle = color;
  for (const [dx, dy, r] of [[0, -78, 34], [-26, -58, 24], [26, -60, 25], [0, -52, 27]]) {
    ctx.beginPath();
    ctx.arc(x + dx * s + sway, y + dy * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawSky(ctx, state, t) {
  const sky = skyAt(state.hour);
  const grad = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(1, sky.horizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, WATER_Y + 2);

  // Sun travelling its arc; a pale moon takes over at dusk.
  const dayT = clamp((state.hour - 6) / 14, 0, 1);
  const sunX = lerp(180, 1120, dayT);
  const sunY = WATER_Y - 40 - Math.sin(dayT * Math.PI) * 190;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
  glow.addColorStop(0, 'rgba(255,226,160,0.85)');
  glow.addColorStop(1, 'rgba(255,226,160,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sunX, sunY, 130, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = sky.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, Math.PI * 2); ctx.fill();
  if (sky.dusk > 0.35) {
    ctx.globalAlpha = (sky.dusk - 0.35) * 1.4;
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath(); ctx.arc(1130, 84, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = sky.top;
    ctx.beginPath(); ctx.arc(1142, 76, 19, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    // First stars.
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 40; i++) {
      const sx = (i * 173) % W, sy = (i * 97) % 170;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.3 + i));
      ctx.globalAlpha = sky.dusk * tw * 0.8;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // Clouds drifting with the wind.
  ctx.fillStyle = `rgba(255,252,246,${0.75 - sky.dusk * 0.3})`;
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 263 + t * (6 + state.wind * 10)) % (W + 260)) - 130;
    const cy = 46 + (i % 3) * 44;
    const s = 0.7 + (i % 4) * 0.22;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 58 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 34 * s, cy + 5 * s, 36 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 38 * s, cy + 4 * s, 40 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Birds, far off.
  ctx.strokeStyle = 'rgba(40,50,60,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const bx = ((i * 340 + t * 22) % (W + 120)) - 60;
    const by = 92 + i * 26 + Math.sin(t * 1.7 + i * 2) * 5;
    const flap = Math.sin(t * 7 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by - flap);
    ctx.quadraticCurveTo(bx - 4, by + 3, bx, by);
    ctx.quadraticCurveTo(bx + 4, by + 3, bx + 11, by - flap);
    ctx.stroke();
  }

  // Hills and treeline.
  ctx.fillStyle = mixColor('#7d9b76', '#3d4a63', sky.dusk);
  hillPath(ctx, WATER_Y - 66, 34, 1.7, t); ctx.fill();
  ctx.fillStyle = mixColor('#5d8264', '#2f3f52', sky.dusk);
  hillPath(ctx, WATER_Y - 30, 22, 4.2, t); ctx.fill();
  const treeColor = mixColor('#47755a', '#26384a', sky.dusk);
  const trees = [[60, 1.15], [330, 0.8], [520, 1.0], [760, 0.75], [980, 1.1], [1180, 0.9]];
  trees.forEach(([x, s], i) => drawTree(ctx, x, WATER_Y - 8, s, treeColor, t, i * 1.3));
  return sky;
}

export function drawWater(ctx, state, t, sky) {
  const grad = ctx.createLinearGradient(0, WATER_Y, 0, H);
  grad.addColorStop(0, sky.waterTop);
  grad.addColorStop(0.35, mixColor('#2e6b7d', '#1d3550', sky.dusk));
  grad.addColorStop(1, sky.waterDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

  // Light rays slanting down.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const x = 240 + i * 220 + Math.sin(t * 0.24 + i * 1.9) * 36;
    const ray = ctx.createLinearGradient(x, WATER_Y, x + 130, FLOOR_Y);
    ray.addColorStop(0, `rgba(255,240,190,${0.13 - sky.dusk * 0.08})`);
    ray.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(x, WATER_Y);
    ctx.lineTo(x + 74, WATER_Y);
    ctx.lineTo(x + 230, FLOOR_Y);
    ctx.lineTo(x + 90, FLOOR_Y);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  drawSpotProps(ctx, state, t, sky);

  // Pond floor.
  ctx.fillStyle = mixColor('#8a7a55', '#3a3f4a', sky.dusk);
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 40) {
    ctx.lineTo(x, FLOOR_Y + Math.sin(x * 0.008 + 2) * 12 + Math.sin(x * 0.02) * 5);
  }
  ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  // Pebbles and shells.
  for (let i = 0; i < 46; i++) {
    const px = (i * 167) % W;
    const py = FLOOR_Y + 14 + ((i * 61) % 26);
    ctx.fillStyle = i % 5 === 0 ? 'rgba(240,230,205,0.7)' : 'rgba(60,58,48,0.35)';
    ctx.beginPath();
    ctx.ellipse(px, py, 5 + (i % 4) * 2.4, 3 + (i % 3), 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Caustic shimmer on the floor.
  ctx.strokeStyle = `rgba(255,246,200,${0.16 - sky.dusk * 0.1})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const cx = (i * 197 + Math.sin(t * 0.8 + i) * 24) % W;
    const cy = FLOOR_Y + 6 + (i % 3) * 10;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 26 + (i % 4) * 9, 5, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
}

function weed(ctx, x, baseY, h, t, phase, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    const sway = Math.sin(t * 1.1 + phase + i) * 12;
    ctx.beginPath();
    ctx.moveTo(x + i * 9, baseY);
    ctx.quadraticCurveTo(x + i * 13 + sway * 0.4, baseY - h * 0.55, x + i * 16 + sway, baseY - h);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

function drawSpotProps(ctx, state, t, sky) {
  const spot = state.spot;
  const dark = sky.dusk;
  if (spot === 'reeds') {
    for (let i = 0; i < 9; i++) weed(ctx, 420 + i * 96, FLOOR_Y + 8, 120 + (i % 3) * 46, t, i * 0.9, mixColor('#3f7d5a', '#24384a', dark));
    // Lily pads on the surface.
    for (let i = 0; i < 7; i++) {
      const lx = 470 + i * 118 + Math.sin(t * 0.9 + i * 2) * 4;
      const ly = WATER_Y + 6 + (i % 2) * 7;
      ctx.fillStyle = mixColor('#4c9464', '#2c4258', dark);
      ctx.beginPath();
      ctx.ellipse(lx, ly, 30, 8, 0, 0.25, Math.PI * 2 - 0.25);
      ctx.lineTo(lx, ly); ctx.fill();
      if (i % 3 === 0) {
        ctx.fillStyle = '#f2a7bb';
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(lx + Math.cos(a) * 6, ly - 5 + Math.sin(a) * 3, 6, 4, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#ffd166';
        ctx.beginPath(); ctx.arc(lx, ly - 5, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (spot === 'arch') {
    // A sunken stone arch, mossy and old.
    ctx.fillStyle = mixColor('#6f7d7a', '#333f4e', dark);
    ctx.beginPath();
    ctx.moveTo(620, FLOOR_Y + 16);
    ctx.lineTo(620, 520);
    ctx.quadraticCurveTo(620, 400, 790, 396);
    ctx.quadraticCurveTo(960, 400, 960, 520);
    ctx.lineTo(960, FLOOR_Y + 16);
    ctx.lineTo(884, FLOOR_Y + 16);
    ctx.lineTo(884, 540);
    ctx.quadraticCurveTo(884, 472, 790, 470);
    ctx.quadraticCurveTo(696, 472, 696, 540);
    ctx.lineTo(696, FLOOR_Y + 16);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(30,40,40,0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(622, 560 + i * 52); ctx.lineTo(694, 560 + i * 52);
      ctx.moveTo(886, 560 + i * 52); ctx.lineTo(958, 560 + i * 52);
      ctx.stroke();
    }
    ctx.fillStyle = mixColor('#4c7d5a', '#26384a', dark);
    for (let i = 0; i < 12; i++) {
      const mx = 640 + ((i * 83) % 320);
      const my = 420 + ((i * 47) % 60) - Math.abs(mx - 790) * 0.16;
      ctx.beginPath(); ctx.ellipse(mx, my, 20, 8, 0.2, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 6; i++) weed(ctx, 380 + i * 150, FLOOR_Y + 8, 90 + (i % 3) * 34, t, i * 1.2, mixColor('#356a52', '#22344a', dark));
    // A fallen column.
    ctx.save();
    ctx.translate(1080, FLOOR_Y - 6); ctx.rotate(-0.06);
    ctx.fillStyle = mixColor('#7d8a84', '#39454f', dark);
    ctx.fillRect(-90, -20, 180, 26);
    ctx.strokeStyle = 'rgba(30,40,40,0.4)';
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-70 + i * 28, -20); ctx.lineTo(-70 + i * 28, 6); ctx.stroke(); }
    ctx.restore();
  } else {
    // Deep Hollow: cliff wall on the right, dark and still.
    ctx.fillStyle = mixColor('#4d5a63', '#232c3e', dark);
    ctx.beginPath();
    ctx.moveTo(W, WATER_Y - 130);
    ctx.lineTo(1060, WATER_Y - 60);
    ctx.lineTo(1010, 470);
    ctx.lineTo(1052, 620);
    ctx.lineTo(1000, H);
    ctx.lineTo(W, H);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = mixColor('#5d6d75', '#2b3648', dark);
    ctx.beginPath();
    ctx.moveTo(1060, WATER_Y - 60); ctx.lineTo(1140, 430); ctx.lineTo(1080, 640);
    ctx.lineTo(1000, H); ctx.lineTo(1052, 620); ctx.lineTo(1010, 470);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = mixColor('#43525c', '#1f2939', dark);
    ctx.beginPath();
    ctx.moveTo(1140, 430); ctx.lineTo(W, 380); ctx.lineTo(W, H); ctx.lineTo(1080, 640);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(1040 + i * 8, 380 + i * 78);
      ctx.lineTo(1220, 350 + i * 84);
      ctx.stroke();
    }
    drawTree(ctx, 1170, WATER_Y - 118, 1.25, mixColor('#33523f', '#1d2c3e', dark), t, 2.2);
    for (let i = 0; i < 7; i++) weed(ctx, 400 + i * 92, FLOOR_Y + 8, 150 + (i % 3) * 52, t, i * 0.8, mixColor('#2e5f4c', '#1e3044', dark));
    // Fireflies / plankton sparkle in the dark water.
    for (let i = 0; i < 26; i++) {
      const fx = 420 + ((i * 149 + Math.sin(t * 0.6 + i * 2.4) * 30) % 640);
      const fy = 380 + ((i * 89) % 330) + Math.cos(t * 0.8 + i) * 8;
      ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 1.6 + i * 1.7));
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Rocks along the floor in every spot.
  for (let i = 0; i < 8; i++) {
    const rx = 340 + i * 124;
    ctx.fillStyle = mixColor('#66706b', '#323e4c', dark);
    ctx.beginPath();
    ctx.ellipse(rx, FLOOR_Y + 4, 34 + (i % 3) * 12, 15 + (i % 2) * 6, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }
}

export function drawSurface(ctx, state, t, sky) {
  // The waterline: bright rim, moving wavelets, sun glitter.
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 16) {
    const y = WATER_Y + Math.sin(x * 0.02 + t * 2.2) * 2.2 + Math.sin(x * 0.007 - t * 1.3) * 1.6;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,240,200,${0.5 - sky.dusk * 0.25})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const gx = (i * 211 + Math.sin(t * 1.4 + i * 3) * 18) % W;
    const gy = WATER_Y + 8 + (i % 4) * 7;
    const len = 14 + (i % 3) * 12;
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + len, gy); ctx.stroke();
  }
}

export function drawDock(ctx, state, t, sky) {
  const dark = sky.dusk;
  // Posts going into the water.
  ctx.fillStyle = mixColor('#5d4630', '#2e2c38', dark);
  for (const px of [36, 128, 224]) ctx.fillRect(px, WATER_Y - 4, 16, 190);
  // Planks.
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = mixColor(i % 2 ? '#8a6844' : '#7c5c3a', '#3a3644', dark);
    ctx.fillRect(-6 + i * 40, WATER_Y - 16, 38, 14);
  }
  ctx.fillStyle = mixColor('#6b4e30', '#322f3e', dark);
  ctx.fillRect(-6, WATER_Y - 3, DOCK_END + 12, 6);
  // Bucket with the day's keepers peeking out.
  ctx.fillStyle = '#7d8a94';
  ctx.beginPath();
  ctx.moveTo(96, WATER_Y - 16); ctx.lineTo(104, WATER_Y - 52); ctx.lineTo(146, WATER_Y - 52); ctx.lineTo(154, WATER_Y - 16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5d6a74';
  ctx.fillRect(102, WATER_Y - 56, 46, 7);
  if (state.creel.length > 0) {
    const wig = Math.sin(t * 9) * 4;
    ctx.fillStyle = '#d96b43';
    ctx.beginPath();
    ctx.moveTo(124, WATER_Y - 54);
    ctx.quadraticCurveTo(112 + wig, WATER_Y - 78, 104 + wig, WATER_Y - 84);
    ctx.quadraticCurveTo(126, WATER_Y - 72, 138 - wig, WATER_Y - 82);
    ctx.quadraticCurveTo(134, WATER_Y - 66, 130, WATER_Y - 54);
    ctx.closePath(); ctx.fill();
  }
  // Lantern, lit at dusk if owned (and a candle jar before that).
  const lx = 66, ly = WATER_Y - 16;
  ctx.strokeStyle = '#3a3f45'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly - 46); ctx.stroke();
  const lit = state.gear.has('lantern') || sky.dusk > 0.55;
  if (lit) {
    const glow = ctx.createRadialGradient(lx, ly - 56, 2, lx, ly - 56, 90);
    glow.addColorStop(0, 'rgba(255,196,96,0.75)');
    glow.addColorStop(1, 'rgba(255,196,96,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lx, ly - 56, 90, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = lit ? '#ffcf7d' : '#9aa4ac';
  ctx.fillRect(lx - 8, ly - 66, 16, 20);
  ctx.fillStyle = '#3a3f45';
  ctx.fillRect(lx - 11, ly - 70, 22, 5);
  ctx.fillRect(lx - 11, ly - 48, 22, 4);
}

// The angler and rod. rodBend 0..1, aimAngle for the cast, lean -1..1.
export function rodTip(state, t) {
  const bend = state.rodBend || 0;
  const baseAngle = state.aimAngle ?? -0.72;
  const len = 168 + (state.gear.has('rod3') ? 34 : state.gear.has('rod2') ? 18 : 0);
  const hand = { x: ANGLER.x + 26, y: ANGLER.y - 58 };
  const angle = baseAngle + bend * 0.5 + (state.lean || 0) * 0.22;
  return {
    hand,
    tip: { x: hand.x + Math.cos(angle) * len, y: hand.y + Math.sin(angle) * len },
    angle, len, bend,
  };
}

export function drawAngler(ctx, state, t, sky) {
  const { x, y } = ANGLER;
  const dark = sky.dusk;
  const bob = Math.sin(t * 1.6) * 1.6;
  const coat = mixColor('#c96f3b', '#6d4a4a', dark);
  const trousers = mixColor('#4a5d68', '#2c3244', dark);
  const skin = '#e8b48c';

  // Legs and boots.
  ctx.strokeStyle = trousers;
  ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 4, y - 52 + bob); ctx.lineTo(x - 12, y - 6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 8, y - 52 + bob); ctx.lineTo(x + 20, y - 6); ctx.stroke();
  ctx.fillStyle = '#3a2e24';
  ctx.fillRect(x - 24, y - 10, 24, 9);
  ctx.fillRect(x + 12, y - 10, 26, 9);
  // Coat.
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(x - 20, y - 46 + bob);
  ctx.quadraticCurveTo(x - 24, y - 96 + bob, x - 6, y - 104 + bob);
  ctx.lineTo(x + 16, y - 104 + bob);
  ctx.quadraticCurveTo(x + 26, y - 80 + bob, x + 20, y - 46 + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(x - 2, y - 102 + bob, 5, 54);
  // Scarf.
  ctx.fillStyle = mixColor('#e9c46a', '#9a7a4a', dark);
  ctx.beginPath();
  ctx.ellipse(x + 4, y - 104 + bob, 15, 7, 0.15, 0, Math.PI * 2);
  ctx.fill();
  const scarfTail = Math.sin(t * 2.2) * 5 - state.wind * 14;
  ctx.beginPath();
  ctx.moveTo(x - 8, y - 102 + bob);
  ctx.quadraticCurveTo(x - 26 + scarfTail, y - 88 + bob, x - 22 + scarfTail, y - 66 + bob);
  ctx.lineTo(x - 10, y - 70 + bob);
  ctx.closePath(); ctx.fill();
  // Head and hat.
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(x + 5, y - 122 + bob, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d4630';
  ctx.beginPath(); ctx.arc(x + 12, y - 124 + bob, 2.4, 0, Math.PI * 2); ctx.fill(); // eye
  ctx.strokeStyle = 'rgba(90,50,30,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x + 13, y - 114 + bob, 5, 0.2, Math.PI * 0.7); ctx.stroke(); // smile
  ctx.fillStyle = state.gear.has('hat') ? '#b23a48' : mixColor('#e9c46a', '#8a6d3f', dark);
  ctx.beginPath(); ctx.ellipse(x + 4, y - 134 + bob, 27, 7, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 13, y - 134 + bob);
  ctx.quadraticCurveTo(x - 10, y - 156 + bob, x + 5, y - 157 + bob);
  ctx.quadraticCurveTo(x + 20, y - 156 + bob, x + 21, y - 134 + bob);
  ctx.closePath(); ctx.fill();
  if (state.gear.has('hat')) {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(x + 18, y - 148 + bob, 4.5, 0, Math.PI * 2); ctx.fill();
  }

  // Rod: a bent quadratic from hand to tip.
  const { hand, tip, bend } = rodTip(state, t);
  const ctrl = {
    x: (hand.x + tip.x) / 2 + bend * 26,
    y: (hand.y + tip.y) / 2 - bend * 30,
  };
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hand.x - 22, hand.y + 16);
  ctx.lineTo(hand.x, hand.y);
  ctx.stroke();
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(hand.x, hand.y);
  ctx.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tip.y);
  ctx.stroke();
  ctx.lineCap = 'butt';
  // Reel.
  ctx.fillStyle = '#8a94a0';
  ctx.beginPath(); ctx.arc(hand.x - 4, hand.y + 12, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d6a74';
  ctx.beginPath(); ctx.arc(hand.x - 4, hand.y + 12, 4.5, 0, Math.PI * 2); ctx.fill();
  // Arms to the rod.
  ctx.strokeStyle = coat;
  ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 12, y - 96 + bob);
  ctx.quadraticCurveTo(x + 34, y - 82 + bob, hand.x, hand.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 6, y - 92 + bob);
  ctx.quadraticCurveTo(x + 26, y - 66 + bob, hand.x - 14, hand.y + 10);
  ctx.stroke();
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(hand.x, hand.y, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.lineCap = 'butt';
  return { hand, tip };
}

// Line from rod tip to a point, sagging when slack, straight and coloured
// when under tension.
export function drawLine(ctx, tip, to, tension = 0) {
  const dist = Math.hypot(to.x - tip.x, to.y - tip.y);
  const sag = clamp(dist * 0.16 * (1 - tension), 0, 90);
  const mid = { x: (tip.x + to.x) / 2, y: (tip.y + to.y) / 2 + sag };
  ctx.strokeStyle = tension > 0.82 ? 'rgba(255,90,70,0.95)'
    : tension > 0.55 ? 'rgba(255,205,110,0.95)'
    : 'rgba(245,250,252,0.85)';
  ctx.lineWidth = tension > 0.55 ? 2.2 : 1.6;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(mid.x, mid.y, to.x, to.y);
  ctx.stroke();
}

export function drawLure(ctx, state, t) {
  const lure = state.lure;
  if (!lure || !lure.active) return;
  const { x, y } = lure;
  const bob = lure.inWater ? Math.sin(t * 3.2) * 1.6 : 0;
  // Bobber.
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.arc(x, y + bob - 4, 7, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fdf6e3';
  ctx.beginPath(); ctx.arc(x, y + bob - 4, 7, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = '#3a3f45'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y + bob - 11); ctx.lineTo(x, y + bob - 20); ctx.stroke();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.arc(x, y + bob - 21, 3, 0, Math.PI * 2); ctx.fill();
  // The bait below: worm, spinner flash, moth, or jig by lure type.
  const by = lure.baitY ?? y + 46;
  ctx.strokeStyle = 'rgba(245,250,252,0.7)';
  ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(x, y + bob); ctx.lineTo(x, by); ctx.stroke();
  if (state.lureId === 'spinner') {
    ctx.save();
    ctx.translate(x, by);
    ctx.rotate(t * 9);
    ctx.fillStyle = '#e9c46a';
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c98a1e';
    ctx.beginPath(); ctx.ellipse(0, 0, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else if (state.lureId === 'moth') {
    const flap = Math.sin(t * 16) * 0.7;
    ctx.fillStyle = 'rgba(245,240,220,0.95)';
    for (const s of [-1, 1]) {
      ctx.save(); ctx.translate(x, by); ctx.rotate(s * (0.5 + flap * 0.4));
      ctx.beginPath(); ctx.ellipse(s * 10, 0, 11, 5.5, s * 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#8a7a63';
    ctx.beginPath(); ctx.ellipse(x, by, 4, 7, 0, 0, Math.PI * 2); ctx.fill();
  } else if (state.lureId === 'jig') {
    ctx.fillStyle = '#7d5ba6';
    ctx.beginPath(); ctx.ellipse(x, by, 6, 10, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b8a6d9'; ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 3, by + 7);
      ctx.quadraticCurveTo(x + i * 5, by + 18, x + i * 4 + Math.sin(t * 5 + i) * 3, by + 26);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = '#c96f8a';
    ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const px = x + Math.sin(i * 1.4 + t * 4) * 5;
      const py = by - 8 + i * 3;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
  // Hook glint.
  ctx.strokeStyle = 'rgba(220,230,235,0.9)';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(x + 3, by + 12, 5, Math.PI * 0.9, Math.PI * 2.1); ctx.stroke();
}
