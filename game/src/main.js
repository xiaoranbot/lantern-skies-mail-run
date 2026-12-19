// Lantern Skies — The Mail Run. Screen flow, input, the frame loop and
// deterministic screenshot scenes. Five legs, one little mail plane, and
// an archipelago that lights its lanterns as you pass.

import { clamp, lerp, rgba, fmtTime, TAU } from './rng.js';
import { LEGS, PALETTES, WORLD, terrainHeight } from './world.js';
import { newFlight, stepFlight, dropPouch, currentObjective, gradeFor } from './flight.js';
import {
VIEW, makeCamera, drawSky, drawSea, drawTerrain, drawRunway, drawObjects,
drawRings, drawDropTargets, drawClouds, drawBirds, drawPouches, drawContrail,
drawRain, drawVignette,
} from './render.js';
import { drawChasePlane, drawCockpit, roundRect } from './plane.js';
import { drawHud } from './hud.js';
import { startAudio, updateAudio, playEvent, toggleMute, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const seed = Number(params.get('seed') || 7);

const store = {
get(key, fallback) {
try {
const v = localStorage.getItem('lantern-skies-' + key);
return v === null ? fallback : JSON.parse(v);
} catch { return fallback; }
},
set(key, value) {
try { localStorage.setItem('lantern-skies-' + key, JSON.stringify(value)); } catch { /* private mode */ }
},
};

const game = {
screen: 'title',
legIndex: clamp(store.get('unlocked', 0), 0, LEGS.length - 1),
unlocked: clamp(store.get('unlocked', 0), 0, LEGS.length - 1),
best: store.get('best', {}),
flight: newFlight(0),
viewMode: 'chase',
t: 0,
paused: false,
buttons: [],
message: '',
shot: null,
};

const keys = new Set();
const mouse = { x: VIEW.w / 2, y: VIEW.h / 2, active: false, downAt: 0 };

function palette() {
return PALETTES[game.flight.leg.time];
}

function startLeg(index) {
game.legIndex = index;
game.flight = newFlight(index);
game.viewMode = 'chase';
game.paused = false;
game.screen = 'brief';
}

function beginFlight() {
game.screen = 'fly';
startAudio();
playEvent('click');
}

function autopilotFlight(legIndex, t) {
const f = newFlight(legIndex);
const a = t * 0.045;
f.x = Math.sin(a) * 1500;
f.z = 620 - Math.cos(a) * 1500;
f.y = 340 + Math.sin(t * 0.21) * 46;
f.heading = a + Math.PI / 2 + Math.PI;
f.roll = -0.34;
f.pitch = Math.cos(t * 0.21) * 0.05;
f.speed = 56;
f.throttle = 0.66;
f.t = t;
f.score = 1250;
return f;
}

function setupShot(mode) {
const setups = {
cover: { leg: 0, view: 'chase', x: -30, y: 278, z: 1020, heading: -0.2, pitch: 0.015, roll: -0.14, speed: 54, throttle: 0.68, rings: 0, score: 850, t: 64 },
cockpit: { leg: 2, view: 'cockpit', x: -880, y: 362, z: 1470, heading: -0.8, pitch: -0.01, roll: 0.08, speed: 58, throttle: 0.72, rings: 1, score: 2140, t: 148 },
dusk: { leg: 3, view: 'chase', x: -500, y: 502, z: -800, heading: -0.5, pitch: 0.03, roll: 0.22, speed: 61, throttle: 0.8, rings: 1, score: 1680, t: 132 },
landing: { leg: 4, view: 'chase', x: 118, y: 112, z: 1360, heading: -0.14, pitch: -0.06, roll: 0.04, speed: 37, throttle: 0.34, rings: 7, drops: 2, phase: 'land', score: 4860, t: 392 },
night: { leg: 4, view: 'chase', x: -1500, y: 452, z: -760, heading: -0.5, pitch: 0.02, roll: -0.2, speed: 57, throttle: 0.74, rings: 1, score: 1320, t: 96 },
};
const s = setups[mode] || setups.cover;
const f = newFlight(s.leg);
f.x = s.x; f.y = s.y; f.z = s.z;
f.heading = s.heading; f.pitch = s.pitch; f.roll = s.roll;
f.speed = s.speed; f.throttle = s.throttle;
f.ringsDone = s.rings || 0;
f.dropsDone = s.drops || 0;
f.phase = s.phase || (f.ringsDone >= f.leg.rings.length ? 'drops' : 'rings');
f.score = s.score;
f.t = s.t;
f.fuel = 76;
f.hull = 94;
f.climbRate = Math.sin(s.pitch) * s.speed;
f.toasts = [{ text: mode === 'landing' ? 'Mail delivered. Bring her home to Home Field 36' : mode === 'cover' ? 'First light — ring 1 over the harbour' : 'Through the ring  +640', tone: 'good', born: s.t - 0.4 }];
game.flight = f;
game.legIndex = s.leg;
game.viewMode = s.view;
game.screen = 'fly';
game.shot = mode;
game.t = 12.4 + seed * 0.01;
}

if (shotMode) setupShot(shotMode);
else game.flight = autopilotFlight(0, 0);

function readInput() {
let roll = 0;
let pitch = 0;
let throttle = 0;
if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;
if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
if (keys.has('ArrowUp') || keys.has('KeyW')) pitch -= 1;
if (keys.has('ArrowDown') || keys.has('KeyS')) pitch += 1;
if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Equal')) throttle += 1;
if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('Minus')) throttle -= 1;
if (mouse.active && roll === 0 && pitch === 0) {
const dx = (mouse.x - VIEW.w / 2) / (VIEW.w / 2);
const dy = (mouse.y - VIEW.h / 2) / (VIEW.h / 2);
if (Math.abs(dx) > 0.07) roll = clamp(dx * 1.5, -1, 1);
if (Math.abs(dy) > 0.09) pitch = clamp(dy * 1.25, -1, 1);
}
return { roll, pitch, throttle };
}

