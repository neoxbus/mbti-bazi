// ทดสอบแถบสลับ "คำอ่าน | ผังเต็ม" และการพาวันเกิดข้ามหน้าในแท็บเดิม
// ใช้: node scripts/test-view-switch.mjs
import { openBrowser, fillForm, sleep } from './browser.mjs';

let failed = 0;
const check = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`  ${ok ? 'OK  ' : 'FAIL'} ${name}${ok ? '' : ` ได้ ${JSON.stringify(got)} ควรเป็น ${JSON.stringify(want)}`}`);
};
const CALC = '/bazi-calculator/', FULL = '/full-bazi-chart/';
const A = { day: 15, month: 8, year: 1990, hour: 14, minute: 30, gender: 'female' };
const b = await openBrowser();
const setTo = (id, v) => `{ const e = document.getElementById('${id}'); if (e.type === 'checkbox') e.checked = ${v}; else e.value = '${v}'; e.dispatchEvent(new Event('change', { bubbles: true })); }`;
const VALUES = `return ['bzDay','bzMonth','bzYear','bzHour','bzMinute','bzNoTime','bzCountry','bzCity','bzLon','bzZone','bzSolar','bzLate'].map((i) => { const e = document.getElementById(i); return e.type === 'checkbox' ? e.checked : e.value; }).concat(document.querySelector('input[name="bzGender"]:checked')?.value ?? null)`;
const HAS = { [CALC]: "document.querySelector('#bzResult h2')?.textContent === 'ดวงปาจื้อของคุณ'", [FULL]: "!!document.querySelector('#fcResult .fc-pillar')" };
// กดลิงก์แล้วรอหน้าใหม่ ถ้าไม่มีลิงก์คืน false
async function go(selector, to) {
  if (!await b.run(`const a = document.querySelector(${JSON.stringify(selector)}); if (a) setTimeout(() => a.click(), 0); return !!a`)) return false;
  for (let i = 0; i < 100; i++) {
    await sleep(80);
    try { if (await b.run(`return location.pathname === '${to}' && document.readyState === 'complete'`)) { await b.run('await document.fonts.ready; await new Promise((r) => setTimeout(r, 250))'); return true; } } catch { /* กำลังเปลี่ยนหน้า */ }
  }
  return false;
}
const SWITCH = '.bz-switch a';
try {
  for (const width of [1280, 375]) for (const [from, to] of [[CALC, FULL], [FULL, CALC]]) {
    const name = `${width} ${from === CALC ? 'คำอ่าน → ผังเต็ม' : 'ผังเต็ม → คำอ่าน'}`;
    await b.open(from, width);
    check(`${name}: ยังไม่กรอก ไม่มีแถบสลับ`, await b.run("return document.querySelectorAll('.bz-switch').length"), 0);
    await b.run(fillForm(A));
    check(`${name}: แถบอยู่ในจอแรกของผล กดง่าย บอกหน้าที่อยู่`, await b.run(`const s = document.querySelector('.bz-switch'); if (!s) return null; const n = s.querySelector('[aria-current="page"]'), r = s.querySelector('a').getBoundingClientRect(), res = document.querySelector('.bz-top').getBoundingClientRect();
      return [n.textContent.includes('${from === CALC ? 'คำอ่าน' : 'ผังเต็ม'}'), s.tagName, !!s.getAttribute('aria-label'), r.height >= 44, r.top - res.top < 420, document.documentElement.scrollWidth <= innerWidth]`), [true, 'NAV', true, true, true, true]);
    const before = await b.run(VALUES);
    check(`${name}: ไปถึงแล้วเห็นผลทันที`, [await go(SWITCH, to), await b.run(`return ${HAS[to]}`)], [true, true]);
    check(`${name}: วันเกิดตามมาครบ`, await b.run(VALUES), before);
    check(`${name}: ไม่มีวันเกิดในลิงก์หรือค้างในเครื่อง`, await b.run("return [location.search + location.hash, sessionStorage.length, Object.keys(localStorage).filter((k) => /bz|birth/i.test(k)).length]"), ['', 0, 0]);
    check(`${name}: จออยู่ที่ผล`, await b.run("const r = document.querySelector('.bz-top').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight / 2"), true);
    check(`${name}: สลับกลับได้`, [await go(SWITCH, from), await b.run(`return ${HAS[from]}`), JSON.stringify(await b.run(VALUES)) === JSON.stringify(before)], [true, true, true]);
    await b.open(to, width);
    check(`${name}: เปิดหน้าเองทีหลัง ฟอร์มว่าง`, await b.run("return document.getElementById('bzDay').value"), '');
  }

  await b.open(CALC);
  const other = await b.run("return [...document.getElementById('bzCountry').options].at(-1).value");
  await b.run(`${setTo('bzCountry', other)}${setTo('bzLon', '-74.01')}${setTo('bzZone', '-5')}${setTo('bzSolar', false)} ${fillForm({ ...A, noTime: true })}`);
  const odd = await b.run(VALUES);
  check('ไม่รู้เวลา ที่เกิดระบุเอง ไม่ใช้เวลาสุริยะ: ตามมาครบ', [await go(SWITCH, FULL), await b.run(VALUES), await b.run(`return ${HAS[FULL]}`)], [true, odd, true]);
  await b.open(FULL);
  await b.run(`${setTo('bzCountry', await b.run("return document.getElementById('bzCountry').options[1].value"))} ${setTo('bzCity', '1')} ${setTo('bzSolar', false)} ${fillForm({ ...A, hour: 23, minute: 30 })} ${setTo('bzLate', false)} document.getElementById('bzForm').requestSubmit();`);
  const late = await b.run(VALUES);
  check('ต่างประเทศ เกิดหลัง 23:00 นับวันเดิม: ตามมาครบ', [await go(SWITCH, CALC), await b.run(VALUES)], [true, late]);

  await b.open(CALC);
  await b.run(`${fillForm(A)} ${setTo('bzDay', '3')}`);
  await go(SWITCH, FULL);
  check('แก้ฟอร์มแต่ยังไม่กดคำนวณ: พาดวงที่แสดงอยู่ไป', await b.run("return document.getElementById('bzDay').value"), '15');
  check('ปุ่มถอดรหัสปาจื้อบนแถบบนพาดวงเดิมไปด้วย', [await go('.nav-cta--bar', CALC), await b.run(`return [document.getElementById('bzDay').value, ${HAS[CALC]}]`)], [true, ['15', true]]);
  check('ลิงก์ที่หัวข้อผังสี่เสาพาดวงเดิมไปด้วย', [await go('#bzResult .bz-lead a', FULL), await b.run("return document.getElementById('bzDay').value")], [true, '15']);

  // สองหน้าเรียงเสาตรงกัน: ยามซ้ายสุด ปีขวาสุด ปีจรกับวัยจรอยู่ซ้ายของยาม
  for (const width of [1280, 375]) {
    await b.open(FULL, width);
    await b.run(fillForm(A));
    const byX = (sel, text) => `[...document.querySelectorAll('${sel}')].map((e) => [Math.round(e.getBoundingClientRect().left), ${text}]).sort((m, n) => m[0] - n[0]).map((x) => x[1])`;
    const chars = await b.run(`return ${byX('.fc-pillar', "[...e.querySelectorAll('.fc-char')].map((x) => x.textContent).join('')")}`);
    const acts = await b.run("return [...document.querySelectorAll('.fc-act[data-act^=\"natal\"]')].map((e) => [...e.querySelectorAll('.fc-act-c b')].map((x) => x.textContent).join('')).sort()");
    await go(SWITCH, CALC);
    check(`${width} สี่เสาเรียงตรงกับผังเต็ม`, await b.run(`return ${byX('#bzPillars .bz-pillar', "[...e.querySelectorAll('.bz-char')].map((x) => x.textContent).join('')")}`), chars);
    check(`${width} อักษรในการ์ดปฏิกิริยาเรียงตรงกัน`, await b.run("return [...document.querySelectorAll('#bzPanel-acts .bz-act')].map((e) => [...e.querySelectorAll('.bz-act-c b')].map((x) => x.textContent).join('')).sort()"), acts);
    check(`${width} ดาวและคำอธิบายสี่เสาเรียงตรงกัน`, await b.run("return ['.bz-starsgrid h3', '.bz-four h3'].map((s) => [...document.querySelectorAll(s)].map((e) => e.textContent.trim().split(' ')[0]).join(' '))"), ['เสาเวลา เสาวัน เสาเดือน เสาปี', 'เสาเวลา เสาวัน เสาเดือน เสาปี']);
    check(`${width} ปีจรอยู่ซ้ายของวัยจร`, await b.run(`document.querySelector('[data-luck="3"]').click(); document.querySelector('[data-annual]').click(); return ${byX('.is-overlay .bz-pillar', "e.querySelector('.bz-p-head').textContent.trim().split(' ')[0]")}`), ['ปีจร', 'วัยจร']);
  }

  await b.open(CALC);
  check('ก่อนกรอก มีลิงก์ไปผังเต็มใต้ฟอร์ม และไปแบบฟอร์มว่าง', [await go('.bz-intro a[href="/full-bazi-chart/"]', FULL), await b.run("return [document.getElementById('bzDay').value, sessionStorage.length]")], [true, ['', 0]]);
  await b.run("sessionStorage.setItem('bzCarry', '{พัง'); return 0");
  await b.open(FULL);
  check('ข้อมูลที่พามาเสีย: เปิดหน้าได้ตามปกติ', await b.run("return [document.getElementById('bzDay').value, sessionStorage.length]"), ['', 0]);
  await b.run(`${fillForm(A)} Storage.prototype.setItem = () => { throw new Error('blocked'); };`);
  check('เบราว์เซอร์ปิดที่เก็บข้อมูล: ลิงก์ยังไปได้', await go(SWITCH, CALC), true);
  await b.open(CALC);
  check('ข้อความความเป็นส่วนตัวตรงกับที่ทำจริง', await b.run("return [document.querySelector('.bz-private').textContent.includes('ไม่ส่งวันเกิดไปไหน'), [...document.querySelectorAll('.tg-faq p')].some((p) => p.textContent.includes('กดสลับ'))]"), [true, true]);
  check('ไม่มี error', b.errors, []);
} finally { await b.close(); }
console.log(failed ? `\nไม่ผ่าน ${failed} ข้อ` : '\nผ่านทั้งหมด');
process.exit(failed ? 1 : 0);
