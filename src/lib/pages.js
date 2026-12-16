import { esc, scoreRing, scoreBar } from '../lib/html.js';
import { brandLink } from '../lib/layout.js';
import { elementRing } from '../lib/ring.js';
import { TYPES, GROUPS } from '../data/mbti.js';
import { STEMS } from '../data/stems.js';
import { ELEMENTS, ELEMENT_ORDER } from '../data/elements.js';
import { ALL_PAIRS, GENERATES, OVERCOMES, SCORE_BANDS } from '../data/pairs.js';
import { tenGod, TEN_GODS } from '../data/tengods.js';
import { TEN_GOD_GUIDE, TEN_GOD_FAQ } from '../data/tengods-guide.js';
import { stemArt, stemIcon } from './stem-art.js';
import { typeArt } from './type-art.js';

const groupAccent = (g) => GROUPS[g].cssVar;

// คำอธิบายย่อของระดับคะแนน ใช้ในการ์ดหน้าคู่ — เดิมมีแต่ในตารางท้ายหน้า
const BAND_NOTE = {
  peak: 'พลังงานของเสานี้เติมเต็มธาตุของคุณพอดี ใช้ได้เต็มที่ในงานที่คุณถนัด',
  high: 'เข้ากันดีและมีแรงหนุนให้ทำงานได้เต็มที่ เหมาะกับงานที่ต้องใช้ทั้งความคิดและความลงมือ',
  good: 'ใช้ร่วมกันได้ดี แต่ต้องปรับจังหวะกันบ้างในบางเรื่อง',
  mixed: 'ต่างกันพอสมควร คุยกันตรง ๆ ได้ผลกว่าฝืนให้เข้ากัน',
  hard: 'พลังงานคนละทาง ต้องแยกบทบาทให้ชัดและระวังจังหวะของกัน',
};

export function typeCard(t) {
  return `<a class="card type-card type-card--${t.group.toLowerCase()}" href="/mbti/${t.code.toLowerCase()}/" style="--accent:${groupAccent(t.group)}">
    <span class="group-tag group-${t.group}">${t.group}</span>
    <div class="code">${t.code}</div>
    <div class="name">${esc(t.nameTh)}</div>
    <p class="tagline">${esc(t.tagline)}</p>
    ${typeArt(t.code)}
  </a>`;
}

const THAI_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const BUILD_YEAR = new Date().getFullYear();
// คำอธิบายสั้นของกลุ่ม MBTI ในตัวเลือกหน้าแรก
const GROUP_BLURB = {
  NT: 'หยั่งรู้ (<b>N</b>) และใช้เหตุผล (<b>T</b>) — เด่นเรื่องการคิดวิเคราะห์ กลยุทธ์ และความเป็นกลาง',
  NF: 'หยั่งรู้ (<b>N</b>) และใช้ความรู้สึก (<b>F</b>) — เด่นเรื่องความเห็นอกเห็นใจ การประสานคน และอุดมคติ',
  SJ: 'อยู่กับปัจจุบัน (<b>S</b>) และมีระเบียบ (<b>J</b>) — เด่นเรื่องการลงมือจริง ความมั่นคง และความรับผิดชอบ',
  SP: 'อยู่กับปัจจุบัน (<b>S</b>) และยืดหยุ่น (<b>P</b>) — เด่นเรื่องการปรับตัว ความคล่องแคล่ว และการคว้าโอกาส',
};
// การ์ดเสา: เรียงทีละธาตุ หยินก่อนหยาง — จอกว้างวางเป็นคอลัมน์ (หยินบน หยางล่าง) จอแคบวางเป็นคู่ซ้ายขวา
const STEMS_YIN_FIRST = ELEMENT_ORDER.flatMap((e) => ['yin', 'yang'].map((p) => STEMS.find((s) => s.element === e && s.polarity === p)));

export function stemCard(s) {
  const el = ELEMENTS[s.element];
  return `<a class="card stem-card" href="/stems/${s.key}/" style="--accent:${el.cssVar}">
    <span class="hanzi">${s.hanzi}</span>
    <div class="stem-name">${esc(s.thai)}</div>
    <div class="stem-meta">${s.pin} · ธาตุ${el.thai} · ${s.polarity === 'yang' ? 'หยาง 阳' : 'หยิน 阴'}</div>
    <div class="stem-gloss">${esc(s.gloss)}</div>
    <div class="stem-symbol">${esc(s.symbol)}</div>
  </a>`;
}

export function elementCard(k) {
  const el = ELEMENTS[k];
  return `<div class="card el-card" style="--accent:${el.cssVar}">
    <span class="icon-tile el-hanzi">${el.hanzi}</span>
    <div class="el-name">${el.thai}</div>
    <p>${esc(el.core)}</p>
    <div class="cycle">${esc(el.seasons)}</div>
  </div>`;
}

// ---------------- อธิบายคะแนน ----------------
// อธิบายสั้น ๆ ใต้วงคะแนน และตารางระดับคะแนนที่ใช้ทั้งเว็บ
export function scoreNote() {
  return `<p class="score-note">คะแนนความเข้ากันของบุคลิกภาพนี้กับเสานี้ — ไม่ใช่คะแนนดี–แย่ของคุณ</p>`;
}

export function scoreLegend({ compact = false } = {}) {
  return `<div class="score-legend">
    <div class="legend-head">คะแนนนี้วัดอะไร</div>
    <p class="legend-lead">
      คะแนนความเข้ากันคำนวณจากสองส่วน — ความสัมพันธ์ระหว่างธาตุของบุคลิกภาพกับธาตุของเสา (ส่วนใหญ่)
      และบทบาทสิบเทพที่เสานี้ทำหน้าที่ต่อเสาวันของบุคลิกภาพนั้น แล้วปรับด้วยหยาง–หยินและอคติของกลุ่มบุคลิกภาพอีกที
      ยิ่งเลขสูงยิ่งสองอย่างนี้เดินไปทางเดียวกัน
    </p>
    <ul class="legend-list">
      ${SCORE_BANDS.map(
        (b) => `<li><span class="legend-dot tone-${b.tone}"></span>
          <span class="legend-range">${b.min}–${b.max}</span>
          <span class="legend-label">${b.label}</span>
          <span class="legend-note">${b.note}</span></li>`
      ).join('')}
    </ul>
    ${compact ? '' : '<p class="legend-foot">คำอ่านทั้งหมดเป็นการตีความของผู้ทำเว็บ โดยใช้กติกาสิบเทพของศาสตร์ปาจื้อ จริงเป็นกติกาหลัก — ดูรายละเอียดที่หน้า "ที่มา"</p>'}
  </div>`;
}
// แถบ "16 × 10 = 160" ในหน้าแรก — แต่ละใบกดไปหน้าของตัวเอง
// ตารางจิ๋วใช้ระดับคะแนนจริงของทั้ง 160 คู่ (แนวนอน = MBTI 16 แบบ, แนวตั้ง = 10 เสา)
function pairFormula() {
  const faces = ['INTJ', 'ENFP', 'ISFJ', 'ESTP'];
  const stemsOf = (pol) => ELEMENT_ORDER.map((e) => STEMS.find((s) => s.element === e && s.polarity === pol));
  const cells = ALL_PAIRS.map((p) => {
    const x = TYPES.findIndex((t) => t.code === p.type);
    const y = STEMS.findIndex((s) => s.key === p.stem);
    return `<rect x="${x * 10}" y="${y * 10}" width="8" height="8" rx="2" fill="var(--${p.band.key})"/>`;
  }).join('');
  return `<div class="formula">
    <a class="fm-card" href="/mbti/">
      <span class="fm-art fm-faces" aria-hidden="true">${faces.map((c) => `<img src="/assets/mbti/${c}.svg" alt="" width="64" height="64" loading="lazy" decoding="async">`).join('')}</span>
      <span class="fm-num">16</span>
      <span class="fm-label">บุคลิกภาพ MBTI</span>
      <span class="fm-go">ดูทั้ง 16 แบบ →</span>
    </a>
    <span class="fm-op" aria-hidden="true">×</span>
    <a class="fm-card" href="/stems/">
      <span class="fm-art fm-stems" aria-hidden="true">${[...stemsOf('yang'), ...stemsOf('yin')].map((s) => `<b style="color:${ELEMENTS[s.element].cssVar}">${s.hanzi}</b>`).join('')}</span>
      <span class="fm-num">10</span>
      <span class="fm-label">เสาธาตุ (天干)</span>
      <span class="fm-go">ดูทั้ง 10 เสา →</span>
    </a>
    <span class="fm-op" aria-hidden="true">=</span>
    <a class="fm-card fm-card--sum" href="/matrix/">
      <span class="fm-art" aria-hidden="true"><svg viewBox="0 0 158 98" width="158" height="98">${cells}</svg></span>
      <span class="fm-num">160</span>
      <span class="fm-label">คู่ความเข้ากัน</span>
      <span class="fm-go">เปิดตารางคะแนน →</span>
    </a>
  </div>`;
}

