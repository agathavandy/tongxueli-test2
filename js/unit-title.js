/* ==========================================================
 * unit-title.js — 單元標題是否斷行
 * 小尺寸（寬度 < 576px，含 480px 以下的手機）時偵測裝置寬度：
 *   單元名稱 + 「試題測驗」一行放得下 → 不斷行
 *   放不下 → 在 .site-header__unit 加上 .is-wrap，「試題測驗」換到第二行
 * 樣式寫在 scss/_header.scss（.is-wrap）
 * ========================================================== */
(function () {
  'use strict';

  var SMALL = 576;   // 小尺寸上限（與 _variables.scss 的 $bp-sm 一致）

  var unit  = document.querySelector('.site-header__unit');
  var inner = document.querySelector('.site-header__unit-inner');
  if (!unit || !inner) return;

  function check() {
    unit.classList.remove('is-wrap');               // 先以一行排版量測
    if (window.innerWidth >= SMALL) return;          // 大尺寸維持一行置中

    var cs = getComputedStyle(unit);
    var room = unit.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (inner.scrollWidth > room + 0.5) unit.classList.add('is-wrap');
  }

  var timer;
  function onResize() {
    clearTimeout(timer);
    timer = setTimeout(check, 60);
  }

  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);
  window.addEventListener('load', check);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(check);  // 字型載入後寬度會變，再量一次
  check();
})();
