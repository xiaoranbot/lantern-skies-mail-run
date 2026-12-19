// Heads-up display: compass ribbon, speed and altitude tapes, mission
// panel, minimap, objective marker and toasts. The three numbers the
// bounty asks for — altitude, speed, heading — are never off screen.

import { clamp, lerp, rgba, headingDeg, compassName, fmtTime, TAU, DEG } from './rng.js';
import { VIEW, project } from './render.js';
import { roundRect } from './plane.js';
import { KNOTS, FEET, currentObjective, bearingTo, windAt } from './flight.js';
import { WORLD, ISLANDS, VILLAGES, terrainHeight } from './world.js';

const INK = 'rgba(255,246,226,0.97)';
const DIM = 'rgba(255,238,210,0.72)';
const GOLD = [255, 196, 96];

function panel(ctx, x, y, w, h, alpha) {
roundRect(ctx, x, y, w, h, 13);
ctx.fillStyle = 'rgba(12,22,36,' + (alpha === undefined ? 0.58 : alpha) + ')';
ctx.fill();
ctx.strokeStyle = 'rgba(255,214,150,0.42)';
ctx.lineWidth = 1.4;
ctx.stroke();
}

export function drawHud(ctx, f, pal, t, viewMode, objective, cam) {
drawCompassRibbon(ctx, f, objective);
drawSpeedTape(ctx, f);
drawAltitudeTape(ctx, f);
drawMissionPanel(ctx, f, objective);
drawScorePanel(ctx, f);
if (viewMode === 'chase') drawMinimap(ctx, f, objective);
drawFlightMarker(ctx, f);
drawObjectiveMarker(ctx, f, objective, t, cam);
if (viewMode === 'chase') drawSystems(ctx, f, viewMode);
drawWarnings(ctx, f, t);
drawToasts(ctx, f);
}

function drawCompassRibbon(ctx, f, objective) {
const w = 520;
const x = VIEW.w / 2 - w / 2;
const y = 16;
panel(ctx, x, y, w, 52, 0.5);
const hdg = headingDeg(f.heading);
ctx.save();
roundRect(ctx, x + 4, y + 4, w - 8, 44, 10);
ctx.clip();
const pxPerDeg = 4.4;
for (let d = -70; d <= 70; d += 5) {
const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
const offset = ((deg - hdg + 540) % 360) - 180;
const tx = VIEW.w / 2 + offset * pxPerDeg;
if (tx < x + 8 || tx > x + w - 8) continue;
const major = deg % 30 === 0;
ctx.strokeStyle = major ? INK : DIM;
ctx.lineWidth = major ? 2.2 : 1.2;
ctx.beginPath();
ctx.moveTo(tx, y + (major ? 26 : 32));
ctx.lineTo(tx, y + 44);
ctx.stroke();
if (major) {
ctx.font = '700 15px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = deg % 90 === 0 ? rgba(GOLD, 1) : INK;
const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : String(deg / 10);
ctx.fillText(label, tx, y + 22);
}
}
if (objective) {
const b = bearingTo(f, objective);
const tx = VIEW.w / 2 + clamp(b.relative / DEG, -58, 58) * pxPerDeg;
ctx.beginPath();
ctx.moveTo(tx, y + 6);
ctx.lineTo(tx - 7, y + 18);
ctx.lineTo(tx + 7, y + 18);
ctx.closePath();
ctx.fillStyle = 'rgba(255,196,64,0.98)';
ctx.fill();
}
ctx.restore();
ctx.beginPath();
ctx.moveTo(VIEW.w / 2, y + 46);
ctx.lineTo(VIEW.w / 2 - 8, y + 58);
ctx.lineTo(VIEW.w / 2 + 8, y + 58);
ctx.closePath();
ctx.fillStyle = rgba(GOLD, 1);
ctx.fill();
panel(ctx, VIEW.w / 2 - 62, y + 60, 124, 34, 0.62);
ctx.font = '700 21px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = INK;
ctx.fillText('HDG ' + String(Math.round(hdg)).padStart(3, '0') + '° ' + compassName(hdg), VIEW.w / 2, y + 84);
}

