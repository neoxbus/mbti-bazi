// การเคลื่อนไหวของไอคอน useAnimations — สร้างตัวเล่นเมื่อจะขยับครั้งแรกเท่านั้น หน้าเว็บจึงไม่หนักขึ้น
(function () {
  'use strict';

  var ICONS = window.__UA__ || {};
  var calm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  // ใช้ในสคริปต์อื่นที่สร้างข้อความเอง
  window.uaIcon = function (name) {
    return '<span class="ua" data-ua="' + name + '" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">' +
      ICONS[name].svg + '</svg></span>';
  };

  function player(el) {
    if (el.uaPlayer) return el.uaPlayer;
    var still = el.querySelector('svg');
    el.uaPlayer = window.uaLoad({ container: el, animationData: ICONS[el.dataset.ua].data });
    el.lastElementChild.setAttribute('viewBox', '4 4 24 24'); // ต้นฉบับมีขอบว่างรอบละ 4
    el.lastElementChild.setAttribute('focusable', 'false');
    if (still) still.remove();
    return el.uaPlayer;
  }

  function replay(el) {
    if (calm.matches || !el.getClientRects().length) return;
    var p = player(el);
    if (!p.isPaused) return;
    p.playSegments([0, ICONS[el.dataset.ua].data.op]);
  }
  window.uaReplay = replay;

  // ไอคอนสองสถานะ เช่น เมนู ↔ กากบาท
  window.uaToggle = function (el, toEnd, instant) {
    if (!el) return;
    var p = player(el);
    if (calm.matches || instant) { p.goToAndStop(toEnd ? p.totalFrames - 1 : 0); return; }
    p.setSpeed(1.8); // ปุ่มต้องตอบสนองไว
    p.setDirection(toEnd ? 1 : -1);
    p.play();
  };

  function replayIn(host) {
    host.querySelectorAll('[data-ua]:not([data-ua-mode="toggle"])').forEach(replay);
  }

  var last = null;
  document.addEventListener('pointerover', function (e) {
    var host = e.target.closest ? e.target.closest('a, button, summary, .ua') : null;
    if (host === last) return;
    last = host;
    if (!host) return;
    if (host.classList.contains('ua')) { if (host.dataset.uaMode !== 'toggle') replay(host); } else replayIn(host);
  });
  document.addEventListener('focusin', function (e) {
    if (e.target.matches && e.target.matches('a:focus-visible, button:focus-visible')) replayIn(e.target);
  });

  var seen = document.querySelectorAll('[data-ua-mode="view"]');
  if (seen.length && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        replay(en.target);
      });
    }, { threshold: 1 });
    seen.forEach(function (el) { io.observe(el); });
  }
})();
