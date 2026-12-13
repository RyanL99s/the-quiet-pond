// The Quiet Pond — a complete fishing day in one canvas.
// Cast with a charged throw, read the nibble, strike on the red mark, then
// fight the fish on line tension: reel in the sweet zone, lean against its
// runs, and land it for the log, the creel, or the market list. Three
// spots, twelve species that keep their own hours, lures and gear that
// change the cast, and a clock that turns dawn into dusk.

import { SPECIES, SPOTS, LURES, GEAR, speciesById } from './pond-data.js';
import { makeRng, clamp, lerp } from './rng.js';
import { drawFish, fishLength } from './fish-art.js';
import {
  W, H, WATER_Y, FLOOR_Y, DOCK_END,
  drawSky, drawWater, drawSurface, drawDock, drawAngler, drawLine, drawLure, rodTip,
} from './scene.js';
import {
  drawHud, drawTitle, drawCatchCard, drawDayEnd, drawPanel,
  drawPowerMeter, drawTensionGauge, drawBiteMark, creelValue, panel, FONT, SANS,
} from './ui.js';
import { ensureAudio, toggleMute, sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const rng = makeRng(params.get('seed') || 'quiet-pond');
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const state = {
  mode: 'title', // title | idle | charging | casting | waiting | fighting | landing | catch | dayEnd
  overlay: null, // log | shop | help
  paused: false,
  hour: 6.4, day: 1, wind: 0.2,
  coins: 30, creel: [], caughtTotal: 0, released: 0, karma: 0,
  dayCaught: 0, dayCreelValue: 0, dayQuestCoins: 0,
  log: {}, gear: new Set(), ownedLures: new Set(['worm']), lureId: 'worm',
  spot: 'reeds', quests: [],
  mouse: { x: W / 2, y: H / 2 }, buttons: [],
  aimAngle: -0.72, power: 0, powerDir: 1, rodBend: 0, lean: 0,
  lure: { active: false, x: 0, y: WATER_Y, baitY: WATER_Y + 60, inWater: false, vx: 0, vy: 0 },
  fish: [], visitor: null, fight: null, catchCard: null,
  waitTimer: 0, bitePhase: null, biteTimer: 0, nibblesLeft: 0,
  message: '', messageT: 0, hint: '', particles: [], jumper: null,
  keys: new Set(), pressHeld: false, reelHeld: false,
  shot: SHOT,
};

let t = 0;
let lastBird = 0;

// ---------- setup ----------

function saveGame() {
  if (SHOT) return;
  try {
    localStorage.setItem('quiet-pond-save', JSON.stringify({
      coins: state.coins, day: state.day, caughtTotal: state.caughtTotal,
      released: state.released, log: state.log,
      gear: [...state.gear], ownedLures: [...state.ownedLures], lureId: state.lureId,
    }));
  } catch { /* private mode: play on without saving */ }
}

function loadGame() {
  if (SHOT || params.has('reset')) return;
  try {
    const raw = localStorage.getItem('quiet-pond-save');
    if (!raw) return;
    const save = JSON.parse(raw);
    state.coins = save.coins ?? state.coins;
    state.day = save.day ?? 1;
    state.caughtTotal = save.caughtTotal ?? 0;
    state.released = save.released ?? 0;
    state.log = save.log || {};
    state.gear = new Set(save.gear || []);
    state.ownedLures = new Set(save.ownedLures || ['worm']);
    state.lureId = save.lureId || 'worm';
  } catch { /* a corrupt save should never stop the fishing */ }
}

function makeQuests() {
  const pool = SPECIES.filter((s) => s.rarity >= 0.24);
  const chosen = [];
  while (chosen.length < 3) {
    const sp = rng.weighted(pool.map((s) => ({ s, weight: s.rarity }))).s;
    if (!chosen.includes(sp)) chosen.push(sp);
  }
  state.quests = chosen.map((sp) => {
    const need = sp.rarity > 0.7 ? rng.int(2, 3) : sp.rarity > 0.4 ? rng.int(1, 2) : 1;
    return { speciesId: sp.id, need, have: 0, reward: Math.round(sp.value * need * 0.9) + 18, done: false };
  });
}

function speciesWeight(sp, baitDepth01) {
  if (!sp.spots.includes(state.spot)) return 0;
  const [h0, h1] = sp.hours;
  const hourFit = state.hour >= h0 && state.hour <= h1 ? 1
    : Math.max(0.04, 1 - Math.min(Math.abs(state.hour - h0), Math.abs(state.hour - h1)) * 0.45);
  const depthFit = baitDepth01 === undefined ? 1
    : Math.max(0.12, 1 - Math.abs(sp.depth - baitDepth01) * 1.5);
  const lure = LURES.find((l) => l.id === state.lureId);
  let weight = sp.rarity * hourFit * depthFit;
  if (sp.rarity < 0.4) weight *= 1 + lure.rareBonus + state.karma * 0.02;
  if (state.gear.has('lantern') && state.hour > 17) weight *= 1.35;
  return weight;
}

function pickSpecies(baitDepth01) {
  const options = SPECIES
    .map((s) => ({ s, weight: speciesWeight(s, baitDepth01) }))
    .filter((o) => o.weight > 0);
  if (!options.length) return SPECIES[1];
  return rng.weighted(options).s;
}

function makeFishEntity(sp, x, y) {
  const gildedChance = (state.gear.has('hat') ? 0.04 : 0.02) + state.karma * 0.001;
  return {
    species: sp, x, y,
    dir: rng.chance(0.5) ? 1 : -1,
    sizeRoll: Math.pow(rng.next(), 1.4),
    gilded: rng.chance(gildedChance),
    phase: rng.range(0, Math.PI * 2),
    angle: 0, speed: rng.range(16, 34), targetY: y, turnTimer: rng.range(2, 6),
  };
}

function spawnAmbient() {
  state.fish = [];
  for (let i = 0; i < 8; i++) {
    const sp = pickSpecies();
    const y = WATER_Y + 50 + sp.depth * (FLOOR_Y - WATER_Y - 110) + rng.range(-26, 26);
    state.fish.push(makeFishEntity(sp, rng.range(400, 1170), clamp(y, WATER_Y + 36, FLOOR_Y - 34)));
  }
}

function setMessage(text, seconds = 2.6) {
  state.message = text;
  state.messageT = seconds;
}

function splash(x, y, count = 16, power = 1) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      kind: 'drop', x, y,
      vx: rng.range(-70, 70) * power, vy: rng.range(-190, -60) * power,
      life: rng.range(0.35, 0.7), maxLife: 0.7, r: rng.range(1.6, 3.6),
    });
  }
  state.particles.push({ kind: 'ring', x, y: y + 3, r: 6, life: 0.9, maxLife: 0.9 });
  state.particles.push({ kind: 'ring', x, y: y + 3, r: 2, life: 1.2, maxLife: 1.2 });
}

