// The aeroplane herself: a cream-and-teal mail plane with a red scarf of
// paint, lantern cargo pods, navigation lights and a blurred propeller,
// drawn large in chase view; and her cockpit, all brass, bakelite and
// amber-lit dials, for the view from the pilot's seat.

import { clamp, lerp, rgba, shade, TAU } from './rng.js';
import { VIEW } from './render.js';
import { KNOTS, FEET } from './flight.js';
import { headingDeg } from './rng.js';

const CREAM = [246, 234, 204];
const TEAL = [28, 110, 116];
const TEAL_DARK = [18, 76, 84];
const RED = [196, 62, 50];
const BRASS = [198, 154, 84];

export function drawChasePlane(ctx, f, pal, t) {
const bob = Math.sin(t * 2.3) * 3 + (f.thermal > 0.4 ? Math.sin(t * 7) * 2.2 : 0);
const cx = VIEW.w / 2 + f.roll * -34;
const cy = VIEW.h * 0.695 + bob - f.pitch * 46;
const s = 1.16;
ctx.save();
ctx.translate(cx, cy);
ctx.rotate(f.roll * 0.92);
ctx.scale(s, s * 0.8);
// Soft shadow of the plane thrown on the air below her.
ctx.beginPath();
ctx.ellipse(0, 118, 210, 26, 0, 0, TAU);
ctx.fillStyle = 'rgba(10,24,40,0.16)';
ctx.fill();
// Tailplane and fin, behind the fuselage.
drawWingShape(ctx, -118, 34, -52, 16, 15, TEAL_DARK, pal);
drawWingShape(ctx, 118, 34, 52, 16, 15, TEAL_DARK, pal);
ctx.beginPath();
ctx.moveTo(-7, 30);
ctx.quadraticCurveTo(-10, -58, 4, -92);
ctx.quadraticCurveTo(22, -58, 15, 30);
ctx.closePath();
ctx.fillStyle = rgba(shade(RED, pal.ambient + 0.12), 1);
ctx.fill();
ctx.beginPath();
ctx.arc(4, -66, 11, 0, TAU);
ctx.fillStyle = 'rgba(252,244,220,0.96)';
ctx.fill();
ctx.font = '700 13px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = 'rgba(150,52,42,0.96)';
ctx.fillText('L', 4, -61);
// Main wings with ailerons, struts and lantern pods.
drawWingShape(ctx, -332, 26, -44, -16, 34, TEAL, pal);
drawWingShape(ctx, 332, 26, 44, -16, 34, TEAL, pal);
drawAileron(ctx, -1, f, pal);
drawAileron(ctx, 1, f, pal);
ctx.strokeStyle = 'rgba(70,52,38,0.85)';
ctx.lineWidth = 4;
for (const side of [-1, 1]) {
ctx.beginPath();
ctx.moveTo(side * 34, 44);
ctx.lineTo(side * 168, 4);
ctx.moveTo(side * 30, 52);
ctx.lineTo(side * 238, 12);
ctx.stroke();
drawLanternPod(ctx, side * 196, 30, pal, t, side);
}
// Fuselage: a rounded teardrop tapering to the tail.
const bodyGrad = ctx.createLinearGradient(-58, 0, 58, 0);
bodyGrad.addColorStop(0, rgba(shade(CREAM, pal.ambient * 0.72), 1));
bodyGrad.addColorStop(0.38, rgba(shade(CREAM, pal.ambient + 0.16), 1));
bodyGrad.addColorStop(0.72, rgba(shade(CREAM, pal.ambient + 0.02), 1));
bodyGrad.addColorStop(1, rgba(shade(CREAM, pal.ambient * 0.66), 1));
ctx.beginPath();
ctx.moveTo(0, -118);
ctx.bezierCurveTo(42, -104, 56, -58, 52, 6);
ctx.bezierCurveTo(48, 62, 28, 104, 0, 118);
ctx.bezierCurveTo(-28, 104, -48, 62, -52, 6);
ctx.bezierCurveTo(-56, -58, -42, -104, 0, -118);
ctx.closePath();
ctx.fillStyle = bodyGrad;
ctx.fill();
ctx.strokeStyle = 'rgba(84,62,44,0.55)';
ctx.lineWidth = 2;
ctx.stroke();
// Teal cheatline and mail stripe.
ctx.beginPath();
ctx.moveTo(-51, 18);
ctx.quadraticCurveTo(0, 34, 51, 18);
ctx.lineTo(47, 44);
ctx.quadraticCurveTo(0, 60, -47, 44);
ctx.closePath();
ctx.fillStyle = rgba(shade(TEAL, pal.ambient + 0.1), 0.96);
ctx.fill();
ctx.font = '700 17px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = 'rgba(252,244,220,0.97)';
ctx.fillText('ROYAL LANTERN POST', 0, 42);
// Engine cowling and exhausts.
ctx.beginPath();
ctx.ellipse(0, -104, 34, 27, 0, 0, TAU);
ctx.fillStyle = rgba(shade(TEAL_DARK, pal.ambient + 0.14), 1);
ctx.fill();
ctx.beginPath();
ctx.ellipse(0, -112, 22, 15, 0, 0, TAU);
ctx.fillStyle = 'rgba(24,30,38,0.96)';
ctx.fill();
for (const side of [-1, 1]) {
ctx.fillStyle = 'rgba(96,72,52,0.95)';
ctx.fillRect(side * 38 - 4, -76, 8, 26);
}
// Canopy with the pilot's scarf streaming.
const canopyGrad = ctx.createLinearGradient(-30, -84, 30, -20);
canopyGrad.addColorStop(0, 'rgba(214,240,252,0.94)');
canopyGrad.addColorStop(0.45, 'rgba(118,178,214,0.9)');
canopyGrad.addColorStop(1, 'rgba(52,96,138,0.94)');
ctx.beginPath();
ctx.moveTo(-29, -18);
ctx.bezierCurveTo(-30, -66, -16, -88, 0, -88);
ctx.bezierCurveTo(16, -88, 30, -66, 29, -18);
ctx.quadraticCurveTo(0, -6, -29, -18);
ctx.closePath();
ctx.fillStyle = canopyGrad;
ctx.fill();
ctx.strokeStyle = 'rgba(44,62,82,0.8)';
ctx.lineWidth = 2.4;
ctx.stroke();
ctx.beginPath();
ctx.moveTo(0, -88);
ctx.lineTo(0, -12);
ctx.moveTo(-28, -44);
ctx.quadraticCurveTo(0, -34, 28, -44);
ctx.strokeStyle = 'rgba(240,248,252,0.55)';
ctx.lineWidth = 2;
ctx.stroke();
// Pilot silhouette and scarf.
ctx.beginPath();
ctx.arc(0, -52, 13, 0, TAU);
ctx.fillStyle = 'rgba(58,42,36,0.92)';
ctx.fill();
ctx.beginPath();
ctx.ellipse(0, -28, 17, 14, 0, 0, TAU);
ctx.fillStyle = 'rgba(112,66,44,0.94)';
ctx.fill();
const scarfWave = Math.sin(t * 9) * 7;
ctx.beginPath();
ctx.moveTo(8, -44);
ctx.quadraticCurveTo(44, -34 + scarfWave, 76, -16 + scarfWave * 1.6);
ctx.quadraticCurveTo(44, -22 + scarfWave, 10, -32);
ctx.closePath();
ctx.fillStyle = rgba(shade(RED, pal.ambient + 0.18), 0.97);
ctx.fill();
// Fixed gear with spats, down for the whole mail run.
for (const side of [-1, 1]) {
ctx.strokeStyle = 'rgba(52,44,40,0.95)';
ctx.lineWidth = 6;
ctx.beginPath();
ctx.moveTo(side * 30, 62);
ctx.lineTo(side * 66, 112);
ctx.stroke();
ctx.beginPath();
ctx.ellipse(side * 70, 122, 17, 25, side * 0.12, 0, TAU);
ctx.fillStyle = rgba(shade(TEAL, pal.ambient + 0.06), 1);
ctx.fill();
ctx.beginPath();
ctx.ellipse(side * 70, 132, 12, 15, side * 0.12, 0, TAU);
ctx.fillStyle = 'rgba(26,28,34,0.98)';
ctx.fill();
ctx.beginPath();
ctx.arc(side * 70, 132, 5, 0, TAU);
ctx.fillStyle = 'rgba(210,214,218,0.95)';
ctx.fill();
}
// Navigation lights: port red, starboard green, tail white, beacon pulsing.
drawNavLight(ctx, -332, 18, [255, 70, 58], pal, 1);
drawNavLight(ctx, 332, 18, [70, 255, 150], pal, 1);
drawNavLight(ctx, 0, 116, [255, 250, 235], pal, 0.8);
const beacon = 0.35 + 0.65 * Math.max(0, Math.sin(t * 4.4));
drawNavLight(ctx, 4, -94, [255, 90, 70], pal, beacon);
// Propeller blur disc ahead of the cowling.
const propR = 86;
const propGrad = ctx.createRadialGradient(0, -116, 8, 0, -116, propR);
propGrad.addColorStop(0, 'rgba(240,244,248,0.05)');
propGrad.addColorStop(0.72, 'rgba(240,244,248,0.1)');
propGrad.addColorStop(0.94, 'rgba(240,244,248,0.3)');
propGrad.addColorStop(1, 'rgba(240,244,248,0)');
ctx.beginPath();
ctx.ellipse(0, -116, propR, propR * 0.34, 0, 0, TAU);
ctx.fillStyle = propGrad;
ctx.fill();
ctx.save();
ctx.translate(0, -116);
ctx.rotate(t * 31);
for (const a of [0, Math.PI]) {
ctx.save();
ctx.rotate(a);
ctx.beginPath();
ctx.ellipse(52, 0, 38, 7.5, 0, 0, TAU);
ctx.fillStyle = 'rgba(66,48,36,0.5)';
ctx.fill();
ctx.restore();
}
ctx.restore();
ctx.beginPath();
ctx.arc(0, -116, 10, 0, TAU);
ctx.fillStyle = rgba(shade(BRASS, pal.ambient + 0.2), 1);
ctx.fill();
ctx.restore();
}

