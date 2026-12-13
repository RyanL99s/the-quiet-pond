// Drawing a fish that looks like its species: body silhouette, tail wag,
// fins, pattern (stripes, spots, scales, glow, whiskers) and a gilded
// variant. All canvas paths, no images.

export function fishLength(species, sizeRoll) {
  // sizeRoll 0..1 across the species' size range, in "pond units".
  const [lo, hi] = species.size;
  return (lo + (hi - lo) * sizeRoll) * 34 * (species.long || 1);
}

export function drawFish(ctx, fish, t, opts = {}) {
  const { species, sizeRoll = 0.5, gilded = false } = fish;
  const len = (opts.length || fishLength(species, sizeRoll));
  const bodyH = len * (species.long ? 0.2 : 0.34);
  const dir = fish.dir || 1;
  const wag = Math.sin(t * (opts.wagSpeed || 6) + (fish.phase || 0)) * 0.16;
  const body = gilded ? '#e9b949' : species.body;
  const belly = gilded ? '#fff3c4' : species.belly;
  const fin = gilded ? '#c98a1e' : species.fin;

  ctx.save();
  ctx.translate(fish.x, fish.y);
  ctx.rotate((fish.angle || 0) * dir);
  ctx.scale(dir, 1);
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;

  if (species.pattern === 'glow' || gilded) {
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, len * 0.75);
    glow.addColorStop(0, gilded ? 'rgba(255,214,90,0.5)' : 'rgba(190,220,255,0.45)');
    glow.addColorStop(1, 'rgba(190,220,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, len * 0.75, 0, Math.PI * 2); ctx.fill();
  }

  // Tail fin, wagging from the peduncle.
  ctx.save();
  ctx.translate(-len * 0.42, 0);
  ctx.rotate(wag);
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-len * 0.2, -bodyH * 0.68, -len * 0.26, -bodyH * 0.78);
  ctx.quadraticCurveTo(-len * 0.15, 0, -len * 0.26, bodyH * 0.78);
  ctx.quadraticCurveTo(-len * 0.2, bodyH * 0.68, 0, 0);
  ctx.fill();
  ctx.restore();

  // Dorsal fin.
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.18, -bodyH * 0.42);
  ctx.quadraticCurveTo(len * 0.02, -bodyH * 0.95, len * 0.2, -bodyH * 0.4);
  ctx.quadraticCurveTo(0, -bodyH * 0.3, -len * 0.18, -bodyH * 0.42);
  ctx.fill();

  // Body: a tapered almond, nose at +x.
  const bodyPath = new Path2D();
  bodyPath.moveTo(len * 0.5, 0);
  bodyPath.bezierCurveTo(len * 0.34, -bodyH * 0.62, -len * 0.1, -bodyH * 0.58, -len * 0.46, -bodyH * 0.14);
  bodyPath.lineTo(-len * 0.46, bodyH * 0.14);
  bodyPath.bezierCurveTo(-len * 0.1, bodyH * 0.58, len * 0.34, bodyH * 0.62, len * 0.5, 0);
  const grad = ctx.createLinearGradient(0, -bodyH * 0.6, 0, bodyH * 0.6);
  grad.addColorStop(0, body);
  grad.addColorStop(0.55, body);
  grad.addColorStop(1, belly);
  ctx.fillStyle = grad;
  ctx.fill(bodyPath);

  // Pattern, clipped to the body.
  ctx.save();
  ctx.clip(bodyPath);
  if (species.pattern === 'stripes') {
    ctx.fillStyle = 'rgba(30,45,30,0.35)';
    for (let i = 0; i < 5; i++) {
      const x = len * (0.28 - i * 0.16);
      ctx.beginPath();
      ctx.ellipse(x, 0, len * 0.035, bodyH * 0.62, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'spots') {
    ctx.fillStyle = 'rgba(40,30,20,0.4)';
    const spots = [[0.3, -0.2], [0.12, 0.15], [-0.05, -0.28], [-0.2, 0.05], [0.2, -0.35], [-0.32, -0.15], [0.02, 0.32]];
    for (const [sx, sy] of spots) {
      ctx.beginPath();
      ctx.arc(len * sx, bodyH * sy, len * 0.035, 0, Math.PI * 2);
      ctx.fill();
    }
    if (species.id === 'emberfin') {
      ctx.fillStyle = 'rgba(255,190,90,0.55)';
      ctx.beginPath(); ctx.arc(len * 0.05, 0, len * 0.16, 0, Math.PI * 2); ctx.fill();
    }
  } else if (species.pattern === 'scales') {
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = Math.max(1, len * 0.012);
    for (let row = -2; row <= 2; row++) {
      for (let i = 0; i < 6; i++) {
        const x = len * (0.32 - i * 0.13) + (row % 2) * len * 0.05;
        ctx.beginPath();
        ctx.arc(x, bodyH * row * 0.24, len * 0.07, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      }
    }
  } else if (species.pattern === 'glow') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(len * (0.3 - i * 0.18), Math.sin(i * 2.1) * bodyH * 0.18, len * 0.028, 0, Math.PI * 2);
      ctx.fill();
    }
    if (species.id === 'lanternkoi') {
      ctx.fillStyle = 'rgba(217,107,67,0.8)';
      ctx.beginPath(); ctx.ellipse(len * 0.12, -bodyH * 0.15, len * 0.16, bodyH * 0.3, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-len * 0.24, bodyH * 0.1, len * 0.1, bodyH * 0.24, -0.3, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Lateral line sheen.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = Math.max(1, len * 0.014);
  ctx.beginPath();
  ctx.moveTo(len * 0.44, bodyH * 0.05);
  ctx.quadraticCurveTo(0, bodyH * 0.16, -len * 0.44, 0);
  ctx.stroke();
  ctx.restore();

  // Pectoral fin, rowing.
  ctx.save();
  ctx.translate(len * 0.18, bodyH * 0.22);
  ctx.rotate(0.5 + Math.sin(t * 7 + (fish.phase || 0)) * 0.35);
  ctx.fillStyle = fin;
  ctx.globalAlpha *= 0.9;
  ctx.beginPath();
  ctx.ellipse(-len * 0.06, bodyH * 0.12, len * 0.08, bodyH * 0.15, 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Gill curve and eye.
  ctx.strokeStyle = 'rgba(20,30,30,0.35)';
  ctx.lineWidth = Math.max(1, len * 0.016);
  ctx.beginPath();
  ctx.arc(len * 0.3, 0, bodyH * 0.42, -Math.PI * 0.42, Math.PI * 0.42);
  ctx.stroke();
  const eyeR = Math.max(2, len * 0.035);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(len * 0.36, -bodyH * 0.16, eyeR * 1.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#17242b';
  ctx.beginPath(); ctx.arc(len * 0.37, -bodyH * 0.16, eyeR * 0.72, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(len * 0.385, -bodyH * 0.2, eyeR * 0.28, 0, Math.PI * 2); ctx.fill();

  // Mouth.
  ctx.strokeStyle = 'rgba(20,30,30,0.55)';
  ctx.lineWidth = Math.max(1.2, len * 0.018);
  ctx.beginPath();
  if (opts.mouthOpen) {
    ctx.ellipse(len * 0.485, bodyH * 0.06, len * 0.035, bodyH * 0.13, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(90,40,40,0.85)';
    ctx.fill();
  } else {
    ctx.arc(len * 0.47, bodyH * 0.04, len * 0.035, Math.PI * 0.1, Math.PI * 0.75);
    ctx.stroke();
  }

  if (species.pattern === 'whiskers') {
    ctx.strokeStyle = 'rgba(230,235,245,0.8)';
    ctx.lineWidth = Math.max(1.2, len * 0.014);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(len * 0.47, bodyH * 0.1 * s);
      ctx.quadraticCurveTo(len * 0.62, bodyH * 0.34 * s, len * 0.7, bodyH * 0.2 * s + Math.sin(t * 3 + s) * 3);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(len * 0.45, bodyH * 0.16 * s);
      ctx.quadraticCurveTo(len * 0.56, bodyH * 0.5 * s, len * 0.62, bodyH * 0.52 * s);
      ctx.stroke();
    }
  }

  ctx.restore();
  return len;
}

// A dark silhouette for log entries not yet caught.
export function drawSilhouette(ctx, species, x, y, length) {
  ctx.save();
  ctx.globalAlpha = 0.85;
  const ghost = { ...species, body: '#41586a', belly: '#41586a', fin: '#33485a', pattern: 'plain' };
  drawFish(ctx, { species: ghost, x, y, dir: 1, sizeRoll: 0.5, phase: 0 }, 0, { length, wagSpeed: 0 });
  ctx.restore();
}
