// ทดสอบปุ่ม "บันทึก JPG" ของหน้าคำอ่าน /bazi-calculator/ — ภาพต้องมีทุกอย่างที่หน้าเว็บแสดงครบทุกแท็บ
// ใช้: node scripts/test-reading-jpg.mjs   (JPG_DIR=โฟลเดอร์ เพื่อเก็บภาพไว้ดู)
import { writeFileSync } from 'node:fs';
import { openBrowser, fillForm } from './browser.mjs';

let failed = 0;
const check = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`  ${ok ? 'OK  ' : 'FAIL'} ${name}${ok ? '' : ` ได้ ${JSON.stringify(got)} ควรเป็น ${JSON.stringify(want)}`}`);
};
const PAGE = '/bazi-calculator/';
const A = { day: 15, month: 8, year: 1990, hour: 14, minute: 30, gender: 'male' };
const pick = "document.querySelector('[data-luck=\"3\"]').click(); document.querySelector('[data-annual]').click();";
// ดักลิงก์ดาวน์โหลดและข้อความที่วาดลงภาพ แทนการบันทึกไฟล์จริง
const spy = `window.__saved = []; window.__text = []; const make = URL.createObjectURL; URL.createObjectURL = (x) => { window.__blob = x; return make.call(URL, x); };
  HTMLAnchorElement.prototype.click = function () { window.__saved.push(this.download); };
  const ft = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (x, ...a) { window.__text.push(x); return ft.call(this, x, ...a); };`;
const save = `document.getElementById('bzJpg')?.click();
  for (let i = 0; i < 150 && document.querySelector('#bzJpg[aria-disabled=true]'); i++) await new Promise((r) => setTimeout(r, 100));`;