function drawWingShape(ctx, tipX, tipY, rootX, rootY, chord, colour, pal) {
const grad = ctx.createLinearGradient(rootX, rootY, tipX, tipY);
grad.addColorStop(0, rgba(shade(colour, pal.ambient + 0.18), 1));
grad.addColorStop(1, rgba(shade(colour, pal.ambient * 0.78), 1));
ctx.beginPath();
ctx.moveTo(rootX, rootY - chord * 0.42);
ctx.quadraticCurveTo((rootX + tipX) / 2, (rootY + tipY) / 2 - chord * 0.62, tipX, tipY - chord * 0.3);
ctx.quadraticCurveTo(tipX + (tipX > 0 ? 12 : -12), tipY, tipX, tipY + chord * 0.34);
ctx.quadraticCurveTo((rootX + tipX) / 2, (rootY + tipY) / 2 + chord * 0.58, rootX, rootY + chord * 0.5);
ctx.closePath();
ctx.fillStyle = grad;
ctx.fill();
ctx.strokeStyle = 'rgba(20,52,58,0.6)';
ctx.lineWidth = 2;
ctx.stroke();
// Rib stitching lines.
ctx.strokeStyle = 'rgba(240,248,244,0.2)';
ctx.lineWidth = 1.4;
for (let i = 1; i <= 4; i++) {
const x = lerp(rootX, tipX, i / 5);
ctx.beginPath();
ctx.moveTo(x, lerp(rootY, tipY, i / 5) - chord * 0.4);
ctx.lineTo(x, lerp(rootY, tipY, i / 5) + chord * 0.42);
ctx.stroke();
}
// Cream roundel near each tip.
const rx = lerp(rootX, tipX, 0.78);
const ry = lerp(rootY, tipY, 0.78);
ctx.beginPath();
ctx.ellipse(rx, ry, 25, 13, tipX > 0 ? 0.1 : -0.1, 0, TAU);
ctx.fillStyle = 'rgba(250,242,218,0.94)';
ctx.fill();
ctx.beginPath();
ctx.ellipse(rx, ry, 14, 7.4, tipX > 0 ? 0.1 : -0.1, 0, TAU);
ctx.fillStyle = rgba(shade(RED, pal.ambient + 0.14), 0.96);
ctx.fill();
ctx.beginPath();
ctx.ellipse(rx, ry, 5.5, 3, 0, 0, TAU);
ctx.fillStyle = 'rgba(250,242,218,0.97)';
ctx.fill();
}

