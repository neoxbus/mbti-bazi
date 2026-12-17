// หน้า /bazi-calculator/ — ดูดวงปาจื้อสี่เสา (การคำนวณทั้งหมดทำในเบราว์เซอร์ของผู้ใช้)
import { esc } from './html.js';
import { icon } from './icons.js';
import { STEMS } from '../data/stems.js';
import { ELEMENTS, ELEMENT_ORDER } from '../data/elements.js';
import { TEN_GODS } from '../data/tengods.js';
import { STEM_SIDE } from '../data/coach/index.js';
import { PLACES, OTHER } from '../bazi/places.js';

const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const YEAR = new Date().getFullYear();
const pad = (n) => String(n).padStart(2, '0');
const options = (list, first) => `${first ? `<option value="">${first}</option>` : ''}${list.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}`;
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const FAQ = [
  ['ไม่รู้เวลาเกิด ถอดรหัสได้ไหม', 'ได้ ติ๊ก "ไม่รู้เวลาเกิด" แล้วระบบจะอ่านจากสามเสา คือปี เดือน และวัน ธาตุประจำตัวยังเห็นได้ครบ แต่ส่วนความแข็งแรงและโครงสร้างจะเป็นการประเมินคร่าว ๆ'],
  ['เวลาสุริยะจริงคืออะไร', 'นาฬิกาทั้งประเทศใช้เวลาเดียวกัน แต่ดวงอาทิตย์ขึ้นตรงหัวแต่ละจังหวัดไม่พร้อมกัน ปาจื้อดูจากดวงอาทิตย์ เราจึงปรับเวลาตามที่เกิดให้ เช่น กรุงเทพฯ ช้ากว่านาฬิกาประมาณ 18 นาที แล้วบวกลบตามวันของปีอีกเล็กน้อย'],
  ['ทำไมผลต่างจากเว็บอื่น', 'มักต่างใน 3 จุด คือการปรับเวลาสุริยะ การนับวันใหม่ตอน 23:00 หรือเที่ยงคืน และวิธีชั่งความแข็งแรงของธาตุ สองข้อแรกเลือกเองได้ในแบบฟอร์ม'],
  ['ธาตุที่ช่วยปรับสมดุล เชื่อได้แค่ไหน', 'เป็นการประเมินเบื้องต้นด้วยหลัก 扶抑 คือดูว่าตัวคุณมีแรงหนุนมากหรือน้อย แล้วเลือกธาตุที่ทำให้พอดี ผู้เชี่ยวชาญจะดูฤดู โครงสร้างพิเศษ และวัยจรประกอบ จึงอาจได้คำตอบต่างไป'],
  ['ข้อมูลวันเกิดถูกส่งไปไหนไหม', 'ไม่ถูกส่งไปไหน การคำนวณทั้งหมดเกิดในเครื่องของคุณ และเว็บไม่ได้บันทึกวันเกิดไว้ ปิดหน้านี้แล้วข้อมูลก็หายไป'],
];

const FOUR = [
  ['年', 'เสาปี', 'รากเหง้า ครอบครัวใหญ่ และช่วงวัยเด็ก'],
  ['月', 'เสาเดือน', 'พ่อแม่ การเติบโต และงาน เป็นเสาที่มีน้ำหนักมากที่สุด'],
  ['日', 'เสาวัน', 'ตัวคุณเอง และคนที่ใกล้ชิดที่สุด'],
  ['时', 'เสาเวลา', 'ลูก ผลงาน ความฝัน และช่วงบั้นปลาย'],
];

