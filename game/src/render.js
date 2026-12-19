// Software 3D renderer on a 2D canvas: painter-sorted terrain mesh, sea,
// villages, pine forest, lighthouse, runway, lantern rings, clouds, birds
// and falling mail pouches. Everything is projected from the same analytic
// world the flight model collides with, so what you see is what you hit.

import { clamp, lerp, mixColor, rgba, shade, smoothstep, TAU } from './rng.js';
import { WORLD, ISLANDS, HOUSES, TREES, CLOUDS, BIRDS, terrainHeight, terrainSlope, groundColor } from './world.js';

export const VIEW = { w: 1280, h: 800, focal: 920 };

export function makeCamera(f, viewMode, t) {
const chase = viewMode === 'chase';
const back = chase ? 34 : 0;
const upOff = chase ? 11.5 : 3.4;
const fx = Math.sin(f.heading);
const fz = -Math.cos(f.heading);
const camPitch = f.pitch * 0.72 + (chase ? -0.085 : -0.015);
const cp = Math.cos(camPitch);
const fwd = [fx * cp, Math.sin(camPitch), fz * cp];
const right = [Math.cos(f.heading), 0, Math.sin(f.heading)];
const up = [
right[1] * fwd[2] - right[2] * fwd[1],
right[2] * fwd[0] - right[0] * fwd[2],
right[0] * fwd[1] - right[1] * fwd[0],
];
const rollTilt = f.roll * (chase ? 0.52 : 0.86);
return {
x: f.x - fx * back,
y: f.y + upOff,
z: f.z - fz * back,
fwd, right, up,
rollTilt,
cosR: Math.cos(rollTilt),
sinR: Math.sin(rollTilt),
t,
};
}

export function project(cam, x, y, z) {
const dx = x - cam.x;
const dy = y - cam.y;
const dz = z - cam.z;
const cx = dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2];
const cy = dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2];
const cz = dx * cam.fwd[0] + dy * cam.fwd[1] + dz * cam.fwd[2];
if (cz < 4) return null;
const rx = cx * cam.cosR - cy * cam.sinR;
const ry = cx * cam.sinR + cy * cam.cosR;
return {
x: VIEW.w / 2 + (rx / cz) * VIEW.focal,
y: VIEW.h / 2 - (ry / cz) * VIEW.focal,
z: cz,
scale: VIEW.focal / cz,
};
}

function fogMix(color, dist, pal) {
const t = smoothstep(pal.fogNear, pal.fogFar, dist);
return t <= 0 ? color : mixColor(color, pal.fog, t);
}

export function drawSky(ctx, cam, f, pal, t) {
const horizonY = VIEW.h / 2 + Math.sin(f.pitch * 0.72) * VIEW.focal * 0.55 + f.roll * 60;
const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
grad.addColorStop(0, rgba(pal.skyTop, 1));
grad.addColorStop(clamp(horizonY / VIEW.h - 0.22, 0.08, 0.8), rgba(pal.skyMid, 1));
grad.addColorStop(clamp(horizonY / VIEW.h + 0.06, 0.2, 0.95), rgba(pal.skyLow, 1));
grad.addColorStop(1, rgba(pal.seaDeep, 1));
ctx.fillStyle = grad;
ctx.fillRect(0, 0, VIEW.w, VIEW.h);
if (pal.stars > 0) drawStars(ctx, f, pal, t);
drawSun(ctx, cam, f, pal, t);
drawDistantIslands(ctx, cam, f, pal);
}

function drawStars(ctx, f, pal, t) {
ctx.save();
for (let i = 0; i < 220; i++) {
const a = ((i * 137.5) % 360) * Math.PI / 180 - f.heading;
const el = 0.08 + ((i * 89.3) % 100) / 100 * 1.15;
if (Math.abs(a) > 1.25) continue;
const x = VIEW.w / 2 + Math.tan(a) * VIEW.focal;
const y = VIEW.h / 2 - Math.tan(el - f.pitch * 0.7) * VIEW.focal;
if (y < 0 || y > VIEW.h * 0.72) continue;
const tw = 0.55 + 0.45 * Math.sin(t * 2.2 + i * 1.7);
ctx.fillStyle = 'rgba(235,242,255,' + (pal.stars * tw * 0.9) + ')';
const s = i % 17 === 0 ? 2.4 : 1.4;
ctx.fillRect(x, y, s, s);
}
ctx.restore();
}

function drawSun(ctx, cam, f, pal, t) {
const az = pal.sunAz - f.heading;
const wrapped = Math.atan2(Math.sin(az), Math.cos(az));
if (Math.abs(wrapped) > 1.35) return;
const x = VIEW.w / 2 + Math.tan(wrapped) * VIEW.focal;
const y = VIEW.h / 2 - Math.tan(pal.sunEl - f.pitch * 0.72) * VIEW.focal;
const night = pal.stars > 0.6;
const glowR = night ? 120 : 330;
const glow = ctx.createRadialGradient(x, y, 4, x, y, glowR);
glow.addColorStop(0, rgba(pal.sun, night ? 0.5 : 0.85));
glow.addColorStop(0.25, rgba(pal.sun, night ? 0.16 : 0.34));
glow.addColorStop(1, rgba(pal.sun, 0));
ctx.fillStyle = glow;
ctx.fillRect(x - glowR, y - glowR, glowR * 2, glowR * 2);
ctx.beginPath();
ctx.arc(x, y, night ? 25 : 34, 0, TAU);
ctx.fillStyle = rgba(pal.sun, 0.96);
ctx.fill();
if (night) {
ctx.beginPath();
ctx.arc(x + 13, y - 7, 21, 0, TAU);
ctx.fillStyle = rgba(pal.skyTop, 0.92);
ctx.fill();
}
}