function drawAileron(ctx, side, f, pal) {
const deflect = f.roll * side * 10;
ctx.beginPath();
ctx.moveTo(side * 196, 30 + deflect * 0.3);
ctx.lineTo(side * 318, 42 + deflect);
ctx.lineTo(side * 318, 54 + deflect);
ctx.lineTo(side * 196, 44 + deflect * 0.3);
ctx.closePath();
ctx.fillStyle = rgba(shade(TEAL_DARK, pal.ambient + 0.08), 0.96);
ctx.fill();
}

function drawLanternPod(ctx, x, y, pal, t, side) {
const flicker = 0.86 + 0.14 * Math.sin(t * 11 + side * 3);
const glow = ctx.createRadialGradient(x, y + 16, 2, x, y + 16, 52);
glow.addColorStop(0, 'rgba(255,196,96,' + (0.16 + pal.lamp * 0.5) * flicker + ')');
glow.addColorStop(1, 'rgba(255,196,96,0)');
ctx.fillStyle = glow;
ctx.beginPath();
ctx.arc(x, y + 16, 52, 0, TAU);
ctx.fill();
ctx.strokeStyle = 'rgba(70,52,38,0.9)';
ctx.lineWidth = 3;
ctx.beginPath();
ctx.moveTo(x, y - 4);
ctx.lineTo(x, y + 6);
ctx.stroke();
ctx.beginPath();
ctx.moveTo(x - 13, y + 8);
ctx.lineTo(x + 13, y + 8);
ctx.lineTo(x + 10, y + 34);
ctx.lineTo(x - 10, y + 34);
ctx.closePath();
ctx.fillStyle = 'rgba(255,206,110,' + (0.55 + pal.lamp * 0.45) + ')';
ctx.fill();
ctx.strokeStyle = 'rgba(84,58,34,0.95)';
ctx.lineWidth = 2;
ctx.stroke();
ctx.beginPath();
ctx.moveTo(x - 15, y + 8);
ctx.lineTo(x, y - 2);
ctx.lineTo(x + 15, y + 8);
ctx.closePath();
ctx.fillStyle = rgba(shade(RED, pal.ambient + 0.1), 1);
ctx.fill();
}