function drawSpeedTape(ctx, f) {
const knots = f.speed * KNOTS;
const x = 22;
const y = 196;
const w = 104;
const h = 330;
panel(ctx, x, y, w, h, 0.5);
ctx.font = '700 13px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = DIM;
ctx.fillText('AIRSPEED', x + w / 2, y + 24);
ctx.save();
roundRect(ctx, x + 4, y + 34, w - 8, h - 84, 9);
ctx.clip();
const midY = y + h / 2 - 8;
for (let v = Math.floor((knots - 70) / 10) * 10; v <= knots + 70; v += 10) {
if (v < 0) continue;
const ty = midY + (knots - v) * 2.05;
const major = v % 20 === 0;
ctx.strokeStyle = v < 52 ? 'rgba(255,110,90,0.9)' : DIM;
ctx.lineWidth = major ? 2 : 1.2;
ctx.beginPath();
ctx.moveTo(x + w - (major ? 34 : 24), ty);
ctx.lineTo(x + w - 10, ty);
ctx.stroke();
if (major) {
ctx.font = '600 15px Georgia, serif';
ctx.textAlign = 'right';
ctx.fillStyle = INK;
ctx.fillText(String(v), x + w - 42, ty + 5);
}
}
ctx.restore();
roundRect(ctx, x + 8, midY - 21, w - 16, 42, 9);
ctx.fillStyle = f.stalling ? 'rgba(178,44,36,0.92)' : 'rgba(16,34,54,0.94)';
ctx.fill();
ctx.strokeStyle = rgba(GOLD, 0.9);
ctx.lineWidth = 1.8;
ctx.stroke();
ctx.font = '700 27px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = INK;
ctx.fillText(String(Math.round(knots)), x + w / 2 - 12, midY + 9);
ctx.font = '600 14px Georgia, serif';
ctx.fillStyle = DIM;
ctx.fillText('kt', x + w / 2 + 30, midY + 8);
ctx.font = '600 13px Georgia, serif';
ctx.fillStyle = DIM;
ctx.fillText('stall 49 kt', x + w / 2, y + h - 14);
}

function drawAltitudeTape(ctx, f) {
const feet = Math.max(0, f.y) * FEET;
const agl = Math.max(0, f.y - Math.max(0, terrainHeight(f.x, f.z))) * FEET;
const w = 116;
const x = VIEW.w - w - 22;
const y = 196;
const h = 330;
panel(ctx, x, y, w, h, 0.5);
ctx.font = '700 13px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = DIM;
ctx.fillText('ALTITUDE', x + w / 2, y + 24);
ctx.save();
roundRect(ctx, x + 4, y + 34, w - 8, h - 84, 9);
ctx.clip();
const midY = y + h / 2 - 8;
for (let v = Math.floor((feet - 900) / 100) * 100; v <= feet + 900; v += 100) {
if (v < 0) continue;
const ty = midY + (feet - v) * 0.145;
const major = v % 500 === 0;
ctx.strokeStyle = DIM;
ctx.lineWidth = major ? 2 : 1.2;
ctx.beginPath();
ctx.moveTo(x + 10, ty);
ctx.lineTo(x + (major ? 36 : 26), ty);
ctx.stroke();
if (major) {
ctx.font = '600 15px Georgia, serif';
ctx.textAlign = 'left';
ctx.fillStyle = INK;
ctx.fillText(String(v), x + 42, ty + 5);
}
}
ctx.restore();
roundRect(ctx, x + 8, midY - 21, w - 16, 42, 9);
ctx.fillStyle = 'rgba(16,34,54,0.94)';
ctx.fill();
ctx.strokeStyle = rgba(GOLD, 0.9);
ctx.lineWidth = 1.8;
ctx.stroke();
ctx.font = '700 25px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = INK;
ctx.fillText(String(Math.round(feet)), x + w / 2 - 14, midY + 9);
ctx.font = '600 14px Georgia, serif';
ctx.fillStyle = DIM;
ctx.fillText('ft', x + w / 2 + 34, midY + 8);
const vs = Math.round((f.climbRate || 0) * 197);
ctx.font = '600 14px Georgia, serif';
ctx.fillStyle = vs < -700 ? 'rgba(255,140,110,0.97)' : DIM;
ctx.fillText((vs >= 0 ? '▲ ' : '▼ ') + Math.abs(vs) + ' fpm', x + w / 2, y + h - 34);
ctx.fillStyle = agl < 260 ? 'rgba(255,170,110,0.97)' : DIM;
ctx.fillText('AGL ' + Math.round(agl) + ' ft', x + w / 2, y + h - 14);
}

