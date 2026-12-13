// The pond's cast of characters: twelve original species, three spots that
// fish differently, and gear that changes how a cast behaves. Times are
// game hours; depth is 0 (surface) to 1 (the pond floor).

export const SPOTS = [
  {
    id: 'reeds', name: 'Reed Shallows', key: '1',
    blurb: 'Warm, bright, busy. Small fish, quick bites.',
    depth: 0.55, current: 0.2, clarity: 0.9,
  },
  {
    id: 'arch', name: 'Sunken Arch', key: '2',
    blurb: 'Old stone, deep shade. Patient, heavier fish.',
    depth: 0.85, current: 0.45, clarity: 0.7,
  },
  {
    id: 'hollow', name: 'Deep Hollow', key: '3',
    blurb: 'Dark water under the cliff. Rare things stir at dusk.',
    depth: 1, current: 0.65, clarity: 0.5,
  },
];

// pattern: stripes | spots | scales | plain | glow | whiskers
export const SPECIES = [
  { id: 'sunminnow', name: 'Sunminnow', pattern: 'plain',
    body: '#f2c14e', belly: '#fbe8b0', fin: '#e08a2e', size: [0.7, 1.3], kg: [0.04, 0.16],
    value: 3, spots: ['reeds'], depth: 0.18, hours: [6, 18], fight: 0.15, curiosity: 0.95, rarity: 1,
    note: 'A coin of sunlight that learned to swim.' },
  { id: 'reedperch', name: 'Reed Perch', pattern: 'stripes',
    body: '#5d9c59', belly: '#d9e8b8', fin: '#c96f3b', size: [1.1, 2.1], kg: [0.2, 0.9],
    value: 8, spots: ['reeds', 'arch'], depth: 0.4, hours: [6, 20], fight: 0.35, curiosity: 0.8, rarity: 1,
    note: 'Striped like the reeds it hides in.' },
  { id: 'ponddace', name: 'Pond Dace', pattern: 'scales',
    body: '#9fc6c9', belly: '#eef7f2', fin: '#5e8f9e', size: [1.2, 2.3], kg: [0.25, 1.1],
    value: 10, spots: ['reeds', 'arch', 'hollow'], depth: 0.45, hours: [7, 19], fight: 0.4, curiosity: 0.75, rarity: 1,
    note: 'Quick silver, quicker to spit a hook.' },
  { id: 'emberfin', name: 'Emberfin', pattern: 'spots',
    body: '#d96b43', belly: '#f6c177', fin: '#a63d2a', size: [1.4, 2.6], kg: [0.4, 1.8],
    value: 18, spots: ['reeds', 'arch'], depth: 0.35, hours: [6, 10], fight: 0.55, curiosity: 0.6, rarity: 0.55,
    note: 'Only feeds while the dawn is still on the water.' },
  { id: 'mossback', name: 'Mossback Carp', pattern: 'scales',
    body: '#7a8450', belly: '#cfd0a0', fin: '#55603a', size: [2.2, 4.2], kg: [1.2, 5.5],
    value: 26, spots: ['arch', 'reeds'], depth: 0.85, hours: [8, 20], fight: 0.7, curiosity: 0.45, rarity: 0.5,
    note: 'Slow, strong, and in no hurry at all.' },
  { id: 'starbelly', name: 'Starbelly Trout', pattern: 'spots',
    body: '#4e7fa0', belly: '#e8f0e4', fin: '#d98a68', size: [1.8, 3.4], kg: [0.7, 3.2],
    value: 34, spots: ['arch', 'hollow'], depth: 0.5, hours: [6, 12], fight: 0.8, curiosity: 0.5, rarity: 0.4,
    note: 'Leaps first, thinks later. Hold on.' },
  { id: 'stoneloach', name: 'Stone Loach', pattern: 'stripes',
    body: '#8a7a63', belly: '#d8cbb2', fin: '#5f5240', size: [1.3, 2.4], kg: [0.3, 1.4],
    value: 22, spots: ['arch', 'hollow'], depth: 0.95, hours: [10, 20], fight: 0.5, curiosity: 0.55, rarity: 0.45,
    note: 'Lives under stones; fights like one too.' },
  { id: 'glasspike', name: 'Glass Pike', pattern: 'plain',
    body: '#b8d8d2', belly: '#f2fbf6', fin: '#7fb3a8', size: [2.6, 4.6], kg: [1.0, 4.8], long: 1.5,
    value: 48, spots: ['hollow', 'arch'], depth: 0.55, hours: [9, 17], fight: 0.9, curiosity: 0.4, rarity: 0.3,
    note: 'You see the water bend before you see the fish.' },
  { id: 'moonperch', name: 'Moonperch', pattern: 'glow',
    body: '#7d94c4', belly: '#e6ecfa', fin: '#b9c8ea', size: [1.6, 3.0], kg: [0.6, 2.6],
    value: 55, spots: ['hollow', 'reeds'], depth: 0.4, hours: [17, 20], fight: 0.65, curiosity: 0.5, rarity: 0.32,
    note: 'Rises when the light goes blue.' },
  { id: 'duskcat', name: 'Dusk Catfish', pattern: 'whiskers',
    body: '#5b5f77', belly: '#b9bcc9', fin: '#3e4257', size: [2.8, 5.2], kg: [2.0, 9.0],
    value: 70, spots: ['hollow', 'arch'], depth: 0.9, hours: [16, 20], fight: 1.05, curiosity: 0.38, rarity: 0.24,
    note: 'Whiskers first. The rest arrives like weather.' },
  { id: 'lanternkoi', name: 'Lantern Koi', pattern: 'glow',
    body: '#e8e3d5', belly: '#fffaf0', fin: '#d96b43', size: [2.0, 3.6], kg: [0.9, 3.8],
    value: 120, spots: ['hollow'], depth: 0.65, hours: [17, 20], fight: 0.85, curiosity: 0.3, rarity: 0.12,
    note: 'Carries its own small evening with it.' },
  { id: 'oldbram', name: 'Old Bram', pattern: 'scales',
    body: '#6d7a45', belly: '#c9c48f', fin: '#48512e', size: [4.6, 6.2], kg: [8.0, 14.0],
    value: 300, spots: ['hollow', 'arch'], depth: 0.8, hours: [6, 8], fight: 1.35, curiosity: 0.16, rarity: 0.045,
    note: 'The pond keeps one legend. Dawn, deep water, patience.' },
];

