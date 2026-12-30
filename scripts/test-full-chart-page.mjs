// ตรวจหน้าผังดวงฉบับเต็มและฟอร์มที่ใช้ร่วมกับหน้าถอดรหัสปาจื้อ — ใช้: npm run check:fullchart-page (ต้อง build ก่อน)
import { writeFileSync } from 'node:fs';
import { openBrowser, fillForm } from './browser.mjs';

let failed = 0;
const check = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`  ${ok ? 'OK  ' : 'FAIL'} ${name}${ok ? '' : ` ได้ ${JSON.stringify(got)} ควรเป็น ${JSON.stringify(want)}`}`);
};
const b = await openBrowser();
try {
  // ---------- ฟอร์มร่วม บนหน้าเดิม ----------
  await b.open('/bazi-calculator/');
  check('หน้าเดิม: ฟอร์มว่างมีข้อความเตือน', await b.run("document.getElementById('bzForm').requestSubmit(); return document.getElementById('bzError').textContent"), 'เลือกวัน เดือน และปีเกิดให้ครบก่อนนะ');
  check('หน้าเดิม: สี่เสา', await b.run(`${fillForm({ day: 15, month: 8, year: 1990, hour: 14, minute: 30, gender: 'male' })}
    return [...document.querySelectorAll('#bzPillars .bz-pillar')].slice(0, 4).map((p) => [...p.querySelectorAll('.bz-char')].map((c) => c.textContent).join('')).sort()`), ['丁未', '壬子', '庚午', '甲申'].sort());
  check('หน้าเดิม: แสดงเวลาสุริยะ', await b.run("return !document.getElementById('bzSolarBox').hidden"), true);
  check('หน้าเดิม: กรอกใหม่แล้วฟอร์มว่าง', await b.run("document.getElementById('bzNew').click(); return [document.getElementById('bzDay').value, document.activeElement.id]"), ['', 'bzDay']);

  // ---------- หน้าผังฉบับเต็ม ----------
  const freeze = (at) => `const Real = Date; window.Date = class extends Real { constructor(...a) { super(...(a.length ? a : ['${at}'])); } };`;
  const S = { day: 26, month: 12, year: 2026, hour: 11, minute: 28, gender: 'male' };
  const lefts = (sel) => `[...document.querySelectorAll('${sel}')].sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)`;
  for (const width of [1280, 768, 375]) {
    await b.open('/full-bazi-chart/', width);
    check(`${width}: ก่อนกรอกไม่มีผัง`, await b.run("return document.querySelectorAll('[data-pillar]').length"), 0);
    await b.run(`${freeze('2026-12-29T12:00')} ${fillForm(S)}`);
    check(`${width}: เสาเรียง ยาม วัน เดือน ปี`, await b.run(`return ${lefts('[data-pillar]')}.map((e) => e.dataset.pillar)`), ['hour', 'day', 'month', 'year']);
    check(`${width}: ไม่ล้นแนวนอน`, await b.run('return document.documentElement.scrollWidth <= innerWidth'), true);
    check(`${width}: สี่เสาอยู่ในจอครบ`, await b.run("return [...document.querySelectorAll('[data-pillar]')].every((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })"), true);
    check(`${width}: วัยจรช่วงแรกอยู่ขวาสุด เดือนแรกอยู่ซ้ายสุด`, await b.run(`return [${lefts('[data-cycle]')}.filter((e) => e.dataset.cycle !== 'before').pop().dataset.cycle, ${lefts('[data-month]')}[0].dataset.month, ${lefts('[data-cycle]')}.pop().dataset.cycle]`), ['0', '7', 'before']);
    check(`${width}: ช่องที่เลือกอยู่ในกรอบที่มองเห็น`, await b.run("return [...document.querySelectorAll('.fc-scroll [aria-pressed=true]')].map((e) => { const r = e.getBoundingClientRect(), f = e.closest('.fc-scroll').getBoundingClientRect(); return r.left >= f.left - 1 && r.right <= f.right + 1; })"), [true, true]);
  }
  await b.open('/full-bazi-chart/');
  check('สี่เสาถูกต้อง', await b.run(`${freeze('2026-12-29T12:00')} ${fillForm(S)} return [...document.querySelectorAll('[data-pillar]')].map((p) => [...p.querySelectorAll('.fc-char')].map((c) => c.textContent).join('')).join(' ')`), '庚午 甲戌 庚子 丙午');
  check('ภาพนักษัตรในสี่เสา', await b.run("return document.querySelectorAll('[data-pillar] svg.zodiac').length"), 4);
  // ---------- ภาพก้านฟ้า และการแยกราศีบนกับราศีล่าง ----------
  const count = (sel) => `document.querySelectorAll('${sel}').length`;
  check('ภาพก้านฟ้าในเรือน แถบจร และสี่เสาใหญ่', await b.run(`return ['[data-palace]', 'button[data-cycle]:not(.fc-before)', '[data-year]', '[data-month]'].map((s) => [...document.querySelectorAll(s)].every((e) => e.querySelectorAll('.fc-up svg.stem-badge').length === 1 && e.querySelectorAll('.fc-low svg.zodiac').length === 1)).concat(${count('[data-pillar] svg.stem-badge')})`), [true, true, true, true, 4]);
  check('ภาพก้านฟ้าตรงกับอักษร', await b.run("return [...document.querySelectorAll('.fc-up')].every((e) => e.querySelector('svg.stem-badge').innerHTML.includes('badge-' + { 甲: 'jia', 乙: 'yi', 丙: 'bing', 丁: 'ding', 戊: 'wu', 己: 'ji', 庚: 'geng', 辛: 'xin', 壬: 'ren', 癸: 'gui' }[e.querySelector('.fc-mid').textContent] + '-'))"), true);
  check('ราศีล่างเริ่มระดับเดียวกันทุกช่อง', await b.run("return ['.fc-palaces', '#fcLuck', '#fcAnnual', '#fcMonths'].map((s) => new Set([...document.querySelectorAll(s + ' .fc-low')].map((e) => Math.round(e.getBoundingClientRect().top))).size)"), [1, 1, 1, 1]);
  check('สี่เสามีหัวราศีบนและราศีล่าง', await b.run("return [...document.querySelectorAll('[data-pillar]')].map((e) => [...e.querySelectorAll('.fc-half b')].map((x) => x.textContent).join('/'))"), Array(4).fill('ราศีบน/ราศีล่าง'));
  check('สี่เสาลงสีตามธาตุทั้งครึ่งบนและครึ่งล่าง', await b.run(`return [...document.querySelectorAll('[data-pillar]')].every((p) => [['.is-up', '.fc-stem', 4], ['.is-low', '.fc-branch', 6]].every(([half, main, n]) => {
    const rows = [...p.querySelectorAll(half)], el = getComputedStyle(p.querySelector(main)).getPropertyValue('--el');
    return rows.length === n && rows.every((r) => getComputedStyle(r).getPropertyValue('--half') === el && getComputedStyle(r).backgroundColor !== getComputedStyle(p).backgroundColor); }))`), true);
  check('สี่เสาใช้ภาพก้านฟ้าแทนลายน้ำ และตรงกับอักษร', await b.run("return [document.querySelectorAll('.fc-art').length, [...document.querySelectorAll('[data-pillar]')].map((p) => p.querySelector('svg.stem-badge')?.innerHTML.match(/badge-(\\w+)-large/)?.[1])]"), [0, ['geng', 'jia', 'geng', 'bing']]);
  check('เรือนสามช่อง', await b.run("return [...document.querySelectorAll('[data-palace]')].map((e) => e.dataset.palace)"), ['body', 'conception', 'life']);
  const annual = "[...document.querySelectorAll('[data-year]')].map((e) => Number(e.dataset.year)).sort()";
  check('เริ่มที่ก่อนเข้าวัยจร', await b.run(`return [document.querySelector('[data-cycle][aria-pressed=true]').dataset.cycle, ${annual}]`), ['before', [2026, 2027, 2028, 2029, 2030, 2031]]);
  check('กดวัยจรที่ 2 แล้วปีจรเปลี่ยน', await b.run(`document.querySelector('[data-cycle="1"]').click(); const y = ${annual}; return [y[0], y[10], y.length, document.activeElement.dataset.cycle]`), [2040, 2050, 11, '1']);
  check('กดปีแล้วเดือนจรเปลี่ยน', await b.run(`document.querySelector('[data-year="2041"]').click(); return document.getElementById('fcMonthsHead').textContent.includes('2584')`), true);
  // ---------- ปีจรและเดือนจร 11 แท่ง ----------
  await b.open('/full-bazi-chart/');
  const mid = (sel) => `(() => { const l = ${lefts(sel)}; return [l.length, l.findIndex((e) => e.classList.contains('is-now'))]; })()`;
  check('ปีและเดือนปัจจุบันอยู่กลาง 11 แท่ง', await b.run(`${freeze('2026-12-29T12:00')} ${fillForm({ day: 15, month: 8, year: 1990, hour: 14, minute: 30, gender: 'female' })} return [${mid('[data-year]')}, ${mid('[data-month]')}, document.querySelector('[data-year][aria-pressed=true]').dataset.year]`), [[11, 5], [11, 5], '2026']);
  check('กดปีที่อยู่คนละวัยจร วัยจรเปลี่ยนตาม แถวปีไม่ขยับ', await b.run(`const at = () => document.querySelector('[data-cycle][aria-pressed=true]').dataset.cycle; const a = at(), y = ${annual}; const far = [...document.querySelectorAll('[data-year]')].map((e) => e.dataset.year).sort(); document.querySelector('[data-year="' + far[0] + '"]').click(); const p = at(); document.querySelector('[data-year="' + far[10] + '"]').click(); return [p !== a || at() !== a, JSON.stringify(y) === JSON.stringify(${annual}), document.activeElement.dataset.year]`), [true, true, '2031']);
  // ---------- สารทที่เกิด ลัคนาจร และดาวเพิ่ม ----------
  await b.open('/full-bazi-chart/');
  check('สารทที่เกิดอยู่หัวผัง', await b.run(`${freeze('2026-12-29T12:00')} ${fillForm(S)} return [...document.querySelectorAll('.fc-meta li')].map((e) => e.textContent).find((x) => x.startsWith('สารท'))`), 'สารทที่ 22 กลางฤดูหนาว (ตังโจ่ย) 冬至 เริ่ม 22 ธันวาคม');
  const lifeRow = "[...document.querySelectorAll('[data-life-year]')].map((e) => e.dataset.lifeYear + [...e.querySelectorAll('.fc-mid')].map((x) => x.textContent).join(''))";
  check('ลัคนาจรตรงปีกับปีจร และตรงกับภาพอ้างอิง', await b.run(`const l = ${lifeRow}; return [l.slice(-5).reverse(), l.length === document.querySelectorAll('[data-year]').length]`), [['2026戊戌', '2027丁酉', '2028丙申', '2029乙未', '2030甲午'], true]);
  check('กดปีแล้วลัคนาจรเลือกปีเดียวกัน', await b.run("document.querySelector('[data-year=\"2028\"]').click(); return [...document.querySelectorAll('[data-life-year][aria-current=true]')].map((e) => e.dataset.lifeYear)"), ['2028']);
  check('ตารางดาวแยกผู้อุปถัมภ์กลางวันและกลางคืน', await b.run("return ['กลางวัน', 'กลางคืน'].map((n) => [...document.querySelectorAll('.fc-startable li')].find((e) => e.textContent.includes(n)).textContent.match(/[丑未]/)[0])"), ['未', '丑']);
  // ---------- ปฏิกิริยาระหว่างเสา ----------
  await b.open('/full-bazi-chart/');
  const cards = (g) => `document.querySelectorAll('[data-act^="${g}-"]').length`;
  await b.run(fillForm(S));
  check('ก่อนวัยจร: กลุ่มวัยจรบอกว่ายังไม่เข้า', await b.run(`return [${cards('natal')}, ${cards('luck')}, document.querySelector('[data-group=luck]').textContent.includes('ยังไม่เข้าวัยจรแรก')]`), [9, 0, true]);
  check('วัยจร 辛丑: 6 การ์ด', await b.run(`document.querySelector('[data-cycle="0"]').click(); return ${cards('luck')}`), 6);
  check('การ์ดปฏิกิริยามีภาพครบทุกอักษร ทั้งสามกลุ่ม', await b.run(`return ['natal', 'luck', 'annual'].map((g) => { const cells = [...document.querySelectorAll('[data-act^="' + g + '-"] .fc-act-c')];
    return cells.length > 0 && cells.every((e) => e.querySelectorAll('甲乙丙丁戊己庚辛壬癸'.includes(e.querySelector('b').textContent) ? 'svg.stem-badge' : 'svg.zodiac').length === 1 && e.querySelectorAll('svg').length === 1); })`), [true, true, true]);
  check('เปลี่ยนวัยจรแล้วรายการเปลี่ยน', await b.run(`const a = document.querySelector('[data-group=luck]').textContent; document.querySelector('[data-cycle="1"]').click(); const z = document.querySelector('[data-group=luck]').textContent; document.querySelector('[data-cycle="0"]').click(); return a !== z`), true);
  check('แถบเสาเรียงลำดับ', await b.run(`return ${lefts('[data-at]')}.map((e) => e.dataset.at)`), ['annual', 'luck', 'hour', 'day', 'month', 'year']);
  const linked = "const on = [...document.querySelectorAll('[data-at][aria-current=true]')]; const box = document.getElementById('fcLink').getBoundingClientRect(); const want = on.map((e) => { const r = e.getBoundingClientRect(); return r.left + r.width / 2 - box.left; }); const got = document.getElementById('fcLink').dataset.x.split(',').map(Number); return [on.map((e) => e.dataset.at), got.length === want.length && got.every((x, i) => Math.abs(x - want[i]) <= 2) && document.querySelectorAll('#fcLink path').length === 1]";
  const pick = "const c = [...document.querySelectorAll('[data-act^=\"natal-\"]')].find((e) => e.dataset.parts === 'month,year');";
  check('กดการ์ด เดือน–ปี แล้วเชื่อมสองเสา', await b.run(`${pick} c.click(); ${linked}`), [['month', 'year'], true]);
  check('การ์ดที่เลือกมีอันเดียว', await b.run("return [...document.querySelectorAll('[data-act][aria-pressed=true]')].map((e) => e.dataset.parts)"), ['month,year']);
  await b.run("document.querySelector('[data-act=\"natal-0\"]').focus()");
  await b.key('Enter', 'Enter', 13);
  check('Enter บนการ์ด', await b.run("return [document.querySelector('[data-act][aria-pressed=true]').dataset.act, document.activeElement.dataset.act]"), ['natal-0', 'natal-0']);
  check('การ์ดสามเสาเชื่อมครบ', await b.run(`${fillForm({ day: 15, month: 1, year: 1980, hour: 7, minute: 0, gender: 'male' })} const all = [...document.querySelectorAll('[data-act]')].filter((e) => e.dataset.parts.split(',').length > 2); if (!all.length) return 'ไม่มีการ์ดสามเสา'; all[0].click(); ${linked.replace('return [on.map((e) => e.dataset.at),', 'return [on.length === all[0].dataset.parts.split(",").length,')}`), [true, true]);
  await b.open('/full-bazi-chart/', 375);
  check('375: แถบเสาค้างบนจอ ไม่บังการ์ดที่เลือก', await b.run(`${fillForm(S)} document.querySelector('[data-cycle="0"]').click(); const all = [...document.querySelectorAll('[data-act]')]; const c = all[all.length - 2]; c.focus(); c.click(); await new Promise((r) => setTimeout(r, 700)); const s = document.querySelector('.fc-strip').getBoundingClientRect(), k = c.getBoundingClientRect(); return [s.top >= 0 && s.bottom < innerHeight, k.top >= s.bottom - 1 || k.bottom <= s.top, document.documentElement.scrollWidth <= innerWidth]`), [true, true, true]);
  await b.open('/full-bazi-chart/');
  check('ไม่รู้เวลาเกิด', await b.run(`${fillForm({ ...S, noTime: true })} return [document.querySelector('[data-pillar=hour]').textContent.includes('ไม่ทราบเวลา'), document.querySelectorAll('[data-palace]').length, document.getElementById('fcResult').textContent.includes('โดยประมาณ'), document.querySelectorAll('[data-at=hour]').length]`), [true, 1, true, 0]);
  check('ไม่รู้เวลาเกิด ไม่มีลัคนาจร', await b.run("return document.querySelectorAll('[data-life-year], #fcLife').length"), 0);
  check('อายุเกินช่วงที่ 10 ไม่พัง', await b.run(`document.getElementById('bzNoTime').click(); ${fillForm({ ...S, year: 1900 })} return document.querySelector('[data-cycle][aria-pressed=true]').dataset.cycle`), '9');
  check('ไม่มีวันเกิดใน URL หรือที่เก็บข้อมูล', await b.run("return [location.search, location.hash, /1900|2026|bz/i.test(JSON.stringify(localStorage))]"), ['', '', false]);
  check('กรอกใหม่แล้วผังหาย', await b.run("document.getElementById('fcNew').click(); return [document.querySelectorAll('[data-pillar]').length, document.activeElement.id]"), [0, 'bzDay']);
  check('โหลดไลบรารีไม่ได้ แจ้งผู้ใช้', await b.run(`window.Solar = undefined; ${fillForm(S)} return document.getElementById('bzError').textContent.includes('ไม่สำเร็จ')`), true);
  // ---------- บันทึก JPG ----------
  // ดักลิงก์ดาวน์โหลดแทนการบันทึกไฟล์จริง แล้วอ่านขนาดจากไฟล์ภาพที่ได้
  const save = `
    if (!window.__saved) { window.__saved = []; const make = URL.createObjectURL; URL.createObjectURL = (x) => { window.__blob = x; return make.call(URL, x); };
      HTMLAnchorElement.prototype.click = function () { window.__saved.push(this.download); }; }
    document.getElementById('fcJpg').click();
    for (let i = 0; i < 150 && document.querySelector('#fcJpg:disabled, #fcJpg[aria-disabled=true]'); i++) await new Promise((r) => setTimeout(r, 100));`;
  const size = "const img = await createImageBitmap(window.__blob); return [window.__saved.pop(), window.__blob.type, img.width >= 1700 && img.width <= 2000, img.width * img.height <= 16000000, img.height]";
  const sizes = [];
  for (const [name, width, d] of [['ดวง S', 1280, S], ['ดวง S', 375, S], ['ไม่รู้เวลา', 1280, { ...S, noTime: true }], ['ดาวเยอะ', 1280, { day: 15, month: 8, year: 1990, hour: 14, minute: 30, gender: 'female' }]]) {
    await b.open('/full-bazi-chart/', width);
    await b.run(fillForm(d));
    const r = await b.run(save + size);
    sizes.push(r.pop());
    check(`JPG ${name} จอ ${width}`, r, ['full-bazi-chart.jpg', 'image/jpeg', true, true]);
    if (process.env.JPG_DIR) writeFileSync(`${process.env.JPG_DIR}/jpg-${sizes.length}.jpg`, Buffer.from(await b.run("return await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.readAsDataURL(window.__blob); })"), 'base64'));
  }
  check('JPG สูงเท่ากันจากจอคอมและโทรศัพท์', sizes[0] === sizes[1] && sizes[0] > 2000, true);
  check('JPG สร้างไม่สำเร็จ แจ้งผู้ใช้', await b.run(`const real = HTMLCanvasElement.prototype.toBlob; HTMLCanvasElement.prototype.toBlob = (cb) => cb(null); ${save} HTMLCanvasElement.prototype.toBlob = real; return [window.__saved.length, document.getElementById('fcJpgNote').textContent.includes('ไม่สำเร็จ')]`), [0, true]);
  const share = (body) => `window.matchMedia = () => ({ matches: true }); navigator.canShare = () => true; navigator.share = async (x) => { window.__shared = x.files[0].name; ${body} }; ${save} return [window.__shared, window.__saved.length, document.getElementById('fcJpgNote').textContent.includes('ไม่สำเร็จ')]`;
  check('โทรศัพท์: ยกเลิกแชร์ไม่ใช่ข้อผิดพลาด', await b.run(share("throw new DOMException('x', 'AbortError');")), ['full-bazi-chart.jpg', 0, false]);
  check('โทรศัพท์: แชร์ไม่ได้ให้ดาวน์โหลดแทน', await b.run(share("throw new DOMException('x', 'NotAllowedError');")), ['full-bazi-chart.jpg', 1, false]);
  // ---------- จากการตรวจรอบสุดท้าย ----------
  // ตรึงวันของเครื่อง แล้วดูว่าเดือนจรเปิดมาที่เดือนปาจื้อปัจจุบัน (เปลี่ยนที่สารท ไม่ใช่วันที่ 1)
  for (const [at, want] of [['2026-12-29T12:00', ['12', true]], ['2026-12-03T12:00', ['11', true]], ['2027-01-02T12:00', ['12', true]]]) {
    await b.open('/full-bazi-chart/', 375);
    check(`375: เดือนจรเปิดที่เดือนปัจจุบัน ${at.slice(0, 10)}`, await b.run(`${freeze(at)} ${fillForm(S)}
      const f = document.getElementById('fcMonths'), e = f.querySelector('.is-now'); if (!e) return [null, f.scrollLeft === 0];
      const r = e.getBoundingClientRect(), k = f.getBoundingClientRect(); return [e.dataset.month, r.left >= k.left - 1 && r.right <= k.right + 1];`), want);
  }
  const spy = "window.__text = []; const ft = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (x, ...a) { window.__text.push(x); return ft.call(this, x, ...a); };";
  await b.open('/full-bazi-chart/', 1280);
  await b.run(fillForm({ day: 15, month: 8, year: 1990, hour: 14, minute: 30, gender: 'female' }));
  check('JPG ใช้ช่วงที่เลือกตอนกดปุ่ม', await b.run(`${spy} document.querySelector('[data-cycle="3"]').click(); const age = document.getElementById('fcAnnualHead').textContent.match(/\\d+–\\d+/)[0];
    ${save.replace("getElementById('fcJpg').click();", "getElementById('fcJpg').click(); document.querySelector('[data-cycle=\"7\"]').click();")} return window.__text.join('').includes('ในวัยจรอายุ' + age) || window.__text.join(' ').replace(/ /g, '').includes('ในวัยจรอายุ' + age)`), true);
  check('JPG บอกที่มาตรงกับหน้าเว็บ', await b.run("const s = window.__text.join('').replace(/ /g, ''); return [s.includes('สี่เสาวัยจรปีจรเดือนจรและวันจีนคำนวณด้วยlunar-javascript1.8.2'), s.includes('ส่วนอื่นคำนวณด้วย')]"), [true, false]);
  // ---------- JPG ต้องมีทุกอย่างที่หน้าเว็บแสดง ----------
  for (const [name, d] of [['ผู้ใหญ่', { day: 15, month: 8, year: 1990, hour: 14, minute: 30, gender: 'female' }], ['ก่อนเข้าวัยจร', S], ['ไม่รู้เวลา', { ...S, year: 1987, noTime: true }]]) {
    await b.open('/full-bazi-chart/', 1280);
    check(`JPG มีข้อความครบเท่าหน้าเว็บ ${name}`, await b.run(`${freeze('2026-12-29T12:00')} ${fillForm(d)} ${spy} ${save}
      const flat = (t) => t.replace(/\\s/g, ''); const jpg = flat(window.__text.join(''));
      const parts = ['.fc-result h2', '.fc-meta li', '.fc-pillar .fc-row', '.fc-pillar .fc-stem', '.fc-pillar .fc-branch', '.fc-palace .fc-head', '.fc-palace .fc-dim', '.fc-facts dt', '.fc-facts dd', '.fc-result h3', '.fc-result h4',
        '.fc-sums p', '.fc-bar > span', '.fc-startable li > *', '.fc-ptop', '.fc-phase .fc-g', '.fc-at', '.fc-act-c', '.fc-act .bz-dot', '.fc-act-say', '.bz-legend span', '.fc-chart ~ .card .bz-small'];
      return parts.flatMap((s) => [...document.querySelectorAll(s)].flatMap((e) => { const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); const out = []; while (w.nextNode()) out.push(flat(w.currentNode.textContent)); return out; }).filter((t) => t && !jpg.includes(t)).map((t) => s + ' ' + t)).slice(0, 5)`), []);
  }
  // ภาพกดไม่ได้ จึงต้องเห็นทุกคู่พร้อมกัน: หนึ่งปฏิกิริยา = หนึ่งแถว อักษรอยู่ตรงคอลัมน์ของเสา มีเส้นเชื่อมทุกแถว
  for (const [name, d] of [['ผู้ใหญ่', { day: 15, month: 8, year: 1990, hour: 14, minute: 30, gender: 'female' }], ['ก่อนเข้าวัยจร', S], ['ไม่รู้เวลา', { ...S, year: 1987, noTime: true }]]) {
    await b.open('/full-bazi-chart/', 1280);
    check(`JPG แสดงปฏิกิริยาครบทุกคู่ ${name}`, await b.run(`${freeze('2026-12-29T12:00')} ${fillForm(d)}
      const drawn = [], lines = []; const P = CanvasRenderingContext2D.prototype, ft = P.fillText, lt = P.lineTo, mt = P.moveTo; let from;
      P.fillText = function (t, x, y) { drawn.push({ t, x, y, mid: x + this.measureText(t).width / 2 }); return ft.call(this, t, x, y); };
      P.moveTo = function (x, y) { from = [x, y]; return mt.call(this, x, y); };
      P.lineTo = function (x, y) { if (from && from[1] === y) lines.push([from[0], x, y]); return lt.call(this, x, y); };
      ${save}
      const top = drawn.find((e) => e.t.includes('刑冲合害')).y, rows = drawn.filter((e) => e.y > top), col = {}, bad = [];
      const acts = [...document.querySelectorAll('.fc-act')];
      for (const a of acts) {
        const title = a.querySelector('.bz-dot').textContent.trim(), chars = [...a.querySelectorAll('.fc-act-c b')].map((e) => e.textContent).join(''), parts = a.dataset.parts.split(',');
        const hit = rows.find((e) => {
          if (e.used || e.t !== title) return false;
          const cells = rows.filter((c) => /^\\p{Script=Han}$/u.test(c.t) && c.x < e.x && Math.abs(c.y - e.y) < 45).sort((m, n) => m.x - n.x);
          if (cells.map((c) => c.t).join('') !== chars || !parts.every((k, i) => col[k] === undefined || Math.abs(col[k] - cells[i].mid) < 3)) return false;
          if (!lines.some(([l, r, y]) => l <= cells[0].mid + 40 && r >= cells.at(-1).mid - 40 && Math.abs(y - cells[0].y) < 45)) return false;
          parts.forEach((k, i) => { col[k] = cells[i].mid; });
          return (e.used = true);
        });
        if (!hit) bad.push(title + ' ' + chars);
      }
      return [acts.length > 0, bad.length, bad.slice(0, 3)]`), [true, 0, []]);
  }
  // เจ้าของให้ JPG มีพื้นสว่างแบบเดียว ไม่ว่าหน้าเว็บใช้ธีมไหน
  for (const theme of ['dark', 'light']) {
    await b.open('/full-bazi-chart/', 1280, { theme });
    check(`JPG พื้นสว่างเสมอ ธีม ${theme}`, await b.run(`${fillForm(S)} const choices = document.querySelectorAll('.fc-save input').length; ${save}
      const img = await createImageBitmap(window.__blob), k = document.createElement('canvas').getContext('2d'); k.drawImage(img, 0, 0); return [choices, [...k.getImageData(5, 5, 1, 1).data].slice(0, 3).every((v) => v > 235)]`), [0, true]);
  }
  check('บันทึกแล้วโฟกัสยังอยู่ที่ปุ่ม', await b.run(`document.getElementById('fcJpg').focus(); ${save} return document.activeElement.id`), 'fcJpg');
  check('กรอกข้อมูลใหม่แล้วไม่บันทึกภาพของดวงเดิม', await b.run("window.__saved.length = 0; document.getElementById('fcJpg').click(); document.getElementById('fcNew').click(); await new Promise((r) => setTimeout(r, 4000)); return window.__saved.length"), 0);
  check('ลิงก์จากหน้าเดิมและท้ายเว็บ', await (async () => { await b.open('/bazi-calculator/'); return b.run(`${fillForm(S)} return [!!document.querySelector('#bzResult a[href="/full-bazi-chart/"]'), !!document.querySelector('.site-footer a[href="/full-bazi-chart/"]')]`); })(), [true, true]);
  check('ไม่มี error', b.errors, []);
} finally { await b.close(); }
console.log(failed ? `\nไม่ผ่าน ${failed} ข้อ` : '\nผ่านทั้งหมด');
process.exit(failed ? 1 : 0);