function drawNavLight(ctx, x, y, colour, pal, strength) {
const alpha = (0.3 + pal.lamp * 0.7) * strength;
const glow = ctx.createRadialGradient(x, y, 0, x, y, 30);
glow.addColorStop(0, rgba(colour, alpha));
glow.addColorStop(1, rgba(colour, 0));
ctx.fillStyle = glow;
ctx.beginPath();
ctx.arc(x, y, 30, 0, TAU);
ctx.fill();
ctx.beginPath();
ctx.arc(x, y, 4.6, 0, TAU);
ctx.fillStyle = rgba(colour, 1);
ctx.fill();
}

// ---------------------------------------------------------------- cockpit

export function drawCockpit(ctx, f, pal, t) {
const W = VIEW.w;
const H = VIEW.h;
// Windshield frame and pillars.
ctx.save();
const frameGrad = ctx.createLinearGradient(0, H * 0.42, 0, H);
frameGrad.addColorStop(0, 'rgba(38,34,34,0)');
frameGrad.addColorStop(0.34, 'rgba(38,34,34,0.96)');
frameGrad.addColorStop(1, 'rgba(24,22,24,1)');
ctx.beginPath();
ctx.moveTo(0, H);
ctx.lineTo(0, H * 0.58);
ctx.quadraticCurveTo(W * 0.24, H * 0.47, W * 0.5, H * 0.465);
ctx.quadraticCurveTo(W * 0.76, H * 0.47, W, H * 0.58);
ctx.lineTo(W, H);
ctx.closePath();
ctx.fillStyle = frameGrad;
ctx.fill();
// Leather glareshield stitching.
ctx.strokeStyle = 'rgba(214,178,128,0.5)';
ctx.lineWidth = 2;
ctx.setLineDash([7, 6]);
ctx.beginPath();
ctx.moveTo(24, H * 0.6);
ctx.quadraticCurveTo(W * 0.5, H * 0.492, W - 24, H * 0.6);
ctx.stroke();
ctx.setLineDash([]);
// Pillars.
for (const side of [-1, 1]) {
ctx.beginPath();
ctx.moveTo(W / 2 + side * W * 0.5, H * 0.34);
ctx.lineTo(W / 2 + side * W * 0.335, H * 0.52);
ctx.lineTo(W / 2 + side * W * 0.385, H * 0.545);
ctx.lineTo(W / 2 + side * W * 0.5, H * 0.46);
ctx.closePath();
ctx.fillStyle = 'rgba(30,28,30,0.97)';
ctx.fill();
}
ctx.beginPath();
ctx.moveTo(W / 2 - 13, 0);
ctx.lineTo(W / 2 + 13, 0);
ctx.lineTo(W / 2 + 9, H * 0.475);
ctx.lineTo(W / 2 - 9, H * 0.475);
ctx.closePath();
ctx.fillStyle = 'rgba(30,28,30,0.92)';
ctx.fill();
// Propeller arc seen through the windscreen.
ctx.save();
ctx.translate(W / 2, H * 0.47);
ctx.rotate(t * 29);
for (const a of [0, Math.PI]) {
ctx.save();
ctx.rotate(a);
ctx.beginPath();
ctx.ellipse(150, 0, 128, 13, 0, 0, TAU);
ctx.fillStyle = 'rgba(52,40,34,0.34)';
ctx.fill();
ctx.restore();
}
ctx.restore();
ctx.beginPath();
ctx.arc(W / 2, H * 0.47, 17, 0, TAU);
ctx.fillStyle = rgba(shade(BRASS, pal.ambient + 0.18), 1);
ctx.fill();
// Instrument panel: dark bakelite with a brass name plate.
const panelX = W * 0.135;
const panelY = H * 0.565;
const panelW = W * 0.73;
const panelH = H * 0.4;
roundRect(ctx, panelX, panelY, panelW, panelH, 26);
const panelGrad = ctx.createLinearGradient(0, panelY, 0, panelY + panelH);
panelGrad.addColorStop(0, '#3a3436');
panelGrad.addColorStop(0.5, '#272326');
panelGrad.addColorStop(1, '#171518');
ctx.fillStyle = panelGrad;
ctx.fill();
ctx.strokeStyle = 'rgba(214,178,128,0.55)';
ctx.lineWidth = 2;
ctx.stroke();
for (const [sx, sy] of [[panelX + 18, panelY + 18], [panelX + panelW - 18, panelY + 18], [panelX + 18, panelY + panelH - 18], [panelX + panelW - 18, panelY + panelH - 18]]) {
ctx.beginPath();
ctx.arc(sx, sy, 5, 0, TAU);
ctx.fillStyle = 'rgba(198,164,104,0.95)';
ctx.fill();
}
ctx.font = '700 17px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = 'rgba(232,196,138,0.96)';
ctx.fillText('LANTERN  ·  Mk IV  ·  ROYAL POST', W / 2, panelY + 34);
const knots = f.speed * KNOTS;
const feet = Math.max(0, f.y) * FEET;
const hdg = headingDeg(f.heading);
drawGauge(ctx, panelX + 118, panelY + 118, 74, 'AIRSPEED', 'kt', knots, 0, 190, pal);
drawAttitude(ctx, W / 2 - 168, panelY + 118, 78, f, pal);
drawGauge(ctx, W / 2, panelY + 118, 74, 'ALTIMETER', 'ft', feet, 0, 4000, pal, true);
drawCompassCard(ctx, W / 2 + 168, panelY + 118, 78, hdg, pal);
drawGauge(ctx, panelX + panelW - 118, panelY + 118, 74, 'VERT SPEED', 'x100 fpm', clamp((f.climbRate || 0) * 1.97, -20, 20), -20, 20, pal);
drawGauge(ctx, panelX + 118, panelY + 258, 58, 'RPM', 'x100', 6 + f.throttle * 19, 0, 30, pal);
drawGauge(ctx, W / 2 - 168, panelY + 258, 58, 'FUEL', '%', f.fuel, 0, 100, pal);
drawGauge(ctx, W / 2, panelY + 258, 58, 'HULL', '%', f.hull, 0, 100, pal);
drawGauge(ctx, W / 2 + 168, panelY + 258, 58, 'THROTTLE', '%', f.throttle * 100, 0, 100, pal);
drawWarningLamps(ctx, panelX + panelW - 118, panelY + 258, f, t);
// Yoke that moves with the controls.
const yokeX = W / 2 + f.roll * 46;
const yokeY = H * 0.93 - f.pitch * 54;
ctx.strokeStyle = 'rgba(24,22,24,0.98)';
ctx.lineWidth = 17;
ctx.lineCap = 'round';
ctx.beginPath();
ctx.moveTo(W / 2, H + 12);
ctx.lineTo(yokeX, yokeY + 34);
ctx.stroke();
ctx.save();
ctx.translate(yokeX, yokeY);
ctx.rotate(f.roll * 0.85);
ctx.strokeStyle = '#241f22';
ctx.lineWidth = 15;
ctx.beginPath();
ctx.arc(0, 0, 74, Math.PI * 1.08, Math.PI * 1.92);
ctx.stroke();
ctx.strokeStyle = 'rgba(214,178,128,0.75)';
ctx.lineWidth = 3;
ctx.beginPath();
ctx.arc(0, 0, 74, Math.PI * 1.08, Math.PI * 1.92);
ctx.stroke();
ctx.beginPath();
ctx.arc(0, -6, 17, 0, TAU);
ctx.fillStyle = rgba(shade(BRASS, pal.ambient + 0.16), 1);
ctx.fill();
ctx.font = '700 15px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = 'rgba(70,48,28,0.96)';
ctx.fillText('L', 0, 0);
ctx.restore();
ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
ctx.beginPath();
ctx.moveTo(x + r, y);
ctx.lineTo(x + w - r, y);
ctx.quadraticCurveTo(x + w, y, x + w, y + r);
ctx.lineTo(x + w, y + h - r);
ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
ctx.lineTo(x + r, y + h);
ctx.quadraticCurveTo(x, y + h, x, y + h - r);
ctx.lineTo(x, y + r);
ctx.quadraticCurveTo(x, y, x + r, y);
ctx.closePath();
}