function bubbles(x, y, count = 5) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      kind: 'bubble', x: x + rng.range(-14, 14), y: y + rng.range(-6, 6),
      vx: rng.range(-6, 6), vy: rng.range(-46, -26),
      life: rng.range(0.8, 1.6), maxLife: 1.6, r: rng.range(1.6, 4),
    });
  }
}

// ---------- the cast ----------

function startCharge() {
  state.mode = 'charging';
  state.power = 0;
  state.powerDir = 1;
}

function releaseCast() {
  const { tip } = rodTip(state, t);
  const rodBonus = state.gear.has('rod3') ? 1.22 : state.gear.has('rod2') ? 1.11 : 1;
  const speed = (470 + state.power * 640) * rodBonus;
  state.lure = {
    active: true, inWater: false,
    x: tip.x, y: tip.y,
    vx: Math.cos(state.aimAngle) * speed,
    vy: Math.sin(state.aimAngle) * speed,
    baitY: WATER_Y + 60,
  };
  state.mode = 'casting';
  state.rodBend = 0.7;
  sfx.cast();
}

function landLure() {
  const lure = state.lure;
  lure.y = WATER_Y;
  lure.inWater = true;
  splash(lure.x, WATER_Y, 18, 0.9);
  sfx.splash();
  if (lure.x < DOCK_END + 26) {
    setMessage('Too close to the dock — cast further out.');
    retrieveLure();
    return;
  }
  const spot = SPOTS.find((s) => s.id === state.spot);
  const lureType = LURES.find((l) => l.id === state.lureId);
  const depth01 = clamp(0.34 + lureType.depthBias, 0.08, spot.depth);
  lure.baitY = WATER_Y + 34 + depth01 * (FLOOR_Y - WATER_Y - 80);
  lure.depth01 = depth01;
  state.mode = 'waiting';
  state.visitor = null;
  state.bitePhase = null;
  state.waitTimer = rng.range(2.2, 5.2) / lureType.biteSpeed;
  bubbles(lure.x, lure.baitY, 4);
}

function retrieveLure() {
  state.lure.active = false;
  state.visitor = null;
  state.bitePhase = null;
  state.mode = 'idle';
}

// ---------- the bite ----------

function summonVisitor() {
  const baitDepth01 = clamp((state.lure.baitY - WATER_Y) / (FLOOR_Y - WATER_Y), 0, 1);
  const sp = pickSpecies(baitDepth01);
  const fromLeft = state.lure.x > 760;
  const visitor = makeFishEntity(sp,
    clamp(state.lure.x + (fromLeft ? -300 : 300), 360, 1190),
    clamp(WATER_Y + 40 + sp.depth * (FLOOR_Y - WATER_Y - 90), WATER_Y + 40, FLOOR_Y - 40));
  visitor.dir = fromLeft ? 1 : -1;
  state.visitor = visitor;
  state.bitePhase = 'approach';
  state.nibblesLeft = rng.int(1, 3);
  state.biteTimer = 0;
}

