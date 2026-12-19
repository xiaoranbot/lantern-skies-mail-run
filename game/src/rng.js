// Seeded randomness and small maths helpers shared by every module.
// The whole archipelago is generated from fixed seeds, so a screenshot
// taken today shows the same islands, trees and villages tomorrow.

export function makeRng(seed) {
let s = (seed >>> 0) || 1;
return function rng() {
s = (s * 1664525 + 1013904223) >>> 0;
return s / 4294967296;
};
}

export function hash2(x, z, seed) {
let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(seed | 0, 974634211);
h = Math.imul(h ^ (h >>> 13), 1274126177);
return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function valueNoise(x, z, seed) {
const xi = Math.floor(x);
const zi = Math.floor(z);
const xf = x - xi;
const zf = z - zi;
const u = xf * xf * (3 - 2 * xf);
const v = zf * zf * (3 - 2 * zf);
const a = hash2(xi, zi, seed);
const b = hash2(xi + 1, zi, seed);
const c = hash2(xi, zi + 1, seed);
const d = hash2(xi + 1, zi + 1, seed);
return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x, z, seed) {
return valueNoise(x, z, seed) * 0.55
+ valueNoise(x * 2.13 + 7.3, z * 2.13 + 3.1, seed + 11) * 0.3
+ valueNoise(x * 4.71 + 1.7, z * 4.71 + 9.2, seed + 23) * 0.15;
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => {
const t = clamp((v - a) / (b - a), 0, 1);
return t * t * (3 - 2 * t);
};
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export function wrapAngle(a) {
while (a > Math.PI) a -= TAU;
while (a < -Math.PI) a += TAU;
return a;
}

export function headingDeg(h) {
return ((h / DEG) % 360 + 360) % 360;
}

export function compassName(deg) {
const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
return names[Math.round(deg / 45) % 8];
}

export function mixColor(c1, c2, t) {
return [
Math.round(lerp(c1[0], c2[0], t)),
Math.round(lerp(c1[1], c2[1], t)),
Math.round(lerp(c1[2], c2[2], t)),
];
}

export function rgba(c, a) {
return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
}

export function shade(c, f) {
return [
clamp(Math.round(c[0] * f), 0, 255),
clamp(Math.round(c[1] * f), 0, 255),
clamp(Math.round(c[2] * f), 0, 255),
];
}

export function fmt(n, digits) {
return Number(n).toFixed(digits === undefined ? 0 : digits);
}

export function fmtTime(sec) {
const s = Math.max(0, Math.floor(sec));
return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