// สัญลักษณ์ประจำเรื่องเหนือหัวข้อหลัก — เป็นภาพล้วน ไม่มีข้อความซ้ำกับหัวข้อ
function sectionMark(kind) {
  const art = {
    home: () => '<span class="sm-text">BAZI × MBTI</span>',
    mbti: () => `<span class="sm-faces">${['INTJ', 'ENFP', 'ISFJ', 'ESTP'].map((c) => `<img src="/assets/mbti/${c}.svg" alt="" width="44" height="44" decoding="async">`).join('')}</span>`,
    stems: () => '<svg viewBox="0 0 44 44" width="44" height="44"><circle cx="22" cy="22" r="20" fill="none" stroke="currentColor" stroke-width="2"/><path d="M22 2a20 20 0 0 1 0 40a10 10 0 0 1 0-20a10 10 0 0 0 0-20z" fill="currentColor"/><circle cx="22" cy="12" r="3" fill="currentColor"/><circle cx="22" cy="32" r="3" fill="var(--bg)"/></svg>',
    elements: () => ELEMENT_ORDER.map((e) => `<b style="color:${ELEMENTS[e].cssVar}">${ELEMENTS[e].hanzi}</b>`).join(''),
    matrix: () => `<svg viewBox="0 0 98 38" width="98" height="38">${TYPES.filter((_, i) => i % 4 === 0).map((t, y) =>
      STEMS.map((st, x) => `<rect x="${x * 10}" y="${y * 10}" width="8" height="8" rx="2" fill="var(--${ALL_PAIRS.find((p) => p.type === t.code && p.stem === st.key).band.key})"/>`).join('')).join('')}</svg>`,
    gods: () => '<b>十神</b>',
    about: () => '<svg viewBox="0 0 48 40" width="48" height="40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><path d="M24 9C19 5 12 4 4 5v27c8-1 15 0 20 4c5-4 12-5 20-4V5c-8-1-15 0-20 4zM24 9v27M10 13c3 0 6 .5 8 1.500M10 20c3 0 6 .5 8 1.500M38 13c-3 0-6 .5-8 1.500M38 20c-3 0-6 .5-8 1.500"/></svg>',
  }[kind];
  return `<div class="sec-mark" aria-hidden="true">${art()}</div>`;
}