function drawDistantIslands(ctx, cam, f, pal) {
for (const isl of ISLANDS) {
const p = project(cam, isl.x, isl.h * 0.72, isl.z);
if (!p || p.z < 2400) continue;
const w = (isl.r * 2.1) * p.scale;
const hgt = isl.h * 1.15 * p.scale;
if (w < 26) continue;
ctx.beginPath();
ctx.moveTo(p.x - w / 2, p.y + hgt * 0.55);
ctx.quadraticCurveTo(p.x - w * 0.22, p.y - hgt * 0.5, p.x, p.y - hgt * 0.62);
ctx.quadraticCurveTo(p.x + w * 0.26, p.y - hgt * 0.42, p.x + w / 2, p.y + hgt * 0.55);
ctx.closePath();
ctx.fillStyle = rgba(fogMix(pal.forest, p.z * 0.82, pal), 0.82);
ctx.fill();
}
}

export function drawSea(ctx, cam, f, pal, t) {
const corners = [
[-7200, 0, -7200], [7200, 0, -7200], [7200, 0, 7200], [-7200, 0, 7200],
];
const pts = [];
for (const c of corners) {
const p = project(cam, f.x + c[0], 0, f.z + c[2]);
if (p) pts.push(p);
}
if (pts.length < 3) return;
const grad = ctx.createLinearGradient(0, VIEW.h * 0.34, 0, VIEW.h);
grad.addColorStop(0, rgba(mixColor(pal.sea, pal.skyLow, 0.34), 1));
grad.addColorStop(0.4, rgba(pal.sea, 1));
grad.addColorStop(1, rgba(pal.seaDeep, 1));
ctx.beginPath();
ctx.moveTo(pts[0].x, pts[0].y);
for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
ctx.closePath();
ctx.fillStyle = grad;
ctx.fill();
drawWaterSparkle(ctx, cam, f, pal, t);
}

function drawWaterSparkle(ctx, cam, f, pal, t) {
ctx.save();
ctx.lineWidth = 1.6;
for (let i = 0; i < 260; i++) {
const gx = Math.floor(f.x / 180) + ((i * 37) % 41) - 20;
const gz = Math.floor(f.z / 180) + ((i * 53) % 41) - 20;
const wx = gx * 180 + ((i * 91) % 130);
const wz = gz * 180 + ((i * 67) % 130);
if (terrainHeight(wx, wz) > 1) continue;
const p = project(cam, wx, 0.6, wz);
if (!p || p.z > 3400) continue;
const shimmer = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.7 + i * 2.39));
const len = clamp(26 * p.scale, 2, 30);
ctx.strokeStyle = rgba(mixColor(pal.foam, pal.sun, 0.35), shimmer * clamp(1.4 - p.z / 3400, 0, 0.75));
ctx.beginPath();
ctx.moveTo(p.x - len / 2, p.y);
ctx.lineTo(p.x + len / 2, p.y);
ctx.stroke();
}
ctx.restore();
}

export function drawTerrain(ctx, cam, f, pal) {
const step = 92;
const radius = 3200;
const n = Math.ceil(radius / step);
const cx0 = Math.round(f.x / step) * step;
const cz0 = Math.round(f.z / step) * step;
const heights = new Map();
const heightAt = (gx, gz) => {
const key = gx + ',' + gz;
let v = heights.get(key);
if (v === undefined) {
v = terrainHeight(cx0 + gx * step, cz0 + gz * step);
heights.set(key, v);
}
return v;
};
const quads = [];
for (let gz = -n; gz < n; gz++) {
for (let gx = -n; gx < n; gx++) {
const wx = cx0 + gx * step;
const wz = cz0 + gz * step;
const dx = wx - f.x;
const dz = wz - f.z;
if (dx * dx + dz * dz > radius * radius) continue;
const h00 = heightAt(gx, gz);
const h10 = heightAt(gx + 1, gz);
const h11 = heightAt(gx + 1, gz + 1);
const h01 = heightAt(gx, gz + 1);
const hMax = Math.max(h00, h10, h11, h01);
if (hMax < 0.4) continue;
const midX = wx + step / 2;
const midZ = wz + step / 2;
const dist = Math.hypot(midX - cam.x, midZ - cam.z);
const centre = project(cam, midX, (h00 + h11) / 2, midZ);
if (!centre) continue;
if (centre.x < -420 || centre.x > VIEW.w + 420 || centre.y < -420 || centre.y > VIEW.h + 420) continue;
quads.push({ gx, gz, wx, wz, h00, h10, h11, h01, dist });
}
}
quads.sort((a, b) => b.dist - a.dist);
for (const q of quads) {
const p00 = project(cam, q.wx, Math.max(q.h00, -2), q.wz);
const p10 = project(cam, q.wx + step, Math.max(q.h10, -2), q.wz);
const p11 = project(cam, q.wx + step, Math.max(q.h11, -2), q.wz + step);
const p01 = project(cam, q.wx, Math.max(q.h01, -2), q.wz + step);
if (!p00 || !p10 || !p11 || !p01) continue;
const hMid = (q.h00 + q.h10 + q.h11 + q.h01) / 4;
const slope = Math.max(Math.abs(q.h10 - q.h00), Math.abs(q.h01 - q.h00)) / step;
let colour = groundColor(hMid, slope, pal, q.wx, q.wz);
const sunFace = clamp(0.78 + (q.h00 - q.h11) / 130 + (q.h10 - q.h01) / 220, 0.58, 1.22);
colour = shade(colour, sunFace * pal.ambient + 0.12);
colour = fogMix(colour, q.dist, pal);
ctx.beginPath();
ctx.moveTo(p00.x, p00.y);
ctx.lineTo(p10.x, p10.y);
ctx.lineTo(p11.x, p11.y);
ctx.lineTo(p01.x, p01.y);
ctx.closePath();
ctx.fillStyle = rgba(colour, 1);
ctx.fill();
if (hMid < 3.2 && hMid > -1) {
ctx.strokeStyle = rgba(fogMix(pal.foam, q.dist, pal), 0.5);
ctx.lineWidth = clamp(90 / q.dist, 0.6, 2.4);
ctx.stroke();
}
}
}

