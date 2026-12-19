// Flight model and mail-run rules. A forgiving little aeroplane: banked
// turns, an honest stall, thermals over sunlit ridges, gusts on the rough
// legs, pouches that fall with the wind, and a landing that must be flown
// rather than merely arrived at.

import { clamp, lerp, wrapAngle, DEG, fbm } from './rng.js';
import { LEGS, WORLD, terrainHeight } from './world.js';

export const KNOTS = 1.944;
export const FEET = 3.281;

export function newFlight(legIndex) {
const leg = LEGS[legIndex];
return {
legIndex,
leg,
t: 0,
x: 0, y: 300, z: 1750,
heading: 0,
pitch: 0.02,
roll: 0,
speed: 52,
throttle: 0.62,
fuel: leg.fuel,
hull: 100,
gear: true,
flaps: 0,
score: 0,
ringsDone: 0,
dropsDone: 0,
pouches: leg.drops.length + 2,
phase: 'rings',
landed: false,
crashed: false,
crashReason: '',
rollout: 0,
touchdown: null,
events: [],
toasts: [],
falling: [],
contrail: [],
windPhase: Math.random() * 100,
stallWarned: 0,
bestRing: 0,
dropScores: [],
};
}

export function objectives(f) {
const list = [];
f.leg.rings.forEach((r, i) => list.push({ kind: 'ring', index: i, x: r.x, y: r.y, z: r.z, done: i < f.ringsDone }));
f.leg.drops.forEach((d, i) => list.push({ kind: 'drop', index: i, x: d.x, y: terrainHeight(d.x, d.z) + 6, z: d.z, done: i < f.dropsDone, name: d.village }));
return list;
}

export function currentObjective(f) {
if (f.phase === 'rings') {
const r = f.leg.rings[f.ringsDone];
if (r) return { kind: 'ring', index: f.ringsDone, x: r.x, y: r.y, z: r.z, label: 'Ring ' + (f.ringsDone + 1) + ' of ' + f.leg.rings.length };
}
if (f.phase === 'drops') {
const d = f.leg.drops[f.dropsDone];
if (d) return { kind: 'drop', index: f.dropsDone, x: d.x, y: terrainHeight(d.x, d.z) + 6, z: d.z, label: 'Drop for ' + d.village, name: d.village };
}
return { kind: 'land', x: WORLD.runway.x, y: WORLD.runway.elev, z: WORLD.runway.z, label: 'Land on ' + WORLD.runway.name };
}

export function windAt(f) {
const base = f.leg.wind;
const gust = Math.sin(f.t * 0.7 + f.windPhase) * 0.5 + Math.sin(f.t * 1.9 + f.windPhase * 2) * 0.5;
const dir = 0.8 + Math.sin(f.legIndex * 2.1) * 0.7;
return {
x: Math.sin(dir) * (base + gust * f.leg.gust),
z: -Math.cos(dir) * (base + gust * f.leg.gust) * 0.6,
speed: base + gust * f.leg.gust,
dirDeg: ((dir / DEG) % 360 + 360) % 360,
};
}

export function thermalAt(f) {
const ground = terrainHeight(f.x, f.z);
if (ground < 26 || f.y - ground > 420) return 0;
const warm = fbm(f.x / 420 + 9, f.z / 420 - 4, 55);
if (warm < 0.58) return 0;
return (warm - 0.58) * 22 * clamp(1 - (f.y - ground) / 460, 0, 1);
}

function toast(f, text, tone) {
f.toasts.push({ text, tone: tone || 'info', born: f.t });
if (f.toasts.length > 4) f.toasts.shift();
}

export function dropPouch(f) {
if (f.pouches <= 0 || f.landed || f.crashed) return false;
f.pouches--;
const fx = Math.sin(f.heading);
const fz = -Math.cos(f.heading);
f.falling.push({
x: f.x, y: f.y - 3, z: f.z,
vx: fx * f.speed * 0.92,
vy: Math.sin(f.pitch) * f.speed - 2,
vz: fz * f.speed * 0.92,
spin: 0,
landed: false,
});
f.events.push('drop');
return true;
}

function updatePouches(f, dt) {
const wind = windAt(f);
for (const p of f.falling) {
if (p.landed) continue;
p.vy -= 9.8 * dt * 0.82;
p.vx = lerp(p.vx, wind.x * 1.6, dt * 0.35);
p.vz = lerp(p.vz, wind.z * 1.6, dt * 0.35);
p.x += p.vx * dt;
p.y += p.vy * dt;
p.z += p.vz * dt;
p.spin += dt * 5;
const ground = Math.max(0, terrainHeight(p.x, p.z));
if (p.y <= ground + 1) {
p.y = ground + 1;
p.landed = true;
scoreDrop(f, p);
}
}
f.falling = f.falling.filter((p) => !p.landed || f.t - (p.at || f.t) < 6);
}