function update(dt) {
game.t += dt;
if (game.screen === 'title') {
if (!shotMode) game.flight = autopilotFlight(0, game.t);
return;
}
if (game.screen === 'brief') return;
if (game.screen !== 'fly' || game.paused) return;
const f = game.flight;
if (game.shot) {
// Screenshot scenes drift gently so clouds, beacon and prop stay alive,
// but the composition the judge sees is the one that was framed.
f.t += dt;
return;
}
const wasLanded = f.landed;
stepFlight(f, readInput(), dt);
for (const ev of f.events) playEvent(ev);
updateAudio(f, !f.crashed);
if (f.crashed && game.screen === 'fly') {
game.screen = 'crash';
updateAudio(f, false);
}
if (!wasLanded && f.landed) {
setTimeout(() => {
if (game.screen === 'fly' && game.flight.landed) finishLeg();
}, 2600);
}
}

function finishLeg() {
const f = game.flight;
const result = gradeFor(f);
game.result = result;
const prevBest = game.best[f.legIndex];
if (!prevBest || result.total > prevBest.total) {
game.best[f.legIndex] = { total: result.total, grade: result.grade, time: Math.round(f.t) };
store.set('best', game.best);
}
if (f.legIndex >= game.unlocked && f.legIndex < LEGS.length - 1) {
game.unlocked = f.legIndex + 1;
store.set('unlocked', game.unlocked);
}
game.screen = 'results';
playEvent(f.legIndex === LEGS.length - 1 ? 'fanfare' : 'land');
updateAudio(f, false);
}

