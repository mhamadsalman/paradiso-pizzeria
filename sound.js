/* PzSound - Paradiso, Kololi. Pure Web Audio: nothing to download, nothing licensed.
   Live: PzSound.start() inside a tap, scene('home'|'fire'|'table'|'night'|'end'), one-shots intro() whoosh() pop()
   turn() neon() ding() tick(), mute(bool).
   Video: if window.__vt exists (tools/smooth.py's clock) every call is logged to window.__sndlog with the page time;
   PzSound.render(events, seconds) renders the same soundtrack offline -> Promise<AudioBuffer>. */
(function (W) {
'use strict';
var M = Math;
function rng(s) { var a = s >>> 0; return function () { a = a + 0x6D2B79F5 | 0; var t = M.imul(a ^ a >>> 15, 1 | a); t = t + M.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
var mtof = function (m) { return 440 * M.pow(2, (m - 69) / 12); };

var SCENES = { //        music fire night
  home:  [0.62, 0, 0],
  fire:  [0.34, 1, 0],
  table: [0.62, 0.1, 0],
  night: [0.42, 0, 1],
  end:   [0.55, 0, 0.22]
};
// bossa in F, 8 bars: F F Gm C Am D Gm C   [bass root, bass fifth, guitar voicing]
var PROG = [[41, 48, [53, 57, 60, 64]], [41, 48, [53, 57, 60, 64]], [43, 50, [55, 58, 62, 65]], [48, 43, [52, 58, 60, 64]],
            [45, 52, [55, 60, 64, 67]], [50, 45, [54, 60, 62, 66]], [43, 50, [55, 58, 62, 65]], [48, 43, [52, 58, 60, 64]]];
var COMP = [[0, 3, 6, 10, 12], [2, 6, 8, 11, 14]];
// website level: ambience felt, not heard (website standard -32 LUFS on the page, see BUILD-BRIEF "Sound"; the video is normalised to -18 separately)
var LIVE_GAIN = 0.4;
var BPM = 92, ST = 60 / BPM / 4;

/* r12: the noise beds are pure arithmetic - computed at idle after load, so starting the engine inside the first touch costs ~nothing */
var NOISE = {};
function noiseInto(d, n, R, brown) {
  var rr = rng(brown ? 5 : 3), l = 0, i;
  for (i = 0; i < n; i++) { var w = rr() * 2 - 1; if (brown) { l = (l + 0.02 * w) / 1.02; d[i] = l * 3.5; } else d[i] = w; }
  var f = M.round(R * 0.05); for (i = 0; i < f; i++) { var k = i / f; d[n - f + i] = d[n - f + i] * (1 - k) + d[i] * k; }
}
(function () {
  if (typeof window === 'undefined') return;
  var jobs = [[3, false], [5, true]];
  function one(dl) { var j = jobs.shift(); if (!j) return; [48000, 44100].forEach(function (r) { var n = M.round(r * j[0]), d = new Float32Array(n); noiseInto(d, n, r, j[1]); NOISE[(j[1] ? 'b' : 'w') + j[0] + '@' + r] = d; }); if (jobs.length) later(); }
  function later() { if (window.requestIdleCallback) requestIdleCallback(one, { timeout: 2500 }); else setTimeout(one, 400); }
  if (document.readyState === 'complete') later(); else window.addEventListener('load', later);
})();
function Engine(ctx) {
  var R = ctx.sampleRate, E = {}, r = rng(11), t0 = 0;
  function nbuf(secs, brown) {
    var n = M.round(R * secs), b = ctx.createBuffer(1, n, R), pre = NOISE[(brown ? 'b' : 'w') + secs + '@' + R];
    if (pre && b.copyToChannel) { b.copyToChannel(pre, 0); return b; }       /* r12: made at idle after load - the first-swipe lift has nothing heavy left */
    noiseInto(b.getChannelData(0), n, R, brown); return b;
  }
  var WHITE = nbuf(3, false), BROWN = nbuf(5, true);
  function ir() {
    var n = M.round(R * 1.8), b = ctx.createBuffer(2, n, R), rr = rng(9);
    for (var c = 0; c < 2; c++) { var d = b.getChannelData(c); for (var i = 0; i < n; i++) d[i] = (rr() * 2 - 1) * M.pow(1 - i / n, 3.2) * (i < R * 0.012 ? i / (R * 0.012) : 1); }
    return b;
  }
  var comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.008; comp.release.value = 0.3;
  var master = ctx.createGain(); master.gain.value = 0; comp.connect(master); master.connect(ctx.destination);
  var rev = ctx.createDelay(0.5); rev.delayTime.value = 0.11; var fb = ctx.createGain(); fb.gain.value = 0.32; var rl = ctx.createBiquadFilter(); rl.type = 'lowpass'; rl.frequency.value = 2200;
  rev.connect(rl); rl.connect(fb); fb.connect(rev); var rg = ctx.createGain(); rg.gain.value = 0.35; rl.connect(rg); rg.connect(comp);
  function bus(v, send) { var g = ctx.createGain(); g.gain.value = v; g.connect(comp); if (send) { var s = ctx.createGain(); s.gain.value = send; g.connect(s); s.connect(rev); } return g; }
  var mus = bus(0, 0.45), fireB = bus(0, 0.12), nightB = bus(0, 0.3), sfx = bus(1, 0.35);

  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0, t + a, d / 4); }
  function pan(node, p) { if (!ctx.createStereoPanner) return node; var s = ctx.createStereoPanner(); s.pan.value = p; node.connect(s); return s; }
  function noise(to, t, dur, type, f0, f1, q, peak, a, buf, p) {
    var s = ctx.createBufferSource(); s.buffer = buf || WHITE; s.loop = true;
    var bq = ctx.createBiquadFilter(); bq.type = type; bq.Q.value = q; bq.frequency.setValueAtTime(f0, t); bq.frequency.exponentialRampToValueAtTime(f1, t + dur);
    var g = ctx.createGain(); env(g, t, a, peak, dur - a);
    s.connect(bq); bq.connect(g); pan(g, p || 0).connect(to);
    s.start(t, r() * 2); s.stop(t + dur + 0.6);
  }
  function osc(to, t, type, f0, f1, fd, a, peak, d, p) {
    var o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + fd);
    var g = ctx.createGain(); env(g, t, a, peak, d); o.connect(g); pan(g, p || 0).connect(to);
    o.start(t); o.stop(t + a + d * 1.6 + 0.05);
  }

  // ---- music: nylon guitar (Karplus-Strong), upright bass, shaker, a few vibraphone notes
  var plk = {};
  function pluck(m) {
    if (plk[m]) return plk[m];
    var f = mtof(m), n = M.round(R * 2.4), b = ctx.createBuffer(1, n, R), d = b.getChannelData(0), p = M.max(2, M.round(R / f)),
        q = new Float32Array(p), rr = rng(m * 31), i, k, pk = 0;
    for (i = 0; i < p; i++) q[i] = rr() * 2 - 1;
    for (k = 0; k < 4; k++) for (i = 1; i < p; i++) q[i] = (q[i] + q[i - 1]) * 0.5;
    var x = 0, dec = 0.9975;
    for (i = 0; i < n; i++) { var a = q[x], nx = q[(x + 1) % p]; q[x] = dec * 0.5 * (a + nx); d[i] = a; x = (x + 1) % p; pk = M.max(pk, M.abs(a)); }
    var fo = M.round(R * 0.3); for (i = 0; i < n; i++) { d[i] /= (pk || 1); if (i > n - fo) d[i] *= (n - i) / fo; }
    return (plk[m] = b);
  }
  function guitar(t, m, v, p) { var s = ctx.createBufferSource(); s.buffer = pluck(m); var g = ctx.createGain(); g.gain.value = v;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; s.connect(lp); lp.connect(g); pan(g, p).connect(mus); s.start(t); }
  function bass(t, m, v) { var f = mtof(m);
    osc(mus, t, 'sine', f, f, 0, 0.012, v, 0.55); osc(mus, t, 'triangle', f * 2, f * 2, 0, 0.006, v * 0.12, 0.18); }
  function shaker(t, v) { noise(mus, t, 0.07, 'highpass', 6500, 7000, 0.7, v, 0.012); }
  function vibe(t, m, v, p) { var f = mtof(m); osc(mus, t, 'sine', f, f, 0, 0.004, v, 1.6, p); osc(mus, t, 'sine', f * 4, f * 4, 0, 0.002, v * 0.08, 0.25, p); }
  var mel = rng(42);
  function musicStep(s, t) {
    var bar = M.floor(s / 16) % 8, k = s % 16, c = PROG[bar], pat = COMP[bar % 2];
    if (pat.indexOf(k) >= 0) { var v = k === 0 || k === 2 ? 0.17 : 0.13; c[2].forEach(function (m, j) { guitar(t + j * 0.009, m, v * (j === 0 ? 0.8 : 1), -0.25 + j * 0.12); }); }
    if (k === 0) bass(t, c[0], 0.42); else if (k === 6) bass(t, c[1], 0.3); else if (k === 8) bass(t, c[1], 0.34); else if (k === 14) bass(t, c[0], 0.22);
    if (k % 2 === 0) shaker(t, k % 4 === 2 ? 0.032 : 0.017);
    var b16 = M.floor(s / 16);
    if (b16 >= 2 && (k === 4 || k === 10 || k === 13) && mel() < 0.42) { var tones = c[2], m = tones[M.floor(mel() * 4)] + 12; vibe(t, m, 0.085, 0.3); }
  }

  // ---- beds: the oven, the night street
  function loopSrc(buf, to, type, f, q, g0) {
    var s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; var bq = ctx.createBiquadFilter(); bq.type = type; bq.frequency.value = f; bq.Q.value = q;
    var g = ctx.createGain(); g.gain.value = g0; s.connect(bq); bq.connect(g); g.connect(to); s.start(0, r() * 2); return g;
  }
  function lfo(param, rate, depth) { var o = ctx.createOscillator(); o.frequency.value = rate; var g = ctx.createGain(); g.gain.value = depth; o.connect(g); g.connect(param); o.start(0); }
  var roar = loopSrc(BROWN, fireB, 'lowpass', 520, 0.6, 0.4);   /* r13b: a phone speaker plays nothing under ~400 Hz - less rumble, more of the flame and crackle it can play */ lfo(roar.gain, 0.23, 0.18); lfo(roar.gain, 0.61, 0.09);
  var flame = loopSrc(WHITE, fireB, 'bandpass', 1300, 0.7, 0.07); lfo(flame.gain, 0.37, 0.03);
  [[300, 0.5, 0.42, 2.2], [620, 0.33, 0.3, 3.1], [1250, 0.18, 0.16, 4.3], [2400, 0.03, 0.025, 5.2]].forEach(function (L, i) {
    var g = loopSrc(i % 2 ? WHITE : BROWN, nightB, 'bandpass', L[0], 1.6, L[1]); lfo(g.gain, L[3], L[2] * 0.35); lfo(g.gain, 0.17 + i * 0.07, L[2] * 0.4);
  });
  function crackle(t) { var p = r() * 1.4 - 0.7, big = r() < 0.12;
    noise(fireB, t, big ? 0.05 : 0.012 + r() * 0.02, 'highpass', 1200 + r() * 3000, 900 + r() * 1500, 0.8, (big ? 0.62 : 0.28 + r() * 0.3), 0.001, null, p); }
  function chink(t) { var f = 2400 + r() * 1800, p = r() * 1.6 - 0.8, v = 0.025 + r() * 0.03;
    [1, 1.47, 2.09, 2.76].forEach(function (h, i) { osc(nightB, t, 'sine', f * h, f * h, 0, 0.001, v / (1 + i), 0.5 / (1 + i * 0.6), p); }); }
  function cricket(t) { var p = r() * 1.2 - 0.6; for (var i = 0; i < 3; i++) osc(nightB, t + i * 0.045, 'sine', 4300, 4300, 0, 0.004, 0.012, 0.02, p); }
  var neonOn = false;

  // ---- one-shots (sfx bus)
  E.whoosh = function (t, d, up) { d = d || 0.6; noise(sfx, t, d, 'bandpass', up ? 350 : 2600, up ? 2600 : 380, 1.1, 0.32, d * 0.55, null, 0); };
  E.land = function (t) { osc(sfx, t, 'sine', 120, 44, 0.35, 0.006, 0.4, 0.5); noise(sfx, t, 0.12, 'lowpass', 500, 180, 0.7, 0.25, 0.004); };
  E.pop = function (t, i) { var f = 700 + (i || 0) * 90; osc(sfx, t, 'sine', f, f * 0.45, 0.07, 0.003, 0.2, 0.09, ((i || 0) % 2 ? 0.3 : -0.3)); noise(sfx, t, 0.02, 'highpass', 3000, 3000, 0.7, 0.06, 0.001); };
  E.intro = function (t) { E.whoosh(t, 1.05, true); for (var i = 0; i < 6; i++) E.pop(t + 0.55 + i * 0.07, i); E.land(t + 0.9); };
  E.turn = function (t) { E.whoosh(t, 0.42, false); var p = 0.2;
    [1180, 2650, 4120].forEach(function (f, i) { osc(sfx, t + 0.33, 'sine', f, f, 0, 0.001, 0.1 / (1 + i), 0.22 / (1 + i * 0.5), p); }); };
  E.neon = function (t) { t += 1.2;
    [0, 0.14, 0.33, 0.42].forEach(function (o, i) { var d = i === 3 ? 0.5 : 0.04 + r() * 0.04, s = ctx.createOscillator(); s.type = 'sawtooth'; s.frequency.value = 120;
      var bq = ctx.createBiquadFilter(); bq.type = 'bandpass'; bq.frequency.value = 1800; bq.Q.value = 0.8; var g = ctx.createGain(); env(g, t + o, 0.003, i === 3 ? 0.06 : 0.12, d);
      s.connect(bq); bq.connect(g); g.connect(sfx); s.start(t + o); s.stop(t + o + d * 2 + 0.1); });
    osc(sfx, t + 0.42, 'sine', 1760, 1760, 0, 0.002, 0.05, 0.3, -0.2);
    if (!neonOn) { neonOn = true; var h = ctx.createOscillator(); h.type = 'sawtooth'; h.frequency.value = 120; var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
      var g = ctx.createGain(); g.gain.setValueAtTime(0, t + 0.4); g.gain.linearRampToValueAtTime(0.012, t + 0.9); h.connect(lp); lp.connect(g); g.connect(nightB); h.start(t + 0.4); }
  };
  E.ding = function (t) { [[1318.5, 0], [1975.5, 0.13]].forEach(function (n) { osc(sfx, t + n[1], 'sine', n[0], n[0], 0, 0.004, 0.16, 0.7); osc(sfx, t + n[1], 'sine', n[0] * 3, n[0] * 3, 0, 0.002, 0.02, 0.18); }); };
  E.tick = function (t) { noise(sfx, t, 0.014, 'bandpass', 2600, 2400, 2, 0.12, 0.001); };
  E.sheet = function (t) { E.whoosh(t, 0.32, true); };
  // v6: one small sound per dish effect, as soft as the ticks (the page stays at -32 LUFS)
  function spit(t, v) { noise(sfx, t, 0.012 + r() * 0.015, 'highpass', 2600 + r() * 2600, 1800 + r() * 1200, 0.8, v, 0.001, null, r() * 1.2 - 0.6); }
  function blup(t, f, v) { osc(sfx, t, 'sine', f, f * 1.9, 0.07, 0.006, v, 0.09, r() * 0.8 - 0.4); }
  function bell(t, f, v, d) { osc(sfx, t, 'sine', f, f, 0, 0.003, v, d, r() * 0.6 - 0.3); osc(sfx, t, 'sine', f * 2.76, f * 2.76, 0, 0.002, v * 0.25, d * 0.4); }
  E.fx = function (t, k) {
    var i;
    if (k === 'steam') noise(sfx, t, 1.3, 'bandpass', 4200, 6500, 0.6, 0.05, 0.45);
    else if (k === 'ember') { noise(sfx, t, 0.9, 'lowpass', 700, 260, 0.7, 0.07, 0.15); for (i = 0; i < 7; i++) spit(t + 0.05 + r() * 0.8, 0.07 + r() * 0.05); }
    else if (k === 'spray') { noise(sfx, t, 0.7, 'bandpass', 2200, 6000, 0.8, 0.045, 0.2); for (i = 0; i < 3; i++) osc(sfx, t + 0.1 + i * 0.09, 'sine', 1700 + r() * 600, 2600, 0.03, 0.002, 0.025, 0.05); }
    else if (k === 'grind') { for (i = 0; i < 6; i++) noise(sfx, t + i * 0.075, 0.035, 'bandpass', 3200 + r() * 900, 2600, 1.4, 0.07, 0.003); }
    else if (k === 'bubble') { for (i = 0; i < 3; i++) blup(t + 0.05 + i * 0.27 + r() * 0.05, 200 + r() * 90, 0.08); }
    else if (k === 'sizzle') { noise(sfx, t, 1.1, 'highpass', 4500, 6200, 0.6, 0.045, 0.06); for (i = 0; i < 9; i++) spit(t + r() * 1, 0.05 + r() * 0.05); }
    else if (k === 'sear') { noise(sfx, t, 1.0, 'bandpass', 1800, 900, 0.6, 0.05, 0.08); for (i = 0; i < 6; i++) spit(t + r() * 0.9, 0.05 + r() * 0.04); }
    else if (k === 'zest') { noise(sfx, t, 0.16, 'highpass', 6500, 7500, 0.7, 0.07, 0.01); noise(sfx, t + 0.14, 0.12, 'highpass', 7000, 8000, 0.7, 0.045, 0.01); }
    else if (k === 'simmer') { for (i = 0; i < 4; i++) blup(t + 0.1 + i * 0.36 + r() * 0.08, 130 + r() * 60, 0.07); }
    else if (k === 'fizz') { noise(sfx, t, 1.3, 'highpass', 7500, 8500, 0.7, 0.03, 0.12); for (i = 0; i < 12; i++) noise(sfx, t + r() * 1.1, 0.006, 'bandpass', 5000 + r() * 3000, 5000, 2, 0.04, 0.001, null, r() * 1.2 - 0.6); }
    else if (k === 'clink') { bell(t, 3150, 0.05, 0.35); bell(t + 0.015, 4720, 0.025, 0.25); bell(t + 0.16, 3640, 0.035, 0.3); noise(sfx, t + 0.05, 0.25, 'bandpass', 3000, 2400, 1, 0.03, 0.05); }
    else if (k === 'chime') { bell(t, 1568, 0.03, 1.1); bell(t + 0.12, 2349, 0.02, 1.0); }
    else if (k === 'dust') { noise(sfx, t, 0.6, 'highpass', 5500, 6500, 0.6, 0.025, 0.2); }
    else if (k === 'frost') { noise(sfx, t, 1.1, 'bandpass', 8500, 9500, 3, 0.035, 0.3); bell(t + 0.1, 2637, 0.018, 0.9); }
  };

  /* r13b: the first-touch hello must be heard on a phone speaker (the old whoosh + 44-120 Hz thud measured -45 LUFS through a phone filter = silence on his iPhone): a soft air rise + a warm two-note bell in the band a phone plays */
  E.hello = function (t) { noise(sfx, t, 0.7, 'bandpass', 420, 2600, 1.1, 0.16, 0.3, null, 0); bell(t + 0.1, 1046.5, 0.2, 1.6); bell(t + 0.22, 1568, 0.15, 1.8); bell(t + 0.22, 1318.5, 0.06, 1.4); };

  var scenes = [[0, 'home']];
  function sceneAt(t) { var n = 'home'; for (var i = 0; i < scenes.length; i++) if (scenes[i][0] <= t + 1) n = scenes[i][1]; return n; }
  E.scene = function (name, t) { var L = SCENES[name]; if (!L) return; var tc = 0.7; scenes.push([t, name]); if (scenes.length > 40) scenes.shift();
    mus.gain.setTargetAtTime(L[0], t, tc); nightB.gain.setTargetAtTime(L[2], t, tc); };
  // the oven is the heartbeat of the page: always there, loud at the fire, low elsewhere (follows the scroll)
  E.fire = function (t, v) { fireB.gain.setTargetAtTime(v, t, 0.35); };
  E.begin = function (t) { t0 = t; master.gain.setValueAtTime(0, t); master.gain.linearRampToValueAtTime(LIVE_GAIN, t + 0.05); };   /* r13b: 50 ms, not 600 - the hello is not swallowed by the fade */
  E.mute = function (m, t) { master.gain.setTargetAtTime(m ? 0 : LIVE_GAIN, t, 0.12); };

  // scheduler: music steps + random beds, up to time b (a cursor that never repeats or skips)
  E.music = false; // background music off (his call 2026-12-03: effects only)
  var cur = -1, nextStep = 0, nc = 0, nk = 0, nr = 0;
  E.sched = function (b, now) {
    if (cur < 0 || (now !== undefined && cur < now)) { cur = M.max(t0, now || t0); nextStep = M.ceil((cur - t0) / ST - 1e-6); nc = cur; nk = cur + 1; nr = cur + 0.5; }
    while (t0 + nextStep * ST < b) { if (E.music) musicStep(nextStep, t0 + nextStep * ST); nextStep++; }
    while (nc < b) { crackle(nc); nc += (r() < 0.2 ? 0.03 + r() * 0.06 : 0.1 + r() * 0.25); }
    while (nk < b) { if (sceneAt(nk) !== 'home' && sceneAt(nk) !== 'fire') chink(nk); nk += 1.4 + r() * 3; }
    while (nr < b) { if (sceneAt(nr) === 'night') cricket(nr); nr += 0.6 + r() * 0.6; }
    cur = b;
  };
  return E;
}

var CALLS = ['fire', 'hello', 'intro', 'whoosh', 'pop', 'turn', 'neon', 'ding', 'tick', 'sheet', 'scene', 'land', 'fx'];
var S = { on: false, muted: false };
var logMode = !!W.__vt, ctx = null, eng = null, iv = null;
if (logMode) W.__sndlog = [];
function now() { return logMode ? performance.now() / 1000 : (ctx ? ctx.currentTime + 0.02 : 0); }
/* the ONE AudioContext, made lazily inside the first touch (sound-unlock.js calls this, then start) */
S.ac = function () { if (logMode) return null; if (!ctx) { var AC = W.AudioContext || W.webkitAudioContext; if (!AC) return null;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}   /* r13b (as Africell): the iPhone playback session is set BEFORE the context exists */
  try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (e2) { return null; } } } return ctx; };