export function homePage() {
  const pairData = ALL_PAIRS.map((p) => ({
    t: p.type,
    s: p.stem,
    typeName: `${p.type} (${TYPES.find((x) => x.code === p.type).nameTh})`,
    stemName: STEMS.find((x) => x.key === p.stem).thai,
    stemSymbol: STEMS.find((x) => x.key === p.stem).symbol,
    elementTh: ELEMENTS[p.element].thai,
    polarityTh: p.polarity === 'yang' ? 'หยาง' : 'หยิน',
    score: p.score,
    band: p.band.key,
    bandLabel: p.band.label,
    relationLabel: p.relation.label,
    godName: `${p.god.hanzi} ${p.god.thai}`,
    godRole: p.god.role,
    sharedText: p.sharedText,
    sharedDetail: p.sharedDetail,
    sharedKind: p.shared.kind,
    reading: p.reading,
    advice: p.advice,
    url: `/pair/${p.type.toLowerCase()}-${p.stem}/`,
  }));

  const body = `<section class="hero wrap">
  ${sectionMark('home')}
  <h1>รู้ธาตุประจำตัวจากวันเกิด<br>แล้วดูว่าเข้ากับ <span class="accent">MBTI ของคุณ</span> แค่ไหน</h1>
  <p class="lede">
    เลือก MBTI และวันเกิด — ระบบจะบอกธาตุประจำตัวของคุณตามศาสตร์ปาจื้อ แล้วอ่านความเข้ากันให้ทันที ไม่ต้องรู้ศาสตร์ปาจื้อมาก่อน
  </p>
</section>

<section class="wrap finder-section" id="finder">
  <div class="finder" id="finderRoot">
    <div class="finder-step">
      <div class="finder-label"><span class="step-num">1</span> เลือก MBTI ของคุณ</div>
      <p class="finder-hint">ถ้ายังไม่รู้ว่าตัวเองเป็นแบบไหน เลือกตามที่รู้สึกว่าใกล้เคียงที่สุดก็ได้ หรือ <a href="https://www.16personalities.com/th/" target="_blank" rel="noopener noreferrer">คลิกที่นี่เพื่อทำแบบทดสอบบุคลิกภาพ<span class="visually-hidden"> (เปิดแท็บใหม่)</span> ↗</a></p>
      ${Object.values(GROUPS).map((g) => `<div class="type-group" data-group="${g.key.toLowerCase()}">
        <div class="type-group-title">${esc(g.thai)}</div>
        <p class="type-group-desc">${GROUP_BLURB[g.key]}</p>
        <div class="pick-grid pick-grid--types">
          ${TYPES.filter((t) => t.group === g.key).map((t) => `<button class="pick" type="button" data-pick-type="${t.code}" data-group="${g.key.toLowerCase()}" aria-pressed="false" title="${esc(t.tagline)}">
            <span class="tp-name">${esc(t.nameTh)}</span><span class="tp-code">${t.code}</span><img class="tp-art" src="/assets/mbti/${t.code}.svg" alt="" width="40" height="40" loading="lazy" decoding="async"></button>`).join('')}
        </div>
      </div>`).join('')}
    </div>

    <div class="finder-step">
      <div class="finder-label"><span class="step-num">2</span> หาธาตุประจำตัวของคุณ</div>
      <p class="finder-hint">เลือกวันเกิด แล้วระบบจะเลือกเสาธาตุประจำตัว (日主) ให้ทันที</p>
      <div class="birthday-fields" role="group" aria-label="วันเดือนปีเกิด">
        <label class="birth-field birth-field--day"><span>วัน</span>
          <select id="birthDay" autocomplete="bday-day">
            <option value="">วัน</option>
            ${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('')}
          </select></label>
        <label class="birth-field birth-field--month"><span>เดือน</span>
          <select id="birthMonth" autocomplete="bday-month">
            <option value="">เดือน</option>
            ${THAI_MONTHS.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('')}
          </select></label>
        <label class="birth-field birth-field--year"><span>ปีเกิด</span>
          <select id="birthYear" autocomplete="bday-year">
            <option value="">ปีเกิด</option>
            ${Array.from({ length: BUILD_YEAR - 1900 + 1 }, (_, i) => BUILD_YEAR - i).map((y) => `<option value="${y}">พ.ศ. ${y + 543} (${y})</option>`).join('')}
          </select></label>
      </div>
      <div id="birthNote" class="birth-note" aria-live="polite"></div>
      <p class="finder-hint birth-tip">ถ้าเกิดหลัง 23:00 น. ให้เลือกวันถัดไป เพราะศาสตร์ปาจื้อเริ่มนับวันใหม่ตั้งแต่ 23:00 น.</p>
      <p class="finder-or">หรือเลือกเสาธาตุเอง ถ้ารู้อยู่แล้ว หรืออยากดูเสาธาตุอื่น</p>
      <div class="pick-grid pick-grid--stems">
        ${ELEMENT_ORDER.flatMap((e) => ['yang', 'yin'].map((p) => STEMS.find((s) => s.element === e && s.polarity === p))).map((s) => `<button class="pick" type="button" data-pick-stem="${s.key}" aria-pressed="false" title="${esc(s.thai)} · ${esc(s.gloss)}" style="--accent:${ELEMENTS[s.element].cssVar}">
          <span class="hanzi">${s.hanzi}</span><span class="ps-text"><span class="ps-pol">${ELEMENTS[s.element].thai} · ${s.polarity === 'yang' ? 'หยาง' : 'หยิน'}</span><span class="ps-en">(${s.polarity === 'yang' ? 'Yang' : 'Yin'} ${ELEMENT_EN[s.element]})</span></span><span class="ps-art" aria-hidden="true">${stemIcon(s.key)}</span></button>`).join('')}
      </div>
    </div>

    <div class="finder-result" id="finderResult" aria-live="polite"></div>
  </div>
  <p class="finder-alt">อยากดูภาพรวมทุกคู่ <a href="/matrix/">เปิดตารางทั้ง 160 คู่ →</a></p>
</section>

<section class="section wrap brand-strip">
  ${pairFormula()}
  <img class="hero-banner" src="/assets/brand/destiny-code-banner.webp" width="1672" height="941" alt="Destiny Code — Cosmic Five: Decode the Energy Within" loading="lazy">
</section>

<section class="section wrap">
  <div class="section-head">
    ${sectionMark('mbti')}
    <h2>MBTI ทั้ง 16 แบบ</h2>
    <p>แต่ละแบบมีธาตุที่ "ใช้ได้ง่าย" ต่างกัน คลิกเพื่อดูว่าเสาไหนเข้ากับแบบของคุณ</p>
  </div>
  <div class="grid grid-4 grid-types grid-compact">${TYPES.map(typeCard).join('')}</div>
</section>

<section class="section wrap">
  <div class="section-head">
    ${sectionMark('stems')}
    <h2>10 เสาในศาสตร์ปาจื้อ (天干)</h2>
    <p>ธาตุทั้ง 5 แบ่งขั้วเป็นหยางและหยิน เกิดเป็น 10 รูปแบบพลังงาน ในปาจื้อ แม้จะเป็นธาตุเดียวกัน แต่พอต่างขั้วกัน ทั้งนิสัย วิธีแก้ปัญหา และจังหวะการเดินเกมก็เปลี่ยนไปคนละแบบเลยทีเดียว</p>
  </div>
  ${stemBoard()}
</section>

<section class="section wrap">
  <div class="section-head">
    ${sectionMark('elements')}
    <h2>ธาตุทั้งห้า</h2>
    <p>ในศาสตร์ปาจื้อ ธาตุทั้ง 5 เชื่อมโยงและไหลเวียนถึงกัน ต่างหล่อเลี้ยง ส่งเสริม และควบคุมซึ่งกันและกัน เพื่อก่อเกิดความสมดุลแห่งพลัง</p>
  </div>
  ${elementRing()}
  <div class="element-wheel">${ELEMENT_ORDER.map(elementCard).join('')}</div>
</section>`;

  const scripts = `<script>window.__PAIRS__ = ${JSON.stringify(pairData)};
window.__BAZI__ = ${baziClient()};</script>`;

  return { body, scripts };
}

// ฟังก์ชันคำนวณเสาวันเกิดสำหรับฝั่งผู้ใช้ (สร้างเป็นโค้ดแบบข้อความ)
function baziClient() {
  return String.raw`function (dateStr) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim());
    if (!m) return null;
    var year = +m[1], month = +m[2], day = +m[3];
    if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
    var a = Math.floor((14 - month) / 12);
    var y = year + 4800 - a;
    var mm = month + 12 * a - 3;
    var jdn = day + Math.floor((153 * mm + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
    var stems = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
    var keys = ['jia','yi','bing','ding','wu','ji','geng','xin','ren','gui'];
    var branches = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
    var zodiac = ['หนู','วัว','เสือ','กระต่าย','มังกร','งู','ม้า','แกะ','ลิง','ไก่','สุนัข','หมู'];
    var elems = ['ไม้','ไม้','ไฟ','ไฟ','ดิน','ดิน','โลหะ','โลหะ','น้ำ','น้ำ'];
    var s = (jdn + 9) % 10, b = (jdn + 1) % 12;
    var y2 = (month > 2 || (month === 2 && day >= 4)) ? year : year - 1;
    var ys = ((y2 - 4) % 10 + 10) % 10, yb = ((y2 - 4) % 12 + 12) % 12;
    return {
      stem: stems[s], branch: branches[b], stemKey: keys[s],
      elementTh: elems[s], polarityTh: s % 2 === 0 ? 'หยาง' : 'หยิน',
      zodiac: zodiac[yb]
    };
  }`;
}