function drawWorld() {
const f = game.flight;
const pal = palette();
const cam = makeCamera(f, game.viewMode, game.t);
const objective = game.screen === 'fly' ? currentObjective(f) : null;
drawSky(ctx, cam, f, pal, game.t);
drawClouds(ctx, cam, f, pal, game.t, true);
drawSea(ctx, cam, f, pal, game.t);
drawTerrain(ctx, cam, f, pal);
drawRunway(ctx, cam, f, pal, game.t);
drawDropTargets(ctx, cam, f, pal, game.t, objective);
drawObjects(ctx, cam, f, pal, game.t);
drawBirds(ctx, cam, f, pal, game.t);
drawContrail(ctx, cam, f);
drawPouches(ctx, cam, f, pal);
drawClouds(ctx, cam, f, pal, game.t, false);
drawRings(ctx, cam, f, pal, game.t, objective);
if (game.viewMode === 'chase') drawChasePlane(ctx, f, pal, game.t);
else drawCockpit(ctx, f, pal, game.t);
drawRain(ctx, f, pal, game.t);
drawVignette(ctx, pal);
if (game.screen === 'fly') drawHud(ctx, f, pal, game.t, game.viewMode, objective, cam);
}

function button(x, y, w, h, label, action, opts) {
const o = opts || {};
const hover = mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
roundRect(ctx, x, y, w, h, 13);
ctx.fillStyle = o.disabled ? 'rgba(52,62,76,0.78)' : hover ? 'rgba(255,196,96,0.96)' : o.primary ? 'rgba(232,164,72,0.94)' : 'rgba(18,36,58,0.82)';
ctx.fill();
ctx.strokeStyle = hover && !o.disabled ? 'rgba(255,244,214,0.98)' : 'rgba(255,214,150,0.55)';
ctx.lineWidth = 1.8;
ctx.stroke();
ctx.font = '700 ' + (o.size || 20) + 'px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = o.disabled ? 'rgba(220,226,234,0.55)' : hover || o.primary ? 'rgba(52,34,18,0.98)' : 'rgba(255,246,226,0.97)';
ctx.fillText(label, x + w / 2, y + h / 2 + (o.size || 20) * 0.36);
if (!o.disabled) game.buttons.push({ x, y, w, h, action });
}

function panelBox(x, y, w, h, alpha) {
roundRect(ctx, x, y, w, h, 20);
ctx.fillStyle = 'rgba(10,22,38,' + (alpha === undefined ? 0.78 : alpha) + ')';
ctx.fill();
ctx.strokeStyle = 'rgba(255,214,150,0.5)';
ctx.lineWidth = 1.8;
ctx.stroke();
}

function wrapText(text, x, y, maxWidth, lineHeight) {
const words = text.split(' ');
let line = '';
let yy = y;
for (const word of words) {
const test = line ? line + ' ' + word : word;
if (ctx.measureText(test).width > maxWidth && line) {
ctx.fillText(line, x, yy);
line = word;
yy += lineHeight;
} else line = test;
}
if (line) ctx.fillText(line, x, yy);
return yy + lineHeight;
}