S.start = function () {
  if (S.on) return; S.on = true;
  if (logMode) { W.__sndlog.push({ t: now(), cmd: 'begin', scene: S._scene || 'home' }); return; }
  var AC = W.AudioContext || W.webkitAudioContext; if (!AC) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  ctx = S.ac(); if (!ctx) return; if (ctx.resume) ctx.resume();
  try { var o = ctx.createBufferSource(); o.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); o.connect(ctx.destination); o.start(0); } catch (e) {}
  eng = Engine(ctx); var t = ctx.currentTime + 0.05; eng.begin(t); eng.scene(S._scene || 'home', t); if ((S._scene || 'home') === 'home') eng.hello(t + 0.05); eng.sched(t + 0.5, t);
  iv = setInterval(function () { if (ctx.state === 'suspended') return; eng.sched(ctx.currentTime + 0.6, ctx.currentTime); }, 150);
  document.addEventListener('visibilitychange', function () { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (!S.muted) ctx.resume(); });
};
CALLS.forEach(function (c) {
  S[c] = function (a) {
    if (c === 'scene') { if (S._scene === a) return; S._scene = a; }
    if (!S.on) return;
    if (logMode) { W.__sndlog.push({ t: now(), cmd: c, arg: a }); return; }
    if (eng && !S.muted) eng[c](c === 'scene' ? a : now(), c === 'scene' ? now() : a);
  };
});
S.scene = (function (f) { return function (a) { if (S._scene === a) return; S._scene = a; if (!S.on) return;
  if (logMode) { W.__sndlog.push({ t: now(), cmd: 'scene', arg: a }); return; } if (eng) eng.scene(a, now()); }; })();
S.mute = function (m) { S.muted = m; if (!eng) return; if (!m && ctx.state === 'suspended') ctx.resume(); eng.mute(m, ctx.currentTime); };
S.render = function (events, seconds, rate) {
  rate = rate || 48000; var oc = new OfflineAudioContext(2, M.ceil(seconds * rate), rate), e = Engine(oc), begun = false;
  events.forEach(function (ev) {
    if (ev.cmd === 'begin') { e.begin(ev.t); e.scene(ev.scene || 'home', ev.t); begun = ev.t; }
    else if (ev.cmd === 'scene') e.scene(ev.arg, ev.t);
    else if (e[ev.cmd]) e[ev.cmd](ev.t, ev.arg);
  });
  if (begun !== false) e.sched(seconds, begun);
  return oc.startRendering();
};
W.PzSound = S;
W.__renderSound = S.render;
})(window);
