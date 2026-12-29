// หน้า /full-bazi-chart/ — ผังดวงปาจื้อฉบับเต็ม (คำนวณในเบราว์เซอร์ของผู้ใช้)
import { birthFormHtml } from './birth-form.js';
import { chartData } from './bazi-page.js';
import { STEM_ART } from './stem-art.js';
import { STEM_KEYS } from '../bazi/engine.js';

export function fullChartPage() {
  const body = `<section class="wrap bz-intro">
  <div class="section-head">
    <div class="sec-mark" aria-hidden="true"><b>命盘</b></div>
    <h1>Full BaZi Chart Plotting</h1>
    <p>ผังดวงปาจื้อฉบับเต็มในหน้าเดียว ทั้งสี่เสา สมดุลธาตุ ดาว วัยจร ปีจร และเดือนจร <span class="nowrap">มีคำไทยกำกับทุกจุด</span></p>
  </div>

${birthFormHtml({ submitLabel: 'ตั้งดวง' })}
</section>

<section class="wrap fc-result" id="fcResult" tabindex="-1" aria-label="ผังดวงฉบับเต็ม">
  <noscript><div class="note">หน้านี้ต้องเปิดใช้ JavaScript เพื่อคำนวณดวงในเครื่องของคุณ</div></noscript>
</section>

<section class="wrap fc-foot">
  <p>อยากอ่านคำอธิบายทีละเรื่อง <a class="bz-more" href="/bazi-calculator/">ถอดรหัสปาจื้อของคุณ</a></p>
  <div class="note bz-note">ผลทั้งหมดเป็นการตีความตามตำราเพื่อชวนสำรวจตัวเอง ไม่ใช่คำทำนาย และไม่ควรใช้ตัดสินใจเรื่องสำคัญแทนผู้เชี่ยวชาญ</div>
</section>`;
  const data = { ...chartData(), stemArt: STEM_KEYS.map((k) => STEM_ART[k]) };
  return {
    body,
    head: '<link rel="stylesheet" href="/assets/bazi/bazi-calculator.css">\n<link rel="stylesheet" href="/assets/fullchart/full-chart.css">\n',
    scripts: `<script>window.__FC__ = ${JSON.stringify(data)};</script>\n<script src="/assets/vendor/lunar.js"></script>\n<script type="module" src="/assets/fullchart/full-chart.js"></script>`,
  };
}