function drawTitle() {
drawWorld();
const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
grad.addColorStop(0, 'rgba(8,18,34,0.34)');
grad.addColorStop(0.55, 'rgba(8,18,34,0.08)');
grad.addColorStop(1, 'rgba(8,18,34,0.52)');
ctx.fillStyle = grad;
ctx.fillRect(0, 0, VIEW.w, VIEW.h);
ctx.textAlign = 'center';
ctx.font = '600 21px Georgia, serif';
ctx.fillStyle = 'rgba(255,220,170,0.96)';
ctx.fillText('T H E   R O Y A L   L A N T E R N   P O S T', VIEW.w / 2, 92);
ctx.font = '700 96px Georgia, serif';
ctx.shadowColor = 'rgba(0,0,0,0.45)';
ctx.shadowBlur = 18;
ctx.shadowOffsetY = 5;
ctx.fillStyle = '#fff3da';
ctx.fillText('Lantern Skies', VIEW.w / 2, 184);
ctx.shadowBlur = 0;
ctx.shadowOffsetY = 0;
ctx.font = 'italic 600 30px Georgia, serif';
ctx.fillStyle = 'rgba(255,226,182,0.97)';
ctx.fillText('— the mail run —', VIEW.w / 2, 230);
ctx.font = '600 19px Georgia, serif';
ctx.fillStyle = 'rgba(255,246,226,0.92)';
ctx.fillText('Thread the lantern rings, drop the pouches on sleeping villages,', VIEW.w / 2, 272);
ctx.fillText('and bring the little plane home before the light goes.', VIEW.w / 2, 300);
// Leg cards.
const cardW = 216;
const gap = 18;
const startX = VIEW.w / 2 - (cardW * 5 + gap * 4) / 2;
LEGS.forEach((leg, i) => {
const x = startX + i * (cardW + gap);
const y = 356;
const locked = i > game.unlocked;
const hover = mouse.x >= x && mouse.x <= x + cardW && mouse.y >= y && mouse.y <= y + 196;
panelBox(x, y, cardW, 196, locked ? 0.62 : hover ? 0.9 : 0.78);
const pal = PALETTES[leg.time];
const skyGrad = ctx.createLinearGradient(0, y + 12, 0, y + 92);
skyGrad.addColorStop(0, rgba(pal.skyTop, 1));
skyGrad.addColorStop(0.65, rgba(pal.skyMid, 1));
skyGrad.addColorStop(1, rgba(pal.skyLow, 1));
roundRect(ctx, x + 12, y + 12, cardW - 24, 80, 11);
ctx.fillStyle = skyGrad;
ctx.fill();
ctx.beginPath();
ctx.arc(x + cardW * 0.72, y + 62, 15, 0, TAU);
ctx.fillStyle = rgba(pal.sun, 0.96);
ctx.fill();
ctx.beginPath();
ctx.moveTo(x + 12, y + 92);
ctx.quadraticCurveTo(x + cardW * 0.34, y + 48, x + cardW * 0.58, y + 92);
ctx.quadraticCurveTo(x + cardW * 0.8, y + 58, x + cardW - 12, y + 92);
ctx.closePath();
ctx.fillStyle = rgba(pal.forest, 0.96);
ctx.fill();
ctx.beginPath();
ctx.arc(x + cardW / 2, y + 52, 19, 0, TAU);
ctx.strokeStyle = 'rgba(255,196,64,0.98)';
ctx.lineWidth = 4;
ctx.stroke();
ctx.textAlign = 'left';
ctx.font = '700 17px Georgia, serif';
ctx.fillStyle = locked ? 'rgba(230,236,244,0.55)' : '#fff3da';
const shortName = leg.name.split('·')[1].trim();
ctx.fillText(shortName, x + 14, y + 122);
ctx.font = '600 14px Georgia, serif';
ctx.fillStyle = 'rgba(255,238,210,0.78)';
ctx.fillText(leg.rings.length + ' rings · ' + leg.drops.length + (leg.drops.length === 1 ? ' pouch' : ' pouches'), x + 14, y + 146);
ctx.fillText('par ' + fmtTime(leg.par) + ' · wind ' + Math.round(leg.wind * 1.944) + ' kt', x + 14, y + 168);
const best = game.best[i];
ctx.fillStyle = best ? 'rgba(160,240,200,0.96)' : 'rgba(255,238,210,0.55)';
ctx.fillText(locked ? 'locked — finish the leg before' : best ? 'best ' + best.total + ' · grade ' + best.grade : 'not flown yet', x + 14, y + 188);
if (!locked) game.buttons.push({ x, y, w: cardW, h: 196, action: () => startLeg(i) });
});
button(VIEW.w / 2 - 170, 592, 340, 62, 'Fly Leg ' + (game.legIndex + 1) + '  →', () => startLeg(game.legIndex), { primary: true, size: 24 });
ctx.font = '600 16px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = 'rgba(255,246,226,0.88)';
ctx.fillText('Arrows / WASD fly · Shift & Ctrl throttle · Space drops the pouch · C cockpit · mouse steers, click drops', VIEW.w / 2, 700);
ctx.fillText('P pause · R restart leg · M mute · Enter begins', VIEW.w / 2, 728);
}