// ---------------- หน้าตาราง ----------------
export function matrixPage() {
  const byType = (code) => ALL_PAIRS.filter((p) => p.type === code);
  const head = STEMS.map((s) => {
    const el = ELEMENTS[s.element];
    return `<th data-element="${s.element}" scope="col" tabindex="0" data-gloss="${esc(s.thai)} · ${esc(s.gloss)}">
      <span class="stem-head"><b style="color:${el.cssVar}">${s.hanzi}</b>
      <i style="color:${el.cssVar}">${el.thai} · ${s.polarity === 'yang' ? 'หยาง' : 'หยิน'}</i></span></th>`;
  }).join('');

  const rows = TYPES.map((t) => {
    const cells = byType(t.code).map((p) => {
      const s = STEMS.find((x) => x.key === p.stem);
      const el = ELEMENTS[p.element];
      return `<td data-element="${p.element}"><a class="cell tone-${p.band.key}" href="/pair/${p.type.toLowerCase()}-${p.stem}/"
        title="${t.code} × ${esc(s.thai)} — ${p.score}/100 (${p.band.label})">${p.score}</a></td>`;
    }).join('');
    return `<tr data-group="${t.group}">
      <th scope="row"><a href="/mbti/${t.code.toLowerCase()}/" style="color:${groupAccent(t.group)}">${t.code}</a>
        <span class="tname">${esc(t.nameTh)}</span></th>
      ${cells}</tr>`;
  }).join('');

  const body = `
<section class="section wrap">
  <div class="section-head">
    ${sectionMark('matrix')}
    <h1>ตารางความสัมพันธ์ทั้งหมด</h1>
    <p>MBTI ของคุณเข้ากับธาตุไหนที่สุด? หาแถวของคุณ แล้วดูคะแนนกับเสาธาตุทั้ง 10<br><span style="white-space:nowrap">ยิ่งสูงยิ่งเข้ากัน</span> กดที่ตัวเลขเพื่ออ่านเรื่องราวของคู่นั้น</p>
  </div>

  <div class="filters">
    <span class="label">กลุ่ม MBTI</span>
    <button class="fbtn" type="button" data-filter-group="all" aria-pressed="true">ทั้งหมด</button>
    ${Object.values(GROUPS).map((g) => `<button class="fbtn" type="button" data-filter-group="${g.key}" aria-pressed="false" style="color:${g.cssVar}">${g.key} · ${esc(g.thai)}</button>`).join('')}
  </div>
  <div class="filters">
    <span class="label">ธาตุ</span>
    <button class="fbtn" type="button" data-filter-element="all" aria-pressed="true">ทั้งหมด</button>
    ${ELEMENT_ORDER.map((k) => `<button class="fbtn" type="button" data-filter-element="${k}" aria-pressed="false" style="color:${ELEMENTS[k].cssVar}">${ELEMENTS[k].thai} ${ELEMENTS[k].hanzi}</button>`).join('')}
    <span class="label" style="margin-left:auto">แสดง <b id="matrixCount">160</b> คู่</span>
  </div>

  <div class="matrix-scroll">
    <table class="matrix" id="matrix">
      <thead><tr><th scope="col" style="text-align:left">MBTI \\ เสา</th>${head}</tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </div>

  <div class="legend">
    ${SCORE_BANDS.map(
      (b) => `<span><i class="swatch tone-${b.tone}"></i> ${b.label} (${b.min}–${b.max})</span>`
    ).join('')}
  </div>

  ${scoreLegend({ compact: true })}
</section>`;

  return { body };
}

// ---------------- หน้า MBTI ----------------
export function mbtiIndexPage() {
  const body = `
<section class="section wrap">
  <div class="section-head">
    ${sectionMark('mbti')}
    <h1>MBTI ทั้ง 16 แบบ</h1>
    <p>แต่ละแบบมีเสาที่เข้ากันดีที่สุดและเสาที่ต้องระวัง คลิกเพื่อดูครบทั้ง 10 เสา</p>
  </div>
  <div class="grid grid-4 grid-types">${TYPES.map(typeCard).join('')}</div>
</section>`;
  return { body };
}

export function mbtiPage(t) {
  const pairs = ALL_PAIRS.filter((p) => p.type === t.code).sort((a, b) => b.score - a.score);
  const g = GROUPS[t.group];

  const rows = pairs.map((p) => {
    const s = STEMS.find((x) => x.key === p.stem);
    const el = ELEMENTS[p.element];
    return `<a class="rank-item" href="/pair/${p.type.toLowerCase()}-${p.stem}/">
      <span class="rk" style="color:${el.cssVar}">${s.hanzi}</span>
      <span class="nm">${esc(s.thai)}<small>${p.god.hanzi} ${esc(p.god.thai)}</small></span>
      ${scoreBar(p.score)}
      <span class="sc">${p.score}</span>
    </a>`;
  }).join('');

  const body = `
<div class="wrap" style="padding-top:8px">
  <nav class="breadcrumb"><a href="/">หน้าแรก</a><span class="sep">/</span><a href="/mbti/">16 MBTI</a><span class="sep">/</span><span>${t.code}</span></nav>
</div>

<section class="section wrap">
  <div class="pair-hero">
    <div class="pair-vs">
      <div class="code" style="color:${groupAccent(t.group)}">${t.code}</div>
      <div class="x">${esc(t.nameTh)}</div>
    </div>
    <div>
      <h1 style="margin-bottom:6px">${t.code} — ${esc(t.nameTh)}</h1>
      <p style="color:var(--ink-2);margin-bottom:10px">${esc(t.tagline)}</p>
      <div class="tag-list">
        <span class="chip" style="color:${groupAccent(t.group)}">กลุ่ม ${t.group} · ${esc(g.thai)}</span>
        <span class="chip" style="color:var(--brand-ink)">เสาวัน ${t.dayMasterStem.hanzi} ${esc(t.dayMasterStem.thai)}</span>
        ${t.stack.map((f) => `<span class="chip">${f}</span>`).join('')}
      </div>
    </div>
  </div>

  <div class="grid grid-2" style="margin-bottom:34px">
    <div class="card">
      <h3>ตัวตนของ ${t.code}</h3>
      <p style="color:var(--ink-2)">${esc(t.desc)}</p>
      <h4 style="margin-top:18px">จุดแข็ง</h4>
      <ul style="color:var(--ink-2);padding-left:20px;margin:0">
        ${t.strengths.map((s) => `<li>${esc(s)}</li>`).join('')}
      </ul>
      <h4 style="margin-top:18px">ต้องระวัง</h4>
      <ul style="color:var(--ink-2);padding-left:20px;margin:0">
        ${t.watch.map((s) => `<li>${esc(s)}</li>`).join('')}
      </ul>
    </div>
    <div class="card">
      <h3>ธาตุทั้งห้ากับ ${t.code}</h3>
      <p style="color:var(--ink-2)">${esc(t.life)}</p>
      <div class="stat-grid" style="margin-top:16px">
        ${ELEMENT_ORDER.map((k) => `<div class="stat">
          <div class="k" style="color:${ELEMENTS[k].cssVar}">${ELEMENTS[k].thai} ${ELEMENTS[k].hanzi}</div>
          <div class="v">${t.affinity[k]}/100</div>
          ${scoreBar(t.affinity[k])}
        </div>`).join('')}
      </div>
    </div>
  </div>

  <div class="section-head">
    <h2>${t.code} คู่กับเสาไหนได้บ้าง</h2>
    <p>เรียงจากคะแนนสูงไปต่ำ คลิกเพื่ออ่านรายละเอียด</p>
  </div>
  <div class="rank-list">${rows}</div>
</section>`;

  return { body };
}