function drawPoly(ctx, pts, fill, stroke, lineWidth) {
if (pts.some((p) => !p)) return false;
ctx.beginPath();
ctx.moveTo(pts[0].x, pts[0].y);
for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
ctx.closePath();
if (fill) { ctx.fillStyle = fill; ctx.fill(); }
if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth || 1; ctx.stroke(); }
return true;
}

function drawLine3(ctx, cam, a, b, style, width) {
const pa = project(cam, a[0], a[1], a[2]);
const pb = project(cam, b[0], b[1], b[2]);
if (!pa || !pb) return;
ctx.beginPath();
ctx.moveTo(pa.x, pa.y);
ctx.lineTo(pb.x, pb.y);
ctx.strokeStyle = style;
ctx.lineWidth = width;
ctx.stroke();
}

export function drawRunway(ctx, cam, f, pal, t) {
const rw = WORLD.runway;
const hw = rw.width / 2;
const hl = rw.length / 2;
const y = rw.elev + 0.7;
const corners = [
project(cam, rw.x - hw, y, rw.z - hl),
project(cam, rw.x + hw, y, rw.z - hl),
project(cam, rw.x + hw, y, rw.z + hl),
project(cam, rw.x - hw, y, rw.z + hl),
];
if (corners.some((p) => !p)) return;
const dist = Math.hypot(f.x - rw.x, f.z - rw.z);
drawPoly(ctx, [
project(cam, rw.x - hw - 13, y - 0.4, rw.z - hl - 26),
project(cam, rw.x + hw + 13, y - 0.4, rw.z - hl - 26),
project(cam, rw.x + hw + 13, y - 0.4, rw.z + hl + 26),
project(cam, rw.x - hw - 13, y - 0.4, rw.z + hl + 26),
], rgba(fogMix([74, 96, 62], dist, pal), 1));
drawPoly(ctx, corners, rgba(fogMix([52, 56, 64], dist, pal), 1), rgba(fogMix([210, 214, 218], dist, pal), 0.85), 2);
// Threshold piano keys at both ends.
for (const endSign of [-1, 1]) {
for (let i = -3; i <= 3; i++) {
if (i === 0) continue;
const x0 = rw.x + i * 6.4 - 1.7;
const z0 = rw.z + endSign * (hl - 8);
const z1 = rw.z + endSign * (hl - 44);
drawPoly(ctx, [
project(cam, x0, y + 0.25, z0),
project(cam, x0 + 3.4, y + 0.25, z0),
project(cam, x0 + 3.4, y + 0.25, z1),
project(cam, x0, y + 0.25, z1),
], 'rgba(240,244,246,0.92)');
}
}
// Centreline dashes.
for (let z = -hl + 70; z < hl - 60; z += 62) {
drawPoly(ctx, [
project(cam, rw.x - 1.1, y + 0.25, rw.z + z),
project(cam, rw.x + 1.1, y + 0.25, rw.z + z),
project(cam, rw.x + 1.1, y + 0.25, rw.z + z + 34),
project(cam, rw.x - 1.1, y + 0.25, rw.z + z + 34),
], 'rgba(245,248,250,0.88)');
}
// Touchdown markers and runway numbers, drawn as bold ground paint.
for (const endSign of [-1, 1]) {
for (const side of [-1, 1]) {
drawPoly(ctx, [
project(cam, rw.x + side * 13 - 2.4, y + 0.25, rw.z + endSign * (hl - 120)),
project(cam, rw.x + side * 13 + 2.4, y + 0.25, rw.z + endSign * (hl - 120)),
project(cam, rw.x + side * 13 + 2.4, y + 0.25, rw.z + endSign * (hl - 168)),
project(cam, rw.x + side * 13 - 2.4, y + 0.25, rw.z + endSign * (hl - 168)),
], 'rgba(245,248,250,0.85)');
}
}
const num = project(cam, rw.x, y + 0.4, rw.z + hl - 92);
if (num && num.z < 2600) {
ctx.save();
ctx.translate(num.x, num.y);
ctx.rotate(f.roll * -0.35);
const size = clamp(26 * num.scale, 6, 40);
ctx.font = '700 ' + size + 'px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = 'rgba(245,248,250,0.92)';
ctx.fillText('36', 0, size * 0.35);
ctx.restore();
}
// Edge lights, approach strobes and PAPI boxes: lit instruments for the field.
const lampAlpha = 0.35 + pal.lamp * 0.65;
for (let z = -hl; z <= hl; z += 64) {
for (const side of [-1, 1]) {
const p = project(cam, rw.x + side * (hw + 4), y + 1.6, rw.z + z);
if (!p || p.z > 4200) continue;
const r = clamp(2.6 * p.scale, 1.2, 6);
const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
glow.addColorStop(0, 'rgba(255,226,160,' + lampAlpha + ')');
glow.addColorStop(1, 'rgba(255,226,160,0)');
ctx.fillStyle = glow;
ctx.beginPath();
ctx.arc(p.x, p.y, r * 4, 0, TAU);
ctx.fill();
ctx.fillStyle = 'rgba(255,240,200,0.98)';
ctx.beginPath();
ctx.arc(p.x, p.y, r * 0.55, 0, TAU);
ctx.fill();
}
}
for (let i = 1; i <= 7; i++) {
const p = project(cam, rw.x, y + 1.2, rw.z + hl + i * 46);
if (!p) continue;
const chase = 0.35 + 0.65 * Math.max(0, Math.sin(t * 6 - i * 0.9));
ctx.fillStyle = 'rgba(255,255,240,' + (chase * lampAlpha) + ')';
ctx.beginPath();
ctx.arc(p.x, p.y, clamp(2.2 * p.scale, 1, 5), 0, TAU);
ctx.fill();
}
for (let i = 0; i < 4; i++) {
const p = project(cam, rw.x - hw - 16 - i * 7, y + 2.4, rw.z + hl - 150);
if (!p) continue;
const glide = (f.y - rw.elev) / Math.max(1, Math.hypot(f.x - rw.x, f.z - rw.z));
const white = glide > 0.052 + i * 0.012;
ctx.fillStyle = white ? 'rgba(255,252,238,0.98)' : 'rgba(255,72,58,0.98)';
const s = clamp(3.4 * p.scale, 1.6, 8);
ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s * 0.72);
}
// Windsock and the little terminal hut with its lit windows.
drawWindsock(ctx, cam, rw, pal, t);
drawTerminal(ctx, cam, rw, pal);
}