function gaugeFace(ctx, x, y, r, pal) {
const glow = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 1.5);
glow.addColorStop(0, 'rgba(255,190,100,' + (0.1 + pal.lamp * 0.24) + ')');
glow.addColorStop(1, 'rgba(255,190,100,0)');
ctx.fillStyle = glow;
ctx.beginPath();
ctx.arc(x, y, r * 1.5, 0, TAU);
ctx.fill();
ctx.beginPath();
ctx.arc(x, y, r, 0, TAU);
ctx.fillStyle = '#101216';
ctx.fill();
ctx.lineWidth = r * 0.09;
ctx.strokeStyle = 'rgba(198,164,104,0.95)';
ctx.stroke();
ctx.beginPath();
ctx.arc(x, y, r * 0.9, 0, TAU);
ctx.strokeStyle = 'rgba(255,214,150,0.28)';
ctx.lineWidth = 1.4;
ctx.stroke();
}

function drawGauge(ctx, x, y, r, label, unit, value, min, max, pal, thousands) {
gaugeFace(ctx, x, y, r, pal);
const start = Math.PI * 0.75;
const sweep = Math.PI * 1.5;
ctx.textAlign = 'center';
for (let i = 0; i <= 10; i++) {
const a = start + sweep * (i / 10);
const major = i % 5 === 0 || i % 2 === 0;
const r0 = r * (major ? 0.74 : 0.8);
ctx.strokeStyle = 'rgba(246,236,214,0.92)';
ctx.lineWidth = major ? 2.6 : 1.5;
ctx.beginPath();
ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
ctx.lineTo(x + Math.cos(a) * r * 0.88, y + Math.sin(a) * r * 0.88);
ctx.stroke();
if (major) {
const v = min + (max - min) * (i / 10);
ctx.font = '600 ' + Math.max(10, r * 0.19) + 'px Georgia, serif';
ctx.fillStyle = 'rgba(246,236,214,0.94)';
ctx.fillText(thousands ? String(Math.round(v / 100)) : String(Math.round(v)), x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58 + r * 0.07);
}
}
const frac = clamp((value - min) / (max - min), 0, 1);
const na = start + sweep * frac;
ctx.strokeStyle = 'rgba(255,170,80,0.98)';
ctx.lineWidth = Math.max(2.4, r * 0.045);
ctx.lineCap = 'round';
ctx.beginPath();
ctx.moveTo(x - Math.cos(na) * r * 0.18, y - Math.sin(na) * r * 0.18);
ctx.lineTo(x + Math.cos(na) * r * 0.8, y + Math.sin(na) * r * 0.8);
ctx.stroke();
ctx.beginPath();
ctx.arc(x, y, r * 0.1, 0, TAU);
ctx.fillStyle = 'rgba(232,196,138,1)';
ctx.fill();
ctx.font = '700 ' + Math.max(10, r * 0.17) + 'px Georgia, serif';
const labelW = ctx.measureText(label).width + 16;
roundRect(ctx, x - labelW / 2, y + r * 0.34, labelW, r * 0.34, 7);
ctx.fillStyle = 'rgba(16,18,22,0.92)';
ctx.fill();
ctx.fillStyle = 'rgba(255,220,170,0.96)';
ctx.fillText(label, x, y + r * 0.58);
ctx.font = '600 ' + Math.max(9, r * 0.15) + 'px Georgia, serif';
ctx.fillStyle = 'rgba(214,198,168,0.9)';
ctx.fillText(unit, x, y + r * 0.84);
}