function updateVisitor(dt) {
  const v = state.visitor;
  if (!v) return;
  const bait = { x: state.lure.x, y: state.lure.baitY };
  const mouthX = v.x + v.dir * fishLength(v.species, v.sizeRoll) * 0.5;
  const dx = bait.x - mouthX;
  const dy = bait.y - v.y;
  const dist = Math.hypot(dx, dy);

  if (state.bitePhase === 'approach') {
    const speed = 62 + v.species.curiosity * 66;
    v.dir = dx >= 0 ? 1 : -1;
    v.x += clamp(dx, -speed * dt, speed * dt);
    v.y += clamp(dy, -speed * 0.7 * dt, speed * 0.7 * dt);
    v.angle = clamp(dy * 0.004, -0.3, 0.3);
    if (dist < 26) {
      state.bitePhase = 'inspect';
      state.biteTimer = rng.range(0.9, 2.0) / v.species.curiosity;
    }
  } else if (state.bitePhase === 'inspect') {
    // Circle the bait, nosing in and backing off.
    const orbit = Math.sin(t * 1.7 + v.phase) * 30;
    v.x += ((bait.x - v.dir * (fishLength(v.species, v.sizeRoll) * 0.5 + 22 + orbit)) - v.x) * dt * 2.4;
    v.y += ((bait.y + Math.sin(t * 2.3 + v.phase) * 9) - v.y) * dt * 2.4;
    state.biteTimer -= dt;
    if (state.biteTimer <= 0) {
      if (state.nibblesLeft > 0) {
        state.nibblesLeft--;
        state.bitePhase = 'nibble';
        state.biteTimer = 0.55;
        state.lure.dip = 9;
        splash(state.lure.x, WATER_Y, 5, 0.45);
        bubbles(bait.x, bait.y, 3);
        sfx.nibble();
      } else {
        state.bitePhase = 'bite';
        state.biteTimer = 0.62 + v.species.curiosity * 0.3;
        state.biteWindow = state.biteTimer;
        state.lure.dip = 20;
        splash(state.lure.x, WATER_Y, 13, 0.8);
        sfx.bite();
      }
    }
  } else if (state.bitePhase === 'nibble') {
    v.x += (bait.x - v.dir * fishLength(v.species, v.sizeRoll) * 0.5 - v.x) * dt * 7;
    v.y += (bait.y - v.y) * dt * 7;
    state.biteTimer -= dt;
    if (state.biteTimer <= 0) {
      state.bitePhase = 'inspect';
      state.biteTimer = rng.range(0.7, 1.7) / v.species.curiosity;
    }
  } else if (state.bitePhase === 'bite') {
    v.x += (bait.x - v.dir * fishLength(v.species, v.sizeRoll) * 0.48 - v.x) * dt * 10;
    v.y += (bait.y - v.y) * dt * 10;
    state.biteTimer -= dt;
    if (state.biteTimer <= 0) {
      setMessage(`The ${v.species.name} spat the hook…`);
      sfx.escape();
      state.bitePhase = 'flee';
      state.biteTimer = 1.4;
    }
  } else if (state.bitePhase === 'flee') {
    v.x += -v.dir * 300 * dt;
    v.y += Math.sin(t * 9 + v.phase) * 40 * dt;
    bubbles(v.x, v.y, 1);
    state.biteTimer -= dt;
    if (state.biteTimer <= 0) {
      state.visitor = null;
      state.bitePhase = null;
      state.waitTimer = rng.range(2.4, 5.4);
    }
  }
}

function strike() {
  if (state.mode !== 'waiting') return;
  if (state.bitePhase === 'bite' && state.visitor) {
    const perfect = state.biteTimer > state.biteWindow * 0.62;
    startFight(state.visitor, perfect);
  } else if (state.bitePhase === 'nibble' || state.bitePhase === 'inspect') {
    setMessage('Too soon — you scared it off!');
    sfx.escape();
    state.bitePhase = 'flee';
    state.biteTimer = 1.2;
  }
}

// ---------- the fight ----------

function startFight(fish, perfect) {
  const sp = fish.species;
  state.mode = 'fighting';
  state.visitor = null;
  state.bitePhase = null;
  state.lure.active = false;
  state.fight = {
    fish, perfect,
    distance: clamp((fish.x - 320) / 830, 0.18, 1),
    stamina: clamp((0.5 + sp.fight * 0.55) * (0.75 + fish.sizeRoll * 0.5) - (perfect ? 0.14 : 0), 0.2, 1.15),
    tension: 0.5, integrity: 1, slackMeter: 0,
    runDir: 0, runTimer: rng.range(1.6, 3.2), runLeft: 0,
    reelClickT: 0, strainT: 0,
  };
  fish.y = clamp(fish.y, WATER_Y + 60, FLOOR_Y - 50);
  splash(fish.x, WATER_Y, 20, 1.1);
  sfx.hook();
  setMessage(perfect ? 'Perfect hook!' : `Hooked a ${sp.name}!`, 1.8);
}

function updateFight(dt) {
  const fight = state.fight;
  const fish = fight.fish;
  const sp = fish.species;
  const sweetTop = state.gear.has('line2') ? 0.9 : 0.82;
  const rodEase = state.gear.has('rod3') ? 0.78 : state.gear.has('rod2') ? 0.9 : 1;

  // Runs: the fish bolts left or right; lean against it.
  fight.runTimer -= dt;
  if (fight.runTimer <= 0 && fight.runLeft <= 0) {
    fight.runDir = rng.chance(0.5) ? 1 : -1;
    fight.runLeft = rng.range(1.1, 2.0);
    fight.runTimer = rng.range(2.4, 4.6) / (0.6 + sp.fight * 0.5);
    splash(fish.x, WATER_Y, 8, 0.7);
  }
  if (fight.runLeft > 0) {
    fight.runLeft -= dt;
    if (fight.runLeft <= 0) fight.runDir = 0;
  }
  const running = fight.runDir !== 0;
  const leanMatch = running && state.lean === -fight.runDir;
  const leanWrong = running && state.lean === fight.runDir;

  const pull = (sp.fight * 0.34 + (running ? 0.5 : 0)) * (0.45 + fight.stamina * 0.7);
  if (state.reelHeld) fight.tension += dt * (0.62 * rodEase + pull * 0.55);
  else fight.tension -= dt * (0.78 - pull * 0.5);
  if (leanMatch) fight.tension -= dt * 0.42;
  if (leanWrong) fight.tension += dt * 0.3;
  fight.tension = clamp(fight.tension, 0, 1.15);
  state.rodBend = clamp(fight.tension, 0, 1) * 0.95;

  const inSweet = fight.tension >= 0.18 && fight.tension <= sweetTop;
  if (inSweet) {
    const drain = (state.reelHeld ? 0.105 : 0.045) * (1.18 - sp.fight * 0.42) * (leanMatch ? 1.35 : 1);
    fight.stamina -= dt * drain;
    if (state.reelHeld) {
      fight.distance -= dt * 0.085 * (state.gear.has('rod3') ? 1.25 : 1);
      fight.reelClickT -= dt;
      if (fight.reelClickT <= 0) { sfx.reelClick(); fight.reelClickT = 0.09; }
    }
  } else {
    fight.stamina -= dt * 0.012;
  }
  if (running && !inSweet) fight.distance += dt * 0.045 * sp.fight;
  if (fight.stamina <= 0) {
    fight.stamina = 0;
    if (state.reelHeld && fight.tension < sweetTop) fight.distance -= dt * 0.16;
  }

  if (fight.tension > sweetTop) {
    fight.integrity -= dt * (fight.tension - sweetTop) * (state.gear.has('line2') ? 1.0 : 1.7);
    fight.strainT -= dt;
    if (fight.strainT <= 0) { sfx.strain(); fight.strainT = 0.34; }
    if (fight.integrity <= 0) {
      sfx.snap();
      setMessage(`The line snapped! The ${sp.name} is gone…`, 3.2);
      endFightLost();
      return;
    }
  }
  if (fight.tension < 0.18) {
    fight.slackMeter += dt * (running ? 0.55 : 0.3);
    if (fight.slackMeter >= 1) {
      sfx.escape();
      setMessage(`Too much slack — the ${sp.name} spat the hook.`, 3.2);
      endFightLost();
      return;
    }
  } else {
    fight.slackMeter = Math.max(0, fight.slackMeter - dt * 0.8);
  }

  // Fish position: distance maps to x, stamina to depth, thrashing angle.
  fish.x = 320 + fight.distance * 830 + Math.sin(t * 2.6 + fish.phase) * 14
    + (running ? fight.runDir * 26 : 0);
  const targetY = lerp(WATER_Y + 74, FLOOR_Y - 90, clamp(fight.stamina, 0, 1) * sp.depth + 0.12);
  fish.y += (targetY - fish.y) * dt * 1.6;
  fish.dir = running ? fight.runDir : (Math.sin(t * 1.8 + fish.phase) > 0 ? 1 : -1);
  fish.angle = Math.sin(t * 7 + fish.phase) * 0.22 * (0.4 + fight.tension);
  if (fish.y < WATER_Y + 96 && rng.chance(dt * 2.2)) splash(fish.x, WATER_Y, 7, 0.65);
  if (rng.chance(dt * 3)) bubbles(fish.x, fish.y, 2);

  if (fight.distance <= 0.02) landFish();
}