function drawWindsock(ctx, cam, rw, pal, t) {
const x = rw.x + rw.width / 2 + 42;
const z = rw.z + 120;
const base = terrainHeight(x, z);
const top = project(cam, x, base + 17, z);
const foot = project(cam, x, base, z);
if (!top || !foot || top.z > 3000) return;
ctx.strokeStyle = 'rgba(230,234,238,0.9)';
ctx.lineWidth = clamp(1.6 * top.scale, 1, 3);
ctx.beginPath();
ctx.moveTo(foot.x, foot.y);
ctx.lineTo(top.x, top.y);
ctx.stroke();
const wave = Math.sin(t * 3.1) * 0.16;
const len = clamp(15 * top.scale, 5, 42);
for (let i = 0; i < 4; i++) {
const x0 = top.x + (len / 4) * i;
const y0 = top.y + Math.sin(wave + i * 0.5) * len * 0.08 + i * len * 0.035;
const hh = len * (0.3 - i * 0.045);
ctx.fillStyle = i % 2 ? 'rgba(246,246,246,0.95)' : 'rgba(238,112,48,0.95)';
ctx.beginPath();
ctx.moveTo(x0, y0 - hh / 2);
ctx.lineTo(x0 + len / 4, y0 - hh * 0.36);
ctx.lineTo(x0 + len / 4, y0 + hh * 0.36);
ctx.lineTo(x0, y0 + hh / 2);
ctx.closePath();
ctx.fill();
}
}

function drawTerminal(ctx, cam, rw, pal) {
const x = rw.x + 108;
const z = rw.z + 30;
const base = terrainHeight(x, z);
const p = project(cam, x, base, z);
if (!p || p.z > 3200) return;
const w = clamp(58 * p.scale, 6, 150);
const h = clamp(24 * p.scale, 4, 62);
ctx.fillStyle = rgba(fogMix([226, 210, 182], p.z, pal), 1);
ctx.fillRect(p.x - w / 2, p.y - h, w, h);
ctx.beginPath();
ctx.moveTo(p.x - w / 2 - w * 0.08, p.y - h);
ctx.lineTo(p.x, p.y - h * 1.62);
ctx.lineTo(p.x + w / 2 + w * 0.08, p.y - h);
ctx.closePath();
ctx.fillStyle = rgba(fogMix([150, 66, 50], p.z, pal), 1);
ctx.fill();
for (let i = 0; i < 5; i++) {
ctx.fillStyle = 'rgba(255,214,130,' + (0.35 + pal.lamp * 0.65) + ')';
ctx.fillRect(p.x - w * 0.38 + i * w * 0.17, p.y - h * 0.72, w * 0.1, h * 0.42);
}
if (p.z < 1800) {
ctx.font = '600 ' + clamp(11 * p.scale, 6, 20) + 'px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = 'rgba(70,48,34,0.92)';
ctx.fillText('HOME FIELD', p.x, p.y - h * 1.18);
}
}

