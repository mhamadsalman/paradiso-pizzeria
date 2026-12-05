/* Paradiso, Kololi - the sound as DATA on the shared engine (Websites\tools\site-sound-mix.js). No new code: the old 232-line
   sound.js (PzSound) became this recipe. The page still calls PzSound.<name>() - the small facade at the end maps it.
   Tune it on the phone: open the site with ?mix=1, move the sliders, "Copy settings", paste the JSON into mix: {} below.
   Check: python Websites\tools\sound_mix.py clients\paradiso\site2-sound-test\index.html */
(function () {
  var BELL = SiteSound.BELL;
  var SPIT = {n: 'white', type: 'bandpass', f: [1800, 3400], to: [1400, 2400], q: .8, dur: [.012, .027], a: .001, pan: [-.6, .6]};
  var FIRE = {roar: 1, flame: 1, crackle: 1};
  var NEAR = {roar: 1.5, flame: 1.6, crackle: 1.6};   /* the oven heard from the menu and the booking: the page's fire level is low there */
  function ext(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) o[k] = b[k]; return o; }

  var SND = SiteSound({
    name: 'paradiso',
    gain: -22,
    phone: {hp: 160, presence: 3, on: 'touch'},
    bus: {amb: 0, music: 0, ui: 0, accent: 0},
    duck: {db: -6, hold: .4, release: .8},
    space: {time: .11, fb: .32, lp: 2200, wet: .35, send: {amb: .2, ui: .35, accent: .35}},
    unlock: false,                       /* the page calls SoundUnlock itself with its own start (sOn) */
    sceneAttr: 'data-scene',
    /* no hello: the smooth start (KTC r16) - the oven fades in over 1.8 s, no cue in the first 1.6 s */
    layers: {
      /* the oven: always there, loud at the fire, low elsewhere (the page sets level('fire') from the scroll) */
      roar:    {bus: 'amb', group: 'fire', bed: {n: 'brown', type: 'lowpass', f: 520, q: .6, v: .4, lfo: [[.23, .18], [.61, .09]]}},
      flame:   {bus: 'amb', group: 'fire', bed: {n: 'white', type: 'bandpass', f: 1300, q: .7, v: .07, lfo: [[.37, .03]]}},
      crackle: {bus: 'amb', group: 'fire', events: {every: [.1, .35], burst: {p: .2, every: [.03, .09]},
                voice: {n: 'white', type: 'bandpass', f: [1100, 3200], to: [900, 2200], q: .9, dur: [.012, .032], v: [.28, .58], a: .001, pan: [-.7, .7], alt: {p: .12, dur: .05, v: .62}}}},
      /* the night street */
      street:  {bus: 'amb', bed: [
                 {n: 'brown', type: 'bandpass', f: 300, q: 1.6, v: .5, lfo: [[2.2, .147], [.17, .168]]},
                 {n: 'white', type: 'bandpass', f: 620, q: 1.6, v: .33, lfo: [[3.1, .105], [.24, .12]]},
                 {n: 'brown', type: 'bandpass', f: 1250, q: 1.6, v: .18, lfo: [[4.3, .056], [.31, .064]]},
                 {n: 'white', type: 'bandpass', f: 2400, q: 1.6, v: .03, lfo: [[5.2, .009], [.38, .01]]}]},
      chink:   {bus: 'amb', events: {every: [1.4, 4.4], voice: {o: 'sine', f: [1700, 2800], a: .004, v: [.025, .055], d: .5,
                h: [[1, 1, 1], [1.47, .5, .625], [2.09, .333, .45], [2.76, .25, .36]], pan: [-.8, .8]}}},
      neonhum: {bus: 'amb', group: 'neon', level: 0, bed: {o: 'sawtooth', f: 120, filt: {type: 'lowpass', f: 700}, v: .012}}
    },
    scenes: {
      home:  {layers: {roar: 1.3, flame: 1.4, crackle: 1.4}, levels: [['fire', .45]], demo: [[2, 'intro'], [5, 'whoosh'], [7, 'pop'], [9, 'tick']]},
      fire:  {layers: FIRE, levels: [['fire', 1]], demo: [[2, 'turn']]},
      table: {layers: NEAR, levels: [['fire', .36]], demo: [[2, 'tick'], [3, 'fx-steam'], [5, 'fx-sizzle'], [8, 'fx-clink'], [10, 'sheet']]},
      night: {layers: ext(FIRE, {street: 1, chink: 1, neonhum: 1}), levels: [['fire', .1]], demo: [[2, 'neon'], [3.6, 'level', ['neon', 1]]]},
      end:   {layers: ext(NEAR, {street: .22, chink: .22, neonhum: .22}), levels: [['fire', .36], ['neon', 1]], demo: [[2, 'ding'], [6, 'sheet']], read: true}
    },
    sounds: {
      /* r13b: the first-touch hello in the band a phone plays - a soft air rise + a warm bell */
      hello:  {bus: 'accent', v: [{n: 'white', f: 420, to: 2600, q: 1.1, v: .16, a: .3, dur: .7},
                                  {o: 'sine', f: 1046.5, at: .1, a: .003, v: .2, d: 1.6, h: BELL}, {o: 'sine', f: 1568, at: .22, a: .003, v: .15, d: 1.8, h: BELL},
                                  {o: 'sine', f: 1318.5, at: .22, a: .003, v: .06, d: 1.4, h: BELL}]},
      whoosh: {bus: 'ui', ring: .6, v: {n: 'white', f: 2600, to: 380, q: 1.1, v: .32, a: .33, dur: .6}},
      sheet:  {bus: 'ui', ring: .3, v: {n: 'white', f: 350, to: 2600, q: 1.1, v: .32, a: .18, dur: .32}},
      land:   {bus: 'ui', v: [{o: 'sine', f: 120, to: 44, fd: .35, a: .006, v: .4, d: .5}, {n: 'white', type: 'lowpass', f: 500, to: 180, q: .7, v: .25, a: .004, dur: .12}]},
      pop:    {bus: 'ui', gap: .03, ring: .1, jit: false, v: [{o: 'sine', f: 700, to: 315, fd: .07, a: .003, v: .2, d: .09}, {n: 'white', f: 2800, q: .9, v: .05, a: .004, dur: .02}]},
      intro:  {bus: 'accent', ring: 1.2, v: [{n: 'white', f: 350, to: 2600, q: 1.1, v: .32, a: .58, dur: 1.05}, {use: 'pop', at: .55, x: 6, sp: .07, step: .1286}, {use: 'land', at: .9}]},
      turn:   {bus: 'accent', ring: .6, v: [{n: 'white', f: 2600, to: 380, q: 1.1, v: .32, a: .23, dur: .42},
                                            {o: 'sine', f: 1180, at: .33, a: .001, v: .1, d: .22, pan: .2}, {o: 'sine', f: 2650, at: .33, a: .001, v: .05, d: .15, pan: .2},
                                            {o: 'sine', f: 4120, at: .33, a: .001, v: .033, d: .11, pan: .2}]},
      neon:   {bus: 'accent', ring: 2, v: [{o: 'sawtooth', f: 120, filt: {type: 'bandpass', f: 1800, q: .8}, a: .003, v: .12, d: [.04, .08], at: 1.2},
                                           {o: 'sawtooth', f: 120, filt: {type: 'bandpass', f: 1800, q: .8}, a: .003, v: .12, d: [.04, .08], at: 1.34},
                                           {o: 'sawtooth', f: 120, filt: {type: 'bandpass', f: 1800, q: .8}, a: .003, v: .12, d: [.04, .08], at: 1.53},
                                           {o: 'sawtooth', f: 120, filt: {type: 'bandpass', f: 1800, q: .8}, a: .003, v: .06, d: .5, at: 1.62},
                                           {o: 'sine', f: 1760, at: 1.62, a: .002, v: .05, d: .3, pan: -.2}]},
      ding:   {bus: 'accent', ring: .8, v: [{o: 'sine', f: 1318.5, a: .004, v: .16, d: .7, h: [[1, 1, 1], [3, .125, .26]]}, {o: 'sine', f: 1975.5, at: .13, a: .004, v: .16, d: .7, h: [[1, 1, 1], [3, .125, .26]]}]},
      tick:   {bus: 'ui', v: {n: 'white', type: 'bandpass', f: 2600, to: 2400, q: 2, v: .12, a: .004, dur: .016}},
      /* one small sound per dish effect, as soft as the ticks */
      'fx-steam':  {bus: 'ui', ring: 1.3, v: {n: 'white', f: 2200, to: 3400, q: .6, v: .05, a: .45, dur: 1.3}},
      'fx-ember':  {bus: 'ui', ring: 1, v: [{n: 'white', type: 'lowpass', f: 700, to: 260, q: .7, v: .07, a: .15, dur: .9}, ext(SPIT, {v: [.07, .12], x: 7, at: .05, spread: .8})]},
      'fx-spray':  {bus: 'ui', ring: .8, v: [{n: 'white', f: 1800, to: 3600, q: .8, v: .045, a: .2, dur: .7}, {o: 'sine', f: [1700, 2300], to: 2600, fd: .03, a: .002, v: .025, d: .05, at: .1, x: 3, sp: .09}]},
      'fx-grind':  {bus: 'ui', ring: .5, v: {n: 'white', f: [2400, 3200], to: 2000, q: 1.4, v: .07, a: .003, dur: .035, x: 6, sp: .075}},
      'fx-bubble': {bus: 'ui', ring: .9, v: {o: 'sine', f: [200, 290], to: [380, 550], fd: .07, a: .006, v: .08, d: .09, pan: [-.4, .4], at: .05, x: 3, sp: [.27, .32]}},
      'fx-sizzle': {bus: 'ui', ring: 1.1, v: [{n: 'white', type: 'bandpass', f: 2600, to: 3600, q: .6, v: .045, a: .06, dur: 1.1}, ext(SPIT, {v: [.05, .1], x: 9, spread: 1})]},
      'fx-sear':   {bus: 'ui', ring: 1, v: [{n: 'white', f: 1800, to: 900, q: .6, v: .05, a: .08, dur: 1}, ext(SPIT, {v: [.05, .09], x: 6, spread: .9})]},
      'fx-zest':   {bus: 'ui', ring: .3, v: [{n: 'white', f: 3000, to: 3800, q: .9, v: .06, a: .01, dur: .16}, {n: 'white', f: 3200, to: 3900, q: .9, v: .04, a: .01, dur: .12, at: .14}]},
      'fx-simmer': {bus: 'ui', ring: 1.5, v: {o: 'sine', f: [130, 190], to: [250, 360], fd: .07, a: .006, v: .07, d: .09, at: .1, x: 4, sp: [.36, .44]}},
      'fx-fizz':   {bus: 'ui', ring: 1.3, v: [{n: 'white', f: 3000, to: 3800, q: .7, v: .03, a: .12, dur: 1.3}, {n: 'white', f: [2600, 3800], to: 2600, q: 2, v: .035, a: .004, dur: .01, x: 8, spread: 1.1, pan: [-.6, .6]}]},
      'fx-clink':  {bus: 'ui', ring: .5, v: [{o: 'sine', f: 2100, a: .004, v: .05, d: .35, h: BELL}, {o: 'sine', f: 3150, at: .015, a: .004, v: .025, d: .25, h: BELL},
                                             {o: 'sine', f: 2430, at: .16, a: .003, v: .035, d: .3, h: BELL}, {n: 'white', f: 3000, to: 2400, q: 1, v: .03, a: .05, dur: .25, at: .05}]},
      'fx-chime':  {bus: 'ui', ring: 1.1, v: [{o: 'sine', f: 1568, a: .003, v: .03, d: 1.1, h: BELL}, {o: 'sine', f: 2349, at: .12, a: .003, v: .02, d: 1, h: BELL}]},
      'fx-dust':   {bus: 'ui', ring: .6, v: {n: 'white', f: 2800, to: 3600, q: .6, v: .025, a: .2, dur: .6}},
      'fx-frost':  {bus: 'ui', ring: 1.1, v: [{n: 'white', f: 3200, to: 3800, q: 3, v: .035, a: .3, dur: 1.1}, {o: 'sine', f: 2637, at: .1, a: .003, v: .018, d: .9, h: BELL}]}
    },
    /* the header links and the booking buttons get the soft tick (rate-limited); the sheet / ding / chips already sound from the page */
    interactions: [{sel: '.top a, .top button', on: 'tap', sound: 'tick'}],
    /* THE PASTE - the mixer's "Copy settings" JSON goes here (levels in dB on top of the recipe) */
    mix: {}
  });

  /* the facade: the page's old PzSound calls, mapped onto the shared engine */
  var P = {ac: SND.ac, start: SND.start, wants: SND.wants, mute: SND.mute, engine: SND};
  Object.defineProperty(P, 'on', {get: function () { return SND.on; }});
  ['hello', 'intro', 'whoosh', 'turn', 'ding', 'tick', 'sheet', 'land'].forEach(function (n) { P[n] = function () { SND.play(n); }; });
  P.pop = function (i) { i = i || 0; SND.play('pop', {rate: (700 + i * 90) / 700, pan: i % 2 ? .3 : -.3}); };
  P.neon = function () { SND.play('neon'); setTimeout(function () { SND.level('neon', 1); }, 1500); };
  P.fire = function (v) { SND.level('fire', v); };
  P.scene = function (n) { SND.scene(n); };
  P.fx = function (k) { SND.play('fx-' + k); };
  window.PzSound = P;
})();