// ---------------- หน้าเสา ----------------
export function stemsIndexPage() {
  const body = `
<section class="section wrap">
  <div class="section-head">
    ${sectionMark('stems')}
    <h1>10 เสาในศาสตร์ปาจื้อ (天干)</h1>
    <p>ในศาสตร์ปาจื้อ พลังงานธาตุทั้ง 5 ถูกแบ่งย่อยตามขั้วหยาง–หยินจนเกิดเป็น 10 รูปแบบพลังงานเฉพาะตัว สิ่งที่ทำให้แต่ละรูปแบบต่างกันไม่ใช่แค่ชื่อธาตุ แต่คือ "วิธีแสดงออก" ที่สะท้อนออกมาเป็นลักษณะนิสัย การรับมือกับสถานการณ์ และจังหวะการลงมือที่แตกต่างกันอย่างชัดเจน แม้จะอยู่ภายใต้ธาตุเดียวกันก็ตาม</p>
  </div>
  ${stemBoard()}
  <p class="stem-board-foot">สรุป: เสาฟ้า (天干) คือลักษณะพื้นฐานตามธรรมชาติ 10 แบบ — <b>หยาง</b> แข็งแรง เปิดเผย · <b>หยิน</b> ยืดหยุ่น นุ่มนวล</p>
</section>`;
  return { body };
}

const ELEMENT_EN = { wood: 'Wood', fire: 'Fire', earth: 'Earth', metal: 'Metal', water: 'Water' };

// กระดาน 10 เสา: 5 คอลัมน์ตามธาตุ หยางบน หยินล่าง — ใช้ทั้งหน้าแรกและหน้า 10 เสา
function stemBoard() {
  return `<div class="stem-board">
  ${ELEMENT_ORDER.map((e) => `<div class="stem-col" style="--accent:${ELEMENTS[e].cssVar}">
    <h2 class="stem-col-title">ธาตุ${ELEMENTS[e].thai}</h2>
    ${['yang', 'yin'].map((p) => stemTile(STEMS.find((s) => s.element === e && s.polarity === p))).join('')}
  </div>`).join('')}
</div>`;
}

// การ์ดเสาแบบเต็มในหน้า 10 เสา: อักษรจีน ชื่อ ขั้ว ภาพเปรียบ และคีย์เวิร์ด
function stemTile(s) {
  const el = ELEMENTS[s.element];
  const yang = s.polarity === 'yang';
  return `<a class="stem-tile" href="/stems/${s.key}/">
    <span class="st-hanzi">${s.hanzi}</span>
    <span class="st-name">${s.pin} · ${esc(s.thai)}</span>
    <span class="st-pol">${el.thai} · ${yang ? 'หยาง' : 'หยิน'} (${yang ? 'Yang' : 'Yin'} ${ELEMENT_EN[s.element]})</span>
    <span class="st-title"><span class="st-icon" aria-hidden="true">${s.icon}</span> ${esc(s.title)}</span>
    <span class="st-like">เปรียบเหมือน: ${esc(s.like)}</span>
    <span class="st-tags">${s.keywords.slice(0, 3).map((k) => `<span>${esc(k)}</span>`).join('')}</span>
    <span class="st-art" aria-hidden="true">${stemArt(s.key)}</span>
  </a>`;
}

export function stemPage(s) {
  const el = ELEMENTS[s.element];
  const pairs = ALL_PAIRS.filter((p) => p.stem === s.key).sort((a, b) => b.score - a.score);

  const rows = pairs.map((p) => {
    const t = TYPES.find((x) => x.code === p.type);
    return `<a class="rank-item" href="/pair/${p.type.toLowerCase()}-${p.stem}/">
      <span class="rk" style="color:${groupAccent(t.group)}">${p.type}</span>
      <span class="nm">${esc(t.nameTh)}<small>${esc(t.tagline.slice(0, 42))}…</small></span>
      ${scoreBar(p.score)}
      <span class="sc">${p.score}</span>
    </a>`;
  }).join('');

  const body = `
<div class="wrap" style="padding-top:8px">
  <nav class="breadcrumb"><a href="/">หน้าแรก</a><span class="sep">/</span><a href="/stems/">10 เสา</a><span class="sep">/</span><span>${esc(s.thai)}</span></nav>
</div>

<section class="section wrap">
  <div class="pair-hero" style="border-color:color-mix(in srgb, ${el.cssVar} 27%, transparent)">
    <div class="pair-vs">
      <div class="hanzi" style="color:${el.cssVar}">${s.hanzi}</div>
      <div class="x">${esc(s.pin)}</div>
    </div>
    <div>
      <h1 style="margin-bottom:6px">${esc(s.thai)} <span style="color:${el.cssVar}">${s.hanzi}</span></h1>
      <p style="color:var(--ink-2);margin-bottom:10px">${esc(s.symbol)}</p>
      <div class="tag-list">
        <span class="chip" style="color:${el.cssVar}">ธาตุ${el.thai} ${el.hanzi}</span>
        <span class="chip">${s.polarity === 'yang' ? 'หยาง 阳' : 'หยิน 阴'}</span>
        ${s.keywords.map((k) => `<span class="chip">${esc(k)}</span>`).join('')}
      </div>
    </div>
  </div>

  <div class="grid grid-2" style="margin-bottom:34px">
    <div class="card">
      <h3>เสานี้คืออะไร</h3>
      <p style="color:var(--ink-2)">${esc(s.nature)}</p>
      <h4 style="margin-top:18px">สิ่งที่เสานี้ให้</h4>
      <p style="color:var(--ink-2);margin:0">${esc(s.gives)}</p>
      <h4 style="margin-top:18px">ด้านที่ต้องระวัง</h4>
      <p style="color:var(--ink-2);margin:0">${esc(s.shadow)}</p>
    </div>
    <div class="card">
      <h3>บทบาทของเสา</h3>
      <p style="color:var(--ink-2)">${esc(s.life)}</p>
      <div class="stat-grid" style="margin-top:16px">
        <div class="stat">
          <div class="k">ธาตุ</div>
          <div class="v" style="color:${el.cssVar}">${el.thai} ${el.hanzi}</div>
        </div>
        <div class="stat">
          <div class="k">หยาง / หยิน</div>
          <div class="v">${s.polarity === 'yang' ? 'หยาง (阳)' : 'หยิน (阴)'}</div>
        </div>
        <div class="stat">
          <div class="k">หล่อเลี้ยง</div>
          <div class="v">${ELEMENTS[GENERATES[s.element]].thai}</div>
        </div>
        <div class="stat">
          <div class="k">ควบคุม</div>
          <div class="v">${ELEMENTS[OVERCOMES[s.element]].thai}</div>
        </div>
      </div>
    </div>
  </div>

  <div class="section-head">
    <h2>${esc(s.thai)} เข้ากับ MBTI แบบไหน</h2>
    <p>เรียงจากคะแนนสูงไปต่ำ</p>
  </div>
  <div class="rank-list">${rows}</div>
</section>`;

  return { body };
}