export function drawObjects(ctx, cam, f, pal, t) {
const items = [];
for (const tree of TREES) {
const dx = tree.x - f.x;
const dz = tree.z - f.z;
const d2 = dx * dx + dz * dz;
if (d2 > 3000 * 3000) continue;
items.push({ kind: 'tree', obj: tree, dist: Math.sqrt(d2) });
}
for (const house of HOUSES) {
const dx = house.x - f.x;
const dz = house.z - f.z;
const d2 = dx * dx + dz * dz;
if (d2 > 3400 * 3400) continue;
items.push({ kind: 'house', obj: house, dist: Math.sqrt(d2) });
}
items.sort((a, b) => b.dist - a.dist);
for (const item of items) {
if (item.kind === 'tree') drawTree(ctx, cam, item.obj, pal, item.dist);
else drawHouse(ctx, cam, item.obj, pal, item.dist);
}
drawLighthouse(ctx, cam, f, pal, t);
}

function drawTree(ctx, cam, tree, pal, dist) {
const base = project(cam, tree.x, tree.y, tree.z);
if (!base || base.x < -60 || base.x > VIEW.w + 60 || base.y < -80 || base.y > VIEW.h + 40) return;
const hgt = (tree.pine ? 21 : 15) * tree.s * base.scale;
if (hgt < 1.6) return;
const w = hgt * (tree.pine ? 0.42 : 0.62);
const trunk = fogMix([92, 64, 44], dist, pal);
ctx.strokeStyle = rgba(trunk, 0.95);
ctx.lineWidth = clamp(hgt * 0.07, 0.7, 4);
ctx.beginPath();
ctx.moveTo(base.x, base.y);
ctx.lineTo(base.x, base.y - hgt * 0.34);
ctx.stroke();
const green = tree.pine
? mixColor(pal.forest, [30, 84, 52], tree.tone * 0.7)
: mixColor([96, 150, 70], [176, 168, 84], tree.tone);
const lit = fogMix(shade(green, pal.ambient + 0.18), dist, pal);
const dark = fogMix(shade(green, pal.ambient * 0.72), dist, pal);
if (tree.pine) {
for (let i = 0; i < 3; i++) {
const yy = base.y - hgt * (0.3 + i * 0.24);
const ww = w * (1 - i * 0.26);
ctx.beginPath();
ctx.moveTo(base.x - ww / 2, yy);
ctx.lineTo(base.x + ww / 2, yy);
ctx.lineTo(base.x, yy - hgt * 0.42);
ctx.closePath();
ctx.fillStyle = rgba(i === 2 ? lit : dark, 0.97);
ctx.fill();
}
} else {
ctx.beginPath();
ctx.arc(base.x, base.y - hgt * 0.68, w / 2, 0, TAU);
ctx.fillStyle = rgba(dark, 0.97);
ctx.fill();
ctx.beginPath();
ctx.arc(base.x - w * 0.14, base.y - hgt * 0.78, w * 0.34, 0, TAU);
ctx.fillStyle = rgba(lit, 0.95);
ctx.fill();
}
}

function drawHouse(ctx, cam, house, pal, dist) {
const base = project(cam, house.x, house.y, house.z);
if (!base || base.x < -90 || base.x > VIEW.w + 90 || base.y < -90 || base.y > VIEW.h + 50) return;
const w = house.w * base.scale;
const h = house.hh * base.scale;
if (w < 2.2) return;
const wall = fogMix(shade(house.wall, pal.ambient + 0.08), dist, pal);
const roof = fogMix(shade(house.roof, pal.ambient + 0.1), dist, pal);
ctx.fillStyle = rgba(shade(wall, 0.78), 1);
ctx.fillRect(base.x - w / 2, base.y - h, w, h);
ctx.fillStyle = rgba(wall, 1);
ctx.fillRect(base.x - w / 2, base.y - h, w * 0.68, h);
ctx.beginPath();
ctx.moveTo(base.x - w * 0.58, base.y - h);
ctx.lineTo(base.x, base.y - h - w * 0.34);
ctx.lineTo(base.x + w * 0.58, base.y - h);
ctx.closePath();
ctx.fillStyle = rgba(roof, 1);
ctx.fill();
if (w > 9) {
const litAlpha = clamp(0.25 + pal.lamp * 0.75, 0, 1);
ctx.fillStyle = house.lit > 0.32 ? 'rgba(255,214,130,' + litAlpha + ')' : 'rgba(52,66,84,0.9)';
ctx.fillRect(base.x - w * 0.32, base.y - h * 0.72, w * 0.16, h * 0.34);
ctx.fillRect(base.x + w * 0.12, base.y - h * 0.72, w * 0.16, h * 0.34);
ctx.fillStyle = 'rgba(84,54,38,0.95)';
ctx.fillRect(base.x - w * 0.07, base.y - h * 0.52, w * 0.14, h * 0.52);
}
}