function drawAttitude(ctx, x, y, r, f, pal) {
gaugeFace(ctx, x, y, r, pal);
ctx.save();
ctx.beginPath();
ctx.arc(x, y, r * 0.88, 0, TAU);
ctx.clip();
ctx.translate(x, y);
ctx.rotate(-f.roll);
const pitchPx = clamp(f.pitch * r * 1.5, -r * 0.7, r * 0.7);
ctx.fillStyle = '#4a86c4';
ctx.fillRect(-r, -r + pitchPx, r * 2, r);
ctx.fillStyle = '#7a5a3a';
ctx.fillRect(-r, pitchPx, r * 2, r);
ctx.strokeStyle = 'rgba(255,250,238,0.95)';
ctx.lineWidth = 2.4;
ctx.beginPath();
ctx.moveTo(-r, pitchPx);
ctx.lineTo(r, pitchPx);
ctx.stroke();
ctx.strokeStyle = 'rgba(255,250,238,0.65)';
ctx.lineWidth = 1.6;
for (const off of [-0.45, -0.22, 0.22, 0.45]) {
ctx.beginPath();
ctx.moveTo(-r * 0.34, pitchPx + off * r);
ctx.lineTo(r * 0.34, pitchPx + off * r);
ctx.stroke();
}
ctx.restore();
ctx.strokeStyle = 'rgba(255,190,90,0.98)';
ctx.lineWidth = 4;
ctx.lineCap = 'round';
ctx.beginPath();
ctx.moveTo(x - r * 0.52, y);
ctx.lineTo(x - r * 0.16, y);
ctx.lineTo(x, y + r * 0.1);
ctx.lineTo(x + r * 0.16, y);
ctx.lineTo(x + r * 0.52, y);
ctx.stroke();
ctx.beginPath();
ctx.arc(x, y, 4, 0, TAU);
ctx.fillStyle = 'rgba(255,190,90,1)';
ctx.fill();
ctx.font = '700 ' + Math.max(10, r * 0.17) + 'px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = 'rgba(255,220,170,0.96)';
ctx.fillText('ATTITUDE', x, y + r * 1.16);
}