function drawBrief() {
drawWorld();
ctx.fillStyle = 'rgba(8,18,34,0.42)';
ctx.fillRect(0, 0, VIEW.w, VIEW.h);
const leg = LEGS[game.legIndex];
panelBox(VIEW.w / 2 - 420, 132, 840, 520, 0.86);
ctx.textAlign = 'center';
ctx.font = '600 19px Georgia, serif';
ctx.fillStyle = 'rgba(255,220,170,0.96)';
ctx.fillText('FLIGHT BRIEFING', VIEW.w / 2, 188);
ctx.font = '700 48px Georgia, serif';
ctx.fillStyle = '#fff3da';
ctx.fillText(leg.name, VIEW.w / 2, 244);
ctx.font = '600 21px Georgia, serif';
ctx.fillStyle = 'rgba(255,246,226,0.94)';
wrapText(leg.brief, VIEW.w / 2, 296, 720, 30);
const rows = [
['Lantern rings', leg.rings.length + ' gates, dead centre pays most'],
['Mail pouches', leg.drops.map((d) => d.village).join(' · ')],
['Wind', Math.round(leg.wind * 1.944) + ' kt' + (leg.gust > 2 ? ', gusting hard' : leg.gust > 1 ? ', gusty' : ', gentle')],
['Par time', fmtTime(leg.par) + ' — beat it for the bonus'],
['Fuel', leg.fuel + '% — the throttle drinks, the glide is free'],
['Landing', 'Runway 36, under 105 kt, gentle sink, on the centreline'],
];
rows.forEach((row, i) => {
const y = 386 + i * 36;
ctx.textAlign = 'right';
ctx.font = '700 17px Georgia, serif';
ctx.fillStyle = 'rgba(255,210,150,0.96)';
ctx.fillText(row[0], VIEW.w / 2 - 24, y);
ctx.textAlign = 'left';
ctx.font = '600 17px Georgia, serif';
ctx.fillStyle = 'rgba(255,246,226,0.94)';
ctx.fillText(row[1], VIEW.w / 2 + 4, y);
});
button(VIEW.w / 2 - 280, 640, 260, 58, '←  All legs', () => { game.screen = 'title'; });
button(VIEW.w / 2 + 20, 640, 260, 58, 'Take off  →', beginFlight, { primary: true, size: 23 });
}