// ---------------- หน้าคู่ ----------------
export function pairPage(p) {
  const t = TYPES.find((x) => x.code === p.type);
  const s = STEMS.find((x) => x.key === p.stem);
  const el = ELEMENTS[p.element];
  const others = ALL_PAIRS.filter((x) => x.type === p.type && x.stem !== p.stem)
    .sort((a, b) => b.score - a.score).slice(0, 5);

  const body = `
<div class="wrap" style="padding-top:8px">
  <nav class="breadcrumb">
    <a href="/">หน้าแรก</a><span class="sep">/</span>
    <a href="/mbti/${t.code.toLowerCase()}/">${t.code}</a><span class="sep">/</span>
    <a href="/stems/${s.key}/">${esc(s.thai)}</a><span class="sep">/</span>
    <span>คู่นี้</span>
  </nav>
</div>

<section class="section wrap">
  <div class="pair-hero pair-hero--duel" style="border-color:color-mix(in srgb, ${el.cssVar} 20%, transparent)">
    <div class="duel">
      <div class="pair-vs">
        <div class="code" style="color:${groupAccent(t.group)}">${t.code}</div>
        <div class="x">${esc(t.nameTh)}</div>
      </div>
      <div class="duel-op" aria-hidden="true">×</div>
      <div class="pair-vs">
        <div class="hanzi" style="color:${el.cssVar}">${s.hanzi}</div>
        <div class="x">${esc(s.thai)}</div>
      </div>
      <div class="pair-score">
        ${scoreRing(p.score, 96, '/100')}
        <div class="band" style="color:${el.cssVar};font-weight:600">${esc(p.band.label)}</div>
        ${scoreNote()}
      </div>
    </div>
    <div class="duel-title">
      <h1>${t.code} × ${esc(s.thai)} <span class="duel-hanzi" style="color:${el.cssVar}">${s.hanzi}</span></h1>
      <p>${esc(s.symbol)} — ธาตุ${el.thai} · ${s.polarity === 'yang' ? 'หยาง 阳' : 'หยิน 阴'}</p>
      <div class="tag-list">
        <span class="chip">${esc(p.relation.label)}</span>
        ${p.keywords.slice(0, 3).map((k) => `<span class="chip">${esc(k)}</span>`).join('')}
      </div>
    </div>
  </div>

  <div class="grid grid-2 pair-cards" style="margin-bottom:30px">
    <div class="card pair-card">
      <h3>คำอ่าน</h3>
      <div class="shared-note shared-note--${p.shared.kind}">
        <div class="shared-note-head">${esc(p.sharedText)}</div>
        <p>${esc(p.sharedDetail)}</p>
      </div>
      <ul class="reading-list">
        ${p.reading.map((r) => `<li>${esc(r)}</li>`).join('')}
      </ul>
      <div class="band-note band-note--${p.band.key}">
        <div class="band-note-head">
          <span class="band-note-score">${p.score}</span>
          <span class="band-note-label">${esc(p.band.label)}</span>
        </div>
        <p>${esc(BAND_NOTE[p.band.key])}</p>
      </div>
    </div>
    <div class="card pair-card">
      <div class="god-card">
        <div class="god-label">บทบาทสิบเทพ (十神) ต่อเสาวันของ ${t.code}</div>
        <div class="god-name">${p.god.hanzi} <span>${esc(p.god.thai)}</span></div>
        <div class="god-role">${esc(p.god.role)}</div>
        <div class="god-rel">${esc(p.god.relation)} · ${p.god.samePolarity ? 'หยาง–หยินตรงกัน' : 'หยาง–หยินคนละขั้ว'}</div>
      </div>
      <h3 style="margin-top:20px">เสา${esc(s.thai)} <span style="color:${el.cssVar}">${s.hanzi}</span> คืออะไร</h3>
      <p style="color:var(--ink-2)">${esc(s.gives)}</p>
      <div class="stat-grid stat-grid--three" style="margin-top:14px">
        <div class="stat">
          <div class="k">ธาตุที่เสาหล่อเลี้ยง</div>
          <div class="v" style="color:${ELEMENTS[GENERATES[el.key]].cssVar}">${ELEMENTS[GENERATES[el.key]].thai} ${ELEMENTS[GENERATES[el.key]].hanzi}</div>
        </div>
        <div class="stat">
          <div class="k">ธาตุที่เสาควบคุม</div>
          <div class="v" style="color:${ELEMENTS[OVERCOMES[el.key]].cssVar}">${ELEMENTS[OVERCOMES[el.key]].thai} ${ELEMENTS[OVERCOMES[el.key]].hanzi}</div>
        </div>
        <div class="stat">
          <div class="k">หยาง / หยิน</div>
          <div class="v">${s.polarity === 'yang' ? 'หยาง 阳' : 'หยิน 阴'}</div>
        </div>
      </div>
      <h4 style="margin-top:16px">สิ่งที่ต้องระวัง</h4>
      <p style="color:var(--ink-2)">${esc(s.shadow)}</p>
      <div class="advice-box"><b>คำแนะนำ:</b> ${esc(p.advice)}</div>
    </div>
  </div>

  <div class="section-head">
    <h2>${t.code} คู่กับเสาอื่น</h2>
  </div>
  <div class="rank-list">
    ${others.map((o) => {
      const os = STEMS.find((x) => x.key === o.stem);
      const oe = ELEMENTS[o.element];
      return `<a class="rank-item" href="/pair/${o.type.toLowerCase()}-${o.stem}/">
        <span class="rk" style="color:${oe.cssVar}">${os.hanzi}</span>
        <span class="nm">${esc(os.thai)}<small>${os.symbol}</small></span>
        ${scoreBar(o.score)}
        <span class="sc">${o.score}</span>
      </a>`;
    }).join('')}
  </div>

  ${scoreLegend()}

  <div style="margin-top:34px;display:flex;gap:12px;flex-wrap:wrap">
    <a class="btn" href="/mbti/${t.code.toLowerCase()}/">← ดู ${t.code} ทั้งหมด</a>
    <a class="btn" href="/stems/${s.key}/">ดูเสา${esc(s.thai)} กับทั้ง 16 MBTI →</a>
    <a class="btn btn-primary" href="/#finder">หา "ธาตุของตัวเอง" →</a>
  </div>
</section>`;

  return { body };
}

// ---------------- หน้าธาตุ ----------------
export function elementsPage() {
  const body = `
<section class="section wrap">
  <div class="section-head">
    ${sectionMark('elements')}
    <h1>ธาตุทั้งห้า และวงจรความสัมพันธ์ของธาตุ</h1>
    <p>ในศาสตร์ปาจื้อ ธาตุทั้ง 5 ไม่ได้อยู่แยกจากกัน แต่เชื่อมโยงและไหลเวียนเป็นวงจร ต่างหล่อเลี้ยง ส่งเสริม และควบคุมซึ่งกันและกัน พลังหนึ่งก่อกำเนิดอีกพลังหนึ่ง ขณะที่อีกพลังหนึ่งคอยรักษาสมดุล ก่อเกิดเป็นความสัมพันธ์ของพลังที่ทำให้ทุกสิ่งดำเนินไปอย่างสมดุล</p>
  </div>
  ${elementRing()}
  <div class="element-wheel">${ELEMENT_ORDER.map(elementCard).join('')}</div>

  <div class="grid grid-2" style="margin-top:34px">
    <div class="card">
      <h3>วงจรหล่อเลี้ยง (相生)</h3>
      <p style="color:var(--ink-2)">ไม้ให้ไฟ ไฟให้ดิน ดินให้โลหะ โลหะให้น้ำ น้ำให้ไม้ — ไหลไปตามลำดับนี้เสมอ</p>
      <div class="tag-list" style="margin-top:12px">
        ${ELEMENT_ORDER.map((k) => `<span class="chip"><span class="dot" style="background:${ELEMENTS[k].cssVar}"></span>${ELEMENTS[k].thai} → ${ELEMENTS[GENERATES[k]].thai}</span>`).join('')}
      </div>
    </div>
    <div class="card">
      <h3>วงจรควบคุม (相克)</h3>
      <p style="color:var(--ink-2)">ไม้ควบคุมดิน ดินควบคุมน้ำ น้ำควบคุมไฟ ไฟควบคุมโลหะ โลหะควบคุมไม้ — เรียกว่า "การหักล้าง" ซึ่งอาจเป็นได้ทั้งล้างออกและทำร้าย</p>
      <div class="tag-list" style="margin-top:12px">
        ${ELEMENT_ORDER.map((k) => `<span class="chip"><span class="dot" style="background:${ELEMENTS[k].cssVar}"></span>${ELEMENTS[k].thai} → ${ELEMENTS[OVERCOMES[k]].thai}</span>`).join('')}
      </div>
    </div>
  </div>

  <div class="note" style="margin-top:26px">
    คำว่า "ควบคุม" ไม่ได้แปลว่าลบทิ้ง โลหะควบคุมไม้คือการตัดสิ่งที่ไม่จำเป็นออกเพื่อให้ไม้โตได้ดี คะแนนในเว็บนี้จึงให้คะแนนบวกกับเสาที่ควบคุมธาตุที่คุณต้องการ และลบกับเสาที่ควบคุมธาตุที่คุณขาด
  </div>
</section>`;
  return { body };
}

