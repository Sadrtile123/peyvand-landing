/* صفحهٔ عمومی پیوند — بدون وابستگی خارجی، همهٔ ماژول‌ها شرطی و سبک‌اند.
   رعایت prefers-reduced-motion و توقف رندر خارج از دید. */
(function () {
  'use strict';

  var d = document;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(sel, root) { return (root || d).querySelector(sel); }
  function on(el, ev, fn, opt) { el && el.addEventListener(ev, fn, opt || false); }

  /* ---------------- صفحهٔ ورود (splash) ---------------- */
  var splash = $('#pf-splash');
  function openSplash() {
    if (!splash) return;
    splash.classList.add('is-open');
    setTimeout(function () { splash.remove(); }, 500);
    startAutoplay();
  }
  if (splash) {
    on(splash, 'click', openSplash);
    on(d, 'keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSplash(); } });
  }

  /* ---------------- موسیقی (پخش‌کنندهٔ اسپاتیفای‌سبک) ----------------
     نوار پیشرفت قابل کلیک/کشیدن، زمان‌ها با ارقام فارسی، دکمهٔ درشت پخش. */
  var player = $('#pf-player'), audio = $('#pfp-audio'), toggle = $('#pfp-toggle'), range = $('#pfp-range');
  var fill = $('#pfp-fill'), bar = $('#pfp-bar'), curEl = $('#pfp-cur'), durEl = $('#pfp-dur');

  var FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  function faNum(s) { return String(s).replace(/[0-9]/g, function (d) { return FA_DIGITS[+d]; }); }
  function fmtTime(t) {
    if (!isFinite(t) || t < 0) t = 0;
    t = Math.floor(t);
    var m = Math.floor(t / 60), s = t % 60;
    return faNum(m + ':' + (s < 10 ? '0' + s : s));
  }

  /* وضعیت دکمه همیشه از خودِ رویدادهای audio می‌آید؛ اگر مرورگر
     پخش را متوقف کند (مثلاً تماس)، دکمه هم درست به‌روز می‌شود. */
  function setPlaying(on) {
    if (!player) return;
    player.classList.toggle('playing', on);
    if (toggle) toggle.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  function updateProgress() {
    if (!audio) return;
    var d = audio.duration;
    if (isFinite(d) && d > 0) {
      var pct = Math.min(audio.currentTime / d * 100, 100);
      if (fill) fill.style.width = pct.toFixed(2) + '%';
      if (bar) bar.setAttribute('aria-valuenow', String(Math.round(pct)));
    }
    if (curEl) curEl.textContent = fmtTime(audio.currentTime);
  }
  if (audio) {
    on(audio, 'play', function () { setPlaying(true); });
    on(audio, 'pause', function () { setPlaying(false); });
    on(audio, 'ended', function () { setPlaying(false); });
    on(audio, 'timeupdate', updateProgress);
    on(audio, 'loadedmetadata', function () { if (durEl) durEl.textContent = fmtTime(audio.duration); });
    on(audio, 'durationchange', function () { if (durEl) durEl.textContent = fmtTime(audio.duration); });
  }

  function startAutoplay() {
    if (player && audio && player.dataset.autoplayAfterSplash === '1') {
      audio.volume = (range ? range.value : 60) / 100;
      audio.play().catch(function () { setPlaying(false); });
    }
  }
  if (toggle && audio) {
    on(toggle, 'click', function () {
      if (audio.paused) {
        audio.volume = (range ? range.value : 60) / 100;
        audio.play().catch(function () { setPlaying(false); });
      } else {
        audio.pause();
      }
    });
    on(range, 'input', function () { audio.volume = range.value / 100; });
  }

  /* پرش روی نوار پیشرفت: کلیک و کشیدن (RTL خودکار با محاسبه از لبهٔ راست) */
  if (bar && audio) {
    var dragging = false;
    function seekRatio(clientX) {
      var r = bar.getBoundingClientRect();
      var ratio = (clientX - r.left) / r.width;   /* .pfp-seek جهتش LTR است */
      return Math.min(Math.max(ratio, 0), 1);
    }
    function applySeek(clientX) {
      if (!isFinite(audio.duration) || audio.duration <= 0) return;
      audio.currentTime = seekRatio(clientX) * audio.duration;
      updateProgress();
    }
    on(bar, 'pointerdown', function (e) {
      dragging = true;
      bar.setPointerCapture && bar.setPointerCapture(e.pointerId);
      applySeek(e.clientX);
    });
    on(bar, 'pointermove', function (e) { if (dragging) applySeek(e.clientX); });
    on(bar, 'pointerup', function () { dragging = false; });
    on(bar, 'pointercancel', function () { dragging = false; });
    on(bar, 'keydown', function (e) {
      if (!isFinite(audio.duration) || audio.duration <= 0) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); audio.currentTime = Math.min(audio.currentTime + 5, audio.duration); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); audio.currentTime = Math.max(audio.currentTime - 5, 0); }
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle && toggle.click(); }
    });
  }

  /* ---------------- تایپ‌رایتر بیو ---------------- */
  var bio = $('.pf-bio[data-typewriter="1"]');
  if (bio && !reduced) {
    var lines = (bio.dataset.lines || '').split('|').filter(Boolean);
    if (lines.length) {
      var original = bio.textContent;
      var all = lines.length ? lines : [original];
      var li = 0, ci = 0, deleting = false;
      function tick() {
        var line = all[li];
        if (!deleting) {
          ci++;
          if (ci >= line.length) { deleting = true; bio.innerHTML = esc(line); setTimeout(tick, 2200); return; }
        } else {
          ci--;
          if (ci <= 0) { deleting = false; li = (li + 1) % all.length; }
        }
        bio.innerHTML = esc(line.slice(0, ci)) + '<span class="pf-tw-caret">&nbsp;</span>';
        setTimeout(tick, deleting ? 26 : 55);
      }
      function esc(s) {
        return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      }
      tick();
    }
  }

  /* ---------------- افکت سه‌بعدی کارت ---------------- */
  var tiltCard = $('.pf-card');
  var tiltWrap = $('.pf-stack[data-tilt="1"]');
  if (tiltCard && tiltWrap && !reduced && matchMedia('(pointer: fine)').matches) {
    var raf = null, rx = 0, ry = 0, trx = 0, try_ = 0;
    on(tiltWrap, 'mousemove', function (e) {
      var r = tiltCard.getBoundingClientRect();
      try_ = ((e.clientX - r.left) / r.width - .5) * -10;
      trx = ((e.clientY - r.top) / r.height - .5) * 8;
      if (!raf) loop();
    });
    on(tiltWrap, 'mouseleave', function () { trx = 0; try_ = 0; if (!raf) loop(); });
    function loop() {
      rx += (trx - rx) * .12; ry += (try_ - ry) * .12;
      tiltCard.style.transform = 'perspective(700px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)';
      if (Math.abs(trx - rx) > .05 || Math.abs(try_ - ry) > .05) {
        raf = requestAnimationFrame(loop);
      } else { raf = null; }
    }
  }

  /* ---------------- موتور افکت‌های پس‌زمینه (بوم سبک) ---------------- */
  Array.prototype.forEach.call(d.querySelectorAll('.pf-fx'), initFx);

  function initFx(canvas) {
    if (reduced) return;
    var name = canvas.dataset.effect || 'none';
    if (name === 'none') return;
    if ((navigator.hardwareConcurrency || 4) <= 1) return;   // دستگاه ضعیف
    var speed = parseFloat(canvas.dataset.speed || '2');
    var color = canvas.dataset.color || '#F6F3EE';
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var W = 0, H = 0, running = false, visible = true, parts = [], t = 0;

    function resize() {
      var dpr = Math.min(devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function rand(a, b) { return a + Math.random() * (b - a); }

    function spawn(n) {
      parts = [];
      for (var i = 0; i < n; i++) parts.push(particle());
    }
    function particle() {
      switch (name) {
        case 'snow':  return { x: rand(0, W), y: rand(-H, 0), r: rand(1.2, 3.4), v: rand(.35, 1) * speed, w: rand(0, 6.28) };
        case 'rain':  return { x: rand(0, W), y: rand(-H, 0), r: rand(.6, 1.4), v: rand(5, 9) * speed, w: rand(0, 6.28) };
        case 'stars': return { x: rand(0, W), y: rand(0, H), r: rand(.6, 1.9), v: 0, w: rand(0, 6.28), tw: rand(.4, 1.4) };
        case 'particles': return { x: rand(0, W), y: rand(0, H), r: rand(1.5, 3), v: rand(.15, .5) * speed, w: rand(0, 6.28), a: rand(0, 6.28) };
        case 'shapes': return { x: rand(0, W), y: rand(0, H), r: rand(6, 16), v: rand(.2, .6) * speed, w: rand(0, 6.28), rot: rand(0, 6.28), sides: (Math.random() * 3 | 0) + 3 };
        default: return null;
      }
    }

    function draw() {
      if (!running) return;
      if (visible) {
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = 1;
        t += .016;
        for (var i = 0; i < parts.length; i++) {
          var p = parts[i];
          if (name === 'snow') {
            p.y += p.v; p.x += Math.sin(t + p.w) * .5;
            if (p.y > H) { p.y = -4; p.x = rand(0, W); }
            ctx.globalAlpha = .8;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill();
          } else if (name === 'rain') {
            p.y += p.v; p.x -= p.v * .18;
            if (p.y > H) { p.y = rand(-80, -10); p.x = rand(0, W); }
            ctx.globalAlpha = .42;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 1.4, p.y - 11); ctx.stroke();
          } else if (name === 'stars') {
            p.w += .02 * p.tw;
            ctx.globalAlpha = .25 + .75 * Math.abs(Math.sin(p.w));
            ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill();
          } else if (name === 'particles') {
            p.a += .008 * speed; p.x += Math.cos(p.a) * p.v * 2; p.y += Math.sin(p.a * .8) * p.v * 2;
            if (p.x < -8) p.x = W + 8; if (p.x > W + 8) p.x = -8;
            if (p.y < -8) p.y = H + 8; if (p.y > H + 8) p.y = -8;
            ctx.globalAlpha = .5;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill();
          } else if (name === 'shapes') {
            p.y -= p.v; p.rot += .004;
            if (p.y < -20) { p.y = H + 20; p.x = rand(0, W); }
            ctx.globalAlpha = .28;
            ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
            ctx.beginPath();
            for (var s = 0; s < p.sides; s++) {
              var ang = s / p.sides * 6.28;
              var fx2 = Math.cos(ang) * p.r, fy = Math.sin(ang) * p.r;
              s ? ctx.lineTo(fx2, fy) : ctx.moveTo(fx2, fy);
            }
            ctx.closePath(); ctx.stroke(); ctx.restore();
          }
        }
        ctx.globalAlpha = 1;
        if (name === 'grain') {
          // دانه‌های فیلم نویز — فریم‌های شفافِ کم‌هزینه
          ctx.clearRect(0, 0, W, H);
          for (var g = 0; g < 240; g++) {
            ctx.globalAlpha = rand(.02, .09);
            ctx.fillRect(rand(0, W), rand(0, H), rand(6, 42), 1.2);
          }
          ctx.globalAlpha = 1;
        }
      }
      requestAnimationFrame(draw);
    }

    function count() {
      var area = Math.max(W * H, 1);
      switch (name) {
        case 'snow': return Math.min(area / 9000, 130) | 0;
        case 'rain': return Math.min(area / 7000, 170) | 0;
        case 'stars': return Math.min(area / 6000, 200) | 0;
        case 'particles': return Math.min(area / 16000, 60) | 0;
        case 'shapes': return Math.min(area / 50000, 26) | 0;
        default: return 0;
      }
    }

    resize(); spawn(count());
    on(window, 'resize', function () { resize(); spawn(count()); });

    var io = new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
    }, { threshold: 0 });
    io.observe(canvas);

    var rIC = window.requestIdleCallback || function (f) { setTimeout(f, 600); };
    rIC(function () { running = true; requestAnimationFrame(draw); });
  }

  /* ---------------- مودال اشتراک‌گذاری ---------------- */
  var shareBtn = $('#pf-share-btn'), modal = $('#pf-share');
  function openModal() {
    if (!modal) return;
    modal.hidden = false;
    var c = $('.pf-modal-close', modal);
    c && c.focus();
  }
  function closeModal() { modal.hidden = true; shareBtn && shareBtn.focus(); }
  if (shareBtn && modal) {
    on(shareBtn, 'click', openModal);
    on($('[data-close]', modal), 'click', closeModal);
    on(modal, 'click', function (e) { if (e.target === modal) closeModal(); });
    on(d, 'keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) closeModal(); });

    var copy = $('#pf-copy');
    on(copy, 'click', function () {
      var url = $('.pf-share-url', modal).textContent.trim();
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () {
        copy.classList.add('copied');
        setTimeout(function () { copy.classList.remove('copied'); }, 1600);
      }).catch(function () {
        var ta = d.createElement('textarea');
        ta.value = url; d.body.appendChild(ta); ta.select();
        try { d.execCommand('copy'); } catch (e) { }
        ta.remove();
      });
    });
  }

  /* ---------------- نشانگر سفارشی ---------------- */
  var body = d.body;
  if (matchMedia('(pointer: fine)').matches && !reduced &&
      (body.classList.contains('pf-cur-dot') || body.classList.contains('pf-cur-ring') ||
       body.classList.contains('pf-cur-accent') || body.classList.contains('pf-cur-image'))) {
    var dot = d.createElement('div'); dot.className = 'pf-cursor'; dot.setAttribute('aria-hidden', 'true');
    var ring = d.createElement('div'); ring.className = 'pf-cursor-ring'; ring.setAttribute('aria-hidden', 'true');
    body.appendChild(dot); body.appendChild(ring);
    var mx = -100, my = -100, rxc = -100, ryc = -100;
    on(d, 'mousemove', function (e) {
      mx = e.clientX; my = e.clientY;
      dot.style.transform = 'translate(' + mx + 'px,' + my + 'px)';
    }, { passive: true });
    (function follow() {
      rxc += (mx - rxc) * .18; ryc += (my - ryc) * .18;
      ring.style.transform = 'translate(' + rxc + 'px,' + ryc + 'px)';
      requestAnimationFrame(follow);
    })();
    d.querySelectorAll('a, button').forEach && d.querySelectorAll('a, button').forEach(function (el) {
      on(el, 'mouseenter', function () { ring.classList.add('big'); });
      on(el, 'mouseleave', function () { ring.classList.remove('big'); });
    });
  }
})();
