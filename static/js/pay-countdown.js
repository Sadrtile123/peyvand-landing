/* پیوند v8 — صفحهٔ پرداخت کارت‌به‌کارت: شمارش معکوس مهلت، کپی شمارهٔ کارت
   و بررسی سمت کلاینت حجم تصویر رسید. همهٔ متن‌ها فارسی و بدون هیچ
   رویداد این‌خطی (CSP: script-src 'self'). */
(function () {
  'use strict';

  var FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

  function faDigits(value) {
    return String(value).replace(/\d/g, function (d) { return FA_DIGITS[+d]; });
  }

  function faNumber(n) {
    return faDigits(String(n).replace('.', '٫'));
  }

  /* ---------------- کپی شمارهٔ کارت ---------------- */

  function copyFallback(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }

  function copyText(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () { done(true); },
        function () { done(copyFallback(text)); }
      );
    } else {
      done(copyFallback(text));
    }
  }

  function bindCopyButtons() {
    // توجه: رویداد این‌جا متوقف می‌شود تا توست عمومی app.js («نشانی صفحه کپی شد.»)
    // برای شمارهٔ کارت ظاهر نشود؛ بازخورد اختصاصی همین صفحه، متن خود دکمه است.
    document.querySelectorAll('button[data-copy]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var value = btn.getAttribute('data-copy') || '';
        if (!value) return;
        copyText(value, function (ok) {
          if (!ok) return;
          var label = btn.querySelector('[data-copy-label]') || btn;
          if (!btn.dataset.baseLabel) btn.dataset.baseLabel = label.textContent;
          label.textContent = 'کپی شد!';
          btn.classList.add('is-copied');
          setTimeout(function () {
            label.textContent = btn.dataset.baseLabel;
            btn.classList.remove('is-copied');
          }, 1600);
        });
      });
    });
  }

  /* ---------------- شمارش معکوس مهلت ارسال رسید ---------------- */

  function bindCountdown() {
    var el = document.querySelector('[data-countdown-expires]');
    if (!el) return;
    var expiresRaw = el.getAttribute('data-countdown-expires') || '';
    var expires = Date.parse(expiresRaw);
    if (!expiresRaw || isNaN(expires)) return;

    var reloadUrl = el.getAttribute('data-countdown-reload-url') || '';
    var timeEl = el.querySelector('.pay-timer-time');

    function renderTime(text) {
      if (timeEl) timeEl.textContent = text;
      else el.textContent = text;
    }

    function finish() {
      clearInterval(timerId);
      el.classList.add('is-expired');
      renderTime('مهلت به پایان رسید');
      var note = document.querySelector('[data-countdown-expired-note]');
      if (note) note.hidden = false;
    }

    function tick() {
      var remain = expires - Date.now();
      if (remain <= 0) { finish(); return; }
      var total = Math.ceil(remain / 1000);
      var m = Math.floor(total / 60);
      var s = total % 60;
      renderTime(faDigits((m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s));
    }

    var timerId = setInterval(tick, 500);
    tick();

    // دکمهٔ «بارگذاری دوبارهٔ صفحه» — بدون href="javascript:" (CSP)
    document.querySelectorAll('[data-countdown-reload]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (reloadUrl) window.location.href = reloadUrl;
        else window.location.reload();
      });
    });
  }

  /* ---------------- بررسی حجم تصویر رسید پیش از ارسال ---------------- */

  function bindReceiptSizeCheck() {
    var form = document.querySelector('form[data-max-mb]');
    if (!form) return;
    var maxMB = parseFloat(form.getAttribute('data-max-mb')) || 0;
    if (!maxMB) return;
    form.addEventListener('submit', function (e) {
      var input = form.querySelector('input[type="file"][name="receipt"]');
      if (!input || !input.files || !input.files[0]) return;
      if (input.files[0].size > maxMB * 1024 * 1024) {
        e.preventDefault();
        window.alert('حجم تصویر بیش از حد مجاز است (حداکثر ' + faNumber(maxMB) + ' مگابایت).');
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    bindCopyButtons();
    bindCountdown();
    bindReceiptSizeCheck();
  });
})();