function drawLighthouse(ctx, cam, f, pal, t) {
const lh = WORLD.lighthouse;
const ground = Math.max(lh.base, terrainHeight(lh.x, lh.z));
const base = project(cam, lh.x, ground, lh.z);
const top = project(cam, lh.x, ground + lh.height, lh.z);
if (!base || !top || base.z > 6200) return;
const w = clamp(17 * base.scale, 3, 54);
const segments = 6;
for (let i = 0; i < segments; i++) {
const y0 = lerp(base.y, top.y, i / segments);
const y1 = lerp(base.y, top.y, (i + 1) / segments);
const w0 = w * (1 - i / segments * 0.42);
const w1 = w * (1 - (i + 1) / segments * 0.42);
ctx.beginPath();
ctx.moveTo(base.x - w0 / 2, y0);
ctx.lineTo(base.x + w0 / 2, y0);
ctx.lineTo(top.x + w1 / 2, y1);
ctx.lineTo(top.x - w1 / 2, y1);
ctx.closePath();
ctx.fillStyle = rgba(fogMix(i % 2 ? [196, 62, 50] : [242, 238, 228], base.z, pal), 1);
ctx.fill();
}
ctx.fillStyle = 'rgba(34,40,52,0.98)';
ctx.fillRect(top.x - w * 0.34, top.y - w * 0.5, w * 0.68, w * 0.52);
ctx.beginPath();
ctx.moveTo(top.x - w * 0.44, top.y - w * 0.5);
ctx.lineTo(top.x, top.y - w * 0.95);
ctx.lineTo(top.x + w * 0.44, top.y - w * 0.5);
ctx.closePath();
ctx.fillStyle = 'rgba(24,30,42,0.98)';
ctx.fill();
const lampY = top.y - w * 0.24;
const beamAngle = t * 0.42;
const beamLen = clamp(520 * base.scale, 60, 560);
for (const dir of [0, Math.PI]) {
const a = beamAngle + dir;
const alpha = (0.05 + pal.lamp * 0.16) * clamp(1.5 - base.z / 5200, 0.2, 1);
const grad = ctx.createLinearGradient(top.x, lampY, top.x + Math.cos(a) * beamLen, lampY + Math.sin(a) * beamLen * 0.24);
grad.addColorStop(0, 'rgba(255,238,180,' + alpha * 2.4 + ')');
grad.addColorStop(1, 'rgba(255,238,180,0)');
ctx.fillStyle = grad;
ctx.beginPath();
ctx.moveTo(top.x, lampY);
ctx.lineTo(top.x + Math.cos(a) * beamLen, lampY + Math.sin(a) * beamLen * 0.24 - beamLen * 0.09);
ctx.lineTo(top.x + Math.cos(a) * beamLen, lampY + Math.sin(a) * beamLen * 0.24 + beamLen * 0.09);
ctx.closePath();
ctx.fill();
}
const glow = ctx.createRadialGradient(top.x, lampY, 0, top.x, lampY, w * 2.6);
glow.addColorStop(0, 'rgba(255,240,190,' + (0.35 + pal.lamp * 0.6) + ')');
glow.addColorStop(1, 'rgba(255,240,190,0)');
ctx.fillStyle = glow;
ctx.beginPath();
ctx.arc(top.x, lampY, w * 2.6, 0, TAU);
ctx.fill();
}

export function drawRings(ctx, cam, f, pal, t, objective) {
const rings = f.leg.rings;
const drawn = [];
rings.forEach((ring, i) => {
const dist = Math.hypot(ring.x - f.x, ring.y - f.y, ring.z - f.z);
drawn.push({ ring, i, dist });
});
drawn.sort((a, b) => b.dist - a.dist);
for (const { ring, i, dist } of drawn) {
const done = i < f.ringsDone;
const active = objective && objective.kind === 'ring' && objective.index === i;
const prev = rings[i - 1] || { x: 0, y: 300, z: 1750 };
// Face the approaching aeroplane: the hoop's normal runs from the
// previous gate to this one, so it never presents edge-on at a turn.
let nx = ring.x - prev.x;
let nz = ring.z - prev.z;
const nl = Math.hypot(nx, nz) || 1;
nx /= nl;
nz /= nl;
const rx = -nz;
const rz = nx;
const radius = 38;
const pts = [];
for (let s = 0; s <= 36; s++) {
const a = (s / 36) * TAU;
const px = ring.x + rx * Math.cos(a) * radius;
const py = ring.y + Math.sin(a) * radius;
const pz = ring.z + rz * Math.cos(a) * radius;
pts.push(project(cam, px, py, pz));
}
if (pts.some((p) => !p)) continue;
const pulse = active ? 0.75 + 0.25 * Math.sin(t * 5) : 1;
const colour = done ? [120, 220, 170] : active ? [255, 196, 64] : [150, 205, 255];
const alpha = done ? 0.34 : active ? 0.98 : 0.62;
const centre = project(cam, ring.x, ring.y, ring.z);
if (centre && active) {
const glowR = clamp(radius * 1.7 * centre.scale, 20, 340);
const glow = ctx.createRadialGradient(centre.x, centre.y, 2, centre.x, centre.y, glowR);
glow.addColorStop(0, rgba(colour, 0.2 * pulse));
glow.addColorStop(1, rgba(colour, 0));
ctx.fillStyle = glow;
ctx.beginPath();
ctx.arc(centre.x, centre.y, glowR, 0, TAU);
ctx.fill();
}
ctx.beginPath();
ctx.moveTo(pts[0].x, pts[0].y);
for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s].x, pts[s].y);
ctx.strokeStyle = rgba(colour, alpha * 0.32);
ctx.lineWidth = clamp(15 * (centre ? centre.scale : 1), 2, 22);
ctx.stroke();
ctx.strokeStyle = rgba(colour, alpha);
ctx.lineWidth = clamp(4.6 * (centre ? centre.scale : 1), 1.4, 8);
ctx.stroke();
// Lantern bulbs around the hoop.
for (let s = 0; s < 12; s++) {
const p = pts[s * 3];
const r = clamp(3.2 * p.scale, 1.1, 6.5) * (active ? pulse : 1);
ctx.beginPath();
ctx.arc(p.x, p.y, r, 0, TAU);
ctx.fillStyle = rgba(mixColor(colour, [255, 255, 240], 0.45), alpha);
ctx.fill();
}
if (centre && dist < 2400) {
ctx.font = '700 ' + clamp(15 * centre.scale + 7, 10, 26) + 'px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = rgba(colour, alpha);
ctx.fillText(done ? '✓' : String(i + 1), centre.x, centre.y - radius * centre.scale - 12);
}
}
}

