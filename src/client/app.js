// สคริปต์ฝั่งผู้ใช้ — เมนูมือถือ, ตัวกรองตาราง, เครื่องมือหา "ธาตุของตัวเอง"
(function () {
  'use strict';

  // ไอคอนมาจาก assets/icons.js ถ้าไฟล์นั้นโหลดไม่ได้ ข้อความยังใช้ได้ตามปกติ
  var icon = window.uaIcon || function () { return ''; };

  // ---------- คำว่า "ปฏิทินดวง" ใช้สีธาตุของวันนี้ ----------
  // ก้านฟ้าของวันวนทุก 10 วัน: (จำนวนวันนับจาก 1 ม.ค. 1970 + 7) % 10 โดย 0 = 甲 · ปาจื้อเริ่มวันใหม่ตอน 23:00 น. ตามเวลาในเครื่อง
  (function () {
    var marks = document.querySelectorAll('[data-day-element]');
    if (!marks.length) return;
    var n = new Date();
    var days = Math.round(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate() + (n.getHours() >= 23 ? 1 : 0)) / 864e5);
    var el = [['wood', 'ไม้'], ['fire', 'ไฟ'], ['earth', 'ดิน'], ['metal', 'โลหะ'], ['water', 'น้ำ']][Math.floor((((days + 7) % 10) + 10) % 10 / 2)];
    for (var i = 0; i < marks.length; i++) {
      marks[i].style.color = 'var(--' + el[0] + ')';
      marks[i].parentNode.title = 'วันนี้เป็นวันธาตุ' + el[1];
    }
  })();

  // ---------- ปุ่มลอย "ถอดรหัสปาจื้อ" บนมือถือ ----------
  // ซ่อนเมื่อบนจอมีปุ่มหรือลิงก์ไปหน้าเดียวกันให้กดอยู่แล้ว จะได้ไม่ซ้ำกัน
  var floatCta = document.querySelector('.nav-cta--float');
  if (floatCta && 'IntersectionObserver' in window) {
    var inView = [];
    var watch = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var at = inView.indexOf(en.target);
        if (en.isIntersecting && at < 0) inView.push(en.target);
        if (!en.isIntersecting && at >= 0) inView.splice(at, 1);
      });
      floatCta.classList.toggle('is-hidden', inView.length > 0);
    });
    var others = document.querySelectorAll('main a[href="/bazi-calculator/"], .site-footer');
    for (var oi = 0; oi < others.length; oi++) watch.observe(others[oi]);
  }

  // ---------- เมนูมือถือ ----------
  var toggle = document.getElementById('navToggle');
  var nav = document.getElementById('siteNav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'ปิดเมนู' : 'เปิดเมนู');
      if (window.uaToggle) window.uaToggle(toggle.querySelector('.ua'), open);
    });
  }

  // ---------- สลับธีมสว่าง/มืด ----------
  // ค่าเริ่มต้นถูกตั้งไว้แล้วโดยสคริปต์ใน <head> — ตรงนี้ดูแลปุ่มและจำค่าที่ผู้ใช้เลือก
  var themeBtn = document.getElementById('themeBtn');
  var rootEl = document.documentElement;
  function currentTheme() { return rootEl.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }
  function labelTheme() {
    if (!themeBtn) return;
    var text = currentTheme() === 'light' ? 'เปลี่ยนเป็นธีมมืด' : 'เปลี่ยนเป็นธีมสว่าง';
    themeBtn.setAttribute('aria-label', text);
    themeBtn.setAttribute('title', text);
  }
  labelTheme();
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = currentTheme() === 'light' ? 'dark' : 'light';
      rootEl.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) {}
      labelTheme();
      if (window.uaReplay) themeBtn.querySelectorAll('.ua').forEach(window.uaReplay);
    });
  }
  // ถ้าผู้ใช้ยังไม่เคยเลือกเอง ให้เปลี่ยนตามเครื่องเมื่อเครื่องสลับโหมด
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: light)');
    var onSystemChange = function (e) {
      var saved = null;
      try { saved = localStorage.getItem('theme'); } catch (err) {}
      if (saved === 'light' || saved === 'dark') return;
      rootEl.setAttribute('data-theme', e.matches ? 'light' : 'dark');
      labelTheme();
    };
    if (mq.addEventListener) mq.addEventListener('change', onSystemChange);
  }

  // ---------- ตัวกรองตาราง 16 × 10 ----------
  var matrix = document.getElementById('matrix');
  if (matrix) {
    var buttons = Array.prototype.slice.call(document.querySelectorAll('[data-filter-group]'));
    var colButtons = Array.prototype.slice.call(document.querySelectorAll('[data-filter-element]'));
    var counter = document.getElementById('matrixCount');

    function apply() {
      var group = (document.querySelector('[data-filter-group][aria-pressed="true"]') || {}).dataset;
      var g = group ? group.filterGroup : 'all';
      var eBtn = document.querySelector('[data-filter-element][aria-pressed="true"]');
      var e = eBtn ? eBtn.dataset.filterElement : 'all';
      var shown = 0;

      matrix.querySelectorAll('tbody tr').forEach(function (row) {
        var rowOk = g === 'all' || row.dataset.group === g;
        row.hidden = !rowOk;
        // ซ่อนทุกช่องเสมอ แล้วค่อยแสดงเฉพาะช่องที่ผ่านทั้งสองตัวกรอง
        // (เดิมแถวที่ถูกซ่อนด้วยตัวกรองกลุ่มไม่ได้ถูกแตะ ทำให้สถานะช่องค้างจากรอบก่อน)
        row.querySelectorAll('td').forEach(function (cell) {
          var cellOk = e === 'all' || cell.dataset.element === e;
          cell.hidden = !cellOk;
          if (rowOk && cellOk) shown++;
        });
      });

      matrix.querySelectorAll('thead th').forEach(function (th) {
        var el = th.dataset.element;
        // หัวมุมซ้ายไม่มีธาตุ ต้องอยู่เสมอ ไม่ให้ถูกซ่อนตอนกรองตามธาตุ
        if (!el) return;
        th.hidden = !(e === 'all' || el === e);
      });

      if (counter) counter.textContent = shown;
    }

    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        buttons.forEach(function (o) { o.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
        apply();
      });
    });
    colButtons.forEach(function (b) {
      b.addEventListener('click', function () {
        var already = b.getAttribute('aria-pressed') === 'true';
        colButtons.forEach(function (o) { o.setAttribute('aria-pressed', 'false'); });
        if (already) {
          document.querySelector('[data-filter-element="all"]').setAttribute('aria-pressed', 'true');
        } else {
          b.setAttribute('aria-pressed', 'true');
        }
        apply();
      });
    });
    apply();
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // ---------- ธาตุวันนี้กับคุณ ----------
  // จำเฉพาะ MBTI กับธาตุ ไว้ในเครื่องของผู้ใช้เท่านั้น และจำเมื่อกดปุ่มเอง ไม่เก็บวันเกิด ไม่ส่งไปไหน
  var daily = (function () {
    var D = window.__DAILY__;
    var body = document.getElementById('dailyBody');
    if (!D || !body || !window.__BAZI__ || !window.__THOUGHT__) return null;
    var KEY = 'myElement';
    var shown = '';

    // สมาชิกดูข้อคิดจากดวงที่เก็บไว้ที่ /me/ แทน จะได้ไม่เห็นธาตุสองค่าที่ไม่ตรงกัน
    // เงื่อนไขเดียวกับ visible() และ signedIn() ใน src/member/api.js ซึ่งไฟล์นี้ import ไม่ได้
    function isMember() {
      if (!/(?:^|;\s*)dc_in=1/.test(document.cookie)) return false;
      var mode = document.documentElement.getAttribute('data-member');
      try { return mode === 'on' || (mode === 'hidden' && localStorage.getItem('dcMember') === '1'); } catch (e) { return false; }
    }

    function load() {
      try {
        var v = JSON.parse(localStorage.getItem(KEY) || 'null');
        if (v && D.stems[v.s] && /^[EI][NS][TF][JP]$/.test(v.t)) return v;
      } catch (e) {}
      return null;
    }
    function save(t, s) {
      try { localStorage.setItem(KEY, JSON.stringify({ t: t, s: s })); } catch (e) { return false; }
      render();
      return true;
    }
    function forget() {
      try { localStorage.removeItem(KEY); } catch (e) {}
      render();
    }

    function today(me) {
      return window.__THOUGHT__({ meStem: me && me.s, now: new Date(), data: D, stemOfDay: function (iso) { return window.__BAZI__(iso).stemKey; } });
    }
    // เปลี่ยนเมื่อขึ้นวันใหม่ หรือเข้าและออกจากระบบ
    function stateOf(day) { return day.dateLabel + day.late + isMember(); }
    function stemName(key) {
      var s = D.stems[key];
      return '<span class="daily-stem" style="color:' + s.color + '">' + esc(s.name) + ' <span lang="zh">' + s.hanzi + '</span></span>';
    }

    function render() {
      var me = load();
      var day = today(me);
      shown = stateOf(day);
      var head = '<p class="daily-date">' + esc(day.dateLabel) + ' · วันของ ' + stemName(day.dayStem) +
        (day.late ? ' <span class="daily-late">(ปาจื้อนับเป็นวันใหม่ตั้งแต่ 23:00 น.)</span>' : '') + '</p>';
      if (isMember()) {
        body.innerHTML = head + '<p class="daily-go"><a class="btn btn-primary" href="/me/">ดูวันนี้ของคุณ ' + icon('arrowRight') + '</a></p>';
        return;
      }
      if (!me) {
        body.innerHTML = head +
          '<p class="daily-empty">เลือก MBTI และธาตุประจำตัวด้านล่าง แล้วกด "จำไว้" เพื่อกลับมาดูข้อคิดใหม่ได้ทุกวัน</p>';
        return;
      }
      var god = D.gods[D.map[me.s][day.dayStem]];
      body.innerHTML = head +
        '<div class="daily-grid"><div>' +
          '<h3>' + esc(day.title) + '</h3>' +
          '<p>' + esc(day.text) + '</p>' +
          '<p class="daily-why">วันนี้ชวนคุณเรื่อง' + esc(day.theme) + ' เพราะธาตุของวันเป็น <a href="/tengods/">' + esc(god.name) + ' (' + god.hanzi + ')</a> ของคุณ</p>' +
        '</div><div class="daily-try"><b>ลองวันนี้</b><p>' + esc(day.tryThis) + '</p></div></div>' +
        '<p class="daily-me">คุณคือ ' + esc(me.t) + ' · ' + stemName(me.s) +
          ' <a href="/pair/' + me.t.toLowerCase() + '-' + me.s + '/">อ่านตัวตนของคุณ ' + icon('arrowRight') + '</a>' +
          ' <button type="button" id="dailyForget">ลืมข้อมูลนี้</button></p>';
    }

    body.addEventListener('click', function (e) {
      if (e.target && e.target.id === 'dailyForget') forget();
    });
    // เปิดหน้าค้างไว้ข้ามวัน แล้วกลับมาดู ต้องได้ของวันใหม่
    function refresh() { if (stateOf(today()) !== shown) render(); }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); });
    window.__WATCH_DAY__(refresh);
    // กดย้อนกลับมาเจอหน้าที่เบราว์เซอร์จำไว้ อาจเข้าหรือออกจากระบบไปแล้ว
    window.addEventListener('pageshow', function (e) {
      if (e.persisted) refresh();
    });
    render();
    return { save: save, canSave: function (t, s) { var m = load(); return !isMember() && !(m && m.t === t && m.s === s); } };
  })();

  // ---------- เครื่องมือหา "ธาตุประจำตัว" ----------
  var finder = document.getElementById('finder');
  if (finder && window.__PAIRS__) {
    // ข้อมูลมาเป็นอาร์เรย์ — สร้างดัชนีสำหรับค้นด้วยคีย์ "TYPE|stem"
    var pairList = window.__PAIRS__;
    var pairs = {};
    pairList.forEach(function (p) { pairs[p.t + '|' + p.s] = p; });
    var state = { type: null, stem: null };

    var TONE = { peak: 'var(--peak)', high: 'var(--high)', good: 'var(--good)', mixed: 'var(--mixed)', hard: 'var(--hard)' };

    var typeButtons = Array.prototype.slice.call(finder.querySelectorAll('[data-pick-type]'));
    var stemButtons = Array.prototype.slice.call(finder.querySelectorAll('[data-pick-stem]'));
    var result = document.getElementById('finderResult');
    var daySel = document.getElementById('birthDay');
    var monthSel = document.getElementById('birthMonth');
    var yearSel = document.getElementById('birthYear');
    var dateNote = document.getElementById('birthNote');

    function pickType(code) {
      state.type = code;
      typeButtons.forEach(function (b) {
        b.setAttribute('aria-pressed', b.dataset.pickType === code ? 'true' : 'false');
      });
      render();
    }

    function pickStem(key, fromCalc) {
      state.stem = key;
      stemButtons.forEach(function (b) {
        b.setAttribute('aria-pressed', b.dataset.pickStem === key ? 'true' : 'false');
      });
      if (!fromCalc && dateNote) {
        dateNote.textContent = 'เลือกเองแทนคำนวณจากวันเกิด — ถ้าอยากให้คำนวณใหม่ ให้เลือกวันเกิดอีกครั้ง';
        dateNote.classList.remove('is-error');
      }
      render();
    }

    function render() {
      if (!state.type || !state.stem || !result) return;
      var p = pairs[state.type + '|' + state.stem];
      if (!p) return;
      var tone = TONE[p.band] || TONE.good;
      result.innerHTML =
        '<div class="result-head">' +
          '<div class="pair-score"><div class="num" style="color:' + tone + '">' + p.score + '</div>' +
          '<div class="band" style="color:' + tone + '">' + esc(p.bandLabel) + '</div></div>' +
          '<img class="badge-img result-badge" src="/assets/badges/stems/' + state.stem + '.svg" width="56" height="56" alt="">' +
          '<div style="flex:1;min-width:220px">' +
          '<p class="result-title">' + esc(p.typeName) + ' × ' + esc(p.stemName) + '</p>' +
          '<p class="result-sub">' + esc(p.open) + '</p>' +
          '</div></div>' +
        '<div class="result-body">' +
          '<div class="advice-box"><b>ลองทำสัปดาห์นี้</b><br>' + esc(p.tryThis) + '</div>' +
          '<p style="margin-top:18px;display:flex;gap:10px;flex-wrap:wrap">' +
          '<a class="btn btn-primary" href="' + esc(p.url) + '">อ่านตัวตนนี้แบบเต็ม ' + icon('arrowRight') + '</a>' +
          '<button class="btn" type="button" id="copyResult">คัดลอกลิงก์เพื่อส่งให้เพื่อน</button>' +
          '</p>' +
          (daily && daily.canSave(state.type, state.stem)
            ? '<p class="daily-save"><button class="btn" type="button" id="saveMine">นี่คือฉัน จำไว้</button>' +
              '<span>กลับมาดูข้อคิดใหม่ได้ทุกวัน จำไว้ในเครื่องนี้เท่านั้น ไม่เก็บวันเกิด</span></p>'
            : '') +
          '<p class="result-more">ธาตุประจำตัวเป็นหนึ่งในสี่เสา <a href="/bazi-calculator/">ถอดรหัสปาจื้อทั้งสี่เสาของคุณ ' + icon('arrowRight') + '</a></p>' +
        '</div>';
      result.classList.add('show');
      result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      syncUrl();
    }

    // เก็บผลไว้ในลิงก์ เพื่อให้ส่งต่อหรือกลับมาดูภายหลังได้
    function syncUrl() {
      if (!window.history || !window.history.replaceState) return;
      var qs = [];
      if (state.type) qs.push('type=' + encodeURIComponent(state.type));
      if (state.stem) qs.push('stem=' + encodeURIComponent(state.stem));
      var url = location.pathname + (qs.length ? '?' + qs.join('&') : '');
      window.history.replaceState(null, '', url);
    }

    document.addEventListener('click', function (e) {
      if (!e.target || e.target.id !== 'saveMine') return;
      if (daily.save(state.type, state.stem)) {
        e.target.parentNode.remove();
        document.getElementById('today').scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        e.target.parentNode.textContent = 'เบราว์เซอร์นี้ไม่อนุญาตให้จำข้อมูล ลองปิดโหมดไม่ระบุตัวตนแล้วกดอีกครั้ง';
      }
    });

    var copyBtn = null;
    document.addEventListener('click', function (e) {
      if (!e.target || e.target.id !== 'copyResult') return;
      copyBtn = e.target;
      var url = location.origin + location.pathname + location.search;
      var done = function () {
        copyBtn.innerHTML = 'คัดลอกแล้ว ' + icon('check');
        if (window.uaReplay && copyBtn.querySelector('.ua')) window.uaReplay(copyBtn.querySelector('.ua'));
        setTimeout(function () { copyBtn.textContent = 'คัดลอกลิงก์เพื่อส่งให้เพื่อน'; }, 2000);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, function () { window.prompt('คัดลอกลิงก์นี้:', url); });
      } else {
        window.prompt('คัดลอกลิงก์นี้:', url);
      }
    });

    typeButtons.forEach(function (b) {
      b.addEventListener('click', function () { pickType(b.dataset.pickType); });
    });
    stemButtons.forEach(function (b) {
      b.addEventListener('click', function () { pickStem(b.dataset.pickStem, false); });
    });

    // คำนวณเสาวันเกิดจากวันเกิด
    if (daySel && monthSel && yearSel) {
      var setNote = function (text, isError) {
        if (!dateNote) return;
        dateNote.textContent = text;
        dateNote.classList.toggle('is-error', !!isError);
      };
      var pad = function (n) { return (n < 10 ? '0' : '') + n; };
      var onBirthChange = function () {
        var d = parseInt(daySel.value, 10);
        var m = parseInt(monthSel.value, 10);
        var y = parseInt(yearSel.value, 10);
        if (!d || !m || !y) { setNote('', false); return; }
        var monthName = monthSel.options[monthSel.selectedIndex].text;
        var dt = new Date(y, m - 1, d);
        if (dt.getMonth() !== m - 1 || dt.getDate() !== d) {
          setNote('ไม่มีวันที่ ' + d + ' ' + monthName + ' ในปี พ.ศ. ' + (y + 543) + ' — ลองเลือกวันใหม่', true);
          return;
        }
        if (dt.getTime() > Date.now()) {
          setNote('วันที่นี้ยังมาไม่ถึง — ลองตรวจปีเกิดอีกครั้ง', true);
          return;
        }
        var calc = window.__BAZI__ ? window.__BAZI__(y + '-' + pad(m) + '-' + pad(d)) : null;
        if (!calc) {
          setNote('คำนวณวันนี้ไม่ได้ — ลองเลือกวันเกิดใหม่', true);
          return;
        }
        setNote('วันเกิด ' + d + ' ' + monthName + ' พ.ศ. ' + (y + 543) + ' — ธาตุประจำตัวของคุณคือ ธาตุ' + calc.elementTh + ' · ' + calc.polarityTh +
          ' (' + calc.stem + ') · ปีนักษัตร' + calc.zodiac, false);
        pickStem(calc.stemKey, true);
      };
      [daySel, monthSel, yearSel].forEach(function (s) { s.addEventListener('change', onBirthChange); });
    }

    // เปิดจากลิงก์ที่มี ?type=...&stem=... เช่น ลิงก์ที่แชร์ต่อไปได้
    (function restoreFromUrl() {
      var params = new URLSearchParams(location.search);
      var t = (params.get('type') || '').toUpperCase();
      var s = (params.get('stem') || '').toLowerCase();
      var tOk = typeButtons.some(function (b) { return b.dataset.pickType === t; });
      var sOk = stemButtons.some(function (b) { return b.dataset.pickStem === s; });
      if (tOk) pickType(t);
      if (sOk) pickStem(s, true);
      if (tOk && sOk && dateNote) {
        dateNote.textContent = 'เปิดจากลิงก์ที่แชร์มา — เลือกเองใหม่ได้ทุกเมื่อ';
      }
    })();
  }
})();
