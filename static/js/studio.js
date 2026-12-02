/* ==================================================================
   استودیوی طراحی تم «پیوند»
   - state = تم JSON؛ همهٔ کنترل‌ها با data-path به آن وصل‌اند.
   - واگرد/ازنو، پیش‌نویس خودکار (localStorage)، رندر زنده با debounce.
   - قطره‌چکان (در مرورگرهای پشتیبان‌شده)، تولید پالت، گرادیان چندایستگاهی.
   ================================================================== */
(function () {
  'use strict';

  var root = document.querySelector('.studio');
  if (!root) return;
  var script = document.currentScript || document.querySelector('script[src*="studio"]');
  var RENDER_URL = script.dataset.renderUrl;
  var SAVE_URL = script.dataset.saveUrl;
  var PK = root.dataset.pk || '';
  var IS_PRO = root.dataset.isPro === '1';

  var BASE = JSON.parse(root.dataset.base || 'null');
  var DEFAULTS = {
    colors: { bg: '#161616', surface: '#1F1F1F', text: '#F6F3EE', muted: '#9B9790', accent: '#E4572E' },
    background: { type: 'solid', color: '#161616',
      gradient: { shape: 'linear', angle: 160, stops: ['#161616', '#26221E'] },
      image: { path: '', brightness: 100, contrast: 100, saturate: 100, blur: 0, overlay: 'none' },
      video: { path: '', brightness: 100, contrast: 100, saturate: 100, blur: 0, overlay: 'dark' },
      effect: { name: 'stars', speed: 2, color: '#F6F3EE' } },
    card: { opacity: 1, blur: 0, border: 'none', radius: 18, shadow: 'soft', glow_color: '', glow_strength: 0 },
    buttons: { style: 'filled', radius: 14, hover: 'lift', color: '', text_color: '', gloss: false },
    icons: { color: '' },
    typography: { font: 'vazirmatn', name_size: 30, bio_size: 15, name_effect: 'none', tracking: 0 },
    layout: { align: 'center', width: 460, spacing: 18, avatar_pos: 'top' },
    cursor: { preset: 'default', color: '', size: 'md' },
  };
  var DRAFT_KEY = 'peyvand-studio-draft-' + (PK || 'new');

  /* ساخت state کامل از دادهٔ نسبی */
  function merge(dst, src) {
    for (var k in dst) {
      if (!(k in (src || {}))) continue;
      if (typeof dst[k] === 'object' && dst[k] && !Array.isArray(dst[k])) merge(dst[k], src[k]);
      else if (src[k] !== null && src[k] !== undefined) dst[k] = src[k];
    }
  }

  var state = JSON.parse(JSON.stringify(DEFAULTS));
  if (BASE) merge(state, BASE);

  var undoStack = [], redoStack = [], suppressHistory = false;

  /* ---------- پیش‌نویس ---------- */
  try {
    var draft = localStorage.getItem(DRAFT_KEY);
    if (draft) {
      var parsed = JSON.parse(draft);
      if (parsed && (parsed.__ts || 0) > (Date.now() - 1000 * 60 * 60 * 24 * 30)) {
        var t = parsed.theme;
        if (t) { state = JSON.parse(JSON.stringify(DEFAULTS)); merge(state, t); setStatus('پیش‌نویس بازیابی شد'); }
      }
    }
  } catch (e) { }

  var draftTimer;
  function saveDraft() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(function () {
      try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ __ts: Date.now(), theme: state })); } catch (e) { }
    }, 400);
  }

  /* ---------- تاریخچه ---------- */
  function pushHistory() {
    undoStack.push(JSON.stringify(state));
    if (undoStack.length > 60) undoStack.shift();
    redoStack.length = 0;
  }
  function undo() {
    if (!undoStack.length) return;
    redoStack.push(JSON.stringify(state));
    state = JSON.parse(undoStack.pop());
    syncAll(); scheduleRender(); saveDraft(); setStatus('واگرد');
  }
  function redo() {
    if (!redoStack.length) return;
    undoStack.push(JSON.stringify(state));
    state = JSON.parse(redoStack.pop());
    syncAll(); scheduleRender(); saveDraft(); setStatus('ازنو');
  }

  /* ---------- دسترسی data-path ---------- */
  function get(path) {
    var parts = path.split('.');
    var v = state;
    for (var i = 0; i < parts.length; i++) v = v[parts[i]];
    return v;
  }
  function set(path, value) {
    var parts = path.split('.');
    var v = state;
    for (var i = 0; i < parts.length - 1; i++) v = v[parts[i]];
    v[parts[i]] = value;
  }

  /* ---------- رندر زنده ---------- */
  var renderTimer, rendering = false;
  var myBgEl = document.getElementById('st-mybg');
  function scheduleRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(renderNow, 260);
  }
  function renderNow() {
    if (rendering) { scheduleRender(); return; }
    rendering = true;
    fetch(RENDER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': getCookie('csrftoken') },
      body: JSON.stringify({ theme: state, my_bg: !!(myBgEl && myBgEl.checked) }),
    }).then(function (r) {
      if (!r.ok) return r.json().then(function (j) { throw j.error || 'خطای رندر'; });
      return r.text();
    }).then(function (html) {
      var f = document.getElementById('st-frame');
      f.srcdoc = html;
    }).catch(function (err) {
      setStatus(err || 'خطا در رندر پیش‌نمایش');
    }).finally(function () { rendering = false; });
  }

  function getCookie(name) {
    var m = document.cookie.match(new RegExp('(^|;\\s*)' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[2]) : '';
  }

  var statusTimer;
  function setStatus(msg) {
    var el = document.getElementById('st-status');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(statusTimer);
    statusTimer = setTimeout(function () { el.classList.remove('show'); }, 2000);
  }

  /* ---------- همگام‌سازی کنترل‌ها ---------- */
  function fmt(v) {
    if (typeof v === 'number' && !Number.isInteger(v)) return v.toFixed(2);
    return v;
  }

  function syncControl(el) {
    var path = el.dataset.path;
    if (!path) return;
    var v = get(path);
    if (v === undefined || v === null) v = '';
    if (el.type === 'checkbox') {
      el.checked = !!v;
    } else if (el.type === 'color') {
      el.value = hex6(String(v));
    } else if (el.type === 'range') {
      el.value = v;
      var out = document.querySelector('[data-out="' + path + '"]');
      if (out) out.textContent = fmt(v);
    } else if (el.classList.contains('st-hex')) {
      el.value = String(v);
    } else {
      el.value = v;
    }
  }

  function syncAll() {
    document.querySelectorAll('[data-path]').forEach(syncControl);
    document.getElementById('st-bg-type').value = state.background.type;
    syncConditions();
    buildStops();
    var glow = document.getElementById('st-glow-color');
    glow.value = hex6(state.card.glow_color || state.colors.accent);
    curColor.value = hex6(state.cursor.color || state.colors.accent);
    btnColor.value = hex6(state.buttons.color || state.colors.accent);
    btnText.value = hex6(state.buttons.text_color || state.colors.bg);
    iconColor.value = hex6(state.icons.color || state.colors.text);
  }

  function syncConditions() {
    document.querySelectorAll('.st-cond').forEach(function (c) {
      c.hidden = c.dataset.when !== state.background.type;
    });
  }

  function hex6(h) {
    h = (h || '#161616').trim();
    if (/^#[0-9a-f]{3}$/i.test(h)) return '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
    return h.slice(0, 7);
  }

  /* ---------- رویدادها ---------- */
  document.querySelectorAll('[data-path]').forEach(function (el) {
    var ev = (el.type === 'range' || el.tagName === 'SELECT') ? 'input' : 'input';
    el.addEventListener(ev, function () {
      var path = el.dataset.path;
      var v;
      if (el.type === 'checkbox') v = el.checked;
      else if (el.type === 'color') v = el.value;
      else if (el.type === 'range') v = parseFloat(el.value);
      else if (el.classList.contains('st-hex')) {
        v = el.value.trim();
        if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) return;   // نامعتبر تا اعتبار پیدا نکند رندر نمی‌شود
        v = hex6(v).toLowerCase();
        var colorInput = document.querySelector('input[type="color"][data-path="' + path + '"]');
        if (colorInput) colorInput.value = v;
      } else if (el.tagName === 'SELECT') v = el.value;
      else v = el.value;
      set(path, v);
      if (!suppressHistory) pushHistory();
      if (el.type === 'range') syncControl(el);
      scheduleRender(); saveDraft();
    });
  });

  /* نوع پس‌زمینه */
  document.getElementById('st-bg-type').addEventListener('change', function () {
    pushHistory();
    state.background.type = this.value;
    if (this.value === 'image' && !state.background.image.path) {
      setStatus('برای تصویر پس‌زمینه، ابتدا از «ظاهر صفحه» تصویر بارگذاری کنید و مسیر آن را وارد کنید');
    }
    syncConditions(); scheduleRender(); saveDraft();
  });

  /* ---------- گرادیان چندایستگاهی ---------- */
  var stopsEl = document.getElementById('st-stops');
  function buildStops() {
    stopsEl.innerHTML = '';
    state.background.gradient.stops.forEach(function (c, i) {
      var row = document.createElement('div');
      row.className = 'st-stop';
      var inp = document.createElement('input');
      inp.type = 'color'; inp.value = hex6(c); inp.setAttribute('aria-label', 'رنگ ' + (i + 1));
      inp.addEventListener('input', function () {
        state.background.gradient.stops[i] = this.value;
        scheduleRender(); saveDraft();
      });
      var rm = document.createElement('button');
      rm.type = 'button'; rm.className = 'st-remove'; rm.textContent = '×';
      rm.title = 'حذف رنگ';
      rm.addEventListener('click', function () {
        if (state.background.gradient.stops.length <= 2) return;
        pushHistory();
        state.background.gradient.stops.splice(i, 1);
        buildStops(); scheduleRender(); saveDraft();
      });
      row.appendChild(inp); row.appendChild(rm);
      stopsEl.appendChild(row);
    });
  }
  document.getElementById('st-stop-add').addEventListener('click', function () {
    if (state.background.gradient.stops.length >= 5) return;
    pushHistory();
    var stops = state.background.gradient.stops;
    var last = stops[stops.length - 1];
    stops.push(shiftHue(last, 24));
    buildStops(); scheduleRender(); saveDraft();
  });

  /* ---------- درخشش کارت ---------- */
  document.getElementById('st-glow-color').addEventListener('input', function () {
    pushHistory();
    state.card.glow_color = this.value;
    if (state.card.glow_strength === 0) state.card.glow_strength = 3;
    syncAll(); scheduleRender(); saveDraft();
  });
  document.getElementById('st-glow-clear').addEventListener('click', function () {
    pushHistory();
    state.card.glow_color = '';
    state.card.glow_strength = 0;
    syncAll(); scheduleRender(); saveDraft();
  });

  /* ---------- رنگ نشانگر ---------- */
  var curColor = document.getElementById('st-cursor-color');
  curColor.addEventListener('input', function () {
    pushHistory();
    state.cursor.color = this.value;
    scheduleRender(); saveDraft();
  });
  document.getElementById('st-cursor-clear').addEventListener('click', function () {
    pushHistory();
    state.cursor.color = '';
    curColor.value = hex6(state.colors.accent);
    scheduleRender(); saveDraft();
    setStatus('رنگ نشانگر همراه رنگ تأکید شد');
  });

  /* ---------- رنگ دکمه، متن دکمه و آیکون‌ها ---------- */
  var btnColor = document.getElementById('st-btn-color');
  var btnText = document.getElementById('st-btn-text');
  var iconColor = document.getElementById('st-icon-color');

  btnColor.addEventListener('input', function () {
    pushHistory();
    state.buttons.color = this.value;
    scheduleRender(); saveDraft();
  });
  document.getElementById('st-btn-color-clear').addEventListener('click', function () {
    pushHistory();
    state.buttons.color = '';
    btnColor.value = hex6(state.colors.accent);
    scheduleRender(); saveDraft();
    setStatus('رنگ دکمه همراه رنگ تأکید شد');
  });
  btnText.addEventListener('input', function () {
    pushHistory();
    state.buttons.text_color = this.value;
    scheduleRender(); saveDraft();
  });
  document.getElementById('st-btn-text-clear').addEventListener('click', function () {
    pushHistory();
    state.buttons.text_color = '';
    btnText.value = hex6(state.colors.bg);
    scheduleRender(); saveDraft();
    setStatus('متن دکمه خودکار شد');
  });
  iconColor.addEventListener('input', function () {
    pushHistory();
    state.icons.color = this.value;
    scheduleRender(); saveDraft();
  });
  document.getElementById('st-icon-clear').addEventListener('click', function () {
    pushHistory();
    state.icons.color = '';
    iconColor.value = hex6(state.colors.text);
    scheduleRender(); saveDraft();
    setStatus('رنگ آیکون‌ها همراه متن شد');
  });

  /* ---------- پس‌زمینهٔ خودم در پیش‌نمایش ---------- */
  if (myBgEl) myBgEl.addEventListener('change', function () {
    scheduleRender();
    setStatus(myBgEl.checked
      ? 'پیش‌نمایش با پس‌زمینهٔ خودتان (ویدیو/تصویر)'
      : 'پیش‌نمایش با پس‌زمینهٔ خودِ تم');
  });

  /* ---------- قطره‌چکان ---------- */
  var eyeBtn = document.getElementById('st-eyedrop');
  if (window.EyeDropper) {
    eyeBtn.hidden = false;
    eyeBtn.addEventListener('click', function () {
      new EyeDropper().open().then(function (res) {
        var c = hex6(res.sRGBHex).toLowerCase();
        pushHistory();
        state.colors.accent = c;
        syncAll(); scheduleRender(); saveDraft();
      }).catch(function () { });
    });
  }

  /* ---------- تولید پالت از رنگ تأکید ---------- */
  document.getElementById('st-palette').addEventListener('click', function () {
    var base = state.colors.accent;
    var rgb = hexToRgb(base);
    var out = [];
    for (var i = 0; i < 5; i++) {
      var f = i / 4;
      var mixed = i < 2
        ? mix(rgb, { r: 255, g: 250, b: 240 }, (2 - i) * .3)      // روشن‌تر
        : mix(rgb, { r: 16, g: 16, b: 16 }, (i - 2) * .32);         // تیره‌تر
      out.push(rgbToHex(mixed));
    }
    var box = document.getElementById('st-palette-out');
    box.innerHTML = '';
    box.hidden = false;
    out.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.style.background = c;
      b.title = 'اعمال به عنوان رنگ تأکید';
      b.addEventListener('click', function () {
        pushHistory();
        state.colors.accent = c;
        syncAll(); scheduleRender(); saveDraft(); setStatus('رنگ تأکید عوض شد');
      });
      box.appendChild(b);
    });
  });

  function hexToRgb(h) {
    h = hex6(h).slice(1);
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
  }
  function rgbToHex(c) {
    function q(n) { return ('0' + Math.max(0, Math.min(255, Math.round(n))).toString(16)).slice(-2); }
    return '#' + q(c.r) + q(c.g) + q(c.b);
  }
  function mix(a, b, f) {
    return { r: a.r + (b.r - a.r) * f, g: a.g + (b.g - a.g) * f, b: a.b + (b.b - a.b) * f };
  }
  function shiftHue(hex, deg) {
    var c = hexToRgb(hex), r = c.r / 255, g = c.g / 255, b = c.b / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = 0;
    if (mx !== mn) {
      var d = mx - mn;
      if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0));
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    h = (h + deg / 360) % 1;
    var s = mx === 0 ? 0 : (mx - mn) / mx, v = mx;
    var i = Math.floor(h * 6), f2 = h * 6 - i;
    var p = v * (1 - s), q2 = v * (1 - f2 * s), t = v * (1 - (1 - f2) * s);
    var rgb = [[v, t, p], [q2, v, p], [p, v, t], [p, q2, v], [t, p, v], [v, p, q2]][i % 6];
    return rgbToHex({ r: rgb[0] * 255, g: rgb[1] * 255, b: rgb[2] * 255 });
  }

  /* ---------- تب‌ها ---------- */
  document.querySelectorAll('.st-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      document.querySelectorAll('.st-tab').forEach(function (t) { t.classList.toggle('active', t === tab); });
      document.querySelectorAll('.st-pane').forEach(function (p) {
        p.classList.toggle('active', p.dataset.pane === tab.dataset.tab);
      });
    });
  });

  /* ---------- دستگاه ---------- */
  var wrap = document.getElementById('st-frame-wrap');
  document.querySelectorAll('[data-device]').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('[data-device]').forEach(function (x) { x.classList.toggle('active', x === b); });
      wrap.dataset.device = b.dataset.device;
    });
  });

  /* ---------- واگرد/بازنشانی ---------- */
  document.getElementById('st-undo').addEventListener('click', undo);
  document.getElementById('st-redo').addEventListener('click', redo);
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
    if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) { e.preventDefault(); redo(); }
  });
  document.getElementById('st-reset').addEventListener('click', function () {
    if (!confirm('همهٔ تغییرات این نشست به حالت اولیهٔ تم بازگردد؟')) return;
    pushHistory();
    state = JSON.parse(JSON.stringify(DEFAULTS));
    if (BASE) merge(state, BASE);
    syncAll(); scheduleRender(); saveDraft(); setStatus('بازنشانی شد');
  });

  /* ---------- ذخیره ---------- */
  function doSave(apply) {
    var name = document.getElementById('st-name').value.trim();
    if (name.length < 2) {
      setStatus('ابتدا نام تم را وارد کنید'); 
      document.getElementById('st-name').focus();
      return;
    }
    fetch(SAVE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': getCookie('csrftoken') },
      body: JSON.stringify({ theme: state, name: name, pk: PK || null, apply: !!apply }),
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok || !res.j.ok) { setStatus(res.j.error || 'ذخیره ناموفق بود'); return; }
        PK = String(res.j.pk);
        root.dataset.pk = PK;
        setStatus(apply ? 'ذخیره شد و روی صفحهٔ شما اعمال گردید' : 'تم با موفقیت ذخیره شد');
      })
      .catch(function () { setStatus('خطای شبکه در ذخیرهٔ تم'); });
  }
  document.getElementById('st-save').addEventListener('click', function () { doSave(false); });
  document.getElementById('st-apply').addEventListener('click', function () { doSave(true); });

  /* ---------- شروع ---------- */
  syncAll();
  renderNow();
})();
