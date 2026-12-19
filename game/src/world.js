// The Lantern Archipelago: nine hand-placed islands in a cold bright sea,
// one grass-and-asphalt runway on Home Island, villages that wait for the
// mail, and five legs of the mail run from first light to the lantern night.
// Terrain is analytic (island domes plus fractal noise) so the renderer,
// the collision test and the minimap all read the same ground.

import { makeRng, fbm, clamp, lerp, smoothstep } from './rng.js';

export const WORLD = {
bound: 4600,
seaLevel: 0,
runway: { x: 0, z: 620, length: 640, width: 48, elev: 24, heading: 0, name: 'Home Field 36' },
lighthouse: { x: -760, z: -240, base: 38, height: 74 },
};

export const ISLANDS = [
{ name: 'Home Island', x: 0, z: 620, r: 980, h: 118, seed: 3 },
{ name: 'Bramble Isle', x: -1750, z: -520, r: 820, h: 210, seed: 7 },
{ name: 'Sister Rock', x: 1650, z: -780, r: 760, h: 176, seed: 11 },
{ name: 'Kettle Bay', x: -2050, z: 1250, r: 700, h: 132, seed: 17 },
{ name: 'Gull Holm', x: 1950, z: 1050, r: 640, h: 104, seed: 19 },
{ name: 'The Anvil', x: -420, z: -2150, r: 900, h: 292, seed: 23 },
{ name: 'Pale Sister', x: 1350, z: -2250, r: 620, h: 148, seed: 29 },
{ name: 'Ember Cay', x: -2350, z: -1850, r: 560, h: 118, seed: 31 },
{ name: 'Tern Bank', x: 250, z: 2350, r: 680, h: 86, seed: 37 },
];

export function terrainHeight(x, z) {
let h = -14;
for (const isl of ISLANDS) {
const dx = x - isl.x;
const dz = z - isl.z;
const d2 = (dx * dx + dz * dz) / (isl.r * isl.r);
if (d2 > 2.6) continue;
const dome = Math.exp(-d2 * 1.55);
const ridge = fbm(x / 340 + isl.seed * 3.7, z / 340 - isl.seed * 1.9, isl.seed);
const detail = fbm(x / 95, z / 95, isl.seed + 50);
const lift = isl.h * Math.pow(dome, 1.25) * (0.62 + ridge * 0.62) + detail * 16 * dome;
h = Math.max(h, lift - 12);
}
// Flatten the home field: a smooth shelf the runway sits on.
const rw = WORLD.runway;
const rx = Math.abs(x - rw.x);
const rz = Math.abs(z - rw.z);
const shelf = smoothstep(rw.width * 5.2, rw.width * 1.7, rx) * smoothstep(rw.length * 0.86, rw.length * 0.56, rz);
if (shelf > 0) h = lerp(h, rw.elev, shelf);
// A harbour flat for the village below the lighthouse.
const hx = x + 620;
const hz = z - 60;
const harbour = smoothstep(430, 170, Math.sqrt(hx * hx + hz * hz));
if (harbour > 0 && h > 4) h = lerp(h, Math.min(h, 26), harbour * 0.72);
return h;
}

export function terrainSlope(x, z) {
const e = 26;
const dx = terrainHeight(x + e, z) - terrainHeight(x - e, z);
const dz = terrainHeight(x, z + e) - terrainHeight(x, z - e);
return Math.sqrt(dx * dx + dz * dz) / (2 * e);
}

export const VILLAGES = [
{ name: 'Harbour Town', x: -620, z: 60, houses: 34, seed: 101 },
{ name: 'Bramblewick', x: -1580, z: -300, houses: 22, seed: 103 },
{ name: 'Sister Ferry', x: 1500, z: -560, houses: 20, seed: 107 },
{ name: 'Kettle Landing', x: -1900, z: 1120, houses: 18, seed: 109 },
{ name: 'Gull Holm Village', x: 1830, z: 930, houses: 16, seed: 113 },
{ name: 'Anvil Forge', x: -300, z: -1930, houses: 15, seed: 127 },
{ name: 'Pale Sister Chapel', x: 1240, z: -2080, houses: 12, seed: 131 },
{ name: 'Ember Cay', x: -2240, z: -1720, houses: 12, seed: 137 },
{ name: 'Tern Bank', x: 330, z: 2210, houses: 14, seed: 139 },
];

