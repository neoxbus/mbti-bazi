// หน้า /bazi-calculator/ — ดูดวงปาจื้อสี่เสา (การคำนวณทั้งหมดทำในเบราว์เซอร์ของผู้ใช้)
import { icon } from './icons.js';
import { STEMS } from '../data/stems.js';
import { ELEMENTS, ELEMENT_ORDER } from '../data/elements.js';
import { TEN_GODS } from '../data/tengods.js';
import { STEM_SIDE } from '../data/coach/index.js';
import { birthFormHtml, MONTHS } from './birth-form.js';
import { MEMBER } from './layout.js';

const FAQ = [
  ['ไม่รู้เวลาเกิด ถอดรหัสได้ไหม', 'ได้ ติ๊ก "ไม่รู้เวลาเกิด" แล้วระบบจะอ่านจากสามเสา คือปี เดือน และวัน ธาตุประจำตัวยังเห็นได้ครบ แต่ส่วนความแข็งแรงและโครงสร้างจะเป็นการประเมินคร่าว ๆ'],
  ['เวลาสุริยะจริงคืออะไร', 'นาฬิกาทั้งประเทศใช้เวลาเดียวกัน แต่ดวงอาทิตย์ขึ้นตรงหัวแต่ละจังหวัดไม่พร้อมกัน ปาจื้อดูจากดวงอาทิตย์ เราจึงปรับเวลาตามที่เกิดให้ เช่น กรุงเทพฯ ช้ากว่านาฬิกาประมาณ 18 นาที แล้วบวกลบตามวันของปีอีกเล็กน้อย'],
  ['ทำไมผลต่างจากเว็บอื่น', 'มักต่างใน 3 จุด คือการปรับเวลาสุริยะ การนับวันใหม่ตอน 23:00 หรือเที่ยงคืน และวิธีชั่งความแข็งแรงของธาตุ สองข้อแรกเลือกเองได้ในแบบฟอร์ม'],
  ['ธาตุที่ช่วยปรับสมดุล เชื่อได้แค่ไหน', 'เป็นการประเมินเบื้องต้นด้วยหลัก 扶抑 คือดูว่าตัวคุณมีแรงหนุนมากหรือน้อย แล้วเลือกธาตุที่ทำให้พอดี ผู้เชี่ยวชาญจะดูฤดู โครงสร้างพิเศษ และวัยจรประกอบ จึงอาจได้คำตอบต่างไป'],
  ['ข้อมูลวันเกิดถูกส่งไปไหนไหม', MEMBER === 'on'
    ? 'ไม่ถูกส่งไปไหน เว้นแต่คุณเข้าสู่ระบบแล้วกดเก็บดวงเอง การคำนวณทั้งหมดเกิดในเครื่องของคุณ ถ้ากดสลับไปผังเต็ม วันเกิดจะตามไปในแท็บเดิมแล้วลบทันทีที่หน้านั้นเปิด อ่านต่อได้ที่ <a href="/privacy/">หน้าความเป็นส่วนตัว</a>'
    : 'ไม่ถูกส่งไปไหน การคำนวณทั้งหมดเกิดในเครื่องของคุณ และเว็บไม่ได้บันทึกวันเกิดไว้ ถ้ากดสลับไปผังเต็ม วันเกิดจะตามไปในแท็บเดิมแล้วลบทันทีที่หน้านั้นเปิด ปิดหน้านี้แล้วข้อมูลก็หายไป'],
];

// เรียงเหมือนในผัง: ยามซ้ายสุด ปีขวาสุด
const FOUR = [
  ['时', 'เสาเวลา', 'ลูก ผลงาน ความฝัน และช่วงบั้นปลาย'],
  ['日', 'เสาวัน', 'ตัวคุณเอง และคนที่ใกล้ชิดที่สุด'],
  ['月', 'เสาเดือน', 'พ่อแม่ การเติบโต และงาน เป็นเสาที่มีน้ำหนักมากที่สุด'],
  ['年', 'เสาปี', 'รากเหง้า ครอบครัวใหญ่ และช่วงวัยเด็ก'],
];

// ข้อมูลที่สคริปต์ในหน้าใช้ร่วมกันระหว่างหน้านี้กับผังฉบับเต็ม
export function chartData() {
  const gods = {};
  for (const [family, g] of Object.entries(TEN_GODS)) {
    for (const k of ['same', 'opposite']) gods[`${family}.${k}`] = { hanzi: g[k].hanzi, thai: g[k].thai, role: g[k].role };
  }
  return {
    stems: STEMS.map((s) => ({ name: s.thai, inline: s.inline, side: STEM_SIDE[s.key] })),
    elements: Object.fromEntries(ELEMENT_ORDER.map((k) => [k, { hanzi: ELEMENTS[k].hanzi, color: ELEMENTS[k].cssVar }])),
    gods,
    months: MONTHS,
  };
}

export function baziCalculatorPage() {
  const body = `<section class="wrap bz-intro">
  <div class="section-head">
    <div class="sec-mark" aria-hidden="true"><b>八字</b></div>
    <h1>ถอดรหัสปาจื้อ<span class="nowrap">ของคุณ</span></h1>
    <p>กรอกวัน เวลา และที่เกิด แล้วดูผังดวงสี่เสา ธาตุ และวัยจรของคุณได้ฟรี <span class="nowrap">พร้อมคำอธิบายเบื้องต้น</span></p>
  </div>

${birthFormHtml({ submitLabel: 'ถอดรหัสของฉัน', more: '\n    <p class="bz-private">อยากเห็นทุกเสาละเอียดในหน้าเดียว <a class="bz-more" href="/full-bazi-chart/">ไปที่ผังเต็ม</a></p>' })}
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

  const data = chartData();
  return {
    body,
    head: '<link rel="stylesheet" href="/assets/bazi/bazi-calculator.css">\n',
    scripts: `<script>window.__BZ__ = ${JSON.stringify(data)};</script>\n<script type="module" src="/assets/bazi/bazi-calculator.js"></script>`,
  };
}