export function drawDropTargets(ctx, cam, f, pal, t, objective) {
f.leg.drops.forEach((drop, i) => {
const done = i < f.dropsDone;
const active = objective && objective.kind === 'drop' && objective.index === i;
const ground = Math.max(2, terrainHeight(drop.x, drop.z));
const centre = project(cam, drop.x, ground + 3, drop.z);
if (!centre || centre.z > 5200) return;
const colour = done ? [120, 220, 170] : active ? [255, 120, 90] : [255, 190, 120];
for (const radius of [55, 130, 260]) {
const pts = [];
for (let s = 0; s <= 40; s++) {
const a = (s / 40) * TAU;
const px = drop.x + Math.cos(a) * radius;
const pz = drop.z + Math.sin(a) * radius;
pts.push(project(cam, px, Math.max(2, terrainHeight(px, pz)) + 3, pz));
}
if (pts.some((p) => !p)) continue;
ctx.beginPath();
ctx.moveTo(pts[0].x, pts[0].y);
for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s].x, pts[s].y);
ctx.strokeStyle = rgba(colour, (active ? 0.85 : 0.4) * (radius === 55 ? 1 : 0.55));
ctx.lineWidth = radius === 55 ? 3.4 : 2;
ctx.setLineDash(radius === 55 ? [] : [9, 8]);
ctx.stroke();
ctx.setLineDash([]);
}
// A column of light and a bobbing mail marker so the village reads at range.
const top = project(cam, drop.x, ground + 230, drop.z);
if (top && active) {
const grad = ctx.createLinearGradient(centre.x, centre.y, top.x, top.y);
grad.addColorStop(0, rgba(colour, 0.34));
grad.addColorStop(1, rgba(colour, 0));
ctx.strokeStyle = grad;
ctx.lineWidth = clamp(10 * centre.scale, 2, 16);
ctx.beginPath();
ctx.moveTo(centre.x, centre.y);
ctx.lineTo(top.x, top.y);
ctx.stroke();
const bob = Math.sin(t * 2.6) * 7;
drawEnvelope(ctx, top.x, top.y + bob, clamp(17 * top.scale + 8, 12, 34), colour);
}
if (centre.z < 2600) {
ctx.font = '600 ' + clamp(13 * centre.scale + 7, 10, 21) + 'px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillStyle = 'rgba(255,244,220,0.94)';
ctx.fillText(drop.village, centre.x, centre.y - 14);
}
});
}

export function drawEnvelope(ctx, x, y, s, colour) {
ctx.save();
ctx.translate(x, y);
ctx.fillStyle = 'rgba(252,246,228,0.97)';
ctx.strokeStyle = rgba(colour || [255, 150, 90], 1);
ctx.lineWidth = 2;
ctx.beginPath();
ctx.rect(-s, -s * 0.62, s * 2, s * 1.24);
ctx.fill();
ctx.stroke();
ctx.beginPath();
ctx.moveTo(-s, -s * 0.62);
ctx.lineTo(0, s * 0.18);
ctx.lineTo(s, -s * 0.62);
ctx.stroke();
ctx.beginPath();
ctx.arc(s * 0.68, -s * 0.3, s * 0.2, 0, TAU);
ctx.fillStyle = 'rgba(214,84,62,0.95)';
ctx.fill();
ctx.restore();
}

