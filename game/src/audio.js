// Synthesized sound: a puttering engine, wind over the wings, ring chimes,
// pouch whooshes and a small brass-ish fanfare for a good landing.
// No audio files, nothing fetched; everything is oscillators and noise.

let ctx = null;
let master = null;
let engineOsc = null;
let engineSub = null;
let engineGain = null;
let windGain = null;
let muted = false;

export function audioReady() {
return !!ctx;
}

export function isMuted() {
return muted;
}

export function toggleMute() {
muted = !muted;
if (master) master.gain.value = muted ? 0 : 0.9;
return muted;
}

export function startAudio() {
if (ctx) {
if (ctx.state === 'suspended') ctx.resume();
return;
}
const AC = window.AudioContext || window.webkitAudioContext;
if (!AC) return;
ctx = new AC();
master = ctx.createGain();
master.gain.value = muted ? 0 : 0.9;
master.connect(ctx.destination);
const filter = ctx.createBiquadFilter();
filter.type = 'lowpass';
filter.frequency.value = 720;
filter.Q.value = 2.2;
engineGain = ctx.createGain();
engineGain.gain.value = 0;
engineOsc = ctx.createOscillator();
engineOsc.type = 'sawtooth';
engineOsc.frequency.value = 62;
engineSub = ctx.createOscillator();
engineSub.type = 'square';
engineSub.frequency.value = 31;
const subGain = ctx.createGain();
subGain.gain.value = 0.55;
engineOsc.connect(filter);
engineSub.connect(subGain);
subGain.connect(filter);
filter.connect(engineGain);
engineGain.connect(master);
engineOsc.start();
engineSub.start();
const noise = makeNoiseSource();
const windFilter = ctx.createBiquadFilter();
windFilter.type = 'bandpass';
windFilter.frequency.value = 520;
windFilter.Q.value = 0.55;
windGain = ctx.createGain();
windGain.gain.value = 0;
noise.connect(windFilter);
windFilter.connect(windGain);
windGain.connect(master);
noise.start();
}

function makeNoiseSource() {
const len = ctx.sampleRate * 2;
const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
const data = buffer.getChannelData(0);
let last = 0;
for (let i = 0; i < len; i++) {
const white = Math.random() * 2 - 1;
last = (last + 0.03 * white) / 1.03;
data[i] = last * 3.2;
}
const src = ctx.createBufferSource();
src.buffer = buffer;
src.loop = true;
return src;
}

export function updateAudio(f, flying) {
if (!ctx) return;
const t = ctx.currentTime;
const rpm = flying ? 0.35 + f.throttle * 0.85 : 0;
engineOsc.frequency.setTargetAtTime(46 + rpm * 74, t, 0.08);
engineSub.frequency.setTargetAtTime(23 + rpm * 37, t, 0.08);
engineGain.gain.setTargetAtTime(flying ? 0.028 + f.throttle * 0.05 : 0, t, 0.12);
windGain.gain.setTargetAtTime(flying ? clamp01((f.speed - 22) / 70) * 0.11 : 0, t, 0.18);
}

function clamp01(v) {
return Math.max(0, Math.min(1, v));
}

function tone(freq, at, dur, type, gain, slideTo) {
if (!ctx) return;
const t0 = ctx.currentTime + at;
const osc = ctx.createOscillator();
const g = ctx.createGain();
osc.type = type || 'sine';
osc.frequency.setValueAtTime(freq, t0);
if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
g.gain.setValueAtTime(0, t0);
g.gain.linearRampToValueAtTime(gain || 0.12, t0 + 0.015);
g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
osc.connect(g);
g.connect(master);
osc.start(t0);
osc.stop(t0 + dur + 0.05);
}

export function playEvent(name) {
if (!ctx) return;
if (name === 'ring') {
tone(880, 0, 0.34, 'sine', 0.14);
tone(1318, 0.07, 0.42, 'sine', 0.11);
tone(1760, 0.14, 0.5, 'triangle', 0.07);
} else if (name === 'drop') {
tone(520, 0, 0.4, 'sine', 0.06, 180);
} else if (name === 'dropHit') {
tone(659, 0, 0.22, 'triangle', 0.13);
tone(988, 0.09, 0.34, 'triangle', 0.12);
} else if (name === 'dropMiss') {
tone(330, 0, 0.3, 'triangle', 0.09, 220);
} else if (name === 'land') {
[523, 659, 784, 1046].forEach((n, i) => tone(n, i * 0.13, 0.55, 'triangle', 0.13));
tone(262, 0, 0.8, 'sine', 0.08);
} else if (name === 'thud') {
tone(88, 0, 0.28, 'sine', 0.22, 46);
} else if (name === 'crash') {
tone(140, 0, 0.7, 'sawtooth', 0.16, 38);
tone(64, 0.02, 0.9, 'sine', 0.24, 30);
} else if (name === 'stall') {
tone(1174, 0, 0.16, 'square', 0.045);
tone(1174, 0.22, 0.16, 'square', 0.045);
} else if (name === 'click') {
tone(740, 0, 0.07, 'triangle', 0.07);
} else if (name === 'fanfare') {
[392, 523, 659, 784, 1046, 1318].forEach((n, i) => tone(n, i * 0.14, 0.7, 'triangle', 0.12));
}
}