function drawMissionPanel(ctx, f, objective) {
const x = 22;
const y = 16;
const w = 308;
const h = 150;
panel(ctx, x, y, w, h, 0.6);
ctx.textAlign = 'left';
ctx.font = '700 17px Georgia, serif';
ctx.fillStyle = rgba(GOLD, 1);
ctx.fillText(f.leg.name, x + 16, y + 30);
ctx.font = '600 15px Georgia, serif';
ctx.fillStyle = INK;
const label = f.landed ? 'Landed at Home Field' : objective ? objective.label : '';
ctx.fillText(label, x + 16, y + 56);
if (objective && !f.landed) {
const b = bearingTo(f, objective);
const distM = Math.round(b.dist);
const altDiff = objective.kind === 'ring' ? Math.round((objective.y - f.y) * FEET) : null;
ctx.font = '600 14px Georgia, serif';
ctx.fillStyle = DIM;
let line = distM >= 1000 ? (distM / 1000).toFixed(2) + ' km' : distM + ' m';
line += '  ·  bearing ' + String(Math.round(headingDeg(b.bearing))).padStart(3, '0') + '°';
if (altDiff !== null) line += '  ·  ' + (altDiff >= 0 ? 'climb ' : 'descend ') + Math.abs(altDiff) + ' ft';
ctx.fillText(line, x + 16, y + 80);
}
// Progress pips: rings, pouches, landing.
let px = x + 16;
const py = y + 104;
ctx.font = '600 12px Georgia, serif';
for (let i = 0; i < f.leg.rings.length; i++) {
ctx.beginPath();
ctx.arc(px + 11, py + 11, 11, 0, TAU);
ctx.fillStyle = i < f.ringsDone ? 'rgba(110,220,165,0.95)' : i === f.ringsDone && f.phase === 'rings' ? 'rgba(255,196,64,0.95)' : 'rgba(120,150,180,0.5)';
ctx.fill();
ctx.fillStyle = 'rgba(16,28,44,0.96)';
ctx.textAlign = 'center';
ctx.fillText(i < f.ringsDone ? '✓' : String(i + 1), px + 11, py + 16);
px += 30;
}
px += 8;
for (let i = 0; i < f.leg.drops.length; i++) {
roundRect(ctx, px, py + 2, 26, 19, 4);
ctx.fillStyle = i < f.dropsDone ? 'rgba(110,220,165,0.95)' : i === f.dropsDone && f.phase === 'drops' ? 'rgba(255,150,100,0.97)' : 'rgba(120,150,180,0.5)';
ctx.fill();
ctx.strokeStyle = 'rgba(16,28,44,0.8)';
ctx.lineWidth = 1.4;
ctx.beginPath();
ctx.moveTo(px, py + 2);
ctx.lineTo(px + 13, py + 13);
ctx.lineTo(px + 26, py + 2);
ctx.stroke();
px += 34;
}
px += 6;
ctx.beginPath();
ctx.moveTo(px, py + 22);
ctx.lineTo(px + 34, py + 22);
ctx.strokeStyle = f.phase === 'land' ? 'rgba(255,196,64,0.98)' : 'rgba(150,180,210,0.6)';
ctx.lineWidth = 5;
ctx.stroke();
ctx.font = '600 12px Georgia, serif';
ctx.textAlign = 'left';
ctx.fillStyle = DIM;
ctx.fillText('pouches ' + f.pouches, x + 16, y + h - 10);
const wind = windAt(f);
ctx.fillText('wind ' + Math.round(wind.speed * KNOTS) + ' kt from ' + String(Math.round(wind.dirDeg)).padStart(3, '0') + '°', x + 130, y + h - 10);
}

