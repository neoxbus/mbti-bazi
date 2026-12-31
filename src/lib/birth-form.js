// HTML ของฟอร์มวันเกิด — พฤติกรรมอยู่ใน src/bazi/form.js
import { esc } from './html.js';
import { icon } from './icons.js';
import { MEMBER } from './layout.js';
import { PLACES, OTHER } from '../bazi/places.js';

export const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const YEAR = new Date().getFullYear();
const pad = (n) => String(n).padStart(2, '0');
const options = (list, first) => `${first ? `<option value="">${first}</option>` : ''}${list.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}`;
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

export const birthFormHtml = ({ submitLabel, more = '' }) => `  <form class="bz-form" id="bzForm" novalidate>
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
    <button class="btn btn-primary btn-lg bz-submit" type="submit">${submitLabel} ${icon('arrowRight')}</button>
    <p class="bz-private">${icon('info')} คำนวณในเครื่องของคุณ ไม่ส่งวันเกิดไปไหน ${MEMBER === 'on' ? 'เว้นแต่คุณเข้าสู่ระบบแล้วกดเก็บดวงเอง' : 'และไม่บันทึกไว้'}</p>${more}
  </form>`;
