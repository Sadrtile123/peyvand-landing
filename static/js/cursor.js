/* ==================================================================
   نشانگر سفارشی سایت اصلی «پیوند»: نقطه + حلقهٔ دنبال‌کننده.
   - فقط روی pointer:fine و بدون کاهش حرکت.
   - روی داشبورد و داخل فیلدهای متنی غیرفعال است.
   - فقط transform (بدون layout)، در requestAnimationFrame.
   - روی عناصر تعاملی حلقه بزرگ می‌شود؛ روی کارت NFC برچسب «بچرخان».
   ================================================================== */
(function () {
  'use strict';
  var body = document.body;
  if (!matchMedia('(pointer: fine)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (body.classList.contains('has-dash') || body.classList.contains('pf')) return;

  var dot = document.createElement('div');
  dot.className = 'cursor-dot';
  dot.setAttribute('aria-hidden', 'true');
  var ring = document.createElement('div');
  ring.className = 'cursor-ring';
  ring.setAttribute('aria-hidden', 'true');
  var label = document.createElement('span');
  label.className = 'cursor-label';
  ring.appendChild(label);

  body.appendChild(dot);
  body.appendChild(ring);
  body.classList.add('has-cursor');

  var mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, down = false;

  document.addEventListener('mousemove', function (e) {
    mx = e.clientX; my = e.clientY;
    dot.style.transform = 'translate(' + mx + 'px,' + my + 'px)';
  }, { passive: true });

  /* فشره‌شدن با کلیک داخل همان transform اعمال می‌شود؛ ویژگی مستقل scale
     خطای جابه‌جایی می‌سازد چون translate را هم ضرب می‌کند و حلقه می‌پرد. */
  (function follow() {
    rx += (mx - rx) * .16;
    ry += (my - ry) * .16;
    ring.style.transform = 'translate(' + rx + 'px,' + ry + 'px)' + (down ? ' scale(.82)' : '');
    requestAnimationFrame(follow);
  })();

  /* بزرگ‌شدن روی عناصر تعاملی + برچسب داده‌ای
     نکته: هنگام خروج از عنصر، برچسب و حالت‌ها باید پاک شوند؛
     وگرنه دایرهٔ «بچرخان» روی صفحه جا می‌ماند. */
  document.addEventListener('mouseover', function (e) {
    var t = e.target.closest ? e.target.closest('a, button, [data-cursor-label], input, textarea, select, summary, [role="button"]') : null;
    if (!t) {
      ring.classList.remove('big', 'typing', 'labeled');
      label.textContent = '';
      return;
    }
    var typing = t.matches('input, textarea, select');
    ring.classList.toggle('typing', typing);
    ring.classList.toggle('big', !typing);
    var text = typing ? '' : t.getAttribute('data-cursor-label') || '';
    label.textContent = text;
    ring.classList.toggle('labeled', !!text);
  }, { passive: true });

  /* خروج از کارت/عنصر برچسب‌دار با mouseleave پشتیبانی می‌شود */
  document.querySelectorAll('[data-cursor-label]').forEach(function (el) {
    el.addEventListener('mouseleave', function () {
      ring.classList.remove('labeled', 'big');
      label.textContent = '';
    });
  });

  document.addEventListener('mousedown', function () { down = true; });
  document.addEventListener('mouseup', function () { down = false; });

  /* مخفی هنگام خروج از پنجره */
  document.addEventListener('mouseleave', function () {
    dot.style.opacity = ring.style.opacity = '0';
  });
  document.addEventListener('mouseenter', function () {
    dot.style.opacity = ring.style.opacity = '';
  });
})();