function endFightLost() {
  state.fight = null;
  state.mode = 'idle';
  state.rodBend = 0;
  spawnAmbient();
}

function landFish() {
  const fight = state.fight;
  const fish = fight.fish;
  const sp = fish.species;
  const kg = lerp(sp.kg[0], sp.kg[1], Math.pow(fish.sizeRoll, 1.3));
  const cm = Math.round(lerp(9, 68, fish.sizeRoll) * (sp.size[1] / 3));
  let value = Math.round(sp.value * (0.55 + fish.sizeRoll * 1.15));
  if (fish.gilded) value *= 5;
  state.catchCard = { fish, kg, cm, value, perfect: fight.perfect, landT: 0 };
  state.mode = 'landing';
  state.fight = null;
  sfx.land();
  splash(fish.x, WATER_Y, 26, 1.3);

  // Log and market list count the catch the moment it lands.
  const entry = state.log[sp.id] || { count: 0, bestKg: 0, gilded: 0 };
  entry.count++;
  entry.bestKg = Math.max(entry.bestKg, kg);
  if (fish.gilded) entry.gilded++;
  state.log[sp.id] = entry;
  state.caughtTotal++;
  state.dayCaught++;
  for (const quest of state.quests) {
    if (!quest.done && quest.speciesId === sp.id) {
      quest.have++;
      if (quest.have >= quest.need) {
        quest.done = true;
        state.coins += quest.reward;
        state.dayQuestCoins += quest.reward;
        setTimeout(() => { setMessage(`Market list done: +◉ ${quest.reward}`); sfx.quest(); }, 900);
      }
    }
  }
  statusEl.textContent = `Caught a ${fish.gilded ? 'gilded ' : ''}${sp.name}, ${kg.toFixed(2)} kilograms.`;
  saveGame();
}

function resolveCatch(keep) {
  const card = state.catchCard;
  if (!card) return;
  if (keep) {
    state.creel.push({ speciesId: card.fish.species.id, value: card.value, kg: card.kg, gilded: card.fish.gilded });
    setMessage(`${card.fish.species.name} into the creel.`);
  } else {
    state.released++;
    state.karma = Math.min(12, state.karma + 1 + (card.fish.species.rarity < 0.3 ? 2 : 0));
    setMessage('Released. The pond remembers kindness.');
    splash(DOCK_END + 60, WATER_Y, 14, 0.8);
    sfx.splash();
  }
  state.catchCard = null;
  state.mode = 'idle';
  state.rodBend = 0;
  spawnAmbient();
  saveGame();
}

// ---------- day cycle ----------

function endDay() {
  state.dayCreelValue = creelValue(state);
  state.coins += state.dayCreelValue;
  state.creel = [];
  state.mode = 'dayEnd';
  state.lure.active = false;
  state.visitor = null;
  state.fight = null;
  sfx.coin();
  saveGame();
}

function startDay() {
  state.day++;
  state.hour = 6.2;
  state.dayCaught = 0;
  state.dayCreelValue = 0;
  state.dayQuestCoins = 0;
  state.mode = 'idle';
  makeQuests();
  spawnAmbient();
  setMessage(`Day ${state.day} — the pond is waking up.`);
  saveGame();
}

function switchSpot(spotId) {
  if (state.spot === spotId) return;
  state.spot = spotId;
  if (state.mode === 'waiting') retrieveLure();
  spawnAmbient();
  const spot = SPOTS.find((s) => s.id === spotId);
  setMessage(`${spot.name} — ${spot.blurb}`, 3);
}

// ---------- shop actions ----------