function drawCompassCard(ctx, x, y, r, hdg, pal) {
gaugeFace(ctx, x, y, r, pal);
ctx.save();
ctx.translate(x, y);
ctx.rotate(-hdg * Math.PI / 180);
const points = ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'];
ctx.textAlign = 'center';
for (let i = 0; i < 36; i++) {
const a = i * 10 * Math.PI / 180;
const major = i % 3 === 0;
ctx.strokeStyle = 'rgba(246,236,214,0.9)';
ctx.lineWidth = major ? 2.6 : 1.4;
ctx.beginPath();
ctx.moveTo(Math.sin(a) * r * (major ? 0.7 : 0.78), -Math.cos(a) * r * (major ? 0.7 : 0.78));
ctx.lineTo(Math.sin(a) * r * 0.87, -Math.cos(a) * r * 0.87);
ctx.stroke();
if (major) {
ctx.save();
ctx.translate(Math.sin(a) * r * 0.53, -Math.cos(a) * r * 0.53);
ctx.rotate(a);
ctx.font = '700 ' + Math.max(11, r * 0.22) + 'px Georgia, serif';
ctx.fillStyle = i === 0 ? 'rgba(255,120,100,0.98)' : 'rgba(246,236,214,0.94)';
ctx.fillText(points[i / 3], 0, r * 0.08);
ctx.restore();
}
}
ctx.restore();
ctx.beginPath();
ctx.moveTo(x, y - r * 0.96);
ctx.lineTo(x - 8, y - r * 0.78);
ctx.lineTo(x + 8, y - r * 0.78);
ctx.closePath();
ctx.fillStyle = 'rgba(255,170,80,0.98)';
ctx.fill();
ctx.beginPath();
ctx.arc(x, y, r * 0.12, 0, TAU);
ctx.fillStyle = 'rgba(232,196,138,1)';
ctx.fill();
ctx.font = '700 ' + Math.max(11, r * 0.22) + 'px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = 'rgba(255,244,220,0.98)';
ctx.fillText(String(Math.round(hdg)).padStart(3, '0') + '°', x, y + r * 0.42);
ctx.font = '700 ' + Math.max(10, r * 0.17) + 'px Georgia, serif';
ctx.fillStyle = 'rgba(255,220,170,0.96)';
ctx.fillText('HEADING', x, y + r * 1.16);
}