function drawScorePanel(ctx, f) {
const w = 216;
const x = VIEW.w - w - 22;
const y = 16;
panel(ctx, x, y, w, 104, 0.6);
ctx.textAlign = 'right';
ctx.font = '700 30px Georgia, serif';
ctx.fillStyle = INK;
ctx.fillText(String(f.score), x + w - 16, y + 40);
ctx.font = '600 13px Georgia, serif';
ctx.fillStyle = DIM;
ctx.fillText('SCORE', x + w - 16, y + 60);
ctx.textAlign = 'left';
ctx.font = '700 20px Georgia, serif';
ctx.fillStyle = f.t > f.leg.par ? 'rgba(255,170,110,0.97)' : INK;
ctx.fillText(fmtTime(f.t), x + 16, y + 40);
ctx.font = '600 13px Georgia, serif';
ctx.fillStyle = DIM;
ctx.fillText('par ' + fmtTime(f.leg.par), x + 16, y + 60);
ctx.fillText(f.phase === 'rings' ? 'thread the rings' : f.phase === 'drops' ? 'drop the mail' : 'land at home', x + 16, y + 86);
}

function drawMinimap(ctx, f, objective) {
const size = 196;
const x = VIEW.w - size - 22;
const y = VIEW.h - size - 22;
panel(ctx, x - 8, y - 30, size + 16, size + 40, 0.62);
ctx.font = '700 13px Georgia, serif';
ctx.textAlign = 'left';
ctx.fillStyle = DIM;
ctx.fillText('LANTERN ARCHIPELAGO', x, y - 10);
ctx.save();
roundRect(ctx, x, y, size, size, 10);
ctx.clip();
const seaGrad = ctx.createLinearGradient(0, y, 0, y + size);
seaGrad.addColorStop(0, '#1d4e74');
seaGrad.addColorStop(1, '#123654');
ctx.fillStyle = seaGrad;
ctx.fillRect(x, y, size, size);
const scale = size / 6600;
const mx = (wx) => x + size / 2 + wx * scale;
const mz = (wz) => y + size / 2 + wz * scale;
for (const isl of ISLANDS) {
ctx.beginPath();
ctx.ellipse(mx(isl.x), mz(isl.z), isl.r * scale * 1.12, isl.r * scale * 1.12, 0, 0, TAU);
ctx.fillStyle = 'rgba(232,210,164,0.9)';
ctx.fill();
ctx.beginPath();
ctx.ellipse(mx(isl.x), mz(isl.z), isl.r * scale * 0.88, isl.r * scale * 0.88, 0, 0, TAU);
ctx.fillStyle = isl.h > 200 ? '#6d8a5e' : '#5d9a62';
ctx.fill();
ctx.beginPath();
ctx.ellipse(mx(isl.x), mz(isl.z), isl.r * scale * 0.42, isl.r * scale * 0.42, 0, 0, TAU);
ctx.fillStyle = isl.h > 240 ? '#a8a294' : '#477a4e';
ctx.fill();
}
for (const v of VILLAGES) {
ctx.fillStyle = 'rgba(255,220,160,0.95)';
ctx.beginPath();
ctx.arc(mx(v.x), mz(v.z), 2.4, 0, TAU);
ctx.fill();
}
// Route line through remaining objectives.
ctx.strokeStyle = 'rgba(255,196,96,0.75)';
ctx.lineWidth = 1.8;
ctx.setLineDash([5, 5]);
ctx.beginPath();
ctx.moveTo(mx(f.x), mz(f.z));
if (objective) ctx.lineTo(mx(objective.x), mz(objective.z));
ctx.lineTo(mx(WORLD.runway.x), mz(WORLD.runway.z));
ctx.stroke();
ctx.setLineDash([]);
f.leg.rings.forEach((ring, i) => {
ctx.beginPath();
ctx.arc(mx(ring.x), mz(ring.z), i === f.ringsDone && f.phase === 'rings' ? 6 : 4.4, 0, TAU);
ctx.strokeStyle = i < f.ringsDone ? 'rgba(110,220,165,0.95)' : 'rgba(255,196,64,0.95)';
ctx.lineWidth = 2.2;
ctx.stroke();
});
// Runway strip.
ctx.save();
ctx.translate(mx(WORLD.runway.x), mz(WORLD.runway.z));
ctx.fillStyle = '#e8ecf0';
ctx.fillRect(-2.4, -WORLD.runway.length * scale / 2, 4.8, WORLD.runway.length * scale);
ctx.restore();
// Plane arrow.
ctx.save();
ctx.translate(mx(f.x), mz(f.z));
ctx.rotate(f.heading);
ctx.beginPath();
ctx.moveTo(0, -11);
ctx.lineTo(7, 8);
ctx.lineTo(0, 4);
ctx.lineTo(-7, 8);
ctx.closePath();
ctx.fillStyle = '#fff6e2';
ctx.strokeStyle = 'rgba(20,34,52,0.9)';
ctx.lineWidth = 1.4;
ctx.fill();
ctx.stroke();
ctx.restore();
ctx.restore();
ctx.font = '700 14px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = rgba(GOLD, 1);
ctx.fillText('N', x + size / 2, y + 18);
}