const roofPalette = [[168, 74, 54], [132, 58, 48], [92, 96, 110], [176, 112, 62], [70, 104, 96]];
const wallPalette = [[238, 226, 198], [226, 208, 176], [214, 222, 226], [240, 214, 188], [222, 198, 168]];

export function buildHouses() {
const houses = [];
for (const v of VILLAGES) {
const rng = makeRng(v.seed * 7919);
let placed = 0;
let guard = 0;
while (placed < v.houses && guard < v.houses * 40) {
guard++;
const a = rng() * Math.PI * 2;
const d = Math.pow(rng(), 0.62) * 300;
const x = v.x + Math.cos(a) * d;
const z = v.z + Math.sin(a) * d * 0.78;
const h = terrainHeight(x, z);
if (h < 3 || h > 74) continue;
if (terrainSlope(x, z) > 0.34) continue;
const rw = WORLD.runway;
if (Math.abs(x - rw.x) < 190 && Math.abs(z - rw.z) < 520) continue;
houses.push({
x, z, y: h,
w: 15 + rng() * 13,
d: 13 + rng() * 11,
hh: 8 + rng() * 8,
rot: rng() * Math.PI,
roof: roofPalette[Math.floor(rng() * roofPalette.length)],
wall: wallPalette[Math.floor(rng() * wallPalette.length)],
lit: rng(),
village: v.name,
});
placed++;
}
}
return houses;
}

export function buildTrees() {
const trees = [];
const rng = makeRng(424243);
let guard = 0;
while (trees.length < 1500 && guard < 26000) {
guard++;
const isl = ISLANDS[Math.floor(rng() * ISLANDS.length)];
const a = rng() * Math.PI * 2;
const d = Math.pow(rng(), 0.7) * isl.r * 1.02;
const x = isl.x + Math.cos(a) * d;
const z = isl.z + Math.sin(a) * d;
const h = terrainHeight(x, z);
if (h < 5 || h > 150) continue;
if (terrainSlope(x, z) > 0.55) continue;
const rw = WORLD.runway;
if (Math.abs(x - rw.x) < 150 && Math.abs(z - rw.z) < 500) continue;
let nearVillage = false;
for (const v of VILLAGES) {
const dx = x - v.x;
const dz = z - v.z;
if (dx * dx + dz * dz < 190 * 190) { nearVillage = true; break; }
}
if (nearVillage && rng() < 0.72) continue;
trees.push({ x, z, y: h, s: 0.75 + rng() * 0.9, tone: rng(), pine: rng() < 0.78 });
}
return trees;
}

export function buildClouds() {
const clouds = [];
const rng = makeRng(987123);
for (let i = 0; i < 90; i++) {
clouds.push({
x: (rng() - 0.5) * 9000,
z: (rng() - 0.5) * 9000,
y: 520 + rng() * 460,
s: 120 + rng() * 260,
puffs: 4 + Math.floor(rng() * 5),
seed: rng() * 100,
drift: 2 + rng() * 5,
});
}
return clouds;
}

export function buildBirds() {
const birds = [];
const rng = makeRng(55501);
for (let i = 0; i < 26; i++) {
birds.push({
cx: (rng() - 0.5) * 5200,
cz: (rng() - 0.5) * 5200,
y: 150 + rng() * 260,
r: 120 + rng() * 320,
phase: rng() * Math.PI * 2,
speed: 0.05 + rng() * 0.07,
});
}
return birds;
}

