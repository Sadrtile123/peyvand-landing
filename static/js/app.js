/* پیوند — پیکربندی HTMX: CSRF، توست، کپی و پیش‌نمایش زندهٔ تم */
(function () {
  'use strict';

  function getCookie(name) {
    var m = document.cookie.match(new RegExp('(^|;\\s*)' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[2]) : null;
  }

  function showToast(message, isError) {
    var region = document.querySelector('.toast-region');
    if (!region) return;
    var el = document.createElement('div');
    el.className = 'toast' + (isError ? ' toast-error' : '');
    el.textContent = message;
    region.appendChild(el);
    setTimeout(function () { el.remove(); }, 3400);
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (window.htmx) {
      document.body.addEventListener('htmx:configRequest', function (e) {
        var token = getCookie('csrftoken');
        if (token) e.detail.headers['X-CSRFToken'] = token;
      });
      document.body.addEventListener('showToast', function (e) {
        if (e.detail && e.detail.message) showToast(e.detail.message, e.detail.isError);
      });
      // خالی‌کردن فرم افزودن پس از موفقیت
      document.body.addEventListener('htmx:afterRequest', function (e) {
        var elt = e.detail.elt;
        if (elt && elt.matches && elt.matches('form[data-reset]') && e.detail.successful) {
          elt.reset();
        }
      });
    }

    // دکمهٔ کپی نشانی صفحه
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-copy]');
      if (!btn) return;
      var value = btn.getAttribute('data-copy') || '';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value).then(function () {
          showToast('نشانی صفحه کپی شد.');
        });
      }
    });

    // دکمهٔ چاپ کارت (رویداد این‌خطی به‌خاطر CSP مجاز نیست)
    var printBtn = document.querySelector('[data-print]');
    if (printBtn) {
      printBtn.addEventListener('click', function () {
        window.print();
      });
    }

    // انتخابگر ستارهٔ بازخورد: مقدار انتخابی روی ظرف می‌نشیند تا
    // CSS ستاره‌های تا آن مقدار را پر کند (کار با صفحه‌کلید را هم پوشش می‌دهد)
    function syncStarPicker(picker) {
      var checked = picker.querySelector('input[name="rating"]:checked');
      if (checked) picker.setAttribute('data-value', checked.value);
      else picker.removeAttribute('data-value');
    }
    document.querySelectorAll('[data-star-picker]').forEach(function (picker) {
      syncStarPicker(picker);
      picker.addEventListener('change', function (e) {
        if (e.target && e.target.name === 'rating') syncStarPicker(picker);
      });
    });

    // پیش‌نمایش زندهٔ ظاهر صفحه
    var previewForm = document.querySelector('[data-preview-form]');
    if (previewForm) {
      var frame = document.querySelector('[data-preview-frame]');
      var apply = function () {
        if (!frame) return;
        var theme = (previewForm.querySelector('input[name="theme"]:checked') || {}).value || 'classic';
        var bg = (previewForm.querySelector('select[name="bg_style"]') || {}).value || 'paper';
        var btnStyle = (previewForm.querySelector('input[name="button_style"]:checked') || {}).value || 'solid';
        var color = (previewForm.querySelector('input[name="bg_color"]') || {}).value || '';
        var base = frame.getAttribute('data-preview-frame');
        var url = base + '?theme=' + encodeURIComponent(theme) + '&bg=' + encodeURIComponent(bg) +
          '&btn=' + encodeURIComponent(btnStyle);
        if (bg === 'custom' && color) url += '&color=' + encodeURIComponent(color);
        if (frame.getAttribute('src') !== url) frame.setAttribute('src', url);
      };
      previewForm.addEventListener('change', apply);
      apply();
    }

    // ورود تدریجی فهرست‌ها (فهرست امکانات صفحهٔ فرود) — فقط اضافه‌کردن
    // کلاس؛ خودِ پویانمایی در CSS و در پرس‌وجوی کاهش حرکت گیت شده است
    document.querySelectorAll('[data-reveal]').forEach(function (list) {
      if (!('IntersectionObserver' in window)) return;
      var io = new IntersectionObserver(function (entries) {
        if (entries.some(function (en) { return en.isIntersecting; })) {
          list.classList.add('revealed');
          io.disconnect();
        }
      }, { rootMargin: '60px' });
      io.observe(list);
    });

    // جایگاه عکس واقعی: اگر تصویر نبود، جانشین نمایش داده شود (سازگار با CSP)
    document.querySelectorAll('img[data-fallback]').forEach(function (img) {
      var showFallback = function () {
        img.hidden = true;
        var fb = img.parentElement && img.parentElement.querySelector('.photo-fallback');
        if (fb) fb.hidden = false;
      };
      img.addEventListener('error', showFallback);
      if (img.complete && img.naturalWidth === 0) showFallback();
    });

    /* ============================================================
       v7 — دکمه‌های انتخاب فایل زنده، انتخابگر آیکون مُدالی، همگام‌سازی رنگ
       ============================================================ */

    // ۱) دکمهٔ انتخاب فایل: نام فایل و حجم انتخاب‌شده را روی خود دکمه نشان بده
    //    (تفویض رویداد تا بعد از تعویض HTMX هم روی فرم‌های تازه کار کند)
    document.addEventListener('change', function (e) {
      var input = e.target;
      if (!input.matches || !input.matches('input[type="file"][data-file-btn]')) return;
      var wrap = input.closest('.file-btn');
      var label = wrap && wrap.querySelector('.file-btn-label');
      if (!label) return;
      if (!label.dataset.baseHtml) label.dataset.baseHtml = label.innerHTML;
      var f = input.files && input.files[0];
      if (!f) { label.innerHTML = label.dataset.baseHtml; wrap.classList.remove('filled'); return; }
      var kb = f.size / 1024;
      var size = kb >= 1024 ? (kb / 1024).toFixed(1) + ' MB' : Math.max(1, Math.round(kb)) + ' KB';
      label.innerHTML = label.dataset.baseHtml;
      var iconSvg = label.querySelector('.icon');
      if (iconSvg) iconSvg.remove();
      var name = document.createElement('span');
      name.className = 'file-name';
      name.textContent = f.name;
      name.title = f.name;
      label.appendChild(name);
      var sz = document.createElement('span');
      sz.className = 'file-size';
      sz.textContent = '· ' + size;
      label.appendChild(sz);
      wrap.classList.add('filled');
    });

    // ۲) انتخابگر آیکون مُدالی — با تفویض رویداد تا بعد از تعویض HTMX هم کار کند
    function dlgClose(dlg) {
      if (!dlg) return;
      if (typeof dlg.close === 'function') dlg.close();
      else dlg.removeAttribute('open');
    }
    function dlgOpen(dlg) {
      if (!dlg) return;
      if (typeof dlg.showModal === 'function') dlg.showModal();
      else dlg.setAttribute('open', '');
      // فوکوسِ خودکار مرورگر روی دکمهٔ بستن می‌افتد؛ جست‌وجو جای درست‌تری است
      var si = dlg.querySelector('input[data-icon-search]:not([hidden])') || dlg.querySelector('.pv-search');
      if (si && dlg.querySelector('[data-panel="ready"][hidden]') === null) {
        try { si.focus({ preventScroll: true }); } catch (e) { }
      }
    }
    document.addEventListener('click', function (e) {
      // باز کردن مُدال از دکمهٔ فشردهٔ انتخابگر
      var trig = e.target.closest('[data-icon-trigger]');
      if (trig) {
        var dlg = document.getElementById(trig.getAttribute('data-icon-trigger'));
        if (dlg) {
          // همگام‌سازی رادیوهای مُدال با مقدار فعلی فرمِ بازکننده
          var input = document.querySelector(trig.getAttribute('data-icon-input') || '');
          dlg._pvActiveInput = input || null;
          dlg._pvActiveTrigger = trig;
          if (input) {
            dlg.querySelectorAll('input[data-icon-choice]').forEach(function (r) {
              r.checked = r.value === input.value;
            });
          }
          dlgOpen(dlg);
          e.preventDefault();
        }
        return;
      }
      // بستن مُدال‌ها
      var closer = e.target.closest('[data-close-dialog]');
      if (closer) { dlgClose(closer.closest('dialog')); return; }
      // تب‌های داخل مُدال
      var tab = e.target.closest('.pv-tab');
      if (tab) {
        var d = tab.closest('dialog');
        if (d) {
          d.querySelectorAll('.pv-tab').forEach(function (t) { t.setAttribute('aria-selected', 'false'); });
          tab.setAttribute('aria-selected', 'true');
          var target = tab.getAttribute('data-tab');
          d.querySelectorAll('.pv-panel').forEach(function (p) {
            p.hidden = p.getAttribute('data-panel') !== target;
          });
        }
      }
    });
    // جست‌وجوی آیکون‌ها (روی مُدال باز)
    document.addEventListener('input', function (e) {
      var search = e.target.closest('input[data-icon-search]');
      if (!search) return;
      var dlg = search.closest('dialog');
      if (!dlg) return;
      var q = (search.value || '').trim().toLowerCase();
      dlg.querySelectorAll('.pv-icon-opt').forEach(function (opt) {
        var name = (opt.getAttribute('data-name') || '').toLowerCase();
        opt.classList.toggle('is-hidden', q && name.indexOf(q) === -1);
      });
    });
    // انتخاب آیکون: مقدار در ورودی مخفی فرمِ لینک می‌نشیند و پیش‌نمایش به‌روز می‌شود
    document.addEventListener('change', function (e) {
      var radio = e.target;
      if (!radio.matches || !radio.matches('input[type="radio"][data-icon-choice]')) return;
      var dlg = radio.closest('dialog[data-icon-dialog]');
      if (!dlg) return;
      var opt = radio.closest('.pv-icon-opt');
      var hidden = dlg._pvActiveInput || (dlg.getAttribute('data-icon-target') &&
        document.querySelector(dlg.getAttribute('data-icon-target')));
      if (hidden) hidden.value = radio.value;
      var trig = dlg._pvActiveTrigger || document.querySelector('[data-icon-trigger="' + dlg.id + '"]');
      if (trig) {
        var preview = trig.querySelector('.icon-pick-current');
        if (preview) {
          preview.textContent = '';
          var img = opt && opt.querySelector('.pv-box img');
          var svg = opt && opt.querySelector('.pv-box .icon');
          if (img) { var c = img.cloneNode(true); c.removeAttribute('loading'); preview.appendChild(c); }
          else if (svg) preview.appendChild(svg.cloneNode(true));
          else preview.textContent = '◇';
        }
        var nameEl = trig.querySelector('.icon-pick-info b');
        if (nameEl) nameEl.textContent = (opt && opt.getAttribute('data-name')) || 'آیکون';
        // زیرنویس دکمه هم باید حالت «انتخاب‌شده» را نشان دهد، نه «خودکار»
        var subEl = trig.querySelector('.icon-pick-info span');
        if (subEl) subEl.textContent = 'برای تغییر، مارکت آیکون‌ها را باز کنید';
      }
      dlgClose(dlg);
    });

    // ۳) جفتِ انتخابگر رنگ نشانگر (به‌جای رویداد این‌خطی که CSP اجازه نمی‌دهد)
    document.addEventListener('input', function (e) {
      var pair = e.target.closest('[data-color-pair]');
      if (!pair) return;
      var picker = pair.querySelector('input[type="color"]');
      var text = pair.querySelector('input[type="text"][name]');
      if (!picker || !text) return;
      if (e.target === picker) text.value = picker.value.toUpperCase();
      else if (e.target === text && /^#[0-9a-fA-F]{6}$/.test(text.value)) picker.value = text.value;
    });

    // ۴) مُدال‌های عمومی dashboard: باز کردن با دکمهٔ data-open-dialog
    document.querySelectorAll('[data-open-dialog]').forEach(function (btn) {
      var dlg = document.getElementById(btn.getAttribute('data-open-dialog'));
      if (!dlg) return;
      btn.addEventListener('click', function () {
        if (typeof dlg.showModal === 'function') dlg.showModal();
        else dlg.setAttribute('open', '');
      });
    });
    document.querySelectorAll('dialog[data-closable]').forEach(function (dlg) {
      dlg.addEventListener('click', function (e) {
        if (e.target.closest('[data-close-dialog]')) dlgClose(dlg);
      });
    });

    // ۵) پیش‌نمایش تم: نشانی آی‌فریم مُدال را با دادهٔ دکمه پر می‌کنیم
    var showcase = document.getElementById('theme-showcase');
    if (showcase) {
      var showcaseFrame = showcase.querySelector('iframe');
      var showcaseName = document.getElementById('theme-showcase-name');
      var showcaseMyBg = document.getElementById('pv-mybg');
      var showcasePk = '';
      function showcaseLoad() {
        if (!showcaseFrame || !showcasePk) return;
        var mybg = (showcaseMyBg && showcaseMyBg.checked) ? '1' : '0';
        showcaseFrame.src = '/dashboard/themes/preview/' + showcasePk + '/?mybg=' + mybg;
      }
      document.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-theme-show]');
        if (!btn) return;
        showcasePk = btn.getAttribute('data-theme-show');
        showcaseLoad();
        if (showcaseName) showcaseName.textContent = 'پیش‌نمایش «' + (btn.getAttribute('data-theme-name') || 'تم') + '»';
        if (typeof showcase.showModal === 'function') showcase.showModal();
        else showcase.setAttribute('open', '');
      });
      if (showcaseMyBg) showcaseMyBg.addEventListener('change', showcaseLoad);
    }

    // ۶) تأیید حذف/عملیات حساس با data-confirm (به‌جای onsubmit این‌خطی که CSP می‌بندد)
    document.addEventListener('submit', function (e) {
      var f = e.target.closest('form[data-confirm]');
      if (f && !window.confirm(f.getAttribute('data-confirm'))) e.preventDefault();
    });

    /* ============================================================
       v7.2 — دکمهٔ شناور ذخیره: فرم اصلی صفحهٔ تنظیمات را بدون
       اسکرول تا پایین ذخیره می‌کند (دسترس‌پذیر برای همه، به‌ویژه
       کاربران سالمند). دکمهٔ اصلی فرم باید data-fab-submit داشته باشد.
       v7.2.1 — دکمهٔ شناور حالا «همیشه» نمایان است؛ پنهان‌شدن
       خودکار وقتی دکمهٔ اصلی دیده می‌شود حذف شد (باید همیشه سر جای
       ثابت خودش دیده شود تا کاربر پیدایش کند).
       ============================================================ */
    (function () {
      var form = document.querySelector('form[data-save-fab]');
      if (!form) return;
      var btn = form.querySelector('[data-fab-submit]') ||
                form.querySelector('button[type="submit"].btn-primary');
      var fab = document.getElementById('save-fab');
      if (!btn || !fab) return;

      var label = fab.querySelector('.save-fab-label');
      var baseText = (btn.textContent || 'ذخیره').trim();
      if (label) label.textContent = baseText;

      // همیشه نمایان: دکمهٔ شناور در هر وضعیت اسکرول می‌ماند — حتی وقتی
      // دکمهٔ اصلی هم در دید است. پایداریِ همیشگی برای کاربر سالمند.
      fab.removeAttribute('hidden');
      fab.classList.remove('is-hidden');
      document.body.classList.add('has-save-fab');

      // تغییرات ذخیره‌نشده → نقطهٔ یادآور روی دکمهٔ شناور
      var markDirty = function () { fab.classList.add('has-changes'); };
      form.addEventListener('input', markDirty);
      form.addEventListener('change', markDirty);

      fab.addEventListener('click', function () {
        if (fab.disabled) return;
        if (typeof form.requestSubmit === 'function') form.requestSubmit(btn);
        else btn.click();
      });

      form.addEventListener('submit', function () {
        fab.disabled = true;
        fab.classList.remove('has-changes');
        if (label) label.textContent = 'در حال ذخیره…';
        // اگر ناوبری انجام نشد (خطای شبکه و مانند)، دکمه بعد از چند ثانیه برمی‌گردد
        setTimeout(function () {
          fab.disabled = false;
          if (label) label.textContent = baseText;
        }, 9000);
      });
    })();
  });
})();