function drawFlightMarker(ctx, f) {
const cx = VIEW.w / 2;
const cy = VIEW.h / 2 - 26;
ctx.save();
ctx.strokeStyle = 'rgba(255,246,226,0.82)';
ctx.lineWidth = 2.2;
ctx.beginPath();
ctx.arc(cx, cy, 13, 0, TAU);
ctx.stroke();
ctx.beginPath();
ctx.moveTo(cx - 44, cy);
ctx.lineTo(cx - 20, cy);
ctx.moveTo(cx + 20, cy);
ctx.lineTo(cx + 44, cy);
ctx.moveTo(cx, cy - 30);
ctx.lineTo(cx, cy - 20);
ctx.stroke();
ctx.beginPath();
ctx.arc(cx, cy, 2.6, 0, TAU);
ctx.fillStyle = 'rgba(255,246,226,0.95)';
ctx.fill();
ctx.restore();
}

function drawObjectiveMarker(ctx, f, objective, t, cam) {
if (!objective || f.landed) return;
// Project the real objective through the same camera as the world, so
// the diamond sits on the ring itself; clamp to the screen edge with a
// chevron when the objective is off to one side.
const b = bearingTo(f, objective);
const relDeg = b.relative / DEG;
const projected = cam ? project(cam, objective.x, objective.y, objective.z) : null;
let x;
let y;
if (projected && Math.abs(relDeg) < 58) {
x = clamp(projected.x, 170, VIEW.w - 170);
y = clamp(projected.y, 150, VIEW.h - 190);
} else {
x = VIEW.w / 2 + clamp(relDeg, -52, 52) * 10.6;
y = VIEW.h / 2 - 60;
}
const pulse = 1 + Math.sin(t * 5) * 0.14;
ctx.save();
ctx.translate(x, y);
ctx.scale(pulse, pulse);
ctx.rotate(Math.PI / 4);
const colour = objective.kind === 'ring' ? 'rgba(255,196,64,0.98)' : objective.kind === 'drop' ? 'rgba(255,140,100,0.98)' : 'rgba(140,230,180,0.98)';
ctx.strokeStyle = colour;
ctx.lineWidth = 3;
ctx.strokeRect(-15, -15, 30, 30);
ctx.restore();
ctx.font = '700 15px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = INK;
const dist = b.dist >= 1000 ? (b.dist / 1000).toFixed(1) + ' km' : Math.round(b.dist) + ' m';
ctx.fillText(dist, x, y + 42);
if (Math.abs(relDeg) > 52) {
ctx.font = '700 24px Georgia, serif';
ctx.fillStyle = rgba(GOLD, 1);
ctx.fillText(relDeg > 0 ? '›' : '‹', x + (relDeg > 0 ? 34 : -34), y + 8);
}
}