function sellCreel() {
  if (!state.creel.length) { sfx.deny(); return; }
  const value = creelValue(state);
  state.coins += value;
  state.creel = [];
  setMessage(`Sold the creel for ◉ ${value}.`);
  sfx.coin();
  saveGame();
}

function buyLure(id) {
  const lure = LURES.find((l) => l.id === id);
  if (state.ownedLures.has(id)) {
    state.lureId = id;
    setMessage(`${lure.name} tied on.`);
    sfx.buy();
  } else if (state.coins >= lure.price) {
    state.coins -= lure.price;
    state.ownedLures.add(id);
    state.lureId = id;
    setMessage(`Bought the ${lure.name}.`);
    sfx.buy();
  } else {
    setMessage(`Not enough coins for the ${lure.name}.`);
    sfx.deny();
  }
  saveGame();
}

function buyGear(id) {
  const gear = GEAR.find((g) => g.id === id);
  if (state.gear.has(id)) return;
  if (id === 'rod3' && !state.gear.has('rod2')) { setMessage('The Willow Rod comes first.'); sfx.deny(); return; }
  if (state.coins < gear.price) { setMessage(`Not enough coins for the ${gear.name}.`); sfx.deny(); return; }
  state.coins -= gear.price;
  state.gear.add(id);
  setMessage(`${gear.name} is yours.`);
  sfx.buy();
  saveGame();
}

// ---------- update ----------