// Five legs. Rings are gates in the sky; drops are villages waiting for a
// mail pouch; every leg ends by bringing the little plane home to land.
export const LEGS = [
{
name: 'Leg 1 · First Light Post',
time: 'dawn',
brief: 'Dawn over Home Island. Thread the three harbour rings, drop the morning pouch on Harbour Town, then bring her home to Runway 36.',
rings: [
{ x: -190, y: 252, z: 120 },
{ x: -560, y: 272, z: -300 },
{ x: -980, y: 300, z: -760 },
],
drops: [{ village: 'Harbour Town', x: -620, z: 60 }],
wind: 2.2,
gust: 0.6,
par: 210,
fuel: 100,
},
{
name: 'Leg 2 · The Sister Ferry',
time: 'morning',
brief: 'A bright crossing to Sister Rock. Four rings over open water, a pouch for the ferry village, and a crosswind waiting at home.',
rings: [
{ x: 520, y: 320, z: -160 },
{ x: 1050, y: 360, z: -520 },
{ x: 1480, y: 330, z: -920 },
{ x: 1750, y: 390, z: -1350 },
],
drops: [{ village: 'Sister Ferry', x: 1500, z: -560 }],
wind: 4.5,
gust: 1.2,
par: 260,
fuel: 100,
},
{
name: 'Leg 3 · Kettle and Gull',
time: 'golden',
brief: 'Golden hour, two villages, five rings. The light is kind; the thermals over the ridges are not. Watch your speed in the turns.',
rings: [
{ x: -760, y: 330, z: 820 },
{ x: -1450, y: 380, z: 1080 },
{ x: -700, y: 430, z: 1680 },
{ x: 420, y: 400, z: 1850 },
{ x: 1420, y: 360, z: 1330 },
],
drops: [
{ village: 'Kettle Landing', x: -1900, z: 1120 },
{ village: 'Gull Holm Village', x: 1830, z: 930 },
],
wind: 5.5,
gust: 2.0,
par: 330,
fuel: 96,
},
{
name: 'Leg 4 · Anvil Weather',
time: 'dusk',
brief: 'Dusk and a building storm over The Anvil. Six rings in gusty air, one pouch for the forge, then a wet runway and a short temper.',
rings: [
{ x: -420, y: 420, z: -620 },
{ x: -760, y: 520, z: -1280 },
{ x: -330, y: 610, z: -1850 },
{ x: 420, y: 560, z: -1980 },
{ x: 1080, y: 470, z: -1600 },
{ x: 720, y: 400, z: -820 },
],
drops: [{ village: 'Anvil Forge', x: -300, z: -1930 }],
wind: 9.0,
gust: 4.2,
par: 360,
fuel: 94,
},
{
name: 'Leg 5 · The Lantern Run',
time: 'night',
brief: 'Night. Seven lantern rings from Ember Cay to Pale Sister, two pouches by lamplight, and the lighthouse to steer home by.',
rings: [
{ x: -1050, y: 380, z: -420 },
{ x: -1780, y: 440, z: -1080 },
{ x: -2240, y: 420, z: -1720 },
{ x: -1250, y: 520, z: -2180 },
{ x: -120, y: 580, z: -2320 },
{ x: 760, y: 500, z: -2240 },
{ x: 1280, y: 430, z: -1780 },
],
drops: [
{ village: 'Ember Cay', x: -2240, z: -1720 },
{ village: 'Pale Sister Chapel', x: 1240, z: -2080 },
],
wind: 6.5,
gust: 2.6,
par: 430,
fuel: 92,
},
];