function drawWarningLamps(ctx, x, y, f, t) {
const lamps = [
{ label: 'STALL', on: !!f.stalling, colour: [255, 72, 58] },
{ label: 'FUEL', on: f.fuel < 18, colour: [255, 170, 60] },
{ label: 'HULL', on: f.hull < 45, colour: [255, 120, 70] },
{ label: 'MAIL', on: f.phase === 'drops', colour: [120, 230, 170] },
];
lamps.forEach((lamp, i) => {
const lx = x - 54 + (i % 2) * 108;
const ly = y - 34 + Math.floor(i / 2) * 68;
const blink = lamp.on && lamp.label === 'STALL' ? (Math.sin(t * 9) > 0 ? 1 : 0.25) : 1;
roundRect(ctx, lx - 46, ly - 24, 92, 48, 9);
ctx.fillStyle = lamp.on ? rgba(lamp.colour, 0.88 * blink) : 'rgba(40,38,42,0.95)';
ctx.fill();
ctx.strokeStyle = 'rgba(214,178,128,0.6)';
ctx.lineWidth = 1.6;
ctx.stroke();
ctx.font = '700 16px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = lamp.on ? 'rgba(30,18,14,0.96)' : 'rgba(190,176,154,0.75)';
ctx.fillText(lamp.label, lx, ly + 6);
});
}