function drawSystems(ctx, f, viewMode) {
const x = 22;
const y = VIEW.h - 148;
const w = 252;
panel(ctx, x, y, w, 126, 0.6);
const bars = [
{ label: 'THROTTLE', value: f.throttle, colour: [255, 196, 96], text: Math.round(f.throttle * 100) + '%' },
{ label: 'FUEL', value: f.fuel / 100, colour: f.fuel < 18 ? [255, 110, 80] : [140, 220, 180], text: Math.round(f.fuel) + '%' },
{ label: 'HULL', value: f.hull / 100, colour: f.hull < 45 ? [255, 110, 80] : [150, 200, 255], text: Math.round(f.hull) + '%' },
];
bars.forEach((bar, i) => {
const by = y + 18 + i * 34;
ctx.font = '700 12px Georgia, serif';
ctx.textAlign = 'left';
ctx.fillStyle = DIM;
ctx.fillText(bar.label, x + 14, by + 13);
roundRect(ctx, x + 92, by, 104, 15, 7);
ctx.fillStyle = 'rgba(255,255,255,0.14)';
ctx.fill();
roundRect(ctx, x + 92, by, Math.max(8, 104 * clamp(bar.value, 0, 1)), 15, 7);
ctx.fillStyle = rgba(bar.colour, 0.95);
ctx.fill();
ctx.font = '700 13px Georgia, serif';
ctx.fillStyle = INK;
ctx.fillText(bar.text, x + 204, by + 13);
});
ctx.font = '600 12px Georgia, serif';
ctx.fillStyle = DIM;
ctx.fillText(viewMode === 'chase' ? 'chase view · C for cockpit' : 'cockpit view · C for chase', x + 14, y + 118);
if (f.thermal > 0.5) {
ctx.fillStyle = 'rgba(160,240,200,0.97)';
ctx.textAlign = 'right';
ctx.fillText('thermal ▲', x + w - 14, y + 118);
}
}

function drawWarnings(ctx, f, t) {
const warnings = [];
if (f.stalling) warnings.push('STALL');
const agl = f.y - Math.max(0, terrainHeight(f.x, f.z));
if (agl < 55 && (f.climbRate || 0) < -4 && !f.landed) warnings.push('PULL UP');
if (f.fuel < 12) warnings.push('LOW FUEL');
if (!warnings.length) return;
if (Math.sin(t * 7) < -0.35) return;
const text = warnings.join('  ·  ');
ctx.font = '700 30px Georgia, serif';
const w = ctx.measureText(text).width + 56;
roundRect(ctx, VIEW.w / 2 - w / 2, 150, w, 52, 13);
ctx.fillStyle = 'rgba(160,36,28,0.88)';
ctx.fill();
ctx.strokeStyle = 'rgba(255,210,170,0.85)';
ctx.lineWidth = 2;
ctx.stroke();
ctx.textAlign = 'center';
ctx.fillStyle = '#fff2e2';
ctx.fillText(text, VIEW.w / 2, 186);
}

function drawToasts(ctx, f) {
f.toasts.forEach((toast, i) => {
const age = f.t - toast.born;
const alpha = clamp(1 - Math.max(0, age - 3.2) / 1, 0, 1);
const y = 236 + i * 44;
ctx.font = '600 19px Georgia, serif';
const w = ctx.measureText(toast.text).width + 44;
roundRect(ctx, VIEW.w / 2 - w / 2, y - 27, w, 40, 11);
ctx.fillStyle = toast.tone === 'good' ? 'rgba(22,74,52,' + 0.82 * alpha + ')' : toast.tone === 'warn' ? 'rgba(112,52,26,' + 0.85 * alpha + ')' : 'rgba(14,30,50,' + 0.82 * alpha + ')';
ctx.fill();
ctx.strokeStyle = 'rgba(255,220,170,' + 0.5 * alpha + ')';
ctx.lineWidth = 1.3;
ctx.stroke();
ctx.textAlign = 'center';
ctx.fillStyle = 'rgba(255,246,226,' + alpha + ')';
ctx.fillText(toast.text, VIEW.w / 2, y);
});
}

export { currentObjective };