// ---------------- หน้าสิบเทพ ----------------
export function tengodsPage() {
  const dm = STEMS.find((s) => s.key === 'jia');
  const rows = STEMS.map((s) => {
    const g = tenGod(dm, s, GENERATES, OVERCOMES);
    const el = ELEMENTS[s.element];
    return `<div class="rank-item" style="grid-template-columns: 58px 1fr 150px">
      <span class="rk" style="color:${el.cssVar};font-size:1.4rem">${s.hanzi}</span>
      <span class="nm">${esc(s.thai)}<small>${esc(g.role)}</small></span>
      <span style="text-align:right">
        <b style="color:var(--brand-ink)">${g.hanzi}</b>
        <small style="display:block;color:var(--ink-3);font-size:0.78rem">${esc(g.thai)}</small>
      </span>
    </div>`;
  }).join('');

  const sides = ['same', 'opposite'];
  const godId = (g) => g.pinyin.normalize('NFD').replace(/[^a-z]/g, '');
  const ruleRows = TEN_GOD_GUIDE.map((grp) => `<div class="rule-row" role="row">
        <span role="cell">${grp.relation}</span>
        ${sides.map((k) => {
          const g = TEN_GODS[grp.key][k];
          return `<span role="cell"><a class="tg-jump" href="#${godId(g)}"><b>${g.hanzi}</b><i>${esc(g.thai)}</i></a></span>`;
        }).join('')}
      </div>`).join('');

  const groups = TEN_GOD_GUIDE.map((grp, i) => `<section class="tg-group" aria-labelledby="tg-${grp.key}">
    <div class="tg-head">
      <span class="tg-num" aria-hidden="true">${i + 1}</span>
      <div>
        <h2 id="tg-${grp.key}">${grp.title}</h2>
        <p class="tg-rel">${grp.relation}</p>
      </div>
    </div>
    <p class="tg-intro">${grp.intro}</p>
    <div class="tg-cards">
      ${sides.map((k) => {
        const g = TEN_GODS[grp.key][k];
        const d = grp[k];
        return `<article class="tg-card" id="${godId(g)}">
        <div class="tg-top">
          <span class="tg-hanzi" lang="zh">${g.hanzi}</span>
          <div>
            <h3>${esc(g.thai)}</h3>
            <p class="tg-lit">${g.pinyin} · แปลตรงตัวว่า "${d.literal}"</p>
          </div>
        </div>
        <p class="tg-pol">${k === 'same' ? 'หยาง–หยินตรงกับคุณ' : 'หยาง–หยินคนละขั้วกับคุณ'}</p>
        <p class="tg-about">${d.about}</p>
        <dl class="tg-traits">
          <div class="tg-good"><dt>ข้อดี</dt><dd>${d.good}</dd></div>
          <div class="tg-watch"><dt>ข้อระวัง</dt><dd>${d.watch}</dd></div>
        </dl>
      </article>`;
      }).join('')}
    </div>
  </section>`).join('');

  const faq = TEN_GOD_FAQ.map((x) => `<details class="tg-faq"><summary>${x.q}</summary><p>${x.a}</p></details>`).join('');

  const body = `
<div class="wrap" style="padding-top:8px">
  <nav class="breadcrumb"><a href="/">หน้าแรก</a><span class="sep">/</span><span>สิบเทพ</span></nav>
</div>

<section class="section wrap">
  <div class="section-head">
    ${sectionMark('gods')}
    <h1>สิบเทพ — บทบาทของเสาทั้งสิบ</h1>
    <p>สิบเทพไม่ใช่เทพเจ้า แต่เป็นชื่อเรียก "บทบาท" 10 แบบ ที่บอกว่าเสาแต่ละเสาทำหน้าที่อะไรกับธาตุประจำตัวของคุณ เสาเดียวกันจึงเป็นเพื่อนของคนหนึ่ง แต่เป็นทรัพย์ของอีกคนได้</p>
  </div>

  <div class="card" style="margin-bottom:26px">
    <h2 class="tg-h">หาบทบาทได้ใน 2 ขั้น</h2>
    <ol class="tg-steps">
      <li><b>ดูธาตุ</b> เสานั้นเกี่ยวกับธาตุประจำตัวของคุณแบบไหน จะได้กลุ่ม 1 ใน 5 กลุ่ม</li>
      <li><b>ดูหยาง–หยิน</b> ตรงกันหรือคนละขั้ว จะได้ชื่อเทพ 1 ใน 2 ตัวของกลุ่มนั้น</li>
    </ol>
    <div class="rule-table" role="table" aria-label="ตารางกติกาสิบเทพ">
      <div class="rule-row rule-head" role="row">
        <span role="columnheader">ความสัมพันธ์ธาตุ</span>
        <span role="columnheader">หยาง–หยินตรงกัน</span>
        <span role="columnheader">หยาง–หยินคนละขั้ว</span>
      </div>
      ${ruleRows}
    </div>
    <p style="color:var(--ink-3);font-size:0.88rem;margin:16px 0 0">
      กดที่ชื่อเทพเพื่อข้ามไปอ่านคำอธิบาย<br>
      เสาหยางคือ เจี่ยไม้ ปิ่งไฟ อู้ดิน เกิงโลหะ เหรินน้ำ · เสาหยินคือ อี่ไม้ ติงไฟ จี่ดิน ซินโลหะ กุ่ยน้ำ
    </p>
  </div>

  ${groups}

  <div class="note tg-balance">
    <b>ไม่มีเทพตัวไหนดีหรือร้ายในตัวเอง</b><br>
    ชื่ออย่าง "เจ็ดสังหาร" หรือ "ทำร้ายขุนนาง" ฟังดูแรง แต่เป็นที่มาของความเด็ดขาดและความคิดใหม่ ๆ ส่วนเทพที่ชื่อฟังดูดี ถ้ามีมากเกินไปก็ถ่วงได้เหมือนกัน เวลาอ่านดวงจึงต้องดูทั้งดวงพร้อมกัน ไม่ตัดสินจากตัวเดียว
  </div>

  <div class="section-head">
    <h2>เมื่อเสาวันคือ เจี่ยไม้ (甲)</h2>
    <p>เสาทั้งสิบจะได้บทบาทตามนี้ — ในการใช้งานจริง แต่ละคนจะอิงเสาวันของตัวเอง</p>
  </div>
  <div class="rank-list">${rows}</div>

  <div class="note" style="margin-top:26px">
    เว็บนี้ใช้กติกาสิบเทพนี้เป็นฐานคำนวณคะแนนของทุกคู่ — คะแนนสูงเมื่อเสานั้นทำหน้าที่ที่เสริมกับบุคลิกภาพของคุณ ไม่ว่าจะเป็นแรงหนุนที่คอยสนับสนุน หรืออำนาจที่คุมให้อยู่ในร่องในรอย
  </div>

  <div class="section-head tg-faq-head"><h2>คำถามที่พบบ่อย</h2></div>
  <div class="tg-faqs">${faq}</div>
</section>`;

  return { body };
}

