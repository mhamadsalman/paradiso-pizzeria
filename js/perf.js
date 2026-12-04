/* ?perf=1 - a tiny meter so a real phone can report what it really does. Never loaded without the parameter.
   Line 1: build · frames per second now · the worst frame of the last 2 seconds.
   Line 2: the last scroll through the hero (the first screen): frames per second, worst frame, share of slow frames.
   Line 3: the device (pixel ratio, the 3D canvas, switches). Screenshot it after scrolling the hero away. */
(function (W) {
  'use strict';
  var d = document, b = d.querySelector('meta[name="build"]'), build = b ? b.content : '?';
  var box = d.createElement('div');
  box.setAttribute('aria-hidden', 'true');
  box.style.cssText = 'position:fixed;left:6px;bottom:calc(6px + env(safe-area-inset-bottom,0px));z-index:2147483647;pointer-events:none;padding:5px 7px;border-radius:7px;' +
    'background:rgba(0,0,0,.78);color:#fff;font:600 10px/1.35 ui-monospace,Menlo,Consolas,monospace;white-space:pre;letter-spacing:0;transform:translateZ(0)';
  (d.body || d.documentElement).appendChild(box);
  var hero = d.querySelector('.hx'), heroH = hero ? hero.offsetHeight : W.innerHeight;
  var T = [], last = 0, scT = -1e9, y = W.scrollY || 0, run = null, lastRun = '', shown = '', tick = 0;
  var gapMax = 0, gapRun = 0;
  W.addEventListener('scroll', function () { var t = performance.now(), g = t - scT; if (g > 400) gapRun = 0; else if (g > gapRun) gapRun = Math.round(g); if (gapRun) gapMax = gapRun; y = W.scrollY || 0; scT = t; }, { passive: true });
  function frame(now) {
    if (last) {
      var dt = now - last; T.push([now, dt]);
      while (T.length && now - T[0][0] > 2000) T.shift();
      var scrolling = now - scT < 160;
      if (scrolling && y < heroH) {                       // a pass through the hero
        if (!run) run = { n: 0, sum: 0, worst: 0, slow: 0 };
        run.n++; run.sum += dt; if (dt > run.worst) run.worst = dt; if (dt > 25) run.slow++;
      } else if (run && !scrolling) {
        if (run.n > 8) lastRun = Math.round(1000 * run.n / run.sum) + ' fps  worst ' + Math.round(run.worst) + ' ms  slow ' + Math.round(100 * run.slow / run.n) + '%';
        run = null;
      }
      if (++tick % 10 === 0) {
        var n = 0, worst = 0, t1 = now - 1000;
        for (var i = 0; i < T.length; i++) { if (T[i][0] > t1) n++; if (T[i][1] > worst) worst = T[i][1]; }
        var s = W.__hxStat ? W.__hxStat() : null, r = d.documentElement.classList;
        var txt = 'build ' + build + '  ' + n + ' fps  worst ' + Math.round(worst) + ' ms' + (n > 24 && n < 36 ? '  (30 = Low Power Mode?)' : '') +
          '\nhero scroll: ' + (lastRun || 'scroll the first screen away') +
          '\ndpr ' + (W.devicePixelRatio || 1) + '  ' + (s ? 'gl ' + s.gl + ' aa' + s.aa + ' sda' + s.sda : (r.contains('hx-static') ? '3d off (still picture)' : '3d ...')) + '  ' + W.innerWidth + 'x' + W.innerHeight +
          (W.AfScroll ? '\nscroll reports every ' + (gapMax || '-') + ' ms at most (last glide)' : '');
        if (txt !== shown) { shown = txt; box.textContent = txt; }
      }
    }
    last = now; W.requestAnimationFrame(frame);
  }
  W.requestAnimationFrame(frame);
})(window);