export const LURES = [
  { id: 'worm', name: 'Garden Worm', price: 0, blurb: 'Honest. Everything nibbles.',
    biteSpeed: 1, rareBonus: 0, depthBias: 0 },
  { id: 'spinner', name: 'Brass Spinner', price: 45, blurb: 'Flashes. Predators come looking.',
    biteSpeed: 1.35, rareBonus: 0.15, depthBias: -0.1 },
  { id: 'moth', name: 'Dusk Moth', price: 80, blurb: 'For blue-hour fish.',
    biteSpeed: 1.15, rareBonus: 0.45, depthBias: -0.25 },
  { id: 'jig', name: 'Deep Jig', price: 65, blurb: 'Sinks deep. Bottom fish.',
    biteSpeed: 1.1, rareBonus: 0.3, depthBias: 0.35 },
];

export const GEAR = [
  { id: 'rod2', name: 'Willow Rod', price: 60, blurb: 'Longer casts, softer fight.' },
  { id: 'rod3', name: 'Split-Cane Rod', price: 160, blurb: 'Far water; tension forgives.' },
  { id: 'line2', name: 'Braided Line', price: 55, blurb: 'Danger zone shrinks.' },
  { id: 'lantern', name: 'Dock Lantern', price: 70, blurb: 'Evening fish come to light.' },
  { id: 'creel', name: 'Woven Creel', price: 50, blurb: 'Creel sells for +25%.' },
  { id: 'hat', name: 'Lucky Hat', price: 90, blurb: 'Gilded fish, twice as often.' },
];

export const PHASES = [
  { until: 8, name: 'Dawn' },
  { until: 11, name: 'Morning' },
  { until: 15, name: 'Midday' },
  { until: 17.5, name: 'Afternoon' },
  { until: 19, name: 'Golden hour' },
  { until: 20.01, name: 'Dusk' },
];

export function phaseName(hour) {
  for (const p of PHASES) if (hour < p.until) return p.name;
  return 'Dusk';
}

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id);
}