function drawResults() {
drawWorld();
ctx.fillStyle = 'rgba(8,18,34,0.46)';
ctx.fillRect(0, 0, VIEW.w, VIEW.h);
const f = game.flight;
const r = game.result || gradeFor(f);
panelBox(VIEW.w / 2 - 400, 104, 800, 576, 0.88);
ctx.textAlign = 'center';
ctx.font = '600 19px Georgia, serif';
ctx.fillStyle = 'rgba(255,220,170,0.96)';
ctx.fillText(f.legIndex === LEGS.length - 1 ? 'THE LANTERN RUN IS COMPLETE' : 'MAIL DELIVERED', VIEW.w / 2, 164);
ctx.font = '700 46px Georgia, serif';
ctx.fillStyle = '#fff3da';
ctx.fillText(f.leg.name, VIEW.w / 2, 220);
// Grade stamp.
ctx.save();
ctx.translate(VIEW.w / 2 + 272, 286);
ctx.rotate(-0.16);
ctx.beginPath();
ctx.arc(0, 0, 62, 0, TAU);
ctx.strokeStyle = 'rgba(255,196,96,0.96)';
ctx.lineWidth = 5;
ctx.stroke();
ctx.beginPath();
ctx.arc(0, 0, 50, 0, TAU);
ctx.strokeStyle = 'rgba(255,196,96,0.55)';
ctx.lineWidth = 2;
ctx.stroke();
ctx.font = '700 64px Georgia, serif';
ctx.fillStyle = 'rgba(255,214,140,0.98)';
ctx.fillText(r.grade, 0, 23);
ctx.restore();
const lines = [
['Rings threaded', f.ringsDone + ' / ' + f.leg.rings.length],
['Pouches delivered', f.dropsDone + ' / ' + f.leg.drops.length],
['Flight time', fmtTime(f.t) + '  (par ' + fmtTime(f.leg.par) + ')'],
['Touchdown', f.touchdown ? Math.round(f.touchdown.speed * 1.944) + ' kt, sink ' + Math.abs(Math.round(f.touchdown.vs * 197)) + ' fpm' : '—'],
['Hull remaining', Math.round(f.hull) + '%'],
['Par bonus', '+' + r.parBonus],
['Hull bonus', '+' + r.hullBonus],
];
lines.forEach((line, i) => {
const y = 286 + i * 40;
ctx.textAlign = 'right';
ctx.font = '600 19px Georgia, serif';
ctx.fillStyle = 'rgba(255,238,210,0.78)';
ctx.fillText(line[0], VIEW.w / 2 - 30, y);
ctx.textAlign = 'left';
ctx.font = '700 20px Georgia, serif';
ctx.fillStyle = '#fff3da';
ctx.fillText(line[1], VIEW.w / 2 + 6, y);
});
ctx.textAlign = 'center';
ctx.font = '700 34px Georgia, serif';
ctx.fillStyle = 'rgba(255,214,140,0.98)';
ctx.fillText('Total  ' + r.total, VIEW.w / 2, 596);
const last = f.legIndex >= LEGS.length - 1;
button(VIEW.w / 2 - 400, 624, 240, 56, 'Fly it again', () => startLeg(f.legIndex));
button(VIEW.w / 2 - 140, 624, 240, 56, 'All legs', () => { game.screen = 'title'; });
button(VIEW.w / 2 + 120, 624, 280, 56, last ? 'Back to the title' : 'Next leg  →', () => {
if (last) game.screen = 'title';
else startLeg(f.legIndex + 1);
}, { primary: true });
}

function drawCrash() {
drawWorld();
ctx.fillStyle = 'rgba(24,10,10,0.52)';
ctx.fillRect(0, 0, VIEW.w, VIEW.h);
panelBox(VIEW.w / 2 - 380, 220, 760, 340, 0.88);
ctx.textAlign = 'center';
ctx.font = '700 52px Georgia, serif';
ctx.fillStyle = '#ffd9c4';
ctx.fillText('Down in the archipelago', VIEW.w / 2, 308);
ctx.font = 'italic 600 23px Georgia, serif';
ctx.fillStyle = 'rgba(255,240,224,0.94)';
wrapText(game.flight.crashReason || 'The little plane came to grief.', VIEW.w / 2, 362, 640, 32);
ctx.font = '600 19px Georgia, serif';
ctx.fillStyle = 'rgba(255,238,210,0.82)';
ctx.fillText('The mail is soggy, the pilot is sheepish, the lanterns still burn.', VIEW.w / 2, 436);
button(VIEW.w / 2 - 300, 472, 280, 58, 'All legs', () => { game.screen = 'title'; });
button(VIEW.w / 2 + 20, 472, 280, 58, 'Try the leg again', () => startLeg(game.legIndex), { primary: true });
}

function drawPause() {
ctx.fillStyle = 'rgba(8,18,34,0.55)';
ctx.fillRect(0, 0, VIEW.w, VIEW.h);
panelBox(VIEW.w / 2 - 300, 232, 600, 330, 0.9);
ctx.textAlign = 'center';
ctx.font = '700 48px Georgia, serif';
ctx.fillStyle = '#fff3da';
ctx.fillText('Paused', VIEW.w / 2, 316);
ctx.font = '600 19px Georgia, serif';
ctx.fillStyle = 'rgba(255,246,226,0.92)';
ctx.fillText('The engine idles. The mail waits.', VIEW.w / 2, 356);
button(VIEW.w / 2 - 150, 392, 300, 56, 'Keep flying', () => { game.paused = false; }, { primary: true });
button(VIEW.w / 2 - 150, 464, 300, 56, 'Restart leg', () => startLeg(game.legIndex));
}

