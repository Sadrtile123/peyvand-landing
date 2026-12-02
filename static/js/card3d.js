/* ==================================================================
   کارت سه‌بعدی NFC برای صفحهٔ فرود — نسخهٔ ۲ (کارت فلز ضدّه‌لنگری).
   - Three.js خودمیزبان، فقط هنگام دیده‌شدن بارگذاری می‌شود (lazy).
   - بازتاب‌های محیطی (PMREM از نقشهٔ محیطی رویه‌ای) + بدنهٔ فلزی.
   - لایهٔ هولوگرام و برق نورانی که با زاویهٔ چرخش جابه‌جا می‌شود.
   - سایهٔ تماسی زیر کارت، حلقه‌های «لمس NFC» با کلیک، ذرات معلق آرام.
   - چرخش نرم دنبال‌کنندهٔ اشاره‌گر (lerp)، چرخش با کلیک، شناوری در بیکاری.
   - روی دستگاه لمسی: ژیروسکوپ (در صورت اجازه) یا چرخش آرام خودکار.
   - جایگزین: کارت CSS سه‌بعدی اگر WebGL نبود / دستگاه ضعیف / کاهش حرکت.
   ================================================================== */
(function () {
  'use strict';
  window.__card3dRan = (window.__card3dRan || 0) + 1;

  var stage = document.getElementById('card-stage');
  var fallback = document.getElementById('card3d-fallback');
  var canvas = document.getElementById('card3d-canvas');
  if (!stage || !fallback) return;

  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var phone = document.getElementById('phone-mock');
  var flipped = false;

  function openPhone() {
    phone && phone.classList.add('open');
    setTimeout(function () { phone && phone.classList.remove('open'); }, 2600);
  }

  /* ---------- رفتار کارت CSS (همیشه فعال تا قبل از WebGL) ---------- */
  function flipFallback() {
    flipped = !flipped;
    fallback.classList.toggle('flipped', flipped);
    if (flipped) openPhone();
  }
  fallback.addEventListener('click', flipFallback);
  fallback.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flipFallback(); }
  });

  if (reduced) return;                       // همان کارت CSS ثابت کافی است
  var force3d = new URLSearchParams(location.search).has('force3d');
  var weak = !force3d && ((navigator.hardwareConcurrency || 4) <= 2 || (navigator.deviceMemory || 4) <= 1);

  /* بارگذاری تنبل فقط وقتی صحنه دیده شد */
  var io = new IntersectionObserver(function (entries) {
    if (!entries[0].isIntersecting) return;
    io.disconnect();
    if (weak || !webglOK()) return;          // با کارت CSS ادامه می‌دهیم
    var js = document.currentScript || (document.querySelectorAll('script[src*="card3d"]')[0]);
    var src = js && js.dataset.three;
    if (!src) return;
    var s = document.createElement('script');
    s.src = src;
    s.onload = function () {
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(initThree).catch(initThree);
      } else { initThree(); }
    };
    s.onerror = function () {};
    document.head.appendChild(s);
  }, { rootMargin: '220px' });
  io.observe(stage);

  function webglOK() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext &&
        (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) { return false; }
  }

  /* ==================================================================
     صحنهٔ Three.js
     ================================================================== */
  function initThree() {
    if (!window.THREE) return;
    var THREE = window.THREE;

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    } catch (e) { return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    if (THREE.ACESFilmicToneMapping) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
    }

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(30, 856 / 540, 0.1, 100);
    camera.position.set(0, 0, 7.2);

    /* ---------- محیط بازتابی رویه‌ای (استودیوی نرم) ---------- */
    try {
      var envTex = new THREE.CanvasTexture(makeEnvCanvas());
      envTex.mapping = THREE.EquirectangularReflectionMapping;
      if (THREE.SRGBColorSpace) envTex.colorSpace = THREE.SRGBColorSpace;
      var pmrem = new THREE.PMREMGenerator(renderer);
      var envRT = pmrem.fromEquirectangular(envTex);
      scene.environment = envRT.texture;
      envTex.dispose();
      pmrem.dispose();
    } catch (e) { /* بدون بازتاب هم صحنه کار می‌کند */ }

    scene.add(new THREE.AmbientLight(0xFFFDF8, .5));
    var key = new THREE.DirectionalLight(0xFFFFFF, .85);
    key.position.set(2.4, 3, 4.6);
    scene.add(key);
    var rim = new THREE.DirectionalLight(0x7C8F7A, .4);   // لبهٔ سبز مریم‌گلی
    rim.position.set(-3.4, -1.6, -3);
    scene.add(rim);
    var glow = new THREE.PointLight(0xE4572E, 0, 14);   // نور متحرک دنبال اشاره‌گر
    glow.position.set(0, 0, 3.4);
    scene.add(glow);

    /* بدنهٔ کارت: مستطیل گرد با ضخامت کم (نسبت واقعی ۸۵٫۶×۵۴) */
    function roundedRectShape(w, h, r) {
      var s = new THREE.Shape();
      var x = -w / 2, y = -h / 2;
      s.moveTo(x + r, y);
      s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
      s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
      return s;
    }
    var W = 3.42, H = 2.16, R = 0.22, DEPTH = 0.05;
    var shape = roundedRectShape(W, H, R);

    var metal = { roughness: .3, metalness: .88, envMapIntensity: 1.15 };

    var frontTex = makeFaceTexture(THREE, true);
    var backTex = makeFaceTexture(THREE, false);
    frontTex.anisotropy = backTex.anisotropy = 8;
    if (THREE.SRGBColorSpace) {
      frontTex.colorSpace = backTex.colorSpace = THREE.SRGBColorSpace;
    }

    var body = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, {
        depth: DEPTH, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012,
        bevelSegments: 2, curveSegments: 12,
      }),
      new THREE.MeshStandardMaterial(Object.assign({ color: 0x121211 }, metal)),
    );
    body.geometry.center();

    /* ---------- رویه‌های هندسی مشترک با UV نرمال‌شده ---------- */
    function faceGeom() {
      var g = new THREE.ShapeGeometry(shape, 12);
      var pos = g.attributes.position, uv = g.attributes.uv;
      for (var i = 0; i < uv.count; i++) {
        uv.setXY(i, (pos.getX(i) + W / 2) / W, (pos.getY(i) + H / 2) / H);
      }
      uv.needsUpdate = true;
      return g;
    }

    /* رویه‌های رو و پشت: نقشهٔ چاپی کارت روی هندسهٔ نرمال‌شده */
    function faceMesh(texture) {
      return new THREE.Mesh(
        faceGeom(),
        new THREE.MeshStandardMaterial(
          { map: texture, metalness: .55, roughness: .38, envMapIntensity: 1.1 }));
    }

    var faceZ = DEPTH / 2 + 0.012 + 0.003;   // بیرون از بِوِل بدنه
    var front = faceMesh(frontTex);
    front.position.z = faceZ;
    var back = faceMesh(backTex);
    back.position.z = -faceZ;
    back.rotation.y = Math.PI;

    var card = new THREE.Group();
    card.add(body, front, back);

    /* ---------- لایهٔ هولوگرام (رنگین‌کمان زاویه‌دار) ---------- */
    var holo = new THREE.Mesh(
      faceGeom(),
      new THREE.MeshBasicMaterial({
        map: makeHoloTexture(THREE), transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      }));
    holo.position.z = faceZ + 0.004;
    card.add(holo);

    /* ---------- نوار برق نورانی که با اشاره‌گر جابه‌جا می‌شود ---------- */
    var glare = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, H * 1.14),
      new THREE.MeshBasicMaterial({
        map: makeGlareTexture(THREE), transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      }));
    glare.position.z = faceZ + 0.007;
    card.add(glare);

    var group = new THREE.Group();
    group.add(card);
    /* مقیاس پایهٔ ۱٫۵ در حلقهٔ رندر تنظیم می‌شود (با تناسب چرخش)
       تا کارت هم‌اندازهٔ جایگزین CSS دیده شود اما هنگام چرخش ۹۰ درجه
       لبهٔ نزدیکش از کادر بیرون نزند. */
    scene.add(group);

    /* ---------- سایهٔ تماسی زیر کارت ---------- */
    var shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(W * 1.62, H * 1.5),
      new THREE.MeshBasicMaterial({
        map: makeRadialTexture(THREE, 'rgba(10,10,9,'), transparent: true,
        opacity: .4, depthWrite: false, toneMapped: false,
      }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0, -1.62, -0.5);
    scene.add(shadow);

    /* ---------- ذرات معلق (عمق ملایم پشت کارت) ---------- */
    var dots = null;
    if (!weak) {
      var N = 26, posArr = new Float32Array(N * 3);
      for (var p = 0; p < N; p++) {
        posArr[p * 3] = (Math.random() - .5) * W * 2.6;
        posArr[p * 3 + 1] = (Math.random() - .5) * H * 2.3;
        posArr[p * 3 + 2] = -2.4 + Math.random() * 1.6;
      }
      var pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      dots = new THREE.Points(pGeo, new THREE.PointsMaterial({
        map: makeRadialTexture(THREE, 'rgba(246,243,238,'), size: .085,
        transparent: true, opacity: .5, depthWrite: false,
        blending: THREE.AdditiveBlending, toneMapped: false,
      }));
      scene.add(dots);
    }

    /* ---------- حلقه‌های «لمس NFC» با کلیک ---------- */
    var rings = [];
    var ringGeo = new THREE.RingGeometry(0.3, 0.345, 48);
    function spawnRipples() {
      for (var i = 0; i < 3; i++) {
        (function (delay) {
          setTimeout(function () {
            var m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
              color: 0xE4572E, transparent: true, opacity: .85,
              blending: THREE.AdditiveBlending, depthWrite: false,
              side: THREE.DoubleSide, toneMapped: false,
            }));
            m.position.z = faceZ + 0.012;
            group.add(m);
            rings.push({ mesh: m, born: performance.now() });
          }, delay);
        })(i * 150);
      }
      glowPulse = 1;
    }

    /* ---------- حالت‌ها ---------- */
    var tRotX = 0, tRotY = 0, rotX = 0, rotY = 0;    // هدف/جاری (لاگهٔ نرم)
    var flip = 0, tFlip = 0;                          // زاویهٔ چرخش پشت کارت
    var running = false, seen = true, t0 = performance.now();
    var lastMove = -1e9, glowPulse = 0, pointerActive = false;

    var isTouch = matchMedia('(pointer: coarse)').matches;

    /* اشاره‌گر دسکتاپ */
    stage.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var r = stage.getBoundingClientRect();
      var nx = (e.clientX - r.left) / r.width - .5;
      var ny = (e.clientY - r.top) / r.height - .5;
      tRotY = nx * .55; tRotX = ny * -.4;
      lastMove = performance.now();
      pointerActive = true;
      glare.position.x = -nx * W * .52;
      glow.intensity = 1.15;
      glow.position.x = nx * 3; glow.position.y = -ny * 2;
    }, { passive: true });
    stage.addEventListener('pointerleave', function () {
      tRotX = 0; tRotY = 0; glow.intensity = 0;
      pointerActive = false;
    });

    /* کلیک = چرخش + لمس NFC */
    stage.addEventListener('click', function () {
      tFlip = tFlip === 0 ? Math.PI : 0;
      flipped = tFlip !== 0;
      spawnRipples();
      if (flipped) openPhone();
    });

    /* لمس: ژیروسکوپ در صورت اجازه، وگرنه چرخش آرام خودکار */
    if (isTouch && typeof DeviceOrientationEvent !== 'undefined') {
      var requestGyro = function () {
        function onOrient(ev) {
          if (ev.gamma == null) return;
          tRotY = THREE.MathUtils.clamp(ev.gamma / 38, -.5, .5);
          tRotX = THREE.MathUtils.clamp((ev.beta - 45) / 60, -.4, .4);
        }
        window.addEventListener('deviceorientation', onOrient, { passive: true });
        stage.removeEventListener('touchend', requestGyro);
      };
      if (DeviceOrientationEvent.requestPermission) {
        stage.addEventListener('touchend', function req() {
          DeviceOrientationEvent.requestPermission().then(function (p) {
            if (p === 'granted') requestGyro();
          }).catch(function () {});
          stage.removeEventListener('touchend', req);
        });
      } else {
        requestGyro();
      }
    }

    /* توقف رندر خارج از دید */
    var vio = new IntersectionObserver(function (entries) {
      seen = entries[0].isIntersecting;
      if (seen && !running) { running = true; loop(); }
    }, { threshold: 0 });
    vio.observe(stage);

    function resize() {
      var w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;                 // چیدمان هنوز آماده نیست — بعداً دوباره صدا زده می‌شود
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    window.addEventListener('resize', resize);
    /* هر تغییر اندازهٔ ظرف (اسکرول‌بار، زوم، چرخش دستگاه) را هم بگیر */
    if (window.ResizeObserver) {
      new ResizeObserver(function () { resize(); }).observe(stage);
    }
    resize();

    function loop() {
      if (!seen) { running = false; return; }
      var t = (performance.now() - t0) / 1000;
      var nowMs = performance.now();

      /* بیکاری دسکتاپ: چرخ‌لنگر آرام (لیساژو) تا کارت زنده بماند */
      if (!isTouch && !pointerActive && nowMs - lastMove > 2400) {
        tRotY = Math.sin(t * .55) * .14;
        tRotX = Math.sin(t * .37) * .07;
      }
      if (isTouch && tRotY === 0 && !flipped) {
        tRotY = Math.sin(t * .5) * .38;    // چرخش خودکار آرام
        tRotX = Math.sin(t * .31) * .12;
      }

      /* لاگهٔ نرم بدون لرزش */
      rotX += (tRotX - rotX) * .08;
      rotY += (tRotY - rotY) * .08;
      flip += (tFlip - flip) * .11;

      var floatY = Math.sin(t * 1.1) * .05;   // شناوری ملایم
      var yaw = rotY + flip;

      /* محافظ قاب: بزرگ‌ترین مقیاسی که هیچ گوشهٔ کارت از کادر بیرون نزند.
         چرخش به پهلو (چرخش اول کارت یا تکان اشاره‌گر) لبهٔ نزدیک را به سمت
         دوربین می‌آورد و پرسپکتیو آن را بزرگ نشان می‌دهد؛ کارت — مثل کارت
         واقعی که رو می‌گردد — دقیقاً به‌اندازهٔ همان لحظه هم‌اندازه می‌شود.
         در حالت سکون مقیاس کامل (۱٫۵) است؛ فقط میانهٔ چرخش جمع می‌شود. */
      var cyn = Math.cos(yaw), syn = Math.sin(yaw);
      var cxn = Math.cos(rotX), sxn = Math.sin(rotX);
      var halfTan = Math.tan(Math.PI / 12);          // نصف زاویهٔ دید عمودی (۳۰°)
      var limY = .97 * halfTan * 7.2;                 // سقف |y| در فاصلهٔ واحد
      var limX = limY * camera.aspect;
      var fit = 1.5;
      for (var ci = 0; ci < 8; ci++) {
        var ex = ci & 1 ? 1.71 : -1.71;
        var ey = ci & 2 ? 1.08 : -1.08;
        var ez = ci & 4 ? .05 : -.05;
        var x1 = ex * cyn + ez * syn;
        var z1 = -ex * syn + ez * cyn;
        var y2 = ey * cxn - z1 * sxn;
        var z2 = ey * sxn + z1 * cxn;
        var near = Math.max(z2, 0);
        if (y2) { var ky = (limY - Math.abs(floatY)) / (Math.abs(y2) + .97 * halfTan * near); if (ky < fit) fit = ky; }
        if (x1) { var kx = limX / (Math.abs(x1) + .97 * halfTan * camera.aspect * near); if (kx < fit) fit = kx; }
      }
      if (fit < .5) fit = .5;                         // جای امنِ بعید
      group.scale.setScalar(fit);
      group.rotation.x = rotX;
      group.rotation.y = yaw;
      group.position.y = floatY;

      /* هولوگرام و برق: با زاویهٔ واقعی کارت می‌رقصند */
      var ang = yaw;
      holo.material.opacity = Math.min(.10 + Math.abs(Math.sin(ang)) * .5, .62);
      if (holo.material.map) holo.material.map.offset.x = ang * .12;
      glare.material.opacity = Math.min(.06 + Math.abs(Math.sin(ang)) * .38 + glowPulse * .3, .8);
      if (!pointerActive) glare.position.x = Math.sin(t * .7) * W * .36;

      /* نور نارنجی: تپش ملایم در بیکاری + جهش هنگام لمس */
      if (glowPulse > .01) {
        glow.intensity = Math.max(glow.intensity, glowPulse * 2.2);
        glowPulse *= .93;
      } else if (!pointerActive) {
        glow.intensity = .25 + Math.sin(t * 1.6) * .12;
      }

      /* سایهٔ تماسی با شناوری و کج‌شدن هم‌اهنگ می‌شود */
      shadow.material.opacity = Math.max(.3 - floatY * 1.6, 0);
      var sc = 1 - floatY * .7;
      shadow.scale.set(sc, sc, 1);
      shadow.position.x = rotY * -.55;
      shadow.position.z = -.5 + rotX * .4;

      /* ذرات: چرخش آرام + پارالاکس معکوس */
      if (dots) {
        dots.rotation.y = t * .022 - rotY * .22;
        dots.rotation.x = -rotX * .14;
      }

      /* حلقه‌های NFC: بزرگ و محو می‌شوند */
      for (var i = rings.length - 1; i >= 0; i--) {
        var r = rings[i];
        var age = nowMs - r.born;
        if (age > 950) {
          group.remove(r.mesh);
          r.mesh.material.dispose();   // هندسه مشترک است؛ متریال تازه دور ریخته می‌شود
          rings.splice(i, 1);
          continue;
        }
        var k = age / 950;
        var s = 1 + k * 2.6;
        r.mesh.scale.set(s, s, 1);
        r.mesh.material.opacity = .85 * (1 - k);
      }

      renderer.render(scene, camera);
      requestAnimationFrame(loop);
    }

    /* تعویض نرم با نسخهٔ CSS: کراس‌فید به‌جای پرش لحظه‌ای
       (هم‌اندازه‌شدن دو کارت + محو، تعویض را نامحسوس می‌کند) */
    fallback.style.pointerEvents = 'none';
    canvas.style.opacity = '0';
    canvas.hidden = false;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { canvas.style.opacity = '1'; });
    });
    setTimeout(function () { fallback.style.display = 'none'; }, 460);
    resize();                               // یک اندازه‌گیری تازه پس از نمایش بوم
    running = true;
    loop();
  }

  /* ==================================================================
     بافت رویه‌ای محیط (استودیوی روشن برای بازتاب فلز)
     ================================================================== */
  function makeEnvCanvas() {
    var c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    var g = c.getContext('2d');

    var sky = g.createLinearGradient(0, 0, 0, 256);
    sky.addColorStop(0, '#3A3A38');
    sky.addColorStop(.55, '#1C1C1A');
    sky.addColorStop(1, '#0C0C0B');
    g.fillStyle = sky;
    g.fillRect(0, 0, 512, 256);

    function box(x, y, w, h, color, blur) {
      g.save();
      g.filter = 'blur(' + blur + 'px)';
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
      g.restore();
    }
    /* سافت‌باکس‌های استودیو: منابع نور بازتابی روی فلز */
    box(70, 28, 190, 46, '#FFF7EA', 18);
    box(320, 60, 120, 30, '#EFE7D8', 14);
    box(210, 10, 60, 20, '#FFD9C2', 10);
    box(430, 120, 60, 26, '#7C8F7A', 12);   // رنگ مریم‌گلی
    box(20, 130, 70, 22, '#E4572E', 12);    // تاکید آجری

    return c;
  }

  /* ==================================================================
     بافتِ رویه‌ای کارت (رو و پشت) — بدون هیچ فایل تصویری
     ================================================================== */
  function makeFaceTexture(THREE, isFront) {
    var S = 4;                                    // مقیاس پیکسل
    var c = document.createElement('canvas');
    c.width = 856 * S / 4; c.height = 540 * S / 4;
    var g = c.getContext('2d');
    var W = c.width, H = c.height;

    /* زمینهٔ فلز تیرهٔ گرم */
    var grad = g.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#262624');
    grad.addColorStop(.62, '#171716');
    grad.addColorStop(1, '#101010');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);

    /* بافت فلز برس‌خورده: خطوط افقی بسیار کم‌رنگ */
    g.strokeStyle = 'rgba(246,243,238,.016)';
    g.lineWidth = 1;
    for (var y = 2; y < H; y += 3) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
    }

    /* بازتاب نرم گوشه */
    var sheen = g.createRadialGradient(W * .78, H * .16, 10, W * .78, H * .16, W * .5);
    sheen.addColorStop(0, 'rgba(246,243,238,.09)');
    sheen.addColorStop(1, 'transparent');
    g.fillStyle = sheen;
    g.fillRect(0, 0, W, H);

    /* قاب دوتایی: خط دور + خط مویی داخلی */
    g.strokeStyle = 'rgba(246,243,238,.2)';
    g.lineWidth = 2;
    roundRect(g, 10, 10, W - 20, H - 20, 26); g.stroke();
    g.strokeStyle = 'rgba(246,243,238,.07)';
    g.lineWidth = 1;
    roundRect(g, 18, 18, W - 36, H - 36, 20); g.stroke();

    g.textAlign = 'center';
    g.textBaseline = 'middle';

    if (isFront) {
      /* حکاکی گیوشه (دایره‌های حصارکشی‌شدهٔ امنیتی دور لوگو) */
      g.strokeStyle = 'rgba(246,243,238,.05)';
      g.lineWidth = 1;
      for (var r = 62; r <= 196; r += 13) {
        g.beginPath(); g.arc(W * .5, H * .3, r, 0, Math.PI * 2); g.stroke();
      }
      /* کمان‌های حکاکی گوشهٔ پایین */
      for (var a = 0; a < 5; a++) {
        g.beginPath();
        g.arc(W - 26, H - 26, 34 + a * 13, Math.PI, Math.PI * 1.5);
        g.stroke();
      }

      /* لوگو: مربع گرد + نقطه‌موج‌ها */
      g.strokeStyle = '#E4572E';
      g.lineWidth = 7 * S / 2;
      roundRect(g, W * .5 - 46 * S / 2, H * .3 - 46 * S / 2, 46 * S, 46 * S, 14 * S / 2);
      g.stroke();
      g.fillStyle = '#E4572E';
      g.beginPath(); g.arc(W * .5, H * .3, 5 * S / 2, 0, 7); g.fill();

      /* نام برند فارسی + لاتین حروف‌فاصله‌دار */
      g.fillStyle = '#F6F3EE';
      g.font = '700 ' + 66 * S / 2 + 'px Vazirmatn, sans-serif';
      g.fillText('پیوند', W / 2, H * .56);
      g.fillStyle = 'rgba(246,243,238,.5)';
      g.font = '600 ' + 15 * S / 2 + 'px Vazirmatn, sans-serif';
      spacedText(g, 'PEYVAND', W / 2, H * .56 + 34 * S / 2, 9 * S / 2);

      /* موج‌های NFC + زیرنویس */
      g.strokeStyle = '#7C8F7A';
      g.lineWidth = 5 * S / 2;
      for (var i = 1; i <= 3; i++) {
        g.beginPath();
        g.arc(W * .5, H * .84, i * 13 * S / 2, Math.PI * .15, Math.PI * .85);
        g.stroke();
      }
      g.fillStyle = 'rgba(246,243,238,.42)';
      g.font = '400 ' + 15 * S / 2 + 'px Vazirmatn, sans-serif';
      g.fillText('کارت هوشمند NFC', W * .5, H * .84 + 44 * S / 2);

      /* شمارهٔ سری ریز گوشه */
      g.fillStyle = 'rgba(246,243,238,.28)';
      g.font = '500 ' + 13 * S / 2 + 'px ui-monospace, monospace';
      g.direction = 'ltr';
      g.fillText('PV·1404·001', W - 74 * S / 2, H - 34 * S / 2);
      g.direction = 'rtl';
    } else {
      /* نوار مغناطیسی‌گونهٔ براق بالای پشت */
      var stripe = g.createLinearGradient(0, 0, W, 0);
      stripe.addColorStop(0, '#0B0B0A');
      stripe.addColorStop(.5, '#191918');
      stripe.addColorStop(1, '#0B0B0A');
      g.fillStyle = stripe;
      g.fillRect(14, 14, W - 28, 52 * S / 2);
      g.fillStyle = 'rgba(228,87,46,.5)';
      g.fillRect(14, 14 + 52 * S / 2, W - 28, 2);

      /* پشت: نشانی صفحه + کد QR */
      g.fillStyle = '#F6F3EE';
      g.font = '500 ' + 34 * S / 2 + 'px Vazirmatn, monospace';
      g.direction = 'ltr';
      g.fillText('peyvand.ir/demo', W / 2, H * .3);

      /* شبه QR با الگوی نشانه‌یاب واقعی */
      var n = 11, cell = 15 * S / 2;
      var ox = W / 2 - n * cell / 2, oy = H * .4;
      g.fillStyle = '#F6F3EE';
      function finder(fx, fy) {
        g.fillRect(ox + fx * cell + 1, oy + fy * cell + 1, cell * 7 - 2, cell * 7 - 2);
        g.fillStyle = '#131312';
        g.fillRect(ox + fx * cell + cell + 1, oy + fy * cell + cell + 1, cell * 5 - 2, cell * 5 - 2);
        g.fillStyle = '#F6F3EE';
        g.fillRect(ox + fx * cell + cell * 2 + 1, oy + fy * cell + cell * 2 + 1, cell * 3 - 2, cell * 3 - 2);
      }
      var seed = 7;
      function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
      for (var qy = 0; qy < n; qy++) {
        for (var qx = 0; qx < n; qx++) {
          var inFinder = (qx < 7 && qy < 7) || (qx >= n - 7 && qy < 7) || (qx < 7 && qy >= n - 7);
          if (!inFinder && rnd() > .5) {
            g.fillRect(ox + qx * cell + 1, oy + qy * cell + 1, cell - 2, cell - 2);
          }
        }
      }
      finder(0, 0); finder(n - 7, 0); finder(0, n - 7);
      g.direction = 'rtl';

      g.font = '400 ' + 20 * S / 2 + 'px Vazirmatn, sans-serif';
      g.fillStyle = 'rgba(246,243,238,.6)';
      g.fillText('برای باز شدن، لمس کنید', W / 2, H * .9);
    }

    var tex = new THREE.CanvasTexture(c);
    return tex;
  }

  /* متن با فاصلهٔ حروف (canvas خودش letter-spacing ندارد) */
  function spacedText(g, text, cx, y, spacing) {
    var chars = text.split('');
    var widths = chars.map(function (ch) { return g.measureText(ch).width; });
    var total = widths.reduce(function (a, b) { return a + b; }, 0) + spacing * (chars.length - 1);
    var x = cx - total / 2;
    var prevAlign = g.textAlign;
    g.textAlign = 'left';
    for (var i = 0; i < chars.length; i++) {
      g.fillText(chars[i], x, y);
      x += widths[i] + spacing;
    }
    g.textAlign = prevAlign;
  }

  /* لایهٔ هولوگرام: نوارهای رنگین‌کمانی مورب با لبه‌های شفاف */
  function makeHoloTexture(THREE) {
    var c = document.createElement('canvas');
    c.width = 512; c.height = 320;
    var g = c.getContext('2d');
    var grad = g.createLinearGradient(0, 0, 512, 320);
    var stops = [
      [0, 'rgba(228,87,46,0)'], [.12, 'rgba(228,87,46,.55)'],
      [.24, 'rgba(185,138,47,.5)'], [.36, 'rgba(124,143,122,.5)'],
      [.48, 'rgba(78,168,222,.5)'], [.6, 'rgba(124,143,122,.5)'],
      [.72, 'rgba(185,138,47,.5)'], [.88, 'rgba(228,87,46,.55)'],
      [1, 'rgba(228,87,46,0)'],
    ];
    for (var s = 0; s < stops.length; s++) grad.addColorStop(stops[s][0], stops[s][1]);
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 320);
    var tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
  }

  /* نوار برق نورانی: گرادیان عمودی نرم سفید */
  function makeGlareTexture(THREE) {
    var c = document.createElement('canvas');
    c.width = 128; c.height = 32;
    var g = c.getContext('2d');
    var grad = g.createLinearGradient(0, 0, 128, 0);
    grad.addColorStop(0, 'rgba(255,252,245,0)');
    grad.addColorStop(.5, 'rgba(255,252,245,.85)');
    grad.addColorStop(1, 'rgba(255,252,245,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 32);
    var tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /* دایرهٔ نرم (سایهٔ تماسی / ذرات) */
  function makeRadialTexture(THREE, rgbaPrefix) {
    var c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    var g = c.getContext('2d');
    var grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, rgbaPrefix + '.85)');
    grad.addColorStop(.5, rgbaPrefix + '.35)');
    grad.addColorStop(1, rgbaPrefix + '0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    var tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
})();