export function baziCalculatorPage() {
  const body = `<section class="wrap bz-intro">
  <div class="section-head">
    <div class="sec-mark" aria-hidden="true"><b>八字</b></div>
    <h1>ถอดรหัสปาจื้อ<span class="nowrap">ของคุณ</span></h1>
    <p>กรอกวัน เวลา และที่เกิด แล้วดูผังดวงสี่เสา ธาตุ และวัยจรของคุณได้ฟรี <span class="nowrap">พร้อมคำอธิบายเบื้องต้น</span></p>
  </div>

  <form class="bz-form" id="bzForm" novalidate>
    <fieldset class="bz-set">
      <legend><span class="step-num">1</span> วันเกิด</legend>
      <div class="bz-row">
        <label class="birth-field bz-d"><span>วัน</span><select id="bzDay" required>${options(range(1, 31).map((n) => [n, n]), 'วัน')}</select></label>
        <label class="birth-field bz-m"><span>เดือน</span><select id="bzMonth" required>${options(MONTHS.map((m, i) => [i + 1, m]), 'เดือน')}</select></label>
        <label class="birth-field bz-y"><span>ปีเกิด</span><select id="bzYear" required>${options(range(1900, YEAR).reverse().map((y) => [y, `พ.ศ. ${y + 543} (${y})`]), 'ปีเกิด')}</select></label>
      </div>
    </fieldset>

    <fieldset class="bz-set">
      <legend><span class="step-num">2</span> เวลาเกิดและเพศ</legend>
      <div class="bz-row">
        <label class="birth-field bz-t"><span>ชั่วโมง</span><select id="bzHour">${options(range(0, 23).map((n) => [n, pad(n)]), 'ชม.')}</select></label>
        <label class="birth-field bz-t"><span>นาที</span><select id="bzMinute">${options(range(0, 59).map((n) => [n, pad(n)]), 'นาที')}</select></label>
        <div class="birth-field bz-g" role="radiogroup" aria-label="เพศกำเนิด"><span>เพศกำเนิด</span>
          <div class="bz-seg">
            <label><input type="radio" name="bzGender" value="male"><span>ชาย</span></label>
            <label><input type="radio" name="bzGender" value="female"><span>หญิง</span></label>
          </div></div>
      </div>
      <label class="bz-check"><input type="checkbox" id="bzNoTime"><span>ไม่รู้เวลาเกิด อ่านจากสามเสา (ปี เดือน วัน)</span></label>
      <p class="finder-hint bz-hint">เพศใช้กำหนดทิศทางการนับวัยจรตามตำราเท่านั้น</p>
    </fieldset>

    <fieldset class="bz-set">
      <legend><span class="step-num">3</span> ที่เกิด</legend>
      <div class="bz-row">
        <label class="birth-field bz-p"><span>ประเทศ</span><select id="bzCountry">${options([...Object.keys(PLACES), OTHER].map((c) => [c, c]))}</select></label>
        <label class="birth-field bz-p" id="bzCityBox"><span>จังหวัดหรือเมือง</span><select id="bzCity">${options(PLACES['ไทย'].map((c, i) => [i, c.name]))}</select></label>
        <label class="birth-field bz-n" id="bzLonBox" hidden><span>ลองจิจูด (ตะวันตกใส่ลบ)</span><input id="bzLon" type="number" step="0.01" min="-180" max="180" placeholder="100.50"></label>
        <label class="birth-field bz-n" id="bzZoneBox" hidden><span>เขตเวลา (ชั่วโมงจาก UTC)</span><input id="bzZone" type="number" step="0.25" min="-12" max="14" placeholder="7"></label>
      </div>
      <label class="bz-check"><input type="checkbox" id="bzSolar" checked><span>ปรับเป็นเวลาสุริยะจริงของที่เกิด <span class="bz-zh" lang="zh">(真太阳时)</span></span></label>
      <label class="bz-check" id="bzLateBox" hidden><input type="checkbox" id="bzLate" checked><span>เกิดหลัง 23:00 น. นับเป็นวันใหม่ <span class="nowrap">ตามปาจื้อ</span></span></label>
      <div class="bz-solar" id="bzSolarBox" hidden aria-live="polite"></div>
    </fieldset>

    <div class="bz-error" id="bzError" role="alert"></div>
    <button class="btn btn-primary btn-lg bz-submit" type="submit">ถอดรหัสของฉัน ${icon('arrowRight')}</button>
    <p class="bz-private">${icon('info')} คำนวณในเครื่องของคุณ ไม่มีการส่งหรือบันทึกวันเกิด</p>
  </form>
</section>

<section class="wrap bz-result" id="bzResult" tabindex="-1" aria-label="ผลดวงปาจื้อ">
  <noscript><div class="note">หน้านี้ต้องเปิดใช้ JavaScript เพื่อคำนวณดวงในเครื่องของคุณ</div></noscript>
</section>

<section class="section wrap bz-help">
  <div class="section-head"><h2>สี่เสาบอกเรื่องอะไรบ้าง</h2>
    <p>แต่ละเสามีราศีบนหนึ่งตัวและราศีล่างหนึ่งตัว รวมเป็นแปดตัวอักษร "ปาจื้อ" แปลว่าแปดตัวอักษรนี่เอง</p></div>
  <div class="grid grid-4 bz-four">
    ${FOUR.map(([h, t, d]) => `<div class="card"><b class="bz-four-h" lang="zh">${h}</b><h3>${t}</h3><p>${d}</p></div>`).join('\n    ')}
  </div>
  <div class="section-head tg-faq-head"><h2>คำถามที่พบบ่อย</h2></div>
  <div class="tg-faqs">${FAQ.map(([q, a]) => `<details class="tg-faq"><summary>${q}${icon('chevronDown')}</summary><p>${a}</p></details>`).join('')}</div>
  <div class="note bz-note">ผลทั้งหมดเป็นการตีความตามตำราเพื่อชวนสำรวจตัวเอง ไม่ใช่คำทำนาย และไม่ควรใช้ตัดสินใจเรื่องสำคัญแทนผู้เชี่ยวชาญ</div>
</section>`;

  const gods = {};
  for (const [family, g] of Object.entries(TEN_GODS)) {
    for (const k of ['same', 'opposite']) gods[`${family}.${k}`] = { hanzi: g[k].hanzi, thai: g[k].thai, role: g[k].role };
  }
  const data = {
    stems: STEMS.map((s) => ({ name: s.thai, inline: s.inline, side: STEM_SIDE[s.key] })),
    elements: Object.fromEntries(ELEMENT_ORDER.map((k) => [k, { hanzi: ELEMENTS[k].hanzi, color: ELEMENTS[k].cssVar }])),
    gods,
    months: MONTHS,
  };
  return {
    body,
    head: '<link rel="stylesheet" href="/assets/bazi/bazi-calculator.css">\n',
    scripts: `<script>window.__BZ__ = ${JSON.stringify(data)};</script>\n<script type="module" src="/assets/bazi/bazi-calculator.js"></script>`,
  };
}
