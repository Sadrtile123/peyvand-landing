/* جابه‌جایی لینک‌ها با کشیدن و رها کردن — Pointer Events (موس و لمس) */
(function () {
  'use strict';

  var dragList = null;
  var dragItem = null;
  var startY = 0;

  function ids(list) {
    return Array.prototype.map.call(
      list.querySelectorAll(':scope > [data-id]'),
      function (el) { return el.getAttribute('data-id'); }
    ).join(',');
  }

  function onPointerMove(e) {
    if (!dragItem) return;
    e.preventDefault();
    var pointer = e.clientY;
    var siblings = Array.prototype.slice.call(dragList.querySelectorAll(':scope > [data-id]'))
      .filter(function (el) { return el !== dragItem; });
    var next = null;
    for (var i = 0; i < siblings.length; i++) {
      var box = siblings[i].getBoundingClientRect();
      if (pointer < box.top + box.height / 2) { next = siblings[i]; break; }
    }
    if (next) {
      dragList.insertBefore(dragItem, next);
    } else {
      dragList.appendChild(dragItem);
    }
  }

  function onPointerEnd() {
    if (!dragItem) return;
    dragItem.classList.remove('drag-src');
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerup', onPointerEnd);
    document.removeEventListener('pointercancel', onPointerEnd);
    var list = dragList;
    var item = dragItem;
    dragItem = null;
    dragList = null;
    item.style.cursor = '';
    if (window.htmx && list.hasAttribute('data-sort-url')) {
      var payload = { order: ids(list) };
      var headers = {};
      var m = document.cookie.match(/(^|;\s*)csrftoken=([^;]*)/);
      if (m) headers['X-CSRFToken'] = decodeURIComponent(m[2]);
      window.htmx.ajax('POST', list.getAttribute('data-sort-url'), {
        values: payload, headers: headers, swap: 'none'
      }).then(function () {
        document.body.dispatchEvent(new CustomEvent('showToast', {
          bubbles: true, detail: { message: 'ترتیب لینک‌ها ذخیره شد.' }
        }));
      });
    }
  }

  document.addEventListener('pointerdown', function (e) {
    var handle = e.target.closest && e.target.closest('[data-drag-handle]');
    if (!handle) return;
    var item = handle.closest('[data-id]');
    var list = item && item.closest('[data-sortable]');
    if (!list || !item) return;
    e.preventDefault();
    dragList = list;
    dragItem = item;
    startY = e.clientY;
    item.classList.add('drag-src');
    item.style.cursor = 'grabbing';
    document.addEventListener('pointermove', onPointerMove, { passive: false });
    document.addEventListener('pointerup', onPointerEnd);
    document.addEventListener('pointercancel', onPointerEnd);
  });
})();