function updateAmbient(dt) {
  for (const fish of state.fish) {
    fish.turnTimer -= dt;
    if (fish.turnTimer <= 0) {
      fish.turnTimer = rng.range(2.5, 6.5);
      if (rng.chance(0.45)) fish.dir *= -1;
      const sp = fish.species;
      fish.targetY = clamp(WATER_Y + 46 + sp.depth * (FLOOR_Y - WATER_Y - 100) + rng.range(-34, 34),
        WATER_Y + 38, FLOOR_Y - 36);
    }
    fish.x += fish.dir * fish.speed * dt;
    fish.y += clamp(fish.targetY - fish.y, -18 * dt, 18 * dt) + Math.sin(t * 1.9 + fish.phase) * 6 * dt;
    fish.angle = Math.sin(t * 2.2 + fish.phase) * 0.07;
    if (fish.x > 1210) fish.dir = -1;
    if (fish.x < 350) fish.dir = 1;
    if (rng.chance(dt * 0.25)) bubbles(fish.x + fish.dir * 20, fish.y - 6, 1);
  }
  // An occasional fish jumps clear of the surface.
  if (!state.jumper && rng.chance(dt * 0.14)) {
    const sp = pickSpecies(0.2);
    state.jumper = {
      species: sp, x: rng.range(480, 1100), y: WATER_Y, dir: rng.chance(0.5) ? 1 : -1,
      sizeRoll: rng.range(0.2, 0.7), gilded: false, phase: rng.range(0, 6), angle: 0, jumpT: 0,
    };
    splash(state.jumper.x, WATER_Y, 9, 0.7);
  }
  if (state.jumper) {
    const j = state.jumper;
    j.jumpT += dt * 1.5;
    j.x += j.dir * 130 * dt;
    j.y = WATER_Y - Math.sin(Math.min(j.jumpT, 1) * Math.PI) * 92;
    j.angle = (0.5 - Math.min(j.jumpT, 1)) * 1.5;
    if (j.jumpT >= 1) {
      splash(j.x, WATER_Y, 11, 0.8);
      state.jumper = null;
    }
  }
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.life -= dt;
    if (p.kind === 'drop') {
      p.vy += 640 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    } else if (p.kind === 'ring') {
      p.r += 46 * dt;
    } else if (p.kind === 'bubble') {
      p.x += (p.vx + Math.sin(t * 6 + p.y * 0.05) * 8) * dt;
      p.y += p.vy * dt;
      if (p.y < WATER_Y + 6) p.life = 0;
    }
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

function update(dt) {
  state.messageT = Math.max(0, state.messageT - dt);
  if (state.paused || state.overlay) return;

  const playing = ['idle', 'charging', 'casting', 'waiting', 'fighting'].includes(state.mode);
  if (playing && !SHOT) {
    state.hour += dt * (14 / 480); // a full day in about eight minutes
    if (state.hour >= 20) { state.hour = 20; endDay(); return; }
  }
  state.wind = Math.sin(t * 0.05) * 0.7 + Math.sin(t * 0.013 + 2) * 0.45;
  if (t - lastBird > rng.range(7, 15) && state.hour < 18.5 && state.mode !== 'title') {
    lastBird = t;
    sfx.bird();
  }

  updateAmbient(dt);
  updateParticles(dt);

  // Lean from A/D or arrows.
  state.lean = (state.keys.has('KeyD') || state.keys.has('ArrowRight') ? 1 : 0)
    - (state.keys.has('KeyA') || state.keys.has('ArrowLeft') ? 1 : 0);

  if (state.mode === 'idle') {
    state.rodBend += ((state.reelHeld ? 0.2 : 0.06) - state.rodBend) * dt * 4;
    if (state.keys.has('ArrowUp')) state.aimAngle = clamp(state.aimAngle - dt * 0.9, -1.25, -0.15);
    if (state.keys.has('ArrowDown')) state.aimAngle = clamp(state.aimAngle + dt * 0.9, -1.25, -0.15);
  } else if (state.mode === 'charging') {
    state.power += state.powerDir * dt * 0.85;
    if (state.power >= 1) { state.power = 1; state.powerDir = -1; }
    if (state.power <= 0) { state.power = 0; state.powerDir = 1; }
    state.rodBend = 0.15 + state.power * 0.45;
  } else if (state.mode === 'casting') {
    const lure = state.lure;
    lure.vy += 900 * dt;
    lure.vx += state.wind * 46 * dt;
    lure.x += lure.vx * dt;
    lure.y += lure.vy * dt;
    state.rodBend = Math.max(0.08, state.rodBend - dt * 1.6);
    if (lure.y >= WATER_Y && lure.vy > 0) landLure();
    if (lure.x > W + 40) { setMessage('That one sailed clean over the pond!'); retrieveLure(); }
  } else if (state.mode === 'waiting') {
    const lure = state.lure;
    const spot = SPOTS.find((s) => s.id === state.spot);
    lure.dip = Math.max(0, (lure.dip || 0) - dt * 26);
    lure.y = WATER_Y + (lure.dip || 0) * 0.55;
    lure.x += (state.wind * 3 + spot.current * 4) * dt;
    // Depth control and gentle retrieve.
    const maxBaitY = WATER_Y + 34 + spot.depth * (FLOOR_Y - WATER_Y - 80);
    if (state.keys.has('KeyW') || state.keys.has('ArrowUp')) lure.baitY -= 150 * dt;
    if (state.keys.has('KeyS') || state.keys.has('ArrowDown')) lure.baitY += 150 * dt;
    if (state.reelHeld && state.bitePhase !== 'bite') {
      lure.x -= 58 * dt;
      lure.baitY -= 26 * dt;
    }
    lure.baitY = clamp(lure.baitY, WATER_Y + 30, maxBaitY);
    lure.x = clamp(lure.x, DOCK_END - 10, 1216);
    state.rodBend = 0.12 + (lure.dip || 0) * 0.016;
    if (lure.x <= DOCK_END + 8) {
      setMessage('Reeled in. Cast again when ready.');
      retrieveLure();
      return;
    }
    if (!state.visitor) {
      state.waitTimer -= dt;
      if (state.waitTimer <= 0) summonVisitor();
    } else {
      updateVisitor(dt);
    }
  } else if (state.mode === 'fighting') {
    updateFight(dt);
  } else if (state.mode === 'landing') {
    const card = state.catchCard;
    card.landT += dt * 1.15;
    const fish = card.fish;
    const from = { x: 340, y: WATER_Y + 30 };
    const to = { x: 150, y: WATER_Y - 70 };
    const k = Math.min(card.landT, 1);
    fish.x = lerp(from.x, to.x, k);
    fish.y = lerp(from.y, to.y, k) - Math.sin(k * Math.PI) * 130;
    fish.angle = (0.5 - k) * 1.2;
    fish.dir = -1;
    state.rodBend = 0.5 * (1 - k);
    if (card.landT >= 1) {
      state.mode = 'catch';
      sfx.catchJingle(card.fish.gilded || card.fish.species.rarity < 0.35);
    }
  }

  // Contextual hint.
  state.hint = {
    title: '',
    idle: 'Aim with the mouse — HOLD to charge the cast, release to throw',
    charging: 'Release in the white band for the far water!',
    casting: '',
    waiting: state.bitePhase === 'bite' ? 'STRIKE — click now!'
      : state.bitePhase === 'nibble' ? 'A nibble… wait for the red mark'
      : state.visitor ? 'Something is looking at your bait…'
      : 'W/S set depth · hold to reel in gently · wait for the bite',
    fighting: 'HOLD to reel · keep tension in the SWEET zone · lean A/D against the run',
    landing: '',
    catch: 'Keep it for the creel, or release it for luck',
    dayEnd: '',
  }[state.mode] || '';
}

// ---------- render ----------

function drawParticles() {
  for (const p of state.particles) {
    const alpha = clamp(p.life / p.maxLife, 0, 1);
    if (p.kind === 'drop') {
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = '#eaf6fb';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'ring') {
      ctx.globalAlpha = alpha * 0.55;
      ctx.strokeStyle = '#eaf6fb';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * 1.7, p.r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (p.kind === 'bubble') {
      ctx.globalAlpha = alpha * 0.65;
      ctx.strokeStyle = '#dff2fa';
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawDragonflies() {
  for (let i = 0; i < 3; i++) {
    const x = 520 + i * 240 + Math.sin(t * 0.7 + i * 2.4) * 90;
    const y = WATER_Y - 58 + Math.sin(t * 1.9 + i * 3.1) * 14;
    const flap = Math.sin(t * 42 + i) * 0.6;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(230,245,250,0.75)';
    for (const s of [-1, 1]) {
      ctx.save(); ctx.rotate(s * (0.35 + flap * 0.3));
      ctx.beginPath(); ctx.ellipse(s * 8, 0, 8.5, 2.4, s * 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = i === 1 ? '#c94f6d' : '#3e7fa0';
    ctx.beginPath(); ctx.ellipse(0, 0, 10, 2.4, 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function render() {
  state.buttons = [];
  const sky = drawSky(ctx, state, t);
  drawWater(ctx, state, t, sky);

  // Ambient fish, dimmer in murkier spots.
  const clarity = SPOTS.find((s) => s.id === state.spot).clarity;
  for (const fish of state.fish) {
    drawFish(ctx, fish, t, { alpha: 0.55 + clarity * 0.45 });
  }
  if (state.visitor) {
    drawFish(ctx, state.visitor, t, {
      mouthOpen: state.bitePhase === 'bite' || state.bitePhase === 'nibble',
      wagSpeed: state.bitePhase === 'flee' ? 13 : 6,
    });
  }
  if (state.fight) {
    drawFish(ctx, state.fight.fish, t, { wagSpeed: 11, mouthOpen: true });
  }
  if (state.mode === 'landing' && state.catchCard) {
    drawFish(ctx, state.catchCard.fish, t, { wagSpeed: 12 });
  }
  if (state.jumper) drawFish(ctx, state.jumper, t, { wagSpeed: 10 });

  drawSurface(ctx, state, t, sky);
  drawDock(ctx, state, t, sky);
  drawDragonflies();

  const { tip } = rodTip(state, t);
  if (state.lure.active) {
    drawLine(ctx, tip, { x: state.lure.x, y: state.lure.y - 18 },
      state.bitePhase === 'bite' ? 0.6 : 0.12);
    drawLure(ctx, state, t);
  } else if (state.fight) {
    const fish = state.fight.fish;
    drawLine(ctx, tip, { x: fish.x + fish.dir * 30, y: fish.y - 4 },
      clamp(state.fight.tension, 0, 1));
  } else if (state.mode === 'landing' && state.catchCard) {
    drawLine(ctx, tip, { x: state.catchCard.fish.x, y: state.catchCard.fish.y }, 0.5);
  } else if (state.mode !== 'title') {
    // Idle line dangling from the rod tip.
    drawLine(ctx, tip, { x: tip.x + 14 + Math.sin(t * 1.8) * 5, y: tip.y + 92 }, 0.05);
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.arc(tip.x + 14 + Math.sin(t * 1.8) * 5, tip.y + 96, 5, 0, Math.PI * 2); ctx.fill();
  }
  drawAngler(ctx, state, t, sky);
  drawParticles();

  if (state.bitePhase === 'bite' && state.lure.active) {
    drawBiteMark(ctx, state.lure.x, WATER_Y, t, true);
  } else if (state.bitePhase === 'nibble' && state.lure.active) {
    drawBiteMark(ctx, state.lure.x, WATER_Y, t, false);
  }

  if (state.mode !== 'title') drawHud(ctx, state, t);
  if (state.mode === 'charging') drawPowerMeter(ctx, state);
  if (state.mode === 'fighting') drawTensionGauge(ctx, state, t);
  if (state.mode === 'title') drawTitle(ctx, state, t);
  if (state.mode === 'catch') drawCatchCard(ctx, state, t);
  if (state.mode === 'dayEnd') drawDayEnd(ctx, state, t);
  drawPanel(ctx, state, t);

  if (state.paused) {
    ctx.fillStyle = 'rgba(16,28,34,0.55)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, W / 2 - 220, H / 2 - 90, 440, 180, 'rgba(24,38,44,0.95)');
    ctx.textAlign = 'center';
    ctx.font = `700 40px ${FONT}`;
    ctx.fillStyle = '#fdf6e3';
    ctx.fillText('Paused', W / 2, H / 2 - 12);
    ctx.font = `600 18px ${SANS}`;
    ctx.fillStyle = '#cfe0d8';
    ctx.fillText('Press P to keep fishing', W / 2, H / 2 + 34);
  }
}

// ---------- input ----------

function toGameCoords(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / W, rect.height / H);
  const ox = (rect.width - W * scale) / 2;
  const oy = (rect.height - H * scale) / 2;
  return {
    x: (event.clientX - rect.left - ox) / scale,
    y: (event.clientY - rect.top - oy) / scale,
  };
}

function handleButton(id) {
  ensureAudio();
  if (id === 'play') { state.mode = 'idle'; setMessage('Dawn on the pond. Cast when ready.'); }
  else if (id === 'open-log') state.overlay = 'log';
  else if (id === 'open-shop') state.overlay = 'shop';
  else if (id === 'tab-log') state.overlay = 'log';
  else if (id === 'tab-shop') state.overlay = 'shop';
  else if (id === 'close-panel') state.overlay = null;
  else if (id === 'sell') sellCreel();
  else if (id === 'keep') resolveCatch(true);
  else if (id === 'release') resolveCatch(false);
  else if (id === 'next-day') startDay();
  else if (id.startsWith('spot:')) switchSpot(id.slice(5));
  else if (id.startsWith('lure:')) buyLure(id.slice(5));
  else if (id.startsWith('gear:')) buyGear(id.slice(5));
}

function pressStart() {
  ensureAudio();
  if (state.overlay || state.paused) return;
  if (state.mode === 'idle') startCharge();
  else if (state.mode === 'waiting') {
    if (state.bitePhase === 'bite' || state.bitePhase === 'nibble' || state.bitePhase === 'inspect') strike();
    state.reelHeld = true;
  } else if (state.mode === 'fighting') {
    state.reelHeld = true;
  }
}

function pressEnd() {
  if (state.mode === 'charging') releaseCast();
  state.reelHeld = false;
}

canvas.addEventListener('pointermove', (event) => {
  state.mouse = toGameCoords(event);
  if (state.mode === 'idle' || state.mode === 'charging') {
    const { hand } = rodTip(state, t);
    const angle = Math.atan2(state.mouse.y - hand.y, state.mouse.x - hand.x);
    if (state.mouse.x > hand.x + 30) state.aimAngle = clamp(angle, -1.25, -0.15);
  }
});

canvas.addEventListener('pointerdown', (event) => {
  state.mouse = toGameCoords(event);
  const hit = [...state.buttons].reverse().find((b) =>
    state.mouse.x >= b.x && state.mouse.x <= b.x + b.w
    && state.mouse.y >= b.y && state.mouse.y <= b.y + b.h);
  if (hit) { handleButton(hit.id); return; }
  state.pressHeld = true;
  pressStart();
});

window.addEventListener('pointerup', () => {
  if (state.pressHeld) pressEnd();
  state.pressHeld = false;
});

window.addEventListener('keydown', (event) => {
  if (event.repeat) { state.keys.add(event.code); return; }
  state.keys.add(event.code);
  ensureAudio();
  const code = event.code;
  if (code === 'Space') {
    event.preventDefault();
    if (state.mode === 'title') handleButton('play');
    else if (state.mode === 'dayEnd') handleButton('next-day');
    else pressStart();
  } else if (code === 'Digit1') switchSpot('reeds');
  else if (code === 'Digit2') switchSpot('arch');
  else if (code === 'Digit3') switchSpot('hollow');
  else if (code === 'KeyL') state.overlay = state.overlay === 'log' ? null : 'log';
  else if (code === 'KeyB') state.overlay = state.overlay === 'shop' ? null : 'shop';
  else if (code === 'KeyH' || code === 'Slash') state.overlay = state.overlay === 'help' ? null : 'help';
  else if (code === 'KeyP') state.paused = !state.paused;
  else if (code === 'KeyM') setMessage(toggleMute() ? 'Sound off.' : 'Sound on.', 1.4);
  else if (code === 'Escape') { state.overlay = null; state.paused = false; }
  else if (code === 'KeyK' && state.mode === 'catch') resolveCatch(true);
  else if (code === 'KeyR' && state.mode === 'catch') resolveCatch(false);
});

window.addEventListener('keyup', (event) => {
  state.keys.delete(event.code);
  if (event.code === 'Space') pressEnd();
});

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

// ---------- screenshot staging (?shot=cover|bite|fight|log) ----------

function stageShot() {
  state.coins = 186;
  state.caughtTotal = 9;
  state.creel = [
    { speciesId: 'reedperch', value: 12, kg: 0.6 },
    { speciesId: 'emberfin', value: 24, kg: 1.1 },
    { speciesId: 'mossback', value: 38, kg: 3.2 },
  ];
  for (const [id, count, best] of [
    ['sunminnow', 3, 0.14], ['reedperch', 4, 0.82], ['ponddace', 2, 0.95],
    ['emberfin', 2, 1.6], ['mossback', 1, 4.4], ['starbelly', 1, 2.7],
    ['stoneloach', 1, 1.2], ['moonperch', 1, 2.1],
  ]) {
    state.log[id] = { count, bestKg: best, gilded: id === 'emberfin' ? 1 : 0 };
  }
  state.quests = [
    { speciesId: 'emberfin', need: 2, have: 2, reward: 50, done: true },
    { speciesId: 'mossback', need: 1, have: 1, reward: 41, done: true },
    { speciesId: 'moonperch', need: 1, have: 0, reward: 68, done: false },
  ];
  state.gear = new Set(['rod2', 'lantern']);
  state.ownedLures = new Set(['worm', 'spinner', 'moth']);
  state.lureId = 'spinner';

  if (SHOT === 'cover') {
    state.mode = 'title';
    state.hour = 8.4;
    state.spot = 'reeds';
    spawnAmbient();
    state.fish.forEach((fish, i) => {
      fish.x = [1010, 1120, 960, 1180, 430, 1060, 880, 1160][i];
      fish.y = [430, 560, 660, 470, 690, 620, 720, 700][i];
      fish.dir = i % 2 ? -1 : 1;
    });
    state.jumper = {
      species: speciesById('emberfin'), x: 1046, y: WATER_Y - 76, dir: -1,
      sizeRoll: 0.8, gilded: false, phase: 1, angle: -0.5, jumpT: 0.42,
    };
  } else if (SHOT === 'bite') {
    state.mode = 'waiting';
    state.hour = 7.7;
    state.spot = 'reeds';
    spawnAmbient();
    state.lure = { active: true, inWater: true, x: 838, y: WATER_Y + 8, baitY: 512, dip: 16 };
    const sp = speciesById('emberfin');
    state.visitor = {
      species: sp, x: 838 - fishLength(sp, 0.85) * 0.48, y: 512, dir: 1,
      sizeRoll: 0.85, gilded: false, phase: 2, angle: 0,
    };
    state.fish.forEach((fish, i) => { if (Math.abs(fish.x - 838) < 190 && Math.abs(fish.y - 512) < 120) fish.y += 190; });
    state.bitePhase = 'bite';
    state.biteTimer = 0.5;
    state.biteWindow = 0.8;
    state.rodBend = 0.42;
    state.hint = 'STRIKE — click now!';
  } else if (SHOT === 'fight') {
    state.mode = 'fighting';
    state.hour = 18.6;
    state.spot = 'hollow';
    state.lureId = 'moth';
    spawnAmbient();
    const sp = speciesById('lanternkoi');
    const fish = {
      species: sp, x: 862, y: 486, dir: 1, sizeRoll: 0.78,
      gilded: false, phase: 1.4, angle: 0.14,
    };
    state.fight = {
      fish, perfect: true, distance: 0.65, stamina: 0.46, tension: 0.63,
      integrity: 1, slackMeter: 0, runDir: 1, runTimer: 3, runLeft: 1.4,
      reelClickT: 0, strainT: 0,
    };
    state.fish.forEach((fish) => { if (Math.abs(fish.x - 862) < 210 && Math.abs(fish.y - 486) < 130) fish.y += 210; });
    state.rodBend = 0.6;
    state.hint = 'HOLD to reel · keep tension in the SWEET zone · lean A/D against the run';
  } else if (SHOT === 'log') {
    state.mode = 'idle';
    state.hour = 18.8;
    state.spot = 'hollow';
    state.overlay = 'log';
    state.coins = 236;
    state.caughtTotal = 15;
    spawnAmbient();
  }
}

// ---------- boot and loop ----------

window.QuietPond = { state };
loadGame();
makeQuests();
spawnAmbient();
if (SHOT) stageShot();

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  t += dt;
  if (!SHOT) update(dt);
  else {
    state.messageT = Math.max(0, state.messageT - dt);
    updateParticles(dt);
  }
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#10222b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