function scoreDrop(f, p) {
p.at = f.t;
if (f.phase !== 'drops') {
toast(f, 'Pouch away — but the rings come first', 'warn');
return;
}
const target = f.leg.drops[f.dropsDone];
if (!target) return;
const d = Math.hypot(p.x - target.x, p.z - target.z);
let points = 0;
let word = '';
if (d < 55) { points = 600; word = 'Bullseye on the village green'; }
else if (d < 130) { points = 420; word = 'Right by the post box'; }
else if (d < 260) { points = 240; word = 'A short walk for the postman'; }
else if (d < 450) { points = 90; word = 'Found eventually, damp but legible'; }
else { word = 'Lost to the gulls — drop another'; }
if (points > 0) {
f.score += points;
f.dropScores.push(points);
f.dropsDone++;
f.events.push('dropHit');
toast(f, word + '  +' + points, 'good');
if (f.dropsDone >= f.leg.drops.length) {
f.phase = 'land';
toast(f, 'Mail delivered. Bring her home to ' + WORLD.runway.name, 'good');
}
} else {
f.events.push('dropMiss');
toast(f, word, 'warn');
if (f.pouches <= 0) {
f.phase = 'land';
toast(f, 'No pouches left. Land and explain yourself', 'warn');
}
}
}

function checkRing(f, prev) {
if (f.phase !== 'rings') return;
const ring = f.leg.rings[f.ringsDone];
if (!ring) return;
const dNow = Math.hypot(f.x - ring.x, f.y - ring.y, f.z - ring.z);
const dPrev = Math.hypot(prev.x - ring.x, prev.y - ring.y, prev.z - ring.z);
const closest = Math.min(dNow, dPrev);
if (closest < 38) {
const accuracy = clamp(1 - closest / 38, 0, 1);
const points = Math.round(300 + accuracy * 500);
f.bestRing = Math.max(f.bestRing, accuracy);
f.score += points;
f.ringsDone++;
f.events.push('ring');
toast(f, accuracy > 0.8 ? 'Dead centre through the ring  +' + points : 'Through the ring  +' + points, 'good');
if (f.ringsDone >= f.leg.rings.length) {
f.phase = f.leg.drops.length ? 'drops' : 'land';
toast(f, f.phase === 'drops' ? 'Rings done. Pouches ready — Space over the village' : 'Rings done. Land at home', 'good');
}
}
}

export function onRunway(f) {
const rw = WORLD.runway;
return Math.abs(f.x - rw.x) < rw.width * 0.72 && Math.abs(f.z - rw.z) < rw.length * 0.52;
}

function crash(f, reason) {
if (f.crashed || f.landed) return;
f.crashed = true;
f.crashReason = reason;
f.events.push('crash');
}

function checkGround(f, prevY) {
const rw = WORLD.runway;
const ground = terrainHeight(f.x, f.z);
const surface = onRunway(f) ? rw.elev : Math.max(0, ground);
if (f.y > surface + 2.2) return;
const vs = Math.sin(f.pitch) * f.speed;
const aligned = Math.abs(wrapAngle(f.heading)) < 0.5 || Math.abs(Math.abs(wrapAngle(f.heading)) - Math.PI) < 0.5;
if (onRunway(f) && f.phase === 'land' && aligned && f.speed < 54 && vs > -7.5) {
f.y = rw.elev + 2.2;
f.landed = true;
f.touchdown = { speed: f.speed, vs, centre: Math.abs(f.x - rw.x) };
const smooth = clamp(1 - Math.abs(vs) / 7.5, 0, 1);
const centred = clamp(1 - Math.abs(f.x - rw.x) / (rw.width * 0.72), 0, 1);
const points = Math.round(400 + smooth * 500 + centred * 300);
f.score += points;
f.events.push('land');
toast(f, (smooth > 0.8 ? 'A landing to write home about' : 'Down, in one piece') + '  +' + points, 'good');
return;
}
if (onRunway(f) && f.phase !== 'land') {
f.y = rw.elev + 2.2;
f.pitch = Math.max(f.pitch, 0.04);
f.hull -= 12;
f.events.push('thud');
toast(f, 'Too soon — the mail is not delivered yet', 'warn');
return;
}
if (ground <= 0 && surface === 0) {
if (f.speed < 34 && vs > -4) {
f.y = 2.2;
f.speed *= 0.94;
f.hull -= dtDamage(f);
if (f.hull <= 0) crash(f, 'She settled into the sea and would not rise again.');
return;
}
crash(f, 'The sea came up faster than the little plane could climb.');
return;
}
if (vs > -3.2 && f.speed < 36 && Math.abs(f.roll) < 0.35) {
f.y = surface + 2.2;
f.hull -= 18;
f.speed *= 0.82;
f.events.push('thud');
toast(f, 'A rough arrival on the hillside — hull ' + Math.round(f.hull) + '%', 'warn');
if (f.hull <= 0) crash(f, 'One hillside too many for the old airframe.');
return;
}
crash(f, prevY > surface + 60 ? 'Terrain, arriving all at once.' : 'The island was higher than it looked.');
}