const b = await openBrowser();
try {
  await b.open(PAGE);
  check('ตัวอย่างก่อนกรอกไม่มีปุ่มบันทึก', await b.run("return !!document.querySelector('#bzJpg, #bzPrint')"), false);
  check('ปุ่มพิมพ์เปลี่ยนเป็นบันทึก JPG', await b.run(`${fillForm(A)} const e = document.getElementById('bzJpg'); return [!!document.getElementById('bzPrint'), document.getElementById('bzResult').textContent.includes('PDF'), e?.textContent.trim(), e?.getBoundingClientRect().height >= 44]`), [false, false, 'บันทึก JPG', true]);

  // ---------- badges บนหน้าเว็บ เหมือนผังเต็ม ----------
  for (const width of [1280, 375]) {
    await b.open(PAGE, width);
    check(`${width} อักษรทุกตัวมี badge คู่กัน`, await b.run(`${fillForm(A)} ${pick}
      const groups = { ผัง: '.bz-p-stem, .bz-p-branch', วัยจรและปีจร: '.bz-ph-c', ปฏิกิริยา: '.bz-act-c', ธาตุช่วย: '.bz-use-i', ห้าธาตุ: '#bzPanel-chart .bz-two > :first-child .bz-bar', ตัวคุณ: '.bz-me-char' }, bad = [];
      for (const tab of document.querySelectorAll('[data-tab]')) { tab.click(); for (const [name, s] of Object.entries(groups)) { const all = [...document.querySelectorAll(s)]; if (!all.length) bad.push('ไม่มี ' + name);
        for (const e of all) { const v = e.querySelector('svg'); if (!v) bad.push(name); else if (e.offsetParent && v.getBoundingClientRect().width < 20) bad.push(name + ' เล็กไป'); } } }
      return [...new Set(bad)]`), []);
    check(`${width} badge ในผังตรงกับผังเต็ม`, await b.run("return [...document.querySelectorAll('#bzPillars .bz-pillar')].slice(0, 4).map((p) => [...p.querySelectorAll('svg')].map((v) => v.classList[0]).join())"), Array(4).fill('stem-badge,zodiac'));
    check(`${width} badge อยู่แนวเดียวกันทุกเสา`, await b.run("return [...document.querySelectorAll('#bzPillars .bz-pillars')].map((g) => ['.bz-p-stem svg', '.bz-p-branch svg'].map((q) => new Set([...g.querySelectorAll('.bz-pillar:not(.is-day) ' + q)].map((v) => Math.round(v.getBoundingClientRect().top))).size))"), [[1, 1], [1, 1]]);
    check(`${width} สีและลายใน badge ใช้ได้จริง`, await b.run(`const bad = new Set(); for (const e of document.querySelectorAll('#bzResult svg.stem-badge *, #bzResult svg.zodiac *, #bzResult svg.el-badge *')) for (const at of e.attributes) {
      const ref = at.value.match(/url\\(#(.+?)\\)/); if (ref && !document.getElementById(ref[1])) bad.add(at.value);
      if (['fill', 'stroke', 'stop-color', 'color'].includes(at.name) && !ref && !CSS.supports('color', at.value) && at.value !== 'none') bad.add(at.value); } return [...bad].slice(0, 4)`), []);
    check(`${width} id ใน badge ไม่ซ้ำ และไม่ล้นจอ`, await b.run("const ids = [...document.querySelectorAll('#bzResult [id]')].map((e) => e.id); return [ids.length - new Set(ids).size, document.documentElement.scrollWidth <= innerWidth]"), [0, true]);
  }

  const heights = [];
  const cases = [['ยังไม่เลือกวัยจร', 1280, A, ''], ['เลือกวัยจรและปีจร', 1280, A, pick], ['เลือกวัยจรและปีจร จอโทรศัพท์', 375, A, pick], ['ไม่รู้เวลา', 1280, { ...A, year: 1987, noTime: true }, pick], ['ใกล้รอยต่อเดือน', 1280, { ...A, day: 4, month: 2, hour: 9, minute: 30 }, '']];
  for (const [name, width, d, more] of cases) {
    await b.open(PAGE, width);
    check(`ไฟล์ภาพ ${name}`, await b.run(`${fillForm(d)} ${more} ${spy} ${save} if (!window.__blob) return 'ไม่ได้ภาพ'; const img = await createImageBitmap(window.__blob); window.__h = img.height;
      const k = document.createElement('canvas').getContext('2d'); k.drawImage(img, 0, 0); const light = [...k.getImageData(5, 5, 1, 1).data].slice(0, 3).every((v) => v > 235);
      return [window.__saved.pop(), window.__blob.type, img.width >= 1200, img.width * img.height <= 16000000, light]`), ['bazi-reading.jpg', 'image/jpeg', true, true, true]);
    heights.push(await b.run('return window.__h'));
    // ทุกข้อความในผลดวงทุกแท็บ ยกเว้นลิงก์ ปุ่ม และคำบอกวิธีกด
    check(`ข้อความครบเท่าหน้าเว็บ ${name}`, await b.run(`const flat = (t) => t.replace(/\\s/g, ''), jpg = flat(window.__text.join('')), out = [];
      const skip = 'a, .bz-switch, .fc-save, .bz-tools, .bz-tabs, .bz-now, .bz-stardetail, .bz-legend .bz-small, #bzPanel-luck .bz-lead, .bz-cal';
      const w = document.createTreeWalker(document.getElementById('bzResult'), NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const t = flat(w.currentNode.textContent); if (t && !w.currentNode.parentElement.closest(skip) && !jpg.includes(t)) out.push(t); }
      return out.slice(0, 5)`), []);
    // ภาพกดไม่ได้ ความหมายของดาวทุกดวงที่พบจึงต้องอยู่ในภาพ
    check(`มีความหมายของดาวทุกดวง ${name}`, await b.run(`const flat = (t) => t.replace(/\\s/g, ''), jpg = flat(window.__text.join('')), out = [];
      for (const e of document.querySelectorAll('.bz-star')) { e.click(); const t = flat(document.querySelector('#bzStar p').textContent); if (!jpg.includes(t)) out.push(e.textContent); } return out`), []);
    check(`บอกอายุเริ่มวัยจรและช่วงปัจจุบัน ${name}`, await b.run(`const flat = (t) => t.replace(/\\s/g, ''), jpg = flat(window.__text.join('')), age = flat(document.querySelector('#bzPanel-luck .bz-lead').textContent).match(/อายุราว.*?(?=เลือก)/)[0]; return [jpg.includes(age), jpg.includes('ปัจจุบัน')]`), [true, true]);
    if (process.env.JPG_DIR && await b.run('return !!window.__blob')) writeFileSync(`${process.env.JPG_DIR}/reading-${heights.length}.jpg`, Buffer.from(await b.run("return await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.readAsDataURL(window.__blob); })"), 'base64'));
  }
  check('ภาพเท่ากันจากจอคอมและโทรศัพท์', heights[1] === heights[2] && heights[1] > heights[0], true);

  await b.open(PAGE);
  check('บันทึกแล้วโฟกัสยังอยู่ที่ปุ่ม', await b.run(`${fillForm(A)} ${spy} document.getElementById('bzJpg')?.focus(); ${save} return [document.activeElement.id, document.getElementById('bzJpgNote')?.textContent.includes('บันทึกภาพแล้ว')]`), ['bzJpg', true]);
  check('สร้างไม่สำเร็จ แจ้งผู้ใช้', await b.run(`window.__saved.length = 0; const real = HTMLCanvasElement.prototype.toBlob; HTMLCanvasElement.prototype.toBlob = (cb) => cb(null); ${save} HTMLCanvasElement.prototype.toBlob = real; return [window.__saved.length, document.getElementById('bzJpgNote')?.textContent.includes('ไม่สำเร็จ')]`), [0, true]);
  check('กรอกข้อมูลใหม่แล้วไม่บันทึกภาพของดวงเดิม', await b.run("document.getElementById('bzJpg')?.click(); document.getElementById('bzNew').click(); await new Promise((r) => setTimeout(r, 3000)); return window.__saved.length"), 0);
  check('ไม่มี error', b.errors, []);
} finally { await b.close(); }
console.log(failed ? `\nไม่ผ่าน ${failed} ข้อ` : '\nผ่านทั้งหมด');
process.exit(failed ? 1 : 0);
