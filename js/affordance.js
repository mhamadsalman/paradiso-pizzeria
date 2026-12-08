/* affordance.js - THE SITE TELLS YOU WHAT TO DO (Afford). One shared tool for every site of this business.
   No dependencies, no build step, ES5. Master: Websites\tools\affordance.js - a site's build copies it into its assets
   and loads it (defer) BEFORE the section scripts. LIBRARY page: affordance-the-site-tells-you-what-to-do. Law 45.

   WHY (his words, 2026-12-06, after showing the sites to real people on his iPhone): «People don't know that they need to
   scroll down for the website to continue. A lot of people are old. Even ... a guy who is 21 years old, he didn't know. He
   thought the website is finished ... for the other screenshots, people think they cannot move that ... they think this is a
   photo ... on the Google Map, people also won't know if they click it».

   THE THREE MOVES
   1. Afford.peek({after: 2500, vh: .14 | px: 110, repeat: 5000, duration: 700, until: 'firstScroll' | 'always' | fn -> bool,
                   when: fn -> bool, onPeek: fn(phase 'out'|'back'|'cancel')})
        THE SCROLL NUDGE. The visitor sits idle -> the page itself glides down a little (native scroll, window.scrollTo in rAF),
        shows the top edge of what comes next and glides back; again every `repeat` ms. The first real scroll ends it for good
        ('always': it comes back whenever the visitor sits idle ~4 s at the very top; a function: it ends on the first real
        scroll for which the function says true, e.g. "the visitor is past the intro"). Any touch / wheel / key cancels it at once
        and it never puts the page back under a finger. `when` (default: the page is where it was at load, +-4 px of the top)
        lets a site say where a peek makes sense (QCell: also on the landed intro). Under prefers-reduced-motion: never.
   2. Afford.demo(el, {play: fn(p 0..1..0) | steps: [fn, fn, ...], duration: 1600, stepGap: 750,
                       hint: 'drag' | 'turn' | 'tap', from: [fx, fy], to: [fx, fy], arc: {cx, cy, r, a0, a1}, path: fn(t) -> {x, y},
                       label: 'Turn the ring', labelAt: [fx, fy], loops: 2, once: true, id: 'ring', host: el, touch: el,
                       when: fn -> bool (wait for it, e.g. "my own entrance is over"), onEnd: fn (finished or stopped)})
        THE SELF-DEMO. The first time the control is >= 60% in sight and the visitor has been still 400 ms, it moves by itself
        (`play` gets 0 -> 1 -> 0 eased; or each of `steps` is called in turn, the last one puts it back), then THE HAND HINT:
        a ghost fingertip (a light dot + a ring, CSS: restyle with the --afd-* variables) presses, travels the control's real
        path (a line from -> to, or an arc; fractions of the host box, degrees clockwise from 3 o'clock) and lifts, `loops`
        times, with a short plain label. The visitor touching the control (`touch`, default el) ends it for good.
   3. Afford.tap(els, {label: 'Tap for directions', gap: 150, ghost: true, id: 'shops', watch: el})
        THE TAP HINT. On arrival a soft ring runs across the tappable items one after another (once), with a ghost press on
        the first one, so they read as buttons. The first tap on any of them ends it.

   ALL THREE: remembered per tab (sessionStorage, for Afford.remember ms = 5 min, so a second person shown the site later
   on the same phone still gets them) - `?afford=1` forces them on every load (tests, a pitch), `?afford=0` turns them off.
   Afford.log = the counts (peek, peekBack, peekCancel, demo, hint, hintStop, tap, tapStop, reduced). Afford.reduced, Afford.force.
   Afford.sinceInput() = ms since the visitor last touched / wheeled / keyed / scrolled; Afford.hold(ms) = "the next scrolls
   are the site's own" (call it before a script scroll). Afford.onInput(fn) = called on every real input.
   THE LOOK: .afd-dot (the fingertip), .afd-trail, .afd-label, .afd-pulse; variables on :root or the host:
   --afd-color (white), --afd-glow (rgba(255,255,255,.55)), --afd-size (38px), --afd-ink (label colour), --afd-font.
   CHECK: site_check.py AFFORD (a scroll-driven first screen with no Afford.peek, a draggable control with no Afford.demo). */