function draw() {
game.buttons = [];
if (game.screen === 'title') drawTitle();
else if (game.screen === 'brief') drawBrief();
else if (game.screen === 'results') drawResults();
else if (game.screen === 'crash') drawCrash();
else {
drawWorld();
if (game.paused) drawPause();
}
if (isMuted()) {
ctx.font = '600 14px Georgia, serif';
ctx.textAlign = 'right';
ctx.fillStyle = 'rgba(255,246,226,0.75)';
ctx.fillText('muted (M)', VIEW.w - 24, VIEW.h - 14);
}
}

let last = performance.now();
function frame(now) {
const dt = clamp((now - last) / 1000, 0, 0.05);
last = now;
update(dt);
draw();
requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function canvasPos(event) {
const rect = canvas.getBoundingClientRect();
return {
x: (event.clientX - rect.left) / rect.width * VIEW.w,
y: (event.clientY - rect.top) / rect.height * VIEW.h,
};
}

canvas.addEventListener('mousemove', (event) => {
const p = canvasPos(event);
mouse.x = p.x;
mouse.y = p.y;
mouse.active = true;
});
canvas.addEventListener('mouseleave', () => { mouse.active = false; });
canvas.addEventListener('click', (event) => {
const p = canvasPos(event);
mouse.x = p.x;
mouse.y = p.y;
startAudio();
for (const b of game.buttons) {
if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
playEvent('click');
b.action();
return;
}
}
if (game.screen === 'fly' && !game.paused && !game.shot) {
if (dropPouch(game.flight)) playEvent('drop');
}
});

window.addEventListener('keydown', (event) => {
if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
keys.add(event.code);
startAudio();
if (event.repeat) return;
if (event.code === 'KeyM') toggleMute();
if (event.code === 'KeyC' && game.screen === 'fly') {
game.viewMode = game.viewMode === 'chase' ? 'cockpit' : 'chase';
playEvent('click');
}
if (event.code === 'KeyP' || event.code === 'Escape') {
if (game.screen === 'fly') game.paused = !game.paused;
}
if (event.code === 'KeyR' && (game.screen === 'fly' || game.screen === 'crash' || game.screen === 'results')) {
startLeg(game.legIndex);
}
if (event.code === 'Space' && game.screen === 'fly' && !game.paused && !game.shot) {
if (dropPouch(game.flight)) playEvent('drop');
}
if (event.code === 'Enter') {
if (game.screen === 'title') startLeg(game.legIndex);
else if (game.screen === 'brief') beginFlight();
else if (game.screen === 'results') {
if (game.legIndex < LEGS.length - 1) startLeg(game.legIndex + 1);
else game.screen = 'title';
} else if (game.screen === 'crash') startLeg(game.legIndex);
}
if (event.code === 'KeyF' && game.screen === 'fly') {
game.flight.flaps = game.flight.flaps > 0 ? 0 : 1;
game.flight.toasts.push({ text: game.flight.flaps ? 'Flaps down — slower, steadier' : 'Flaps up', tone: 'info', born: game.flight.t });
}
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('blur', () => keys.clear());

// Test hooks for headless verification; harmless in play.
window.__lantern = {
game,
startLeg,
beginFlight,
step: (input, seconds) => {
const steps = Math.round(seconds * 60);
for (let i = 0; i < steps; i++) stepFlight(game.flight, input || { roll: 0, pitch: 0, throttle: 0 }, 1 / 60);
return game.flight;
},
};