function dtDamage(f) {
return 26 * (1 / 60) * clamp(f.speed / 30, 0.5, 1.6);
}

export function stepFlight(f, input, dt) {
if (f.crashed) return;
f.t += dt;
f.events.length = 0;
const prev = { x: f.x, y: f.y, z: f.z };
if (f.landed) {
f.rollout += dt;
f.speed = Math.max(0, f.speed - dt * (f.speed > 18 ? 7 : 4));
f.pitch = lerp(f.pitch, 0, dt * 2);
f.roll = lerp(f.roll, 0, dt * 2);
f.x += Math.sin(f.heading) * f.speed * dt;
f.z += -Math.cos(f.heading) * f.speed * dt;
f.y = WORLD.runway.elev + 2.2;
updatePouches(f, dt);
return;
}
const rollTarget = clamp(input.roll, -1, 1) * 0.98;
f.roll = lerp(f.roll, rollTarget, clamp(dt * 3.4, 0, 1));
const pitchRate = clamp(input.pitch, -1, 1) * 0.62;
f.pitch = clamp(f.pitch + pitchRate * dt, -0.62, 0.58);
if (Math.abs(input.pitch) < 0.05) f.pitch = lerp(f.pitch, 0.01, dt * 0.35);
const turnRate = Math.tan(f.roll) * 9.8 / Math.max(26, f.speed) * 0.92;
f.heading = wrapAngle(f.heading + turnRate * dt);
f.throttle = clamp(f.throttle + input.throttle * dt * 0.55, 0, 1);
if (f.fuel <= 0) f.throttle = Math.max(0, f.throttle - dt * 0.4);
const thrust = f.throttle * 15.5;
const drag = 0.0038 * f.speed * f.speed + Math.abs(f.roll) * 1.4 + (f.gear ? 0.55 : 0) + f.flaps * 0.8;
const gravityAlong = Math.sin(f.pitch) * 9.8;
f.speed = clamp(f.speed + (thrust - drag - gravityAlong) * dt, 8, 96);
const stallSpeed = 25 - f.flaps * 3.5;
const stalling = f.speed < stallSpeed;
let sink = 0;
if (stalling) {
sink = (stallSpeed - f.speed) * 0.55;
f.pitch = lerp(f.pitch, -0.24, dt * 1.6);
if (f.t - f.stallWarned > 2.4) {
f.stallWarned = f.t;
f.events.push('stall');
toast(f, 'Stall — nose down, let her breathe', 'warn');
}
}
const wind = windAt(f);
const thermal = thermalAt(f);
const fx = Math.sin(f.heading);
const fz = -Math.cos(f.heading);
const climb = Math.sin(f.pitch) * f.speed + thermal - sink;
f.x += (fx * f.speed * Math.cos(f.pitch) + wind.x * 0.32) * dt;
f.z += (fz * f.speed * Math.cos(f.pitch) + wind.z * 0.32) * dt;
f.y += climb * dt;
f.climbRate = climb;
f.thermal = thermal;
f.stalling = stalling;
f.fuel = Math.max(0, f.fuel - dt * (0.16 + f.throttle * 0.5));
if (f.y > 1250) {
f.y = 1250;
f.pitch = Math.min(f.pitch, 0);
toast(f, 'Thin air up here — the mail prefers it lower', 'warn');
}
const bound = WORLD.bound;
if (Math.abs(f.x) > bound || Math.abs(f.z) > bound) {
f.x = clamp(f.x, -bound, bound);
f.z = clamp(f.z, -bound, bound);
toast(f, 'Open sea in every direction. Turn for the islands', 'warn');
}
f.contrail.push({ x: f.x - fx * 9, y: f.y + 1, z: f.z - fz * 9, born: f.t });
if (f.contrail.length > 90) f.contrail.shift();
checkRing(f, prev);
updatePouches(f, dt);
checkGround(f, prev.y);
f.toasts = f.toasts.filter((t) => f.t - t.born < 4.2);
}

export function gradeFor(f) {
const maxRings = f.leg.rings.length * 800;
const maxDrops = f.leg.drops.length * 600;
const parBonus = f.t < f.leg.par ? 400 : f.t < f.leg.par * 1.4 ? 180 : 0;
const hullBonus = Math.round(f.hull * 2);
const total = f.score + parBonus + hullBonus;
const possible = maxRings + maxDrops + 1200 + 400 + 200;
const ratio = total / possible;
let grade = 'D';
if (ratio > 0.82) grade = 'S';
else if (ratio > 0.68) grade = 'A';
else if (ratio > 0.54) grade = 'B';
else if (ratio > 0.4) grade = 'C';
return { total, parBonus, hullBonus, ratio, grade, possible };
}

export function bearingTo(f, target) {
const dx = target.x - f.x;
const dz = target.z - f.z;
const dist = Math.hypot(dx, dz);
const bearing = Math.atan2(dx, -dz);
return { dist, bearing, relative: wrapAngle(bearing - f.heading) };
}