(function (w, d) {
  'use strict';
  if (w.Afford) return;
  var qs = w.location.search || '';
  var FORCE = /[?&]afford=1\b/.test(qs), OFF = /[?&]afford=0\b/.test(qs);
  var RM = !!(w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var now = function () { return (w.performance && performance.now) ? performance.now() : Date.now(); };
  var raf = w.requestAnimationFrame ? function (f) { return w.requestAnimationFrame(f); } : function (f) { return setTimeout(function () { f(now()); }, 16); };
  var log = { peek: 0, peekBack: 0, peekCancel: 0, demo: 0, hint: 0, hintStop: 0, tap: 0, tapStop: 0, reduced: 0 };
  var A = { log: log, reduced: RM, force: FORCE, off: OFF, remember: 5 * 60 * 1000, version: 1 };

  /* ---------- memory (per tab, with an age) ---------- */
  function seen(id) {
    if (FORCE) return false;
    try { var t = +w.sessionStorage.getItem('afford.' + id); return !!t && (Date.now() - t) < A.remember; } catch (e) { return false; }
  }
  function mark(id) { try { w.sessionStorage.setItem('afford.' + id, String(Date.now())); } catch (e) {} }

  /* ---------- the visitor's hand: last input, last scroll, is a finger down ---------- */
  var lastInput = now(), lastScroll = 0, down = false, driving = false, holdUntil = 0, inputCbs = [], scrolled = false;
  function input(e) {
    lastInput = now();
    for (var i = 0; i < inputCbs.length; i++) { try { inputCbs[i](e); } catch (x) {} }
  }
  var opt = { passive: true, capture: true };
  ['touchstart', 'touchmove', 'wheel', 'keydown', 'mousedown', 'pointerdown'].forEach(function (n) {
    w.addEventListener(n, function (e) {
      if (n === 'keydown' && (e.metaKey || e.ctrlKey || e.altKey)) return;
      if (n === 'touchstart' || n === 'pointerdown' || n === 'mousedown') down = true;
      input(e);
    }, opt);
  });
  ['touchend', 'touchcancel', 'pointerup', 'pointercancel', 'mouseup'].forEach(function (n) {
    w.addEventListener(n, function () { down = false; lastInput = now(); }, opt);
  });
  w.addEventListener('scroll', function () {
    var t = now();
    if (driving || t < holdUntil) return;            // the site's own scroll (a peek, an auto-open)
    lastScroll = t; lastInput = t; scrolled = true;
    for (var i = 0; i < scrollCbs.length; i++) { try { scrollCbs[i](); } catch (x) {} }
  }, { passive: true });
  var scrollCbs = [];
  A.sinceInput = function () { return now() - lastInput; };
  A.sinceScroll = function () { return now() - lastScroll; };
  A.hold = function (ms) { holdUntil = Math.max(holdUntil, now() + (ms || 300)); };
  A.onInput = function (fn) { inputCbs.push(fn); };
  A.onScroll = function (fn) { scrollCbs.push(fn); };
  A.scrolled = function () { return scrolled; };

  function sy() { return w.pageYOffset || d.documentElement.scrollTop || 0; }
  function vh() { return w.innerHeight || d.documentElement.clientHeight || 700; }
  function maxY() { return Math.max(0, Math.max(d.documentElement.scrollHeight, d.body ? d.body.scrollHeight : 0) - vh()); }
  function go(y) { try { w.scrollTo({ top: y, left: 0, behavior: 'instant' }); } catch (e) { w.scrollTo(0, y); } }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }      // slow in, slow out
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

  /* ---------- the look (one small sheet, restyled by variables) ---------- */
  var styled = false;
  function style() {
    if (styled) return; styled = true;
    var s = d.createElement('style'); s.id = 'afd-style';
    s.textContent =
      '.afd-layer{position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;z-index:40;overflow:visible;contain:layout style}' +
      '.afd-dot,.afd-trail{position:absolute;left:0;top:0;width:var(--afd-size,38px);height:var(--afd-size,38px);margin:calc(var(--afd-size,38px)/-2) 0 0 calc(var(--afd-size,38px)/-2);border-radius:50%;pointer-events:none;opacity:0;will-change:transform,opacity}' +
      '.afd-dot{border:1.5px solid var(--afd-color,#fff);box-shadow:0 0 18px var(--afd-glow,rgba(255,255,255,.55)),inset 0 0 10px var(--afd-glow,rgba(255,255,255,.55));background:radial-gradient(circle,var(--afd-color,#fff) 0 18%,var(--afd-glow,rgba(255,255,255,.55)) 19% 34%,transparent 62%)}' +
      '.afd-dot::after{content:"";position:absolute;left:-1.5px;top:-1.5px;right:-1.5px;bottom:-1.5px;border-radius:50%;border:1.5px solid var(--afd-color,#fff);opacity:0}' +
      '.afd-dot.afd-press::after{animation:afd-rip .7s cubic-bezier(.2,.7,.2,1) both}' +
      '.afd-trail{background:radial-gradient(circle,var(--afd-color,#fff) 0 12%,var(--afd-glow,rgba(255,255,255,.55)) 13% 26%,transparent 50%)}' +
      '.afd-label{position:absolute;left:0;top:0;transform:translate(-50%,0);white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .45s ease;font:600 12px/1 var(--afd-font,inherit);letter-spacing:.14em;text-transform:uppercase;color:var(--afd-ink,var(--afd-color,#fff));text-shadow:0 1px 10px rgba(0,0,0,.35)}' +
      '.afd-label.afd-on{opacity:.92}' +
      '.afd-pulse{position:absolute;left:0;top:0;right:0;bottom:0;border-radius:inherit;pointer-events:none;opacity:0;box-shadow:0 0 0 1.5px var(--afd-color,#fff),0 0 22px var(--afd-glow,rgba(255,255,255,.55));animation:afd-pulse 1.1s cubic-bezier(.2,.7,.2,1) both}' +
      '@keyframes afd-rip{0%{transform:scale(1);opacity:.9}100%{transform:scale(2.1);opacity:0}}' +
      '@keyframes afd-pulse{0%{opacity:0;transform:scale(.985)}28%{opacity:.95;transform:scale(1)}100%{opacity:0;transform:scale(1.012)}}' +
      '@media (prefers-reduced-motion:reduce){.afd-layer,.afd-pulse{display:none!important}}';
    (d.head || d.documentElement).appendChild(s);
  }
  function layer(host) {
    style();
    try { if (w.getComputedStyle(host).position === 'static') host.style.position = 'relative'; } catch (e) {}
    var l = d.createElement('div'); l.className = 'afd-layer'; l.setAttribute('aria-hidden', 'true');
    host.appendChild(l); return l;
  }
  function gone(n) { if (n && n.parentNode) n.parentNode.removeChild(n); }

  /* ---------- arrival: >= `share` of the thing in sight and the visitor still for `still` ms ---------- */
  function arrive(el, share, still, cb, when) {
    var done = false, timer = 0;
    function vis() {
      var r = el.getBoundingClientRect(), H = vh();
      if (r.height <= 0 || r.width <= 0) return 0;
      var v = Math.min(r.bottom, H) - Math.max(r.top, 0);
      return v / Math.min(r.height, H);
    }
    function check() {
      timer = 0;
      if (done) return;
      if (vis() >= share) {
        var wait = still - Math.min(A.sinceScroll(), now() - lastTouchMove);
        if (wait > 0 || down) { timer = setTimeout(check, Math.max(60, wait)); return; }
        if (when) { var ok = false; try { ok = !!when(); } catch (e) {} if (!ok) { timer = setTimeout(check, 300); return; } }
        done = true; stop(); cb();
      }
    }
    function poke() { if (!timer && !done) timer = setTimeout(check, 120); }
    var io = null;
    if ('IntersectionObserver' in w) {
      io = new IntersectionObserver(function (es) { for (var i = 0; i < es.length; i++) if (es[i].isIntersecting) poke(); }, { threshold: [0, .2, .4, .6, .8, 1] });
      io.observe(el);
    }
    w.addEventListener('scroll', poke, { passive: true });
    function stop() { done = true; if (io) io.disconnect(); w.removeEventListener('scroll', poke); if (timer) clearTimeout(timer); }
    poke();
    return { stop: stop, vis: vis };
  }
  var lastTouchMove = 0;
  w.addEventListener('touchmove', function () { lastTouchMove = now(); }, opt);

  /* =====================================================================================================
     1. PEEK - the scroll nudge
     ===================================================================================================== */
  var peekState = null;
  A.peek = function (o) {
    o = o || {};
    if (OFF) return { stop: function () {} };
    if (RM) { log.reduced++; return { stop: function () {} }; }
    if (peekState) return peekState.api;
    var id = o.id || 'peek', until = o.until || 'firstScroll';
    var after = o.after == null ? 2500 : o.after, repeat = o.repeat == null ? 5000 : o.repeat, dur = o.duration || 700, hold = o.hold == null ? 320 : o.hold;
    var topIdle = o.topIdle || 4000;
    var over = false, running = false, count = 0, base0 = sy(), timer = 0;
    var when = o.when || function () { return Math.abs(sy() - base0) <= 4 || sy() <= 4; };
    if (seen(id) && until !== 'always') over = true;
    function dist() { return Math.round(o.px ? o.px : vh() * (o.vh || .14)); }
    function arm(ms) { if (timer) clearTimeout(timer); if (!over || until === 'always') timer = setTimeout(tick, ms); }
    function tick() {
      timer = 0;
      if (running) return;
      var need = count === 0 ? after : repeat;
      if (over && until === 'always') need = topIdle;
      var idle = A.sinceInput();
      if (d.hidden) return arm(1000);
      if (idle < need) return arm(need - idle + 30);
      if (down || !when() || maxY() - sy() < 40) return arm(700);
      run();
    }
    function run() {
      var from = sy(), by = Math.min(dist(), maxY() - from), t0 = now(), phase = 'out', cancelled = false;
      if (by < 20) return arm(repeat);
      running = true; driving = true; count++; log.peek++;
      if (o.onPeek) try { o.onPeek('out'); } catch (e) {}
      function cancel() { cancelled = true; }
      inputCbs.push(cancel);
      function end(how) {
        var i = inputCbs.indexOf(cancel); if (i >= 0) inputCbs.splice(i, 1);
        running = false;
        setTimeout(function () { driving = false; }, 80);      // the last scroll event of our own glide
        holdUntil = now() + 160;
        if (how === 'cancel') { log.peekCancel++; } else { log.peekBack++; }
        if (o.onPeek) try { o.onPeek(how); } catch (e) {}
        lastInput = now();                                     // the next one waits a full `repeat`
        arm(repeat);
      }
      function frame() {
        if (cancelled) return end('cancel');                   // the finger wins: stop where it is, never pull back
        var t = now() - t0;
        if (phase === 'out') {
          var k = Math.min(1, t / dur); go(from + by * ease(k));
          if (k >= 1) { phase = 'hold'; t0 = now(); }
        } else if (phase === 'hold') {
          if (t >= hold) { phase = 'back'; t0 = now(); }
        } else {
          var k2 = Math.min(1, t / (dur * .9)); go(from + by * (1 - ease(k2)));
          if (k2 >= 1) return end('back');
        }
        raf(frame);
      }
      raf(frame);
    }
    // the first real scroll: done (and remembered)
    A.onScroll(function () {
      if (over) { if (until === 'always') arm(topIdle); return; }
      if (typeof until === 'function') { var u = false; try { u = !!until(); } catch (e) {} if (!u) return; }
      over = true; mark(id);
      if (until === 'always') arm(topIdle); else if (timer) { clearTimeout(timer); timer = 0; }
    });
    A.onInput(function () { if (!over && !running) arm(count === 0 ? after : repeat); });
    arm(after);
    peekState = { api: { stop: function () { over = true; until = 'x'; if (timer) clearTimeout(timer); }, count: function () { return count; }, running: function () { return running; }, rebase: function () { base0 = sy(); } } };
    return peekState.api;
  };

  /* =====================================================================================================
     the ghost fingertip: press, travel a path, lift - `loops` times
     ===================================================================================================== */
  function pathOf(o, host) {
    if (typeof o.path === 'function') return function (t) { return o.path(t, host); };
    if (o.hint === 'turn' || o.arc) {
      var a = o.arc || {};
      return function (t) {
        var r = host.getBoundingClientRect(), m = Math.min(r.width, r.height);
        var cx = (a.cx == null ? .5 : a.cx) * r.width, cy = (a.cy == null ? .5 : a.cy) * r.height;
        var R = a.r == null ? m * .4 : (a.r <= 1.5 ? a.r * m : a.r);
        var a0 = (a.a0 == null ? 215 : a.a0), a1 = (a.a1 == null ? 325 : a.a1), ang = (a0 + (a1 - a0) * t) * Math.PI / 180;
        return { x: cx + R * Math.cos(ang), y: cy + R * Math.sin(ang) };
      };
    }
    var f = o.from || (o.hint === 'tap' ? [.5, .5] : [.3, .5]), g = o.to || (o.hint === 'tap' ? f : [.7, .5]);
    return function (t) {
      var r = host.getBoundingClientRect();
      return { x: (f[0] + (g[0] - f[0]) * t) * r.width, y: (f[1] + (g[1] - f[1]) * t) * r.height };
    };
  }
  function ghost(host, o, done) {
    var L = layer(host), dot = d.createElement('i'), trail = [], i, alive = true, loops = o.loops || 2, n = 0, lbl = null;
    var tap = o.hint === 'tap', P = pathOf(o, host);
    for (i = 0; i < (tap ? 0 : 4); i++) { var tr = d.createElement('i'); tr.className = 'afd-trail'; L.appendChild(tr); trail.push(tr); }
    dot.className = 'afd-dot'; L.appendChild(dot);
    if (o.label) {
      lbl = d.createElement('span'); lbl.className = 'afd-label'; lbl.textContent = o.label; L.appendChild(lbl);
      var r = host.getBoundingClientRect(), lx, ly;
      if (o.labelAt) { lx = o.labelAt[0] * r.width; ly = o.labelAt[1] * r.height; }
      else { var mx = -1e9, sx = 0; for (i = 0; i <= 10; i++) { var p = P(i / 10); mx = Math.max(mx, p.y); sx += p.x; } lx = sx / 11; ly = mx + 30; }
      lbl.style.left = lx + 'px'; lbl.style.top = ly + 'px';
      raf(function () { if (lbl) lbl.className = 'afd-label afd-on'; });
    }
    var T_PRESS = 380, T_MOVE = tap ? 260 : (o.travel || 1150), T_LIFT = 420, T_GAP = 380, t0 = now(), hist = [];
    function put(el, p, s, op) { el.style.transform = 'translate3d(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px,0) scale(' + s.toFixed(3) + ')'; el.style.opacity = op.toFixed(3); }
    function loop() {
      if (!alive) return;
      var t = now() - t0, p, s = 1, op = 1, k;
      if (t < T_PRESS) { k = easeOut(t / T_PRESS); p = P(0); s = 1.7 - .7 * k; op = k; if (dot.className.indexOf('afd-press') < 0 && k > .55) dot.className = 'afd-dot afd-press'; }
      else if (t < T_PRESS + T_MOVE) { k = ease((t - T_PRESS) / T_MOVE); p = P(tap ? 0 : k); s = tap ? 1 - .14 * Math.sin(Math.PI * k) : .94; }
      else if (t < T_PRESS + T_MOVE + T_LIFT) { k = easeOut((t - T_PRESS - T_MOVE) / T_LIFT); p = P(tap ? 0 : 1); s = .94 + .7 * k; op = 1 - k; }
      else if (t < T_PRESS + T_MOVE + T_LIFT + T_GAP) { p = P(tap ? 0 : 1); op = 0; s = 1.6; }
      else {
        n++; if (n >= loops) return stop(true);
        t0 = now(); hist.length = 0; dot.className = 'afd-dot'; return raf(loop);
      }
      put(dot, p, s, op);
      hist.push({ t: t, x: p.x, y: p.y, op: op });
      if (hist.length > 40) hist.shift();
      for (var j = 0; j < trail.length; j++) {
        var lag = (j + 1) * 55, h = null;
        for (var q = hist.length - 1; q >= 0; q--) if (hist[q].t <= t - lag) { h = hist[q]; break; }
        if (h && t > T_PRESS && t < T_PRESS + T_MOVE + T_LIFT) put(trail[j], h, .8 - j * .13, h.op * (.5 - j * .1)); else trail[j].style.opacity = '0';
      }
      raf(loop);
    }
    function stop(natural) {
      if (!alive) return; alive = false;
      if (lbl) lbl.className = 'afd-label';
      dot.style.transition = 'opacity .3s ease'; dot.style.opacity = '0';
      for (var j = 0; j < trail.length; j++) trail[j].style.opacity = '0';
      setTimeout(function () { gone(L); }, natural ? 500 : 320);
      if (done) done(!!natural);
    }
    raf(loop);
    return { stop: stop };
  }
  A.ghost = function (host, o) { if (OFF || RM) return { stop: function () {} }; return ghost(host, o || {}, null); };

  /* =====================================================================================================
     2. DEMO - the control moves by itself, then the hand hint
     ===================================================================================================== */
  var nDemo = 0;
  A.demo = function (el, o) {
    o = o || {};
    var none = { stop: function () {} };
    if (!el || OFF) return none;
    if (RM) { log.reduced++; return none; }
    var id = 'demo.' + (o.id || el.id || ('n' + (nDemo++)));
    if (o.once !== false && seen(id)) return none;
    var host = o.host || el, touchEl = o.touch || el, stopped = false, g = null, arr = null, timers = [];
    var share = o.share == null ? .6 : o.share, still = o.still == null ? 400 : o.still;
    function later(f, ms) { var t = setTimeout(f, ms); timers.push(t); return t; }
    function finish() {
      if (stopped) return;
      stopped = true; mark(id);
      if (o.onEnd) try { o.onEnd(); } catch (x) {}
      for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]);
      touchEl.removeEventListener('pointerdown', touched, true); touchEl.removeEventListener('touchstart', touched, true); touchEl.removeEventListener('mousedown', touched, true);
    }
    function touched(e) {
      if (e && e.isTrusted === false && !o.untrusted) return;
      if (stopped) return;
      var had = !!g || playing;
      if (g) g.stop(false);
      if (playing && o.onStop) try { o.onStop(); } catch (x) {}
      playing = false;
      if (arr) arr.stop();
      if (had) log.hintStop++;
      finish();
    }
    var playing = false;
    touchEl.addEventListener('pointerdown', touched, true); touchEl.addEventListener('touchstart', touched, { capture: true, passive: true }); touchEl.addEventListener('mousedown', touched, true);
    function hint() {
      if (stopped) return;
      if (!o.hint) return finish();
      log.hint++;
      g = ghost(host, o, function () { g = null; if (!stopped) finish(); });
    }
    function start() {
      if (stopped) return;
      log.demo++; playing = true;
      if (o.onStart) try { o.onStart(); } catch (x) {}
      if (o.steps && o.steps.length) {
        var i = 0, gap = o.stepGap || 750;
        (function next() {
          if (stopped) return;
          if (i >= o.steps.length) { playing = false; return later(hint, o.hintDelay == null ? 250 : o.hintDelay); }
          try { o.steps[i++](); } catch (x) {}
          later(next, gap);
        })();
      } else if (typeof o.play === 'function') {
        var t0 = now(), dur = o.duration || 1600;
        (function fr() {
          if (stopped) return;
          var k = Math.min(1, (now() - t0) / dur), p = k < .5 ? ease(k * 2) : ease((1 - k) * 2);
          try { o.play(p, k); } catch (x) {}
          if (k < 1) return raf(fr);
          playing = false; later(hint, o.hintDelay == null ? 250 : o.hintDelay);
        })();
      } else { playing = false; hint(); }
    }
    arr = arrive(o.watch || el, share, still, start, o.when);
    return { stop: touched, start: start };
  };

  /* =====================================================================================================
     3. TAP - a wave of soft rings over the tappable items, a ghost press on the first
     ===================================================================================================== */
  var nTap = 0;
  A.tap = function (els, o) {
    o = o || {};
    var none = { stop: function () {} };
    if (!els || OFF) return none;
    if (els.nodeType) els = [els];
    els = Array.prototype.slice.call(els);
    if (!els.length) return none;
    if (RM) { log.reduced++; return none; }
    var id = 'tap.' + (o.id || els[0].id || ('n' + (nTap++)));
    if (o.once !== false && seen(id)) return none;
    var stopped = false, made = [], g = null, timers = [], arr = null;
    function clicked(e) {
      if (stopped) return;
      if (e && e.isTrusted === false && !o.untrusted) return;
      var had = made.length > 0 || !!g;
      stopped = true; mark(id);
      for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]);
      for (i = 0; i < made.length; i++) gone(made[i]);
      if (g) g.stop(false);
      if (arr) arr.stop();
      if (had) log.tapStop++;
      unbind();
    }
    function unbind() { els.forEach(function (el) { el.removeEventListener('click', clicked, true); el.removeEventListener('touchstart', clicked, true); }); }
    els.forEach(function (el) { el.addEventListener('click', clicked, true); el.addEventListener('touchstart', clicked, { capture: true, passive: true }); });
    function wave() {
      if (stopped) return;
      log.tap++; style();
      var gap = o.gap || 150, max = o.max || 12, list = els.slice(0, max);
      list.forEach(function (el, i) {
        timers.push(setTimeout(function () {
          if (stopped) return;
          try { if (w.getComputedStyle(el).position === 'static') el.style.position = 'relative'; } catch (e) {}
          var p = d.createElement('i'); p.className = 'afd-pulse'; p.setAttribute('aria-hidden', 'true'); el.appendChild(p); made.push(p);
          timers.push(setTimeout(function () { gone(p); }, 1200));
        }, i * gap));
      });
      if (o.ghost !== false) {
        timers.push(setTimeout(function () {
          if (stopped) return;
          g = ghost(list[0], { hint: 'tap', from: o.at || [.82, .5], loops: o.loops || 2, label: o.label, labelAt: o.labelAt }, function () { g = null; });
        }, list.length * gap + 250));
      }
      timers.push(setTimeout(function () { if (!stopped) { mark(id); } }, list.length * gap + 3200));
    }
    arr = arrive(o.watch || els[0], o.share == null ? .6 : o.share, o.still == null ? 400 : o.still, wave, o.when);
    return { stop: clicked, start: wave };
  };

  w.Afford = A;
})(window, document);