// ---------------- หน้าเกี่ยวกับ ----------------
export function aboutPage() {
  const body = `
<section class="section wrap wrap-narrow">
  <div class="section-head">
    ${sectionMark('about')}
    <h1>ข้อมูลนี้มาจากไหน</h1>
    <p>เว็บนี้เป็นส่วนความรู้ BaZi × MBTI ของ ${brandLink()} — ไม่ได้เป็นการทำนาย แต่เป็นการอ่าน "ภาษา" สองภาษาควบคู่กัน</p>
  </div>

  <div class="card" style="margin-bottom:18px">
    <h3>MBTI 16 ชนิด</h3>
    <p style="color:var(--ink-2)">
      มาจากทฤษฎีบุคลิกภาพที่ใช้แบ่งคนออกเป็นสี่กลุ่ม (NT, NF, SJ, SP) ตามการรับรู้ข้อมูล และวิธีตัดสินใจ
      เว็บนี้ใช้กลุ่มเหล่านี้เป็นฐานว่า "พลังงานของแบบนี้หน้าไปทางไหน" แล้วเทียบกับธาตุที่ตรงกัน
    </p>
    <p style="color:var(--ink-2)">
      ภาพตัวละครและชื่อเรียกภาษาไทยของ MBTI ทั้ง 16 แบบ เป็นของ <a href="https://www.16personalities.com/th/" target="_blank" rel="noopener noreferrer" style="color:var(--brand-ink)">16Personalities</a> นำมาใช้โดยได้รับอนุญาต
    </p>
  </div>

  <div class="card" style="margin-bottom:18px">
    <h3>10 เสาในศาสตร์ปาจื้อ (天干)</h3>
    <p style="color:var(--ink-2)">
      ในระบบดวงจรสี่เสา (ดวงปี ดวงเดือน ดวงวัน ดวงชั่วโมง) เสาวันเกิดหรือ "日主" เป็นตัวแทนพลังงานหลักของบุคลิกภาพ
      มีทั้งหมด 10 เสา เพราะธาตุทั้งห้าแยกเป็นหยาง (阳) กับหยิน (阴) เว็บนี้ใช้เสานี้เป็น "ธาตุของตัวเอง"
      และคำนวณจากวันเกิดด้วยวิธีมาตรฐาน (เสาวันจาก Julian Day) พร้อมให้เลือกเองแทนได้
    </p>
  </div>

  <div class="card" style="margin-bottom:18px">
    <h3>กติกาสิบเทพที่ใช้ตรวจสอบ</h3>
    <p style="color:var(--ink-2)">
      กติกา "ดูธาตุก่อน แล้วดูหยาง–หยิน" ที่ใช้ในเว็บนี้ ไม่ได้แต่งขึ้นเอง แต่ตรงกับตารางมาตรฐานที่ปรากฏในแหล่งอ้างอิงหลายแห่ง
      เราเทียบทั้ง 100 คู่ (เสาวัน 10 x เสา 10) กับตารางของแหล่งอ้างอิงเหล่านี้ และตรงกันครบทั้ง 100 คู่
    </p>
    <ul class="source-list">
      <li><a href="https://www.daokeyi.com/ming/bazi/shishen/" target="_blank" rel="noopener">道可易 — ตารางสิบเทพ (十神对照表)</a> — ตารางห้าแถว × สองคอลัมน์ ตรงกันทุกช่อง</li>
      <li><a href="https://guanyitang.com/wiki/shishen" target="_blank" rel="noopener">观易堂百科 — 十神详解</a> — ตารางสิบเสาวันครบ พร้อมอธิบายกติกาทีละขั้ว</li>
      <li><a href="https://minglimr.com/learn/bazi/shi-shen" target="_blank" rel="noopener">命理先生 — 十神對照表</a> — ระบุกติกา "เหมือนขั้วเป็น偏 ต่างขั้วเป็น正" ชัดเจน</li>
      <li><a href="https://bazipilot.com/wiki/ten-gods" target="_blank" rel="noopener">BaziPilot — Ten Gods</a> — อธิบายการหาโดยดูธาตุแล้วดูหยาง–หยินสองขั้น</li>
      <li><a href="https://www.baziinsight.com/learn/ten-gods-in-bazi" target="_blank" rel="noopener">BaziInsight — Ten Gods in BaZi</a> — ยืนยันว่าชื่อสิบเทพขึ้นกับเสาวันของแต่ละคน</li>
    </ul>
    <p style="color:var(--ink-3);font-size:0.88rem;margin-bottom:0">
      หมายเหตุจากแหล่งอ้างอิงเอง: ชื่อสิบเทพไม่ได้แปลว่าดีหรือแย่โดยตรง ต้องดูความแข็ง–อ่อนของเสาวันร่วมด้วย
      เว็บนี้จึงใช้ชื่อบทบาทเป็น "มุมที่มอง" ไม่ใช่คำทำนายว่าอะไรดีหรือไม่ดี
    </p>
  </div>

  <div class="card" style="margin-bottom:18px">
    <h3>คะแนน 160 คู่มาจากอะไร</h3>
    <p style="color:var(--ink-2)">
      เว็บนี้ไม่ได้ตั้งคะแนนขึ้นเอง แต่ใช้กติกา <a href="/tengods/" style="color:var(--brand-ink)">สิบเทพ (十神)</a> ของศาสตร์ปาจื้อ จริง
      คือดูความสัมพันธ์ธาตุ 5 ธาตุ และหยาง–หยินของเสา แล้วจะรู้ว่าเสานั้นทำหน้าที่อะไรต่อเสาวันของคุณ
      จากนั้นจึงเทียบบทบาทนั้นกับสิ่งที่บุคลิกภาพ MBTI ของคุณต้องการ
    </p>
    <p style="color:var(--ink-2);margin-bottom:0">
      ส่วนที่เป็นการตีความของผู้ทำเว็บคือการเลือกว่า MBTI แบบไหนเข้ากับธาตุไหน และน้ำหนักของแต่ละบทบาท
      เพราะยังไม่มีตารางมาตรฐานที่เชื่อม MBTI กับสิบเทพโดยตรง
    </p>
  </div>

  <div class="note">
    เว็บนี้จัดทำเพื่อการสำรวจบุคลิกภาพในมุมของศาสตร์การนับชะตา ไม่ใช่คำทำนาย และไม่ควรใช้ตัดสินใจเรื่องสำคัญ
    หากต้องการคำอ่านดวงจรโดยละเอียด แนะนำให้ปรึกษาผู้เชี่ยวชาญที่ใช้ระบบเต็มรูปแบบ
  </div>
</section>`;
  return { body };
}