export const PALETTES = {
dawn: {
skyTop: [62, 96, 150], skyMid: [150, 168, 196], skyLow: [252, 196, 140],
sun: [255, 214, 150], sunAz: 1.15, sunEl: 0.16,
sea: [38, 92, 128], seaDeep: [24, 64, 98], foam: [226, 238, 240],
sand: [232, 204, 156], grass: [96, 150, 84], grassDry: [168, 166, 96],
forest: [52, 102, 66], rock: [128, 116, 104], snow: [240, 244, 248],
fog: [214, 196, 176], fogNear: 1500, fogFar: 5200,
cloud: [252, 232, 214], cloudShade: [196, 178, 190],
ambient: 0.92, lamp: 0.75, stars: 0,
},
morning: {
skyTop: [52, 116, 196], skyMid: [126, 184, 232], skyLow: [214, 236, 248],
sun: [255, 244, 205], sunAz: 0.9, sunEl: 0.72,
sea: [30, 110, 160], seaDeep: [18, 74, 120], foam: [238, 248, 250],
sand: [240, 216, 168], grass: [86, 162, 82], grassDry: [176, 178, 100],
forest: [44, 112, 64], rock: [138, 128, 116], snow: [246, 250, 252],
fog: [196, 222, 240], fogNear: 1900, fogFar: 6400,
cloud: [255, 255, 255], cloudShade: [198, 214, 230],
ambient: 1.05, lamp: 0.18, stars: 0,
},
golden: {
skyTop: [74, 104, 168], skyMid: [196, 164, 150], skyLow: [255, 178, 102],
sun: [255, 186, 96], sunAz: -1.25, sunEl: 0.2,
sea: [44, 96, 132], seaDeep: [28, 66, 102], foam: [250, 226, 196],
sand: [238, 200, 142], grass: [112, 152, 76], grassDry: [196, 164, 88],
forest: [58, 106, 60], rock: [146, 120, 100], snow: [250, 238, 226],
fog: [238, 196, 156], fogNear: 1400, fogFar: 5000,
cloud: [255, 224, 188], cloudShade: [206, 164, 160],
ambient: 0.96, lamp: 0.55, stars: 0,
},
dusk: {
skyTop: [38, 48, 92], skyMid: [112, 96, 128], skyLow: [232, 128, 92],
sun: [255, 150, 88], sunAz: -1.5, sunEl: 0.07,
sea: [30, 66, 104], seaDeep: [18, 44, 76], foam: [206, 198, 200],
sand: [198, 166, 128], grass: [70, 112, 70], grassDry: [138, 130, 84],
forest: [38, 80, 54], rock: [104, 94, 92], snow: [226, 220, 228],
fog: [150, 124, 132], fogNear: 1050, fogFar: 4100,
cloud: [150, 132, 150], cloudShade: [92, 84, 112],
ambient: 0.72, lamp: 1, stars: 0.25,
},
night: {
skyTop: [8, 16, 42], skyMid: [22, 38, 76], skyLow: [54, 72, 110],
sun: [220, 232, 255], sunAz: 2.4, sunEl: 0.55,
sea: [14, 38, 72], seaDeep: [8, 24, 52], foam: [150, 176, 204],
sand: [128, 118, 98], grass: [42, 78, 56], grassDry: [88, 92, 62],
forest: [26, 58, 42], rock: [72, 70, 80], snow: [196, 208, 228],
fog: [36, 52, 88], fogNear: 900, fogFar: 3800,
cloud: [70, 84, 118], cloudShade: [40, 50, 80],
ambient: 0.52, lamp: 1, stars: 1,
},
};

export function groundColor(h, slope, pal, x, z) {
let c;
if (h < 1.6) c = pal.sand;
else if (h < 7) c = mixGround(pal.sand, pal.grassDry, (h - 1.6) / 5.4);
else if (h < 58) c = mixGround(pal.grass, pal.grassDry, clamp(fbm(x / 260, z / 260, 77), 0, 1) * 0.65);
else if (h < 118) c = mixGround(pal.grass, pal.forest, (h - 58) / 60);
else if (h < 196) c = mixGround(pal.forest, pal.rock, (h - 118) / 78);
else c = mixGround(pal.rock, pal.snow, clamp((h - 196) / 70, 0, 1));
if (slope > 0.42) c = mixGround(c, pal.rock, clamp((slope - 0.42) * 1.5, 0, 0.82));
const field = fbm(x / 150 + 40, z / 150 - 22, 91);
if (h > 4 && h < 46 && slope < 0.2 && field > 0.68) c = mixGround(c, [196, 172, 92], 0.3);
return c;
}

function mixGround(a, b, t) {
return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

export const HOUSES = buildHouses();
export const TREES = buildTrees();
export const CLOUDS = buildClouds();
export const BIRDS = buildBirds();

export function clampToWorld(v) {
return clamp(v, -WORLD.bound, WORLD.bound);
}