export function drawClouds(ctx, cam, f, pal, t, behind) {
const list = [];
for (const cloud of CLOUDS) {
let x = cloud.x + ((t * cloud.drift) % 9000);
if (x > 4500) x -= 9000;
const dist = Math.hypot(x - f.x, cloud.z - f.z);
if (dist > 5600) continue;
const isBehind = dist > 2100;
if (behind !== isBehind) continue;
list.push({ cloud, x, dist });
}
list.sort((a, b) => b.dist - a.dist);
for (const { cloud, x, dist } of list) {
const p = project(cam, x, cloud.y, cloud.z);
if (!p) continue;
const w = cloud.s * p.scale;
if (w < 18 || p.x < -w || p.x > VIEW.w + w || p.y < -w * 0.6 || p.y > VIEW.h + w * 0.4) continue;
const alpha = clamp(0.92 - dist / 7000, 0.14, 0.62);
for (let i = 0; i < cloud.puffs; i++) {
const off = (i / (cloud.puffs - 1) - 0.5) * w * 0.92;
const r = w * (0.2 + 0.13 * Math.sin(cloud.seed + i * 2.1) ** 2);
const yy = p.y + Math.sin(cloud.seed * 3 + i * 1.7) * w * 0.055;
ctx.beginPath();
ctx.ellipse(p.x + off, yy + r * 0.24, r, r * 0.52, 0, 0, TAU);
ctx.fillStyle = rgba(pal.cloudShade, alpha * 0.72);
ctx.fill();
ctx.beginPath();
ctx.ellipse(p.x + off, yy, r, r * 0.56, 0, 0, TAU);
ctx.fillStyle = rgba(pal.cloud, alpha);
ctx.fill();
}
}
}

export function drawBirds(ctx, cam, f, pal, t) {
ctx.save();
ctx.strokeStyle = 'rgba(30,42,58,0.78)';
ctx.lineWidth = 2;
for (const bird of BIRDS) {
const a = bird.phase + t * bird.speed;
const x = bird.cx + Math.cos(a) * bird.r;
const z = bird.cz + Math.sin(a) * bird.r;
const p = project(cam, x, bird.y + Math.sin(t * 0.9 + bird.phase) * 9, z);
if (!p || p.z > 2600) continue;
const s = clamp(7 * p.scale, 2.5, 17);
const flap = Math.sin(t * 9 + bird.phase * 7) * s * 0.55;
ctx.beginPath();
ctx.moveTo(p.x - s, p.y - flap);
ctx.quadraticCurveTo(p.x - s * 0.3, p.y + s * 0.18, p.x, p.y);
ctx.quadraticCurveTo(p.x + s * 0.3, p.y + s * 0.18, p.x + s, p.y - flap);
ctx.stroke();
}
ctx.restore();
}

export function drawPouches(ctx, cam, f, pal) {
for (const p of f.falling) {
const pt = project(cam, p.x, p.y, p.z);
if (!pt) continue;
const s = clamp(9 * pt.scale, 4, 26);
ctx.save();
ctx.translate(pt.x, pt.y);
ctx.rotate(Math.sin(p.spin) * 0.7);
ctx.fillStyle = 'rgba(154,104,58,0.98)';
ctx.strokeStyle = 'rgba(84,54,30,0.95)';
ctx.lineWidth = 1.6;
ctx.beginPath();
ctx.rect(-s * 0.7, -s * 0.5, s * 1.4, s);
ctx.fill();
ctx.stroke();
ctx.strokeStyle = 'rgba(240,220,180,0.9)';
ctx.beginPath();
ctx.moveTo(-s * 0.7, 0);
ctx.lineTo(s * 0.7, 0);
ctx.moveTo(0, -s * 0.5);
ctx.lineTo(0, s * 0.5);
ctx.stroke();
ctx.restore();
if (!p.landed) {
const ground = project(cam, p.x, Math.max(1, terrainHeight(p.x, p.z)) + 2, p.z);
if (ground) {
ctx.strokeStyle = 'rgba(255,190,120,0.55)';
ctx.setLineDash([4, 6]);
ctx.beginPath();
ctx.moveTo(pt.x, pt.y + s * 0.6);
ctx.lineTo(ground.x, ground.y);
ctx.stroke();
ctx.setLineDash([]);
}
}
}
}

export function drawContrail(ctx, cam, f) {
if (f.contrail.length < 3) return;
ctx.save();
for (let i = 1; i < f.contrail.length; i++) {
const a = f.contrail[i - 1];
const b = f.contrail[i];
const pa = project(cam, a.x, a.y, a.z);
const pb = project(cam, b.x, b.y, b.z);
if (!pa || !pb) continue;
const age = clamp(1 - (f.t - b.born) / 3.2, 0, 1);
ctx.strokeStyle = 'rgba(255,252,246,' + age * 0.34 + ')';
ctx.lineWidth = clamp(3.4 * pb.scale, 1, 9) * (1.6 - age * 0.6);
ctx.beginPath();
ctx.moveTo(pa.x, pa.y);
ctx.lineTo(pb.x, pb.y);
ctx.stroke();
}
ctx.restore();
}

export function drawRain(ctx, f, pal, t) {
if (pal.stars < 0.1 || pal.stars > 0.6) return;
ctx.save();
ctx.strokeStyle = 'rgba(205,222,240,0.34)';
ctx.lineWidth = 1.3;
for (let i = 0; i < 150; i++) {
const x = ((i * 173 + t * 620) % (VIEW.w + 120)) - 60;
const y = ((i * 271 + t * 980) % (VIEW.h + 80)) - 40;
ctx.beginPath();
ctx.moveTo(x, y);
ctx.lineTo(x - 7, y + 22);
ctx.stroke();
}
ctx.restore();
}

export function drawVignette(ctx, pal) {
const grad = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.42, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.95);
grad.addColorStop(0, 'rgba(0,0,0,0)');
grad.addColorStop(1, pal.stars > 0.6 ? 'rgba(2,6,18,0.5)' : 'rgba(20,26,40,0.3)');
ctx.fillStyle = grad;
ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}
