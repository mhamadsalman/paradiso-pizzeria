/* site-sound-mix.js - ONE shared sound engine (recipes as data + the ?mix=1 mixer) for every website. Plain script, no build, no files, no convolver.
   Master copy: Websites\tools\site-sound-mix.js (copy it into the site as js/site-sound-mix.js). LIBRARY page: site-sound-mix.
   Law 13 (THE MEDICARE STANDARD + smart sound + phone speaker). Model: clients\paradiso\site2-sound-test\ (sound-recipe.js).

   WHY (his words): «where is the audio : it didnt play» (a page of bass on his iPhone speaker) · «This is what sell the website»
   (sound on the first swipe) · «We use smart audio design, not basic» · «re-read the new system ... smart audio design should be
   included and volume editing». Before this file every site hand-built its own Web Audio engine and its loudness by hand.

   WHAT A SITE WRITES = DATA, NOT CODE (a recipe; see the model's sound-recipe.js):
     var snd = SiteSound({
       name: 'paradiso',                 // key for the mixer's saved state
       gain: -8,                         // master dB (the old LIVE_GAIN); the mixer and sound_mix.py tune it
       phone: {hp: 160, presence: 3, on: 'touch'},   // phone-speaker shaping: high-pass Hz (0 = off) + presence lift dB at 2.8 kHz;
                                         // on: 'touch' = only on touch screens (default), 'always', 'never'
       bus: {amb: 0, music: -6, ui: -3, accent: 0},  // bus gains dB (ambience, music bed, interaction sounds, accents)
       duck: {db: -7, hold: 0.35, release: 0.7},     // ambience + music dip under every accent
       space: {time: 0.11, fb: 0.3, lp: 2200, wet: 0.35, send: {amb: .15, ui: .3, accent: .35, music: .4}},  // short echo, no convolver
       layers: {                          // the beds and the living events; each has bus, db, group, and bed / events / pulse
         roar:    {bus: 'amb', group: 'fire', bed: {n: 'brown', type: 'lowpass', f: 520, q: .6, v: .4, lfo: [[.23, .18]]}},
         crackle: {bus: 'amb', group: 'fire', events: {every: [.1, .35], burst: {p: .2, every: [.03, .09]}, voice: {...}}},
         heart:   {bus: 'accent', pulse: {every: [2, 3], voice: {use: 'beat'}}}    // eases 2 s -> 3 s after 12 s, quickens on fast scrolls
       },
       scenes: {                          // scene -> layer gains (0..1); crossfaded when its section is in the middle of the screen
         home: {layers: {roar: .3, crackle: .3}},
         fire: {layers: {roar: 1, crackle: 1}, demo: [[1, 'whoosh']]},   // demo = what sound_mix.py plays when it measures the scene
         end:  {layers: {street: .2}, read: true}                         // read: reading mode (beds dip after 3 s still)
       },
       sceneAttr: 'data-sound-scene',     // sections carry data-sound-scene="fire" (or set scenes.x.el = '#fire')
       sounds: {                          // one-shots = voices; bus 'ui' (rate-limited, varied) or 'accent' (ducks the beds)
         tick:  {bus: 'ui', v: {n: 'white', type: 'bandpass', f: 2600, to: 2400, q: 2, v: .12, a: .001, dur: .014}},
         hello: {bus: 'accent', v: [{n: 'white', f: 420, to: 2600, v: .16, a: .3, dur: .7}, {o: 'sine', f: 1046.5, v: .2, d: 1.6, at: .1, h: BELL}]}
       },
       hello: null,                       // optional one-shot once the sound begins (off by default: the smooth start)
       interactions: [{sel: '.btn', on: 'tap', sound: 'tick'}, {sel: '.card', on: 'hover', sound: 'tick'}, {sel: 'section', on: 'enter', sound: 'whoosh', gap: 1.6}],
       mix: {...}                         // THE PASTE: the JSON the mixer's "Copy settings" gives (bus/sound/layer dB, master, phone)
     });
     snd.play('tick') · snd.scene('fire') · snd.level('fire', .7) (a live 0..1 on a layer or a group, e.g. follows the scroll)
     snd.quiet(true) · snd.mute(true) · snd.ac() / snd.start() / snd.wants() (what first-swipe-unlock.js and sound-unlock.js call)

   A VOICE (any field written [min, max] is random in that range, picked per play):
     noise: {n: 'white'|'pink'|'brown', type: 'bandpass'|'highpass'|'lowpass', f, to (glide end), q, v (peak), a (attack s), dur}
     tone:  {o: 'sine'|'triangle'|'square'|'sawtooth', f, to, fd (glide s), v, a, d (decay s), h: [[ratio, gain, decay], ...] partials,
             filt: {type, f, q}}
     both:  at (offset s) · x (repeats) · sp (spacing s, or [min, max]) · spread (each repeat at a random time inside s)
            · step (rate +step per repeat) · pan (-1..1 or [min, max])
            · alt: {p: .12, ...fields} (a variant with probability p) · use: 'otherSound' (+ at, rate, v)

   THE SMOOTH START (built in, KTC r16 «the sound isn't working smoothly even when I first scroll»): noise made at idle, the graph
   built silently at touchstart (ac()), begin only once the clock RUNS, the master fades in over fadeIn (1.8 s), no cue in the
   first calm (1.6 s), one cue per cueGap (0.3 s: an accent waits up to 0.5 s, a ui cue drops), each cue ~60 ms ahead, layer
   levels at most 4 times a second. No hello by default (the bed's ramp is the welcome). No cricket / chirp / insect, ever
   (site_check SHRILL); cues live in 300 Hz-4 kHz.
   SMART BEHAVIOUR (built in): ducking under accents · scenes crossfade 1.2 s on the section in view · taps/hovers rate-limited
   (gap, max 2 ringing, a repeat inside 0.4 s at half level, +-1.5 semitone / +-1.5 dB variation, hovers and section whooshes
   skipped while a flick is flying) · music breathes (-9 dB 40 s after a swell, back on a new scene or 20 s later) · reading
   mode · idle 60 s -> beds fade near silent, back in 2 s on input · hidden tab -> fade out + suspend, fade back in on return ·
   prefers-reduced-motion -> no section whooshes, no breathing, beds -3 dB · quiet mode (?quiet=1, localStorage ss-quiet=1 or
   snd.quiet(true)) -> beds off, taps -8 dB.

   VOLUME EDITING: open the site with ?mix=1 -> a small MIX tab: sliders per bus, per sound and per layer, the live loudness
   (page + phone band, LUFS), a phone-speaker preview toggle, scene buttons, play buttons, "Copy settings". Tune on the real
   phone, paste the JSON into the recipe's mix: {...}. The panel also keeps its state in localStorage while ?mix=1 is on.
   THE CHECK: python tools\sound_mix.py <site\index.html> prints every scene's and every bus's loudness through a phone-speaker
   band, PASS/FAIL (law 13). smooth.py renders the same engine into the video (window.__sndlog + window.__renderSound).

   WIRING (a new site): <script>window.__fsEngine='SND'</script> + tools\first-swipe-unlock.js inline in <head>;
   js/sound-unlock.js, js/site-sound-mix.js, js/sound-recipe.js (window.SND = SiteSound({...})) at the end of <body>.
   SiteSound calls SoundUnlock itself (cover: null) unless the recipe says unlock: false (a page that calls it with its own start).
*/
(function (W) {
  'use strict';
  if (W.SiteSound) return;
  var M = Math, D = W.document, BUSES = ['amb', 'music', 'ui', 'accent'];
  var BELL = [[1, 1, 1], [2.76, 0.25, 0.4]];
  function db(x) { return M.pow(10, x / 20); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ease(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function rng(s) { var a = s >>> 0; return function () { a = a + 0x6D2B79F5 | 0; var t = M.imul(a ^ a >>> 15, 1 | a); t = t + M.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function isR(v) { return v && v.length === 2 && typeof v[0] === 'number' && typeof v[1] === 'number'; }
  function pick(v, r) { return isR(v) ? v[0] + (v[1] - v[0]) * r() : v; }
  function ext(a) { for (var i = 1; i < arguments.length; i++) { var b = arguments[i]; if (b) for (var k in b) if (Object.prototype.hasOwnProperty.call(b, k)) a[k] = b[k]; } return a; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ---- noise: made once per colour and rate, at idle after load, so the first touch only wires nodes ---- */
  var NZ = {};
  function noiseData(c, R) {
    var key = c + '@' + R; if (NZ[key]) return NZ[key];
    var n = M.round(R * 4), d = new Float32Array(n), rr = rng(c === 'brown' ? 5 : c === 'pink' ? 7 : 3), l = 0, i,
        b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (i = 0; i < n; i++) {
      var w = rr() * 2 - 1;
      if (c === 'brown') { l = (l + 0.02 * w) / 1.02; d[i] = l * 3.5; }
      else if (c === 'pink') { b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852; b3 = .8665 * b3 + w * .3104856;
        b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926; }
      else d[i] = w;
    }
    var f = M.round(R * 0.05); for (i = 0; i < f; i++) { var k = i / f; d[n - f + i] = d[n - f + i] * (1 - k) + d[i] * k; }
    return (NZ[key] = d);
  }
  function colours(cfg) {
    var s = {white: 1}, J = JSON.stringify(cfg.layers || {}) + JSON.stringify(cfg.sounds || {});
    if (/"n":"brown"/.test(J)) s.brown = 1; if (/"n":"pink"/.test(J)) s.pink = 1; return Object.keys(s);
  }

  function normSound(S) { return (S && S.v !== undefined && (S.bus || S.db !== undefined || S.gap !== undefined || Array.isArray(S.v) || typeof S.v === 'object')) ? S : {v: S}; }

  /* =========================== THE ENGINE: one graph on one (Offline)AudioContext =========================== */
  function Engine(ctx, cfg, mix, o) {
    var R = ctx.sampleRate, r = o.rnd || rng(11), E = {ctx: ctx}, bufs = {};
    function G(v) { var g = ctx.createGain(); g.gain.value = v == null ? 1 : v; return g; }
    function BQ(type, f, q, gain) { var b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; if (gain != null) b.gain.value = gain; return b; }
    function nbuf(c) {
      if (bufs[c]) return bufs[c];
      var d = noiseData(c, R), b = ctx.createBuffer(1, d.length, R);
      if (b.copyToChannel) b.copyToChannel(d, 0); else b.getChannelData(0).set(d);
      return (bufs[c] = b);
    }
    function pan(node, p) { if (!p || !ctx.createStereoPanner) return node; var s = ctx.createStereoPanner(); s.pan.value = clamp(p, -1, 1); node.connect(s); return s; }

    // ---- master: sum -> phone HP -> presence -> master gain -> gentle limiter -> fade -> preview band -> out
    var sum = G(1), shp = BQ('highpass', 10, 0.707), pres = BQ('peaking', 2800, 0.8, 0), mg = G(1), lim = ctx.createDynamicsCompressor(), fade = G(0),
        pv1 = BQ('highpass', 10, 0.707), pv2 = BQ('highpass', 10, 0.707), pv3 = BQ('lowpass', 20000, 0.707);
    lim.threshold.value = -12; lim.knee.value = 6; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.25;
    sum.connect(shp); shp.connect(pres); pres.connect(mg); mg.connect(lim); lim.connect(fade); fade.connect(pv1); pv1.connect(pv2); pv2.connect(pv3); pv3.connect(ctx.destination);
    E.out = fade;

    // ---- space: a short filtered feedback echo (phones glitch on a ConvolverNode)
    var sp = ext({time: 0.11, fb: 0.3, lp: 2200, wet: 0.35, send: {amb: 0.15, music: 0.4, ui: 0.3, accent: 0.35}}, cfg.space);
    var dl = ctx.createDelay(1), fb = G(sp.fb), dlp = BQ('lowpass', sp.lp, 0.7), wet = G(sp.wet);
    dl.delayTime.value = sp.time; dl.connect(dlp); dlp.connect(fb); fb.connect(dl); dlp.connect(wet); wet.connect(sum);

    // ---- buses: mix (the slider) -> duck -> state (breath, reading, idle, quiet) -> solo -> sum (+ echo send)
    var B = {};
    BUSES.forEach(function (b) {
      var x = {mix: G(1), duck: G(1), st: G(1), solo: G(o.solo && o.solo !== b ? 0 : 1), send: G((sp.send || {})[b] || 0)};
      x.mix.connect(x.duck); x.duck.connect(x.st); x.st.connect(x.solo); x.solo.connect(sum); x.solo.connect(x.send); x.send.connect(dl);
      B[b] = x;
    });
    E.bus = B;

    // ---- one voice
    function env(g, t, a, peak, d) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0, t + a, M.max(0.005, d) / 4); }
    function one(V, t, dest, rate, gain, p) {
      var v = pick(V.v == null ? 0.2 : V.v, r) * gain, a = pick(V.a == null ? 0.004 : V.a, r);
      if (v <= 0) return;
      if (V.n) {
        var dur = pick(V.dur == null ? 0.3 : V.dur, r), f0 = pick(V.f == null ? 1200 : V.f, r) * rate, f1 = V.to == null ? f0 : pick(V.to, r) * rate;
        var s = ctx.createBufferSource(); s.buffer = nbuf(V.n); s.loop = true;
        var bq = BQ(V.type || 'bandpass', clamp(f0, 20, R / 2.2), V.q == null ? 1 : V.q);
        if (f1 !== f0) bq.frequency.exponentialRampToValueAtTime(clamp(f1, 20, R / 2.2), t + dur);
        var g = G(0); env(g, t, a, v, M.max(0.01, dur - a));
        s.connect(bq); bq.connect(g); pan(g, p).connect(dest);
        s.start(t, r() * 3); s.stop(t + dur + 0.6);
      } else {
        var d = pick(V.d == null ? 0.3 : V.d, r), fo = pick(V.f == null ? 440 : V.f, r) * rate, fe = V.to == null ? fo : pick(V.to, r) * rate,
            fd = V.fd == null ? d : V.fd, H = V.h || [[1, 1, 1]];
        H.forEach(function (h) {
          var os = ctx.createOscillator(); os.type = V.o || 'sine';
          os.frequency.setValueAtTime(clamp(fo * h[0], 10, R / 2.2), t);
          if (fe !== fo) os.frequency.exponentialRampToValueAtTime(clamp(fe * h[0], 10, R / 2.2), t + M.max(0.005, fd));
          var gg = G(0), dd = d * (h[2] == null ? 1 : h[2]), node = os;
          if (V.filt) { var fq = BQ(V.filt.type || 'lowpass', V.filt.f, V.filt.q == null ? 0.8 : V.filt.q); os.connect(fq); node = fq; }
          env(gg, t, a, v * (h[1] == null ? 1 : h[1]), dd); node.connect(gg); pan(gg, p).connect(dest);
          os.start(t); os.stop(t + a + dd * 1.6 + 0.05);
        });
      }
    }
    function voice(V, t, dest, k) {
      if (!V) return;
      if (Array.isArray(V)) { V.forEach(function (x) { voice(x, t, dest, k); }); return; }
      k = k || {}; var rate = k.rate || 1, gain = k.gain == null ? 1 : k.gain;
      if (V.use) {
        var S = cfg.sounds && cfg.sounds[V.use]; if (!S) return;
        var n0 = V.x || 1, tt = t + (V.at || 0);
        for (var j = 0; j < n0; j++) {
          voice(normSound(S).v, tt, dest, {rate: rate * (V.rate || 1) * (1 + j * (V.step || 0)), gain: gain * (V.v == null ? 1 : V.v), pan: k.pan});
          tt += pick(V.sp || 0, r);
        }
        return;
      }
      var n = V.x || 1, t1 = t + pick(V.at || 0, r);
      for (var i = 0; i < n; i++) {
        var W2 = V; if (V.alt && r() < V.alt.p) W2 = ext({}, V, V.alt);
        var p = k.pan != null ? k.pan : pick(V.pan || 0, r);
        one(W2, V.spread ? t1 + r() * V.spread : t1, dest, rate * (1 + i * (V.step || 0)), gain, p);
        t1 += pick(V.sp || 0, r);
      }
    }
    E.voice = voice;

    // ---- layers: beds (looped noise / tones with slow LFOs), random events, a living pulse
    var LAY = {}, layerNames = Object.keys(cfg.layers || {});
    layerNames.forEach(function (name) {
      var L = cfg.layers[name], bus = B[L.bus || 'amb'] || B.amb;
      var x = {L: L, mix: G(db((L.db || 0) + ((mix.layer || {})[name] || 0))), sc: G(0), lv: G(L.level == null ? 1 : L.level),
               scv: 0, lvv: L.level == null ? 1 : L.level, next: -1, iv: L.pulse ? L.pulse.every[0] : 0};
      x.mix.connect(x.sc); x.sc.connect(x.lv); x.lv.connect(bus.mix);
      [].concat(L.bed || []).forEach(function (bd) {
        var src, out = G(pick(bd.v == null ? 0.2 : bd.v, r));
        if (bd.n) {
          src = ctx.createBufferSource(); src.buffer = nbuf(bd.n); src.loop = true;
          var bq = BQ(bd.type || 'lowpass', bd.f || 800, bd.q == null ? 0.7 : bd.q); src.connect(bq); bq.connect(out); src.start(0, r() * 3);
        } else {
          var lp = BQ((bd.filt && bd.filt.type) || 'lowpass', (bd.filt && bd.filt.f) || 2000, (bd.filt && bd.filt.q) || 0.7);
          [].concat(bd.notes || bd.f || 220).forEach(function (fr, i) {
            var os = ctx.createOscillator(); os.type = bd.o || 'sine'; os.frequency.value = fr; os.detune.value = ((i % 2) ? 1 : -1) * (bd.detune || 0);
            os.connect(lp); os.start(0);
          });
          lp.connect(out);
        }
        (bd.lfo || []).forEach(function (l) { var lo = ctx.createOscillator(); lo.frequency.value = l[0]; var lg = G(l[1]); lo.connect(lg); lg.connect(out.gain); lo.start(0); });
        pan(out, bd.pan || 0).connect(x.mix);
      });
      LAY[name] = x;
    });
    E.layers = LAY;

    // ---- the director's levers
    var ap = {};
    function setT(key, param, v, t, tau) { if (ap[key] !== undefined && M.abs(ap[key] - v) < 1e-4) return; ap[key] = v; param.setTargetAtTime(v, t, tau); }
    E.scene = function (name, t, instant) {
      var sc = cfg.scenes && cfg.scenes[name]; if (!sc) return;
      var xf = (sc.xfade || cfg.xfade || 1.2) / 3, Ls = sc.layers || {};
      layerNames.forEach(function (n) { var x = LAY[n], v = Ls[n] || 0; x.scv = v;
        if (instant) { x.sc.gain.cancelScheduledValues(t); x.sc.gain.setValueAtTime(v, t); } else x.sc.gain.setTargetAtTime(v, t, xf); });
    };
    E.level = function (g, v, t) {
      layerNames.forEach(function (n) { var x = LAY[n]; if (n === g || x.L.group === g) { x.lvv = v; x.lv.gain.setTargetAtTime(v, t, x.L.levelTau || 0.35); } });
    };
    E.duck = function (t, dbv, hold, rel) {
      var d = cfg.duck || {}; dbv = dbv == null ? (d.db == null ? -7 : d.db) : dbv; hold = hold == null ? (d.hold || 0.35) : hold; rel = rel || d.release || 0.7;
      ['amb', 'music'].forEach(function (b) { var g = B[b].duck.gain; g.cancelScheduledValues(t); g.setTargetAtTime(db(dbv), t, 0.02); g.setTargetAtTime(1, t + hold, rel / 3); });
    };
    E.state = function (t, st) {          // st: {breath, reading, idle, quiet, reduced} -> bus state gains
      var I = ext({amb: -10, music: -30, pulse: -14}, cfg.idle);
      var amb = (st.idle ? I.amb : 0) + (st.reading ? -4 : 0) + (st.reduced ? -3 : 0) + (st.quiet ? -60 : 0),
          mus = (st.breath ? -9 : 0) + (st.reading ? -6 : 0) + (st.idle ? I.music : 0) + (st.quiet ? -60 : 0),
          ui = st.quiet ? -8 : 0, acc = (st.quiet ? -8 : 0) + (st.idle ? I.pulse * 0.5 : 0);
      setT('amb', B.amb.st.gain, db(amb), t, st.quiet ? 0.15 : st.idle ? 2.6 : 0.6); setT('mus', B.music.st.gain, db(mus), t, st.quiet ? 0.15 : st.breath ? 4 : st.idle ? 2.6 : 0.8);
      setT('ui', B.ui.st.gain, db(ui), t, 0.3); setT('acc', B.accent.st.gain, db(acc), t, st.idle ? 2.6 : 0.6);
    };
    E.applyMix = function (m, t, touch) {
      t = t || ctx.currentTime;
      BUSES.forEach(function (b) { B[b].mix.gain.setTargetAtTime(db(((cfg.bus || {})[b] || 0) + ((m.bus || {})[b] || 0)), t, 0.03); });
      mg.gain.setTargetAtTime(db((cfg.gain || 0) + (m.master || 0)), t, 0.03);
      var ph = ext({}, cfg.phone || {}, m.phone || {}), on = ph.on === 'always' || (ph.on !== 'never' && (touch || o.phoneShape));
      if (o.phoneShape === false) on = false;
      shp.frequency.setTargetAtTime(on && ph.hp ? ph.hp : 10, t, 0.03);
      pres.gain.setTargetAtTime(on ? (ph.presence || 0) : 0, t, 0.03);
      layerNames.forEach(function (n) { LAY[n].mix.gain.setTargetAtTime(db((cfg.layers[n].db || 0) + ((m.layer || {})[n] || 0)), t, 0.03); });
      E.phoneOn = on;
    };
    E.preview = function (on, t) {        // what a phone speaker plays: the same band sound_mix.py and smooth.py measure through
      t = t || ctx.currentTime;
      pv1.frequency.setTargetAtTime(on ? 150 : 10, t, 0.02); pv2.frequency.setTargetAtTime(on ? 150 : 10, t, 0.02); pv3.frequency.setTargetAtTime(on ? 8000 : 20000, t, 0.02);
    };
    E.begin = function (t) { fade.gain.cancelScheduledValues(t); fade.gain.setValueAtTime(0, t); fade.gain.linearRampToValueAtTime(1, t + (cfg.fadeIn == null ? 1.8 : cfg.fadeIn)); };   /* the smooth start: the bed fades in over ~1.8 s */
    E.fadeTo = function (v, t, tau) { fade.gain.cancelScheduledValues(t); fade.gain.setTargetAtTime(v, t, tau); };
    E.play = function (name, t, k) {
      var S = cfg.sounds && cfg.sounds[name]; if (!S) return;
      S = normSound(S); var bus = B[S.bus || 'ui'] || B.ui;
      if ((S.bus || 'ui') === 'accent' && S.duck !== false) E.duck((k && k.at) || t, null, S.ring);
      t = (k && k.at) || t;
      voice(S.v, t, bus.mix, {rate: (k && k.rate) || 1, gain: db((S.db || 0) + ((mix.sound || {})[name] || 0)) * (k && k.gain != null ? k.gain : 1), pan: k && k.pan});
    };
    E.setMix = function (m) { mix = m; };
    // events and the pulse, scheduled ahead on the audio clock: a cursor that never repeats or skips
    E.sched = function (b, now, st) {
      layerNames.forEach(function (n) {
        var x = LAY[n], L = x.L, ev = L.events || L.pulse; if (!ev) return;
        if (x.next < now) x.next = now + (L.pulse ? 0.6 : pick(ev.every, r) * r());
        while (x.next < b) {
          var live = x.scv * x.lvv > 0.01;
          if (live) voice(ev.voice, x.next, x.mix, L.pulse ? {gain: db((r() * 2 - 1))} : null);
          if (L.pulse) {
            var e = ev.every, fast = clamp((((st && st.v) || 0) - 700) / 1500, 0, 1),
                base = e[0] + (e[1] - e[0]) * ease((((st && st.t) || 0) - 12) / 6);
            var tgt = st && st.idle ? e[1] : base + (e[0] - base) * fast; x.iv += (tgt - x.iv) * 0.35;
            x.next += x.iv * (1 + (r() * 2 - 1) * 0.03);
          } else if (ev.burst && r() < ev.burst.p) x.next += pick(ev.burst.every, r);
          else x.next += pick(ev.every, r);
        }
      });
    };
    E.applyMix(mix, 0, o.touch);
    return E;
  }

  /* =========================== the rate limiter (live and offline alike) =========================== */
  function Limiter(cfg, rnd) {
    var last = {}, ring = [], lastAny = -9, lastCue = -9, CG = cfg.cueGap == null ? 0.3 : cfg.cueGap;
    return function (name, t, kind) {
      var S = cfg.sounds && cfg.sounds[name]; if (!S) return null;
      S = normSound(S); var bus = S.bus || 'ui', gap = S.gap == null ? (bus === 'ui' ? 0.06 : 0.2) : S.gap, at = t + 0.06;
      if (last[name] != null && t - last[name] < gap) return null;
      /* FEW (KTC r16): one cue per 300 ms - a key cue waits up to 0.5 s for its slot, a small one drops; each ~60 ms ahead */
      if (at - lastCue < CG) { if (bus !== 'accent' || lastCue + CG - at > 0.5) return null; at = lastCue + CG; }
      lastCue = at;
      if (bus === 'ui') {
        ring = ring.filter(function (e) { return e > t; });
        if (ring.length >= (cfg.maxUi || 2)) return null;
        if (t - lastAny < 0.03) return null;
      }
      var rep = bus === 'ui' && last[name] != null && t - last[name] < 0.4;
      last[name] = t; if (bus === 'ui') { lastAny = t; ring.push(t + (S.ring || 0.35)); }
      if (bus !== 'ui' || S.jit === false) return {rate: 1, gain: 1, at: at};
      var st = S.rf == null ? 1.5 : S.rf;
      return {rate: M.pow(2, ((rnd() * 2 - 1) * st) / 12), gain: db((rnd() * 2 - 1) * 1.5) * (rep ? 0.5 : 1), at: at};
    };
  }

  /* =========================== offline render (smooth.py, sound_mix.py, the mixer's checks) =========================== */
  // events: [{t, cmd:'begin', scene}, {t, cmd:'scene', arg}, {t, cmd:'play', arg:name, o:{rate,gain,pan}}, {t, cmd:'level', arg:[group, v]}, {t, cmd:'input'}]
  function render(cfg, mix, events, seconds, opt) {
    opt = opt || {};
    var rate = opt.rate || 48000, OAC = W.OfflineAudioContext || W.webkitOfflineAudioContext;
    var oc = new OAC(2, M.ceil(seconds * rate), rate), rnd = rng(opt.seed || 7);
    var e = Engine(oc, cfg, mix, {rnd: rnd, solo: opt.solo, phoneShape: opt.phone !== false, touch: true}), lim = Limiter(cfg, rng(13));
    var ev = (events || []).slice().sort(function (a, b) { return a.t - b.t; }), i = 0, t0 = null, scene = null, lastScene = 0, lastIn = 0,
        breath = 0, breathAt = 0, reduced = !!opt.reduced, calm = cfg.calm == null ? 1.6 : cfg.calm;
    e.state(0, {});
    for (var t = 0; t < seconds; t += 0.1) {
      while (i < ev.length && ev[i].t <= t + 0.1) {
        var x = ev[i++], tt = M.max(0, x.t);
        if (x.cmd === 'begin') { t0 = tt; breathAt = tt; lastIn = tt; scene = x.scene || x.arg || firstScene(cfg); e.begin(tt); e.scene(scene, tt, true);
          if (cfg.hello && x.hello !== false && (!cfg.helloIn || cfg.helloIn.indexOf(scene) >= 0)) e.play(cfg.hello, tt + 0.05); }
        else if (x.cmd === 'scene') { if (x.arg !== scene) { scene = x.arg; lastScene = tt; e.scene(scene, tt); if (breath && tt - breathAt >= 8) { breath = 0; breathAt = tt; } } }
        else if (x.cmd === 'play') { lastIn = tt; if (t0 !== null && tt - t0 < calm) continue; var k = lim(x.arg, tt); if (k) e.play(x.arg, tt, ext(k, x.o || {})); }
        else if (x.cmd === 'level') e.level(x.arg[0], x.arg[1], tt);
        else if (x.cmd === 'input') lastIn = tt;
      }
      if (t0 === null) continue;
      if (cfg.breath !== false && !reduced) { if (!breath && t - breathAt >= 40) { breath = 1; breathAt = t; } else if (breath && t - breathAt >= 20) { breath = 0; breathAt = t; } }
      var sc = cfg.scenes && cfg.scenes[scene] || {}, idle = t - lastIn > ((cfg.idle && cfg.idle.after) || 60);
      var st = {t: t - t0, v: 0, breath: breath, idle: idle && !opt.noIdle, reading: !!sc.read && t - lastScene > 3, quiet: !!opt.quiet, reduced: reduced};
      e.state(t, st); e.sched(t + 0.1, t, st);
    }
    return oc.startRendering();
  }
  function firstScene(cfg) { return Object.keys(cfg.scenes || {home: 1})[0]; }
  function sceneEvents(cfg, name, secs) {        // one scene, sat in: its beds, its pulse, its demo accents
    var ev = [{t: 0, cmd: 'begin', scene: name, hello: false}], sc = (cfg.scenes || {})[name] || {};
    (sc.demo || []).forEach(function (d) { ev.push(d[1] === 'level' ? {t: d[0], cmd: 'level', arg: d[2]} : {t: d[0], cmd: 'play', arg: d[1], o: d[2]}); });
    (sc.levels || []).forEach(function (d) { ev.push({t: 0, cmd: 'level', arg: d}); });
    for (var t = 5; t < secs; t += 5) ev.push({t: t, cmd: 'input'});
    return ev;
  }
  function visitEvents(cfg, per) {               // every scene in order, the hello at the start, each scene's demo
    var ev = [{t: 0, cmd: 'begin', scene: firstScene(cfg)}], t = 0;
    Object.keys(cfg.scenes || {}).forEach(function (n, k) {
      var sc = cfg.scenes[n];
      if (k) ev.push({t: t, cmd: 'scene', arg: n});
      (sc.levels || []).forEach(function (d) { ev.push({t: t, cmd: 'level', arg: d}); });
      (sc.demo || []).forEach(function (d) { ev.push(d[1] === 'level' ? {t: t + d[0], cmd: 'level', arg: d[2]} : {t: t + d[0], cmd: 'play', arg: d[1], o: d[2]}); });
      for (var u = 3; u < per; u += 3) ev.push({t: t + u, cmd: 'input'});
      t += per;
    });
    return {events: ev, seconds: t};
  }
  function toWav(b) {
    var L = b.getChannelData(0), Rr = b.getChannelData(b.numberOfChannels > 1 ? 1 : 0), k = b.length, sr = b.sampleRate,
        ab = new ArrayBuffer(44 + k * 4), v = new DataView(ab), w = function (o, s) { for (var j = 0; j < s.length; j++) v.setUint8(o + j, s.charCodeAt(j)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + k * 4, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, k * 4, true);
    for (var i = 0; i < k; i++) { v.setInt16(44 + i * 4, clamp(L[i], -1, 1) * 32767, true); v.setInt16(46 + i * 4, clamp(Rr[i], -1, 1) * 32767, true); }
    return new Uint8Array(ab);
  }

  /* =========================== THE LIVE SITE =========================== */
  function SiteSound(cfg) {
    if (SiteSound.instance) return SiteSound.instance;
    cfg = cfg || {};
    var S = {cfg: cfg, on: false, muted: false}, logMode = !!W.__vt, ctx = null, eng = null, timer = 0, lim = Limiter(cfg, Math.random);
    var q = W.location ? W.location.search : '', mixMode = /[?&]mix=1/.test(q);
    var RM = W.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var TOUCH = W.matchMedia && matchMedia('(pointer:coarse)').matches;
    var FINE = W.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches;
    var store = 'ss-mix-' + (cfg.name || 'site'), quiet = /[?&]quiet=1/.test(q);
    try { if (localStorage.getItem('ss-quiet') === '1') quiet = true; } catch (e) { /* */ }
    var base = clone(ext({master: 0, phone: {}, bus: {}, sound: {}, layer: {}}, cfg.mix || {}));
    var mix = clone(base);
    if (mixMode) { try { var sv = JSON.parse(localStorage.getItem(store) || 'null'); if (sv) mix = ext(mix, sv); } catch (e) { /* */ } }
    var scene = null, t0 = 0, lastIn = 0, lastScroll = -9, lastScene = 0, v = 0, lastY = -1, lastTick = 0, breath = 0, breathAt = 0, preview = false;
    if (logMode) W.__sndlog = W.__sndlog || [];
    function now() { return logMode ? performance.now() / 1000 : (ctx ? ctx.currentTime + 0.02 : 0); }
    function log(cmd, arg, extra) { W.__sndlog.push(ext({t: now(), cmd: cmd, arg: arg}, extra)); }

    S.ac = function () {                  // the ONE AudioContext; built silently while the finger lands (first-swipe-unlock.js)
      if (logMode) return null;
      if (ctx) return ctx;
      var AC = W.AudioContext || W.webkitAudioContext; if (!AC) return null;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* */ }
      try { ctx = new AC({latencyHint: 'interactive'}); } catch (e) { try { ctx = new AC(); } catch (e2) { return null; } }
      eng = Engine(ctx, cfg, mix, {touch: TOUCH});
      S.ctx = ctx; S.engine = eng;
      if (mixMode) meterBuild();
      return ctx;
    };
    S.wants = function () { return !S.muted; };
    S.start = function () {
      if (S.on) { if (ctx && ctx.state !== 'running') try { ctx.resume(); } catch (e) { /* */ } return; }
      S.on = true;
      if (!scene) scene = detectScene() || firstScene(cfg);
      if (logMode) { log('begin', null, {scene: scene}); for (var g0 in (S._lv || {})) log('level', [g0, S._lv[g0]]); return; }
      if (!S.ac()) return;
      try { var o = ctx.createBufferSource(); o.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); o.connect(ctx.destination); o.start(0); } catch (e) { /* */ }
      try { if (ctx.state !== 'running') { var pr = ctx.resume(); if (pr && pr.then) pr.then(beginNow, function () { /* */ }); } } catch (e) { /* */ }
      try { ctx.addEventListener('statechange', beginNow); } catch (e) { /* */ }
      beginNow();
    };
    /* the smooth start (KTC r16): nothing is scheduled on a suspended clock - begin only once it runs */
    var begun = false;
    function beginNow() {
      if (begun || !ctx || ctx.state !== 'running' || !S.on) return; begun = true;
      var t = ctx.currentTime + 0.02; t0 = t; lastIn = t; breathAt = t;
      eng.begin(t); eng.scene(scene, t, true); eng.state(t, st(t));
      for (var g in (S._lv || {})) eng.level(g, S._lv[g], t);
      if (cfg.hello && !S.muted && (!cfg.helloIn || cfg.helloIn.indexOf(scene) >= 0)) eng.play(cfg.hello, t + 0.03);
      eng.sched(t + 0.5, t, st(t));
      timer = setInterval(tick, 150);
      if (D.documentElement) D.documentElement.classList.add('ss-on');
    };
    function st(t) {
      var sc = (cfg.scenes || {})[scene] || {};
      return {t: t - t0, v: v, breath: breath, idle: t - lastIn > ((cfg.idle && cfg.idle.after) || 60), reading: !!sc.read && t - lastScroll > 3 && t - lastScene > 3,
              quiet: quiet || S.muted, reduced: RM};
    }
    function tick() {
      if (!ctx || ctx.state !== 'running') return;
      var t = ctx.currentTime, dt = lastTick ? clamp(t - lastTick, 0.01, 0.5) : 0.15; lastTick = t;
      var y = W.scrollY || W.pageYOffset || 0;
      if (lastY >= 0) { var d = M.abs(y - lastY); v += (d / dt - v) * (1 - M.exp(-dt / 0.4)); if (d > 2) { lastScroll = t; lastIn = t; } }
      lastY = y;
      if (cfg.breath !== false && !RM && hasMusic()) { if (!breath && t - breathAt >= 40) { breath = 1; breathAt = t; } else if (breath && t - breathAt >= 20) { breath = 0; breathAt = t; } }
      var s = st(t); eng.state(t, s); eng.sched(t + 0.6, t, s);
    }
    function hasMusic() { var L = cfg.layers || {}; for (var k in L) if (L[k].bus === 'music') return true; return false; }
    S.velocity = function () { return v; };

    S.play = function (name, o) {
      if (!S.on || S.muted) return;
      if (logMode) { log('play', name, o ? {o: o} : null); return; }
      if (!eng || !begun || ctx.state !== 'running') return;
      var t = now(); if (t - t0 < (cfg.calm == null ? 1.6 : cfg.calm)) return;   /* no cue in the first ~1.6 s: the unlocking glide's cues drop */
      var k = lim(name, t); if (!k) return;
      lastIn = t; eng.play(name, t, ext(k, o || {}));
    };
    S.scene = function (name) {
      if (!name || name === scene || !(cfg.scenes || {})[name]) return;
      scene = name; if (!S.on) return;
      if (logMode) { log('scene', name); return; }
      if (!eng) return; var t = now(); lastScene = t;
      eng.scene(name, t); if (breath && t - breathAt >= 8) { breath = 0; breathAt = t; }
      if (panel) panel.sync();
    };
    S.currentScene = function () { return scene; };
    S.level = function (g, val) {
      S._lv = S._lv || {}; if (S._lv[g] != null && M.abs(S._lv[g] - val) < 0.02) return; S._lv[g] = val;
      if (!S.on) return;
      if (logMode) { log('level', [g, val]); return; }
      if (!eng || !begun) return;
      S._lt = S._lt || {}; var n = performance.now(), w = 250 - (n - (S._lt[g] || -1e9));
      if (w <= 0) { S._lt[g] = n; eng.level(g, val, now()); }
      else if (!S._lp) { S._lp = setTimeout(function () { S._lp = 0; for (var k in S._lv) { S._lt[k] = performance.now(); eng.level(k, S._lv[k], now()); } }, w); }
    };
    S.duck = function () { if (eng) eng.duck(now()); };
    S.quiet = function (on) { quiet = !!on; try { localStorage.setItem('ss-quiet', on ? '1' : '0'); } catch (e) { /* */ } if (eng) eng.state(now(), st(now())); };
    S.mute = function (m) { S.muted = !!m; if (!eng) return; eng.fadeTo(m ? 0 : 1, ctx.currentTime, 0.12); if (!m && ctx.state !== 'running') ctx.resume(); };
    S.getMix = function () { return clone(mix); };
    S.setMix = function (m) {
      mix = ext({master: 0, phone: {}, bus: {}, sound: {}, layer: {}}, clone(m || {}));
      if (eng) { eng.setMix(mix); eng.applyMix(mix, ctx.currentTime, TOUCH); }
      if (mixMode) try { localStorage.setItem(store, JSON.stringify(mix)); } catch (e) { /* */ }
    };
    S.resetMix = function () { try { localStorage.removeItem(store); } catch (e) { /* */ } S.setMix(base); };
    S.preview = function (on) { preview = !!on; if (eng) eng.preview(preview); };
    S.info = function () {
      return {name: cfg.name, scenes: Object.keys(cfg.scenes || {}), buses: BUSES, sounds: Object.keys(cfg.sounds || {}), layers: Object.keys(cfg.layers || {}),
              targets: ext({}, SiteSound.TARGETS, cfg.targets), mix: clone(mix), on: S.on, state: ctx ? ctx.state : 'none', scene: scene, phoneShaping: eng ? eng.phoneOn : null};
    };
    // renders for the checks: Promise<AudioBuffer>
    S.render = function (events, seconds, o) { return render(cfg, mix, events, seconds, o); };
    S.renderScene = function (name, secs, o) { secs = secs || 12; return render(cfg, mix, sceneEvents(cfg, name, secs), secs, o); };
    S.renderVisit = function (per, o) { var V = visitEvents(cfg, per || 10); return render(cfg, mix, V.events, V.seconds, o); };
    S.wav = toWav;

    /* ---- wiring: scenes on scroll, interactions, idle, hidden tab ---- */
    var scEls = [];
    function detectScene() {
      var mid = (W.innerHeight || 800) / 2, best = null;
      scEls.forEach(function (x) { var r = x.el.getBoundingClientRect(); if (r.top <= mid && r.bottom >= mid) best = x.name; });
      return best;
    }
    function wire() {
      var attr = cfg.sceneAttr || 'data-sound-scene';
      [].forEach.call(D.querySelectorAll('[' + attr + ']'), function (el) { scEls.push({el: el, name: el.getAttribute(attr)}); });
      Object.keys(cfg.scenes || {}).forEach(function (n) { var s = cfg.scenes[n].el; if (s) [].forEach.call(D.querySelectorAll(s), function (el) { scEls.push({el: el, name: n}); }); });
      if (!scene) scene = detectScene();
      if (W.IntersectionObserver && scEls.length && cfg.autoScenes !== false) {
        var io = new IntersectionObserver(function (es) {
          es.forEach(function (e) { if (!e.isIntersecting) return; for (var i = 0; i < scEls.length; i++) if (scEls[i].el === e.target) S.scene(scEls[i].name); });
        }, {rootMargin: '-48% 0px -48% 0px'});
        scEls.forEach(function (x) { io.observe(x.el); });
      }
      (cfg.interactions || []).forEach(function (it) {
        if (it.on === 'tap') D.addEventListener('click', function (e) { var el = e.target.closest && e.target.closest(it.sel); if (el && !inPanel(e)) S.play(it.sound); }, true);
        else if (it.on === 'hover') {
          if (!FINE) return;
          D.addEventListener('pointerover', function (e) {
            var el = e.target.closest && e.target.closest(it.sel); if (!el || el === it._last) return; it._last = el;
            if (v > 1200) return;                     // never while the page flies
            S.play(it.sound);
          }, true);
        } else if (it.on === 'enter' && W.IntersectionObserver && !RM) {
          var lastE = -9, io2 = new IntersectionObserver(function (es) {
            es.forEach(function (e) {
              if (!e.isIntersecting || !S.on) return;
              var t = performance.now() / 1000; if (t - lastE < (it.gap || 1.6) || v > (it.maxSpeed || 2500)) return;
              lastE = t; S.play(it.sound);
            });
          }, {rootMargin: '-30% 0px -30% 0px'});
          [].forEach.call(D.querySelectorAll(it.sel), function (el) { io2.observe(el); });
        }
      });
      if (mixMode) buildPanel();
    }
    function inPanel(e) { return e.target && e.target.closest && e.target.closest('[data-ss-mixer]'); }
    function input() { if (ctx) lastIn = ctx.currentTime; }
    ['pointerdown', 'touchstart', 'keydown', 'wheel'].forEach(function (n) { W.addEventListener(n, input, {passive: true, capture: true}); });
    var hideT = 0;
    D.addEventListener('visibilitychange', function () {
      if (!ctx || !eng) return;
      if (D.hidden) { eng.fadeTo(0, ctx.currentTime, 0.08); clearTimeout(hideT); hideT = setTimeout(function () { if (D.hidden && ctx.state === 'running') ctx.suspend(); }, 400); }
      else { clearTimeout(hideT); var go = function () { if (!S.muted) eng.fadeTo(1, ctx.currentTime, 0.4); };
        if (ctx.state !== 'running') { var p = ctx.resume(); if (p && p.then) p.then(go, function () { /* the next touch (sound-unlock.js) */ }); } else go(); }
    });
    if (!logMode && cfg.unlock !== false && W.SoundUnlock) W.SoundUnlock({context: S.ac, start: S.start, isOn: S.wants, cover: null});
    (W.requestIdleCallback || function (f) { setTimeout(f, 300); })(function () { colours(cfg).forEach(function (c) { noiseData(c, 48000); noiseData(c, 44100); }); }, {timeout: 2500});
    if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', wire); else wire();

    /* =========================== ?mix=1 - the mixer panel and the live meter =========================== */
    var panel = null, mt = null;
    function meterBuild() {                // K-weighted momentary loudness, the page and the phone band (approximate LUFS)
      function kw(src) {
        var a = ctx.createBiquadFilter(); a.type = 'highshelf'; a.frequency.value = 1681.97; a.gain.value = 4;
        var b = ctx.createBiquadFilter(); b.type = 'highpass'; b.frequency.value = 38.13; b.Q.value = 0.5;
        var an = ctx.createAnalyser(); an.fftSize = 2048; src.connect(a); a.connect(b); b.connect(an); return an;
      }
      var p1 = ctx.createBiquadFilter(), p2 = ctx.createBiquadFilter(), p3 = ctx.createBiquadFilter();
      p1.type = p2.type = 'highpass'; p1.frequency.value = p2.frequency.value = 150; p3.type = 'lowpass'; p3.frequency.value = 8000;
      eng.out.connect(p1); p1.connect(p2); p2.connect(p3);
      mt = {page: kw(eng.out), phone: kw(p3), buf: new Float32Array(2048), hp: [], hf: [], ip: 0, ipn: 0, iph: 0, iphn: 0};
    }
    function ms(an) { an.getFloatTimeDomainData(mt.buf); var s = 0; for (var i = 0; i < mt.buf.length; i++) s += mt.buf[i] * mt.buf[i]; return s / mt.buf.length * 2; }
    function lufs(x) { return x > 1e-12 ? -0.691 + 10 * M.log(x) / M.LN10 : -99; }
    function meterRead() {
      if (!mt || !ctx || ctx.state !== 'running') return null;
      var a = ms(mt.page), b = ms(mt.phone);
      mt.hp.push(a); mt.hf.push(b); if (mt.hp.length > 9) { mt.hp.shift(); mt.hf.shift(); }
      var A = 0, Bv = 0; for (var i = 0; i < mt.hp.length; i++) { A += mt.hp[i]; Bv += mt.hf[i]; } A /= mt.hp.length; Bv /= mt.hf.length;
      if (lufs(A) > -70) { mt.ip += A; mt.ipn++; } if (lufs(Bv) > -70) { mt.iph += Bv; mt.iphn++; }
      return {m: lufs(A), mp: lufs(Bv), i: mt.ipn ? lufs(mt.ip / mt.ipn) : -99, ip: mt.iphn ? lufs(mt.iph / mt.iphn) : -99};
    }
    function buildPanel() {
      var host = D.createElement('div'); host.setAttribute('data-ss-mixer', ''); host.setAttribute('data-fs-skip', '');
      host.style.cssText = 'position:fixed;z-index:2147483646;left:8px;bottom:8px;touch-action:manipulation';
      D.body.appendChild(host);
      var R = host.attachShadow ? host.attachShadow({mode: 'open'}) : host;
      var css = ':host{all:initial}*{box-sizing:border-box;font:12px/1.3 -apple-system,system-ui,Segoe UI,sans-serif;color:#eee}' +
        '.tab{display:inline-block;background:#111;border:1px solid #fff3;border-radius:16px;padding:6px 12px;font-weight:600;letter-spacing:.08em;cursor:pointer}' +
        '.p{display:none;width:min(360px,calc(100vw - 16px));max-height:72vh;overflow:auto;background:#0d0d0f;border:1px solid #fff2;border-radius:12px;padding:10px;margin-bottom:6px;-webkit-overflow-scrolling:touch}' +
        '.open .p{display:block}h4{margin:10px 0 4px;font-size:11px;letter-spacing:.1em;color:#9cf;text-transform:uppercase}' +
        '.r{display:grid;grid-template-columns:78px 1fr 44px 28px;gap:6px;align-items:center;margin:3px 0}.r span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
        'input[type=range]{width:100%;accent-color:#7cf;height:26px}b.v{text-align:right;font-weight:500;font-variant-numeric:tabular-nums}' +
        'button{background:#223;border:1px solid #fff3;border-radius:8px;padding:6px 8px;cursor:pointer;color:#eee}button.on{background:#2a6;border-color:#4c8}' +
        '.m{display:grid;grid-template-columns:52px 1fr 48px;gap:6px;align-items:center;margin:3px 0}.bar{height:8px;background:#222;border-radius:4px;overflow:hidden}' +
        '.bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#3a8,#cc4 70%,#e54)}.row{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}' +
        'textarea{width:100%;height:70px;background:#000;color:#9f9;border:1px solid #fff2;border-radius:6px;font:11px monospace}.note{color:#999;font-size:11px}';
      var el = function (t, c, h) { var e = D.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
      var st = el('style'); st.textContent = css; R.appendChild(st);
      var wrap = el('div', ''), p = el('div', 'p'), tab = el('div', 'tab', 'MIX'); wrap.appendChild(p); wrap.appendChild(tab); R.appendChild(wrap);
      tab.onclick = function () { wrap.classList.toggle('open'); };
      var meters = el('div'); p.appendChild(meters);
      function meterRow(label) { var r = el('div', 'm'); r.appendChild(el('span', '', label)); var b = el('div', 'bar'), i = el('i'); b.appendChild(i); r.appendChild(b); var n = el('b', 'v', '-'); r.appendChild(n); meters.appendChild(r); return {i: i, n: n}; }
      var mP = meterRow('page M'), mF = meterRow('phone M'), sum = el('div', 'note', 'tap the page once to start the sound'); meters.appendChild(sum);
      var btns = el('div', 'row'); p.appendChild(btns);
      var bPrev = el('button', '', 'phone speaker'), bQuiet = el('button', quiet ? 'on' : '', 'quiet'), bCopy = el('button', '', 'Copy settings'), bReset = el('button', '', 'reset');
      [bPrev, bQuiet, bCopy, bReset].forEach(function (b) { btns.appendChild(b); });
      bPrev.onclick = function () { S.preview(!preview); bPrev.classList.toggle('on', preview); };
      bQuiet.onclick = function () { S.quiet(!quiet); bQuiet.classList.toggle('on', quiet); };
      var ta = el('textarea'); ta.setAttribute('spellcheck', 'false');
      bCopy.onclick = function () {
        var J = JSON.stringify(ext({site: cfg.name}, S.getMix())); ta.value = J; ta.focus(); ta.select();
        var done = function () { bCopy.textContent = 'Copied'; setTimeout(function () { bCopy.textContent = 'Copy settings'; }, 1400); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(J).then(done, function () { try { D.execCommand('copy'); done(); } catch (e) { /* */ } });
        else { try { D.execCommand('copy'); done(); } catch (e) { /* */ } }
      };
      bReset.onclick = function () { S.resetMix(); fill(); };
      var scRow = el('div', 'row'); p.appendChild(el('h4', '', 'scenes')); p.appendChild(scRow);
      var scBtns = {};
      (S.info().scenes).forEach(function (n) { var b = el('button', '', n); b.onclick = function () { S.scene(n); }; scBtns[n] = b; scRow.appendChild(b); });
      var body = el('div'); p.appendChild(body);
      p.appendChild(el('h4', '', 'settings JSON (paste one in + apply)')); p.appendChild(ta);
      var bApply = el('button', '', 'apply pasted'); p.appendChild(bApply);
      bApply.onclick = function () { try { var m = JSON.parse(ta.value); delete m.site; S.setMix(m); fill(); bApply.textContent = 'applied'; } catch (e) { bApply.textContent = 'bad JSON'; } setTimeout(function () { bApply.textContent = 'apply pasted'; }, 1400); };
      p.appendChild(el('div', 'note', 'Paste the copied JSON into the recipe as mix: {...}. Levels are dB on top of the recipe.'));
      function slider(group, key, label, lo, hi, step, playFn) {
        var r = el('div', 'r'); r.appendChild(el('span', '', label));
        var s = el('input'); s.type = 'range'; s.min = lo; s.max = hi; s.step = step || 0.5; r.appendChild(s);
        var n = el('b', 'v'); r.appendChild(n);
        var pb = el('button', '', playFn ? '&#9654;' : ''); if (!playFn) pb.style.visibility = 'hidden'; r.appendChild(pb);
        function get() { var m = S.getMix(); return group ? ((m[group] || {})[key] || 0) : (m[key] || 0); }
        function show() { var x = get(); s.value = x; n.textContent = (group === 'phone' && key === 'hp') ? (x ? x + 'Hz' : 'off') : (x > 0 ? '+' : '') + x; }
        s.oninput = function () { var m = S.getMix(), x = parseFloat(s.value); if (group) { m[group] = m[group] || {}; m[group][key] = x; } else m[key] = x; S.setMix(m); show(); };
        if (playFn) pb.onclick = playFn;
        show(); body.appendChild(r); return show;
      }
      var shows = [];
      function fill() {
        body.innerHTML = ''; shows = [];
        body.appendChild(el('h4', '', 'master + phone shaping'));
        shows.push(slider(null, 'master', 'master dB', -24, 12, 0.5));
        var ph = ext({}, cfg.phone || {}, S.getMix().phone || {});
        if (S.getMix().phone.hp == null) { var mm = S.getMix(); mm.phone.hp = ph.hp || 0; mm.phone.presence = ph.presence || 0; S.setMix(mm); }
        shows.push(slider('phone', 'hp', 'phone HP', 0, 300, 10));
        shows.push(slider('phone', 'presence', 'presence dB', 0, 8, 0.5));
        body.appendChild(el('h4', '', 'buses (dB)'));
        BUSES.forEach(function (b) { shows.push(slider('bus', b, b, -30, 12, 0.5)); });
        body.appendChild(el('h4', '', 'sounds (dB)'));
        S.info().sounds.forEach(function (n) { shows.push(slider('sound', n, n, -30, 12, 0.5, function () { S.play(n); })); });
        body.appendChild(el('h4', '', 'layers (dB)'));
        S.info().layers.forEach(function (n) { shows.push(slider('layer', n, n, -30, 12, 0.5)); });
      }
      fill();
      panel = {sync: function () { Object.keys(scBtns).forEach(function (n) { scBtns[n].classList.toggle('on', n === scene); }); }};
      (function loop() {
        var r = meterRead();
        if (r) {
          var w = function (x) { return clamp((x + 60) / 50, 0, 1) * 100 + '%'; };
          mP.i.style.width = w(r.m); mP.n.textContent = r.m > -98 ? r.m.toFixed(1) : '-';
          mF.i.style.width = w(r.mp); mF.n.textContent = r.mp > -98 ? r.mp.toFixed(1) : '-';
          sum.textContent = 'since open: page ' + (r.i > -98 ? r.i.toFixed(1) : '-') + ' · phone ' + (r.ip > -98 ? r.ip.toFixed(1) : '-') +
            ' LUFS (aim -38..-41, phone <= 6 under) · scene ' + scene + (eng && eng.phoneOn ? ' · phone shaping on' : '');
          panel.sync();
        }
        setTimeout(loop, 100);
      })();
    }

    W.__renderSound = function (events, seconds) { return render(cfg, mix, events, seconds, {phone: true}); };
    SiteSound.instance = S;
    return S;
  }
  SiteSound.TARGETS = {amb: [-50, -38], music: [-56, -42], ui: [-52, -34], accent: [-48, -32]};   // phone-band LUFS per bus, soloed over the visit
  SiteSound.BELL = BELL;
  SiteSound.render = render;
  SiteSound.wav = toWav;
  W.SiteSound = SiteSound;
})(window);
