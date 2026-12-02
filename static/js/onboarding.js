/* پیوند — پیش‌نمایش زندهٔ نام کاربری در فرم تکمیل ثبت‌نام */
(function () {
  'use strict';
  document.addEventListener('DOMContentLoaded', function () {
    var input = document.getElementById('id_username');
    var preview = document.getElementById('uname-preview');
    if (input && preview) {
      input.addEventListener('input', function () {
        preview.textContent = this.value || 'username';
      });
    }
  });
})();
