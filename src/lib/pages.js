import { esc, scoreRing, scoreBar } from '../lib/html.js';
import { brandLink, CALENDAR, MEMBER } from '../lib/layout.js';
import { elementRing } from '../lib/ring.js';
import { TYPES, GROUPS } from '../data/mbti.js';
import { STEMS } from '../data/stems.js';
import { ELEMENTS, ELEMENT_ORDER } from '../data/elements.js';
import { ALL_PAIRS, GENERATES, OVERCOMES, SCORE_BANDS } from '../data/pairs.js';
import { tenGod, TEN_GODS } from '../data/tengods.js';
import { TEN_GOD_GUIDE, TEN_GOD_FAQ } from '../data/tengods-guide.js';
import { TYPE_SIDE, STEM_SIDE } from '../data/coach/index.js';
import { buildDaily } from '../data/daily.js';
import { thoughtOf, watchDay } from '../member/daily.js';
import { icon } from './icons.js';
import { stemBadge, elementBadge } from '../badges/badge-art.js';
import { KNOWLEDGE, POSTS } from '../data/knowledge.js';

// ภาพ badge ของเสาและธาตุ วางคู่กับอักษรจีน — เป็นภาพประกอบ จึงซ่อนจากโปรแกรมอ่านหน้าจอ
const inlineBadge = (svg) => svg.replace('<svg xmlns="http://www.w3.org/2000/svg" ', '<svg class="badge" aria-hidden="true" focusable="false" ');
// ภาพ badge แบบไฟล์ภาพ ใช้ในจุดที่ซ้ำหลายครั้งต่อหน้า (ปุ่มเลือกเสา ตาราง แถวจัดอันดับ) — ไม่เกิน 48px ใช้ภาพแบบเส้นหนา
const badgeImg = (dir, key, px) => `<img class="badge-img" src="/assets/badges/${dir}/${key}${px <= 48 ? '-small' : ''}.svg" width="${px}" height="${px}" alt="" loading="lazy" decoding="async">`;
// อักษรจีนของเสาในแถวจัดอันดับ: ภาพ badge คู่กับอักษร
const stemRk = (s) => `<span class="rk rk-stem" style="color:${ELEMENTS[s.element].cssVar}">${badgeImg('stems', s.key, 34)}<span lang="zh">${s.hanzi}</span></span>`;
const stemMark = (s) => `<span class="glyph-pair">${inlineBadge(stemBadge(s.key))}<span class="gp-hanzi" lang="zh">${s.hanzi}</span></span>`;
import { typeArt } from './type-art.js';

const groupAccent = (g) => GROUPS[g].cssVar;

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
  NT: 'มองภาพใหญ่ (<b>N</b>) และตัดสินด้วยเหตุผล (<b>T</b>) — ชอบวิเคราะห์และวางกลยุทธ์',
  NF: 'มองภาพใหญ่ (<b>N</b>) และตัดสินด้วยใจ (<b>F</b>) — เข้าใจคนและเชื่อมคนเข้าหากัน',
  SJ: 'อยู่กับปัจจุบัน (<b>S</b>) และมีระเบียบ (<b>J</b>) — ลงมือจริง มั่นคง และรับผิดชอบ',
  SP: 'อยู่กับปัจจุบัน (<b>S</b>) และยืดหยุ่น (<b>P</b>) — คล่องตัว ปรับตัวไว และกล้าคว้าโอกาส',
};
// การ์ดเสา: เรียงทีละธาตุ หยินก่อนหยาง — จอกว้างวางเป็นคอลัมน์ (หยินบน หยางล่าง) จอแคบวางเป็นคู่ซ้ายขวา
const STEMS_YIN_FIRST = ELEMENT_ORDER.flatMap((e) => ['yin', 'yang'].map((p) => STEMS.find((s) => s.element === e && s.polarity === p)));

// ชื่อธาตุที่ใส่สีประจำธาตุเสมอ เช่น "ดิน 土"
function elementName(key, withHanzi = true) {
  const e = ELEMENTS[key];
  return `<span style="color:${e.cssVar}">${e.thai}${withHanzi ? ` ${e.hanzi}` : ''}</span>`;
}

export function stemCard(s) {
  const el = ELEMENTS[s.element];
  return `<a class="card stem-card" href="/stems/${s.key}/" style="--accent:${el.cssVar}">
    <span class="hanzi">${s.hanzi}</span>
    <div class="stem-name">${esc(s.thai)}</div>
    <div class="stem-meta">${s.pin} · ${esc(s.read)}</div>
    <div class="stem-gloss">${esc(s.gloss)}</div>
    <div class="stem-symbol">${esc(s.symbol)}</div>
  </a>`;
}

export function elementCard(k) {
  const el = ELEMENTS[k];
  return `<div class="card el-card" style="--accent:${el.cssVar}">
    <span class="glyph-pair glyph-pair--el">${inlineBadge(elementBadge(k))}<span class="gp-hanzi el-hanzi" lang="zh">${el.hanzi}</span></span>
    <div class="el-name">${el.thai}</div>
    <p>${esc(el.core)}</p>
    <div class="cycle">${esc(el.seasons)}</div>
  </div>`;
}

// ---------------- อธิบายคะแนน ----------------
// อธิบายสั้น ๆ ใต้วงคะแนน และตารางระดับคะแนนที่ใช้ทั้งเว็บ
export function scoreNote() {
  return `<p class="score-note"><span>คะแนนความสอดคล้องระหว่างบุคลิกภาพกับเสาธาตุนี้</span> <span>ไม่ได้บ่งบอกถึงข้อดีหรือข้อเสียของคุณ</span></p>`;
}

export function scoreLegend() {
  return `<div class="score-legend" id="score">
    <div class="legend-head">คะแนนนี้คิดอย่างไร</div>
    <p class="legend-lead">
      คะแนนบอกว่า MBTI กับธาตุประจำตัว ซึ่งเป็นสองด้านในตัวคุณ ไปทางเดียวกันแค่ไหน
      ส่วนใหญ่ดูจากว่า MBTI แบบนั้นถนัดธาตุนั้นแค่ไหน อีกส่วนดูจาก<a href="/tengods/" style="color:var(--brand-ink)">บทบาทสิบเทพ</a>ของเสา แล้วปรับเล็กน้อยตามหยาง–หยินและกลุ่ม MBTI
      คะแนนต่ำไม่ได้แปลว่าแย่ แค่แปลว่าสองด้านนี้ต่างกัน
    </p>
    <ul class="legend-list">
      ${SCORE_BANDS.map(
        (b) => `<li><span class="legend-dot tone-${b.tone}"></span>
          <span class="legend-range">${b.min}–${b.max}</span>
          <span class="legend-label">${b.label}</span>
          <span class="legend-note">${b.note}</span></li>`
      ).join('')}
    </ul>
    <p class="legend-foot">คะแนนและคำอ่านเป็นการตีความของเรา โดยใช้กติกาสิบเทพของศาสตร์ปาจื้อเป็นส่วนหนึ่ง อ่านเพิ่มที่หน้า <a href="/about/" style="color:var(--brand-ink)">ที่มา</a></p>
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
      <span class="fm-go">ดูทั้ง 16 แบบ ${icon('arrowRight')}</span>
    </a>
    <span class="fm-op" aria-hidden="true">×</span>
    <a class="fm-card" href="/stems/">
      <span class="fm-art fm-stems" aria-hidden="true">${[...stemsOf('yang'), ...stemsOf('yin')].map((s) => `<b style="color:${ELEMENTS[s.element].cssVar}">${s.hanzi}</b>`).join('')}</span>
      <span class="fm-num">10</span>
      <span class="fm-label">เสาธาตุ (天干)</span>
      <span class="fm-go">ดูทั้ง 10 เสา ${icon('arrowRight')}</span>
    </a>
    <span class="fm-op" aria-hidden="true">=</span>
    <a class="fm-card fm-card--sum" href="/matrix/">
      <span class="fm-art" aria-hidden="true"><svg viewBox="0 0 158 98" width="158" height="98">${cells}</svg></span>
      <span class="fm-num">160</span>
      <span class="fm-label">ตัวตน จาก MBTI × เสาธาตุ</span>
      <span class="fm-go">เปิดตารางคะแนน ${icon('arrowRight')}</span>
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
    about: () => icon('bookOpen', 'view'),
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
    score: p.score,
    band: p.band.key,
    bandLabel: p.band.label,
    open: p.coach.open,
    tryThis: p.coach.tryThis,
    url: `/pair/${p.type.toLowerCase()}-${p.stem}/`,
  }));

  const body = `<section class="hero wrap">
  ${sectionMark('home')}
  <h1>ธาตุจากวันเกิดกับ <span class="accent nowrap">MBTI ของคุณ</span><br>ไปทางเดียวกันแค่ไหน</h1>
  <p class="lede">
    MBTI บอกวิธีที่คุณคิด ธาตุประจำตัวบอกพลังพื้นฐานในมุมปาจื้อ ลองดูว่าสองด้านนี้ช่วยกันตรงไหน และตรงไหนที่ควรดูแล <span class="nowrap">ไม่ต้องมีพื้นฐานมาก่อน</span>
  </p>
  <div class="hero-actions">
    <a class="btn btn-primary btn-lg" href="/bazi-calculator/">${icon('explore')} ถอดรหัสปาจื้อของคุณ</a>
    <a class="btn btn-lg" href="#finder">เทียบ MBTI กับธาตุ</a>
  </div>
  <p class="hero-free">ดูผังดวงสี่เสาได้ฟรี ไม่ต้องสมัครสมาชิก</p>
</section>

<section class="wrap daily-section" id="today" aria-labelledby="dailyTitle">
  <div class="daily" id="daily">
    <h2 class="daily-title" id="dailyTitle">ธาตุวันนี้กับคุณ</h2>
    <div id="dailyBody"><p>เลือกธาตุประจำตัวด้านล่าง แล้วกลับมาดูข้อคิดใหม่ได้ทุกวัน</p></div>
  </div>
</section>

<section class="wrap finder-section" id="finder">
  <div class="finder" id="finderRoot">
    <div class="finder-step">
      <div class="finder-label"><span class="step-num">1</span> เลือก MBTI ของคุณ</div>
      <p class="finder-hint">ถ้ายังไม่รู้ว่าตัวเองเป็นแบบไหน เลือกตามที่รู้สึกว่าใกล้เคียงที่สุดก็ได้ หรือ <a href="https://www.16personalities.com/th/" target="_blank" rel="noopener noreferrer">ทำแบบทดสอบบุคลิกภาพที่นี่<span class="visually-hidden"> (เปิดแท็บใหม่)</span> ${icon('externalLink')}</a></p>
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
      <p class="finder-hint">เลือกวันเกิด แล้วระบบจะหาธาตุประจำตัวให้ทันที</p>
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
          <span class="ps-mark">${badgeImg('stems', s.key, 34)}<span class="hanzi" lang="zh">${s.hanzi}</span></span><span class="ps-text"><span class="ps-pol">${ELEMENTS[s.element].thai} · ${s.polarity === 'yang' ? 'หยาง' : 'หยิน'}</span><span class="ps-en">(${s.polarity === 'yang' ? 'Yang' : 'Yin'} ${ELEMENT_EN[s.element]})</span></span></button>`).join('')}
      </div>
    </div>

    <div class="finder-result" id="finderResult" aria-live="polite"></div>
  </div>
  <p class="finder-alt">อยากเห็นภาพรวม <a href="/matrix/">เปิดดูทั้ง 160 ตัวตน ${icon('arrowRight')}</a></p>
</section>

<section class="section wrap bz-promo-wrap" aria-labelledby="bzPromoTitle">
  <div class="bz-promo">
    <div class="bz-promo-text">
      <span class="bz-promo-mark" lang="zh" aria-hidden="true">八字</span>
      <h2 id="bzPromoTitle">ธาตุประจำตัว <span class="nowrap">เป็นแค่หนึ่งในสี่เสา</span></h2>
      <p>ผังปาจื้อเต็มมีสี่เสา คือปี เดือน วัน และเวลาเกิด กรอกวัน เวลา และที่เกิด แล้วดูผังดวงของคุณได้ฟรี <span class="nowrap">พร้อมคำอธิบายเบื้องต้น</span></p>
      <ul class="bz-promo-list">
        <li>${icon('check')} สี่เสาและธาตุครบทั้งผัง</li>
        <li>${icon('check')} สิบเทพของแต่ละเสา</li>
        <li>${icon('check')} วัยจรทุก 10 ปี และปีจร</li>
        <li>${icon('check')} ดาวพิเศษและปฏิกิริยา</li>
      </ul>
    </div>
    <div class="bz-promo-act">
      <a class="btn btn-primary btn-lg" href="/bazi-calculator/">ถอดรหัสปาจื้อของคุณ ${icon('arrowRight')}</a>
      <span class="bz-promo-note">คำนวณในเครื่องของคุณ ไม่เก็บวันเกิด${MEMBER === 'on' ? ' เว้นแต่คุณเข้าสู่ระบบแล้วกดเก็บดวงเอง' : ''}</span>
      <a class="bz-promo-cal" href="${CALENDAR.url}" target="_blank" rel="noopener">ดูฤกษ์วันนี้ใน${CALENDAR.label} ${icon('arrowRight')}<span class="visually-hidden"> (เปิดในแท็บใหม่)</span></a>
    </div>
  </div>
</section>

<section class="section wrap brand-strip">
  ${pairFormula()}
  <img class="hero-banner" src="/assets/brand/destiny-code-banner.webp" width="1672" height="941" alt="Destiny Code — Cosmic Five: Decode the Energy Within" loading="lazy">
</section>

<section class="section wrap">
  <div class="section-head">
    ${sectionMark('elements')}
    <h2>ธาตุทั้งห้า</h2>
    <p>ในศาสตร์ปาจื้อ ธาตุทั้ง 5 เชื่อมโยงและไหลเวียนถึงกัน ต่างหล่อเลี้ยง ส่งเสริม และควบคุมซึ่งกันและกัน เพื่อก่อเกิดความสมดุลแห่งพลัง</p>
  </div>
  ${elementRing()}
  <div class="element-wheel">${ELEMENT_ORDER.map(elementCard).join('')}</div>
</section>

<section class="section wrap">
  <div class="section-head">
    ${sectionMark('stems')}
    <h2>10 เสา (天干) <span class="nowrap">ในศาสตร์ปาจื้อ</span></h2>
    <p>ธาตุทั้ง 5 แบ่งขั้วเป็นหยางและหยิน เกิดเป็น 10 รูปแบบพลังงาน ในปาจื้อ แม้จะเป็นธาตุเดียวกัน แต่พอต่างขั้วกัน ทั้งนิสัย วิธีแก้ปัญหา และจังหวะการเดินเกมก็เปลี่ยนไปคนละแบบเลยทีเดียว</p>
  </div>
  ${stemBoard()}
</section>

<section class="section wrap">
  <div class="section-head">
    ${sectionMark('mbti')}
    <h2>MBTI ทั้ง 16 แบบ</h2>
    <p>MBTI แต่ละแบบถนัดธาตุไม่เหมือนกัน กดดูว่าของคุณถนัดธาตุไหน</p>
  </div>
  <div class="grid grid-4 grid-types grid-compact">${TYPES.map(typeCard).join('')}</div>
</section>`;

  const scripts = `<script>window.__PAIRS__ = ${JSON.stringify(pairData)};
window.__BAZI__ = ${baziClient()};
window.__THOUGHT__ = ${thoughtOf};
window.__WATCH_DAY__ = ${watchDay};
window.__DAILY__ = ${JSON.stringify(buildDaily())};</script>`;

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
      <span class="stem-head">${badgeImg('stems', s.key, 30)}<b style="color:${el.cssVar}" lang="zh">${s.hanzi}</b>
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
    <h1>160 ตัวตน <span class="nowrap">จาก MBTI</span> <span class="nowrap">และธาตุประจำตัว</span></h1>
    <p>MBTI ของคุณเข้ากับธาตุไหนที่สุด? หาแถวของคุณ แล้วดูคะแนนกับเสาธาตุทั้ง 10<br><span style="white-space:nowrap">ยิ่งสูงยิ่งเข้ากัน</span> กดที่ตัวเลขเพื่ออ่านเรื่องราวของตัวตนนั้น</p>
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
    <span class="label" style="margin-left:auto">แสดง <b id="matrixCount">160</b> ตัวตน</span>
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

  ${scoreLegend()}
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
    <p>แต่ละแบบถนัดธาตุไม่เหมือนกัน กดที่แบบของคุณเพื่อดูว่าเข้ากับเสาไหนบ้าง</p>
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
      ${stemRk(s)}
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
        <span class="chip" style="color:var(--brand-ink)">ธาตุตัวแทน: ${esc(t.dayMasterStem.inline)} ${t.dayMasterStem.hanzi}</span>
      </div>
    </div>
  </div>

  <div class="grid grid-2" style="margin-bottom:34px">
    <div class="card">
      <h3>ตัวตนของ ${t.code}</h3>
      <p style="color:var(--ink-2)">${esc(t.desc)}</p>
      <h4 style="margin-top:18px">ที่ที่คุณเป็นตัวเองได้ดี</h4>
      <p style="color:var(--ink-2);margin:0">${esc(t.life)}</p>
      <h4 style="margin-top:18px">จุดแข็ง</h4>
      <ul style="color:var(--ink-2);padding-left:20px;margin:0">
        ${t.strengths.map((s) => `<li>${esc(s)}</li>`).join('')}
      </ul>
      <h4 style="margin-top:18px">เรื่องที่ควรดูแล</h4>
      <ul style="color:var(--ink-2);padding-left:20px;margin:0">
        ${t.watch.map((s) => `<li>${esc(s)}</li>`).join('')}
      </ul>
    </div>
    <div class="card">
      <h3>${t.code} ถนัดธาตุไหน</h3>
      <p style="color:var(--ink-2)">ยิ่งเลขสูง ยิ่งใช้พลังของธาตุนั้นได้เป็นธรรมชาติ</p>
      <div class="stat-grid" style="margin-top:16px">
        ${ELEMENT_ORDER.map((k) => `<div class="stat">
          <div class="k k-el" style="color:${ELEMENTS[k].cssVar}">${badgeImg('elements', k, 34)}<span>${ELEMENTS[k].thai} <span lang="zh">${ELEMENTS[k].hanzi}</span></span></div>
          <div class="v">${t.affinity[k]}/100</div>
          ${scoreBar(t.affinity[k])}
        </div>`).join('')}
      </div>
    </div>
  </div>

  <div class="section-head">
    <h2>${t.code} กับธาตุประจำตัวทั้ง 10</h2>
    <p>กดที่ธาตุประจำตัวของคุณเพื่ออ่านว่าสองด้านนี้อยู่ด้วยกันอย่างไร</p>
  </div>
  <div class="rank-list">${rows}</div>
  <p class="score-how">ธาตุตัวแทนของ ${t.code} เป็นการเทียบของเว็บนี้ ส่วนธาตุประจำตัวของคุณดูจากวันเกิด <a href="/#finder">หาธาตุประจำตัวของคุณ ${icon('arrowRight')}</a></p>
</section>`;

  return { body };
}

// ---------------- หน้าเสา ----------------
export function stemsIndexPage() {
  const body = `
<section class="section wrap">
  <div class="section-head">
    ${sectionMark('stems')}
    <h1>10 เสา (天干) <span class="nowrap">ในศาสตร์ปาจื้อ</span></h1>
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
    <h3 class="stem-col-title">ธาตุ${ELEMENTS[e].thai}</h3>
    ${['yang', 'yin'].map((p) => stemTile(STEMS.find((s) => s.element === e && s.polarity === p))).join('')}
  </div>`).join('')}
</div>`;
}

// การ์ดเสาแบบเต็มในหน้า 10 เสา: อักษรจีน ชื่อ ขั้ว ภาพเปรียบ และคีย์เวิร์ด
function stemTile(s) {
  const el = ELEMENTS[s.element];
  const yang = s.polarity === 'yang';
  return `<a class="stem-tile" href="/stems/${s.key}/">
    ${stemMark(s)}
    <span class="st-pol">${esc(s.thai)}</span>
    <span class="st-name">${esc(s.read)} (${s.pin}) · ${yang ? 'Yang' : 'Yin'} ${ELEMENT_EN[s.element]}</span>
    <span class="st-title">${esc(s.title)}</span>
    <span class="st-like">เปรียบเหมือน: ${esc(s.like)}</span>
    <span class="st-tags">${s.keywords.slice(0, 3).map((k) => `<span>${esc(k)}</span>`).join('')}</span>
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
  <nav class="breadcrumb"><a href="/">หน้าแรก</a><span class="sep">/</span><a href="/stems/">ธาตุและเสา</a><span class="sep">/</span><span>${esc(s.thai)}</span></nav>
</div>

<section class="section wrap">
  <div class="pair-hero" style="border-color:color-mix(in srgb, ${el.cssVar} 27%, transparent)">
    <div class="pair-vs">
      <div class="glyph-pair glyph-pair--hero" style="--accent:${el.cssVar}">${inlineBadge(stemBadge(s.key))}<span class="gp-hanzi hanzi" lang="zh">${s.hanzi}</span></div>
      <div class="x">${esc(s.read)} (${s.pin})</div>
    </div>
    <div>
      <h1 style="margin-bottom:6px">${esc(s.thai)} <span style="color:${el.cssVar}">${s.hanzi}</span></h1>
      <p style="color:var(--ink-2);margin-bottom:10px">${esc(s.symbol)}</p>
      <div class="tag-list">
        <span class="chip" style="color:${el.cssVar}">ธาตุ${el.thai} ${el.hanzi}</span>
        <span class="chip">${s.polarity === 'yang' ? 'หยาง' : 'หยิน'}</span>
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
      <h4 style="margin-top:18px">เรื่องที่ควรดูแล</h4>
      <p style="color:var(--ink-2);margin:0">${esc(s.shadow)}</p>
    </div>
    <div class="card">
      <h3>ในชีวิตจริงเป็นแบบไหน</h3>
      <p style="color:var(--ink-2)">${esc(s.life)}</p>
      <div class="stat-grid" style="margin-top:16px">
        <div class="stat">
          <div class="k">ธาตุ</div>
          <div class="v">${elementName(s.element)}</div>
        </div>
        <div class="stat">
          <div class="k">หยาง / หยิน</div>
          <div class="v">${s.polarity === 'yang' ? 'หยาง' : 'หยิน'}</div>
        </div>
        <div class="stat">
          <div class="k">หล่อเลี้ยง</div>
          <div class="v">${elementName(GENERATES[s.element])}</div>
        </div>
        <div class="stat">
          <div class="k">ควบคุม</div>
          <div class="v">${elementName(OVERCOMES[s.element])}</div>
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
    <span>ตัวตนนี้</span>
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
        <div class="glyph-pair glyph-pair--duel" style="--accent:${el.cssVar}">${badgeImg('stems', s.key, 64)}<span class="gp-hanzi hanzi" lang="zh">${s.hanzi}</span></div>
        <div class="x">${esc(s.thai)}</div>
      </div>
      <div class="pair-score">
        ${scoreRing(p.score)}
        <div class="score-text">
          <div class="band" style="color:var(--${p.band.key})">${esc(p.band.label)}</div>
          ${scoreNote()}
        </div>
      </div>
    </div>
    <div class="duel-title">
      <h1>${t.code} × <span class="nowrap">${esc(s.thai)}</span> <span class="duel-hanzi" style="color:${el.cssVar}">${s.hanzi}</span></h1>
      <p class="coach-open">${esc(p.coach.open)}</p>
    </div>
  </div>

  <div class="coach">
    <div class="grid grid-2">
      <div class="card coach-side" style="--side:${groupAccent(t.group)}">
        <h2>ด้าน ${t.code}</h2>
        <p>${esc(TYPE_SIDE[t.code])}</p>
      </div>
      <div class="card coach-side" style="--side:${el.cssVar}">
        <h2>ด้าน${esc(s.inline)} <span class="coach-hanzi" lang="zh">${s.hanzi}</span></h2>
        <p>${esc(STEM_SIDE[s.key])}</p>
      </div>
    </div>

    <div class="card coach-together">
      <h2>เมื่อสองด้านนี้อยู่ด้วยกัน</h2>
      <p>${esc(p.coach.together)}</p>
    </div>

    <div class="grid grid-2">
      <div class="card coach-do">
        <h2>ลองทำสัปดาห์นี้</h2>
        <p>${esc(p.coach.tryThis)}</p>
      </div>
      <div class="card coach-ask">
        <h2>ถามตัวเอง</h2>
        <p>${esc(p.coach.ask)}</p>
      </div>
    </div>

    <details class="tg-faq coach-more">
      <summary>อยากรู้ลึกกว่านี้: ธาตุและสิบเทพของตัวตนนี้${icon('chevronDown')}</summary>
      <div class="coach-more-body">
        <p>${esc(p.relation.note)} ${esc(p.theme)}</p>
        <div class="god-card">
          <div class="god-label">บทบาทสิบเทพ (十神) เทียบกับธาตุตัวแทนของ ${t.code}</div>
          <div class="god-name">${p.god.hanzi} <span>${esc(p.god.thai)}</span></div>
          <div class="god-role">${esc(p.god.role)}</div>
          <div class="god-rel">${esc(p.god.relation)} · ${p.god.samePolarity ? 'หยาง–หยินตรงกัน' : 'หยาง–หยินคนละขั้ว'}</div>
        </div>
        <p class="coach-links"><a href="/tengods/">สิบเทพคืออะไร ${icon('arrowRight')}</a> <a href="/matrix/#score">คะแนนนี้คิดอย่างไร ${icon('arrowRight')}</a></p>
      </div>
    </details>
    <p class="coach-foot">คำอ่านนี้เป็นการตีความเพื่อชวนคิด ไม่ใช่คำทำนาย ข้อไหนไม่ตรงกับคุณ ข้ามไปได้เลย</p>
  </div>

  <div class="section-head">
    <h2>${t.code} กับธาตุประจำตัวอื่น</h2>
  </div>
  <div class="rank-list">
    ${others.map((o) => {
      const os = STEMS.find((x) => x.key === o.stem);
      const oe = ELEMENTS[o.element];
      return `<a class="rank-item" href="/pair/${o.type.toLowerCase()}-${o.stem}/">
        ${stemRk(os)}
        <span class="nm">${esc(os.thai)}<small>${os.symbol}</small></span>
        ${scoreBar(o.score)}
        <span class="sc">${o.score}</span>
      </a>`;
    }).join('')}
  </div>

  <div style="margin-top:34px;display:flex;gap:12px;flex-wrap:wrap">
    <a class="btn" href="/mbti/${t.code.toLowerCase()}/">${icon('arrowLeft')} ดู ${t.code} ทั้งหมด</a>
    <a class="btn" href="/stems/${s.key}/">ดูเสา${esc(s.inline)} กับทั้ง 16 MBTI ${icon('arrowRight')}</a>
    <a class="btn btn-primary" href="/#finder">หาธาตุประจำตัวของคุณ ${icon('arrowRight')}</a>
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
      <p style="color:var(--ink-2)">ไม้เป็นเชื้อให้ไฟ · ไฟเผาแล้วกลายเป็นดิน · ในดินมีแร่โลหะ · โลหะเย็นจนหยดน้ำเกาะ · น้ำเลี้ยงต้นไม้</p>
      <div class="tag-list" style="margin-top:12px">
        ${ELEMENT_ORDER.map((k) => `<span class="chip"><span class="dot" style="background:${ELEMENTS[k].cssVar}"></span>${elementName(k, false)} ${icon('arrowRight')} ${elementName(GENERATES[k], false)}</span>`).join('')}
      </div>
    </div>
    <div class="card">
      <h3>วงจรควบคุม (相克)</h3>
      <p style="color:var(--ink-2)">รากไม้ยึดดิน · ดินกั้นน้ำ · น้ำดับไฟ · ไฟหลอมโลหะ · โลหะตัดแต่งไม้</p>
      <div class="tag-list" style="margin-top:12px">
        ${ELEMENT_ORDER.map((k) => `<span class="chip"><span class="dot" style="background:${ELEMENTS[k].cssVar}"></span>${elementName(k, false)} ${icon('arrowRight')} ${elementName(OVERCOMES[k], false)}</span>`).join('')}
      </div>
    </div>
  </div>

  <div class="note" style="margin-top:26px">
    คำว่า "ควบคุม" ไม่ได้แปลว่าลบทิ้ง เหมือนคนสวนตัดแต่งกิ่งเพื่อให้ต้นไม้โตได้ดี ทุกธาตุต้องมีทั้งธาตุที่ช่วยเติมและธาตุที่คอยคุม จึงจะสมดุล
  </div>
</section>`;
  return { body };
}

// ---------------- หน้าธาตุและเสา (รวม 5 ธาตุ กับ 10 เสา) ----------------
export function elementsStemsPage() {
  const part = (body, id) => body.replace('<section class="section wrap">', `<section class="section wrap" id="${id}">`).replace('<h1>', '<h2>').replace('</h1>', '</h2>');
  const body = `
<section class="wrap page-intro">
  <div class="section-head">
    <h1>ธาตุทั้งห้า และ 10 เสา</h1>
    <p>ธาตุทั้ง 5 คือพื้นฐานของศาสตร์ปาจื้อ เมื่อแบ่งแต่ละธาตุเป็นหยางกับหยิน จึงได้ 10 เสา อ่านเรื่องธาตุก่อน แล้วค่อยดูว่าเสาแต่ละตัวต่างกันอย่างไร</p>
    <p class="page-jump"><a class="btn" href="#elements">5 ธาตุ</a><a class="btn" href="#stems">10 เสา</a></p>
  </div>
</section>
${part(elementsPage().body, 'elements')}
${part(stemsIndexPage().body, 'stems')}`;
  return { body };
}

// ---------------- หน้ากลางความรู้ ----------------
export function knowledgePage() {
  const card = (k) => `<a class="card kn-card" href="${k.href}">
      <span class="kn-top"><span class="kn-mark" lang="zh" aria-hidden="true">${k.mark}</span><span class="chip kn-kind">${esc(k.kind)}</span></span>
      <h3>${esc(k.title)}</h3>
      <p>${esc(k.desc)}</p>
      <span class="kn-go">อ่านต่อ ${icon('arrowRight')}</span>
    </a>`;
  const body = `
<section class="section wrap">
  <div class="section-head">
    <h1>ความรู้</h1>
    <p>รวมเรื่องพื้นฐานของศาสตร์ปาจื้อที่ใช้ในเว็บนี้ อ่านเรียงจากบนลงล่างได้ หรือเลือกเรื่องที่สงสัยก่อนก็ได้</p>
  </div>
  <div class="kn-grid">${KNOWLEDGE.map(card).join('')}</div>
  ${POSTS.length ? `<div class="section-head kn-posts-head"><h2>บทความ</h2></div>
  <div class="kn-grid">${POSTS.map(card).join('')}</div>` : ''}
</section>`;
  return { body };
}

// ---------------- หน้าสิบเทพ ----------------
export function tengodsPage() {
  const dm = STEMS.find((s) => s.key === 'jia');
  const rows = STEMS.map((s) => {
    const g = tenGod(dm, s, GENERATES, OVERCOMES);
    const el = ELEMENTS[s.element];
    return `<div class="rank-item rank-item--god">
      ${stemRk(s)}
      <span class="nm">${esc(s.thai)}<small>${esc(g.role)}</small></span>
      <span style="text-align:right">
        <b style="color:var(--brand-ink)">${g.hanzi}</b>
        <small style="display:block;color:var(--ink-3);font-size:0.78rem">${esc(g.thai)}</small>
      </span>
    </div>`;
  }).join('');

  const stemList = (pol) => STEMS.filter((s) => s.polarity === pol).map((s) => `${s.hanzi}\u00a0${ELEMENTS[s.element].thai}`).join(' · ');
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
          <div class="tg-watch"><dt>ควรดูแล</dt><dd>${d.watch}</dd></div>
        </dl>
      </article>`;
      }).join('')}
    </div>
  </section>`).join('');

  const faq = TEN_GOD_FAQ.map((x) => `<details class="tg-faq"><summary>${x.q}${icon('chevronDown')}</summary><p>${x.a}</p></details>`).join('');

  const body = `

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
      เสาหยาง: ${stemList('yang')}<br>
      เสาหยิน: ${stemList('yin')}
    </p>
  </div>

  ${groups}

  <div class="note tg-balance">
    <b>ไม่มีเทพตัวไหนดีหรือร้ายในตัวเอง</b><br>
    "ผู้พิชิต" แปลตรงตัวว่าเจ็ดสังหาร และ "ผู้ท้าทายกฎ" แปลตรงตัวว่าทำร้ายขุนนาง ชื่อฟังดูแรง แต่เป็นที่มาของความเด็ดขาดและความคิดใหม่ ๆ ส่วนเทพที่ชื่อฟังดูดี ถ้ามีมากเกินไปก็ถ่วงได้เหมือนกัน เวลาอ่านดวงจึงต้องดูทั้งดวงพร้อมกัน ไม่ตัดสินจากตัวเดียว
  </div>

  <div class="section-head">
    <h2>ตัวอย่าง: ถ้าธาตุประจำตัวคือ <span class="nowrap">ไม้หยาง (甲)</span></h2>
    <p>เสาทั้งสิบจะมีบทบาทกับคุณตามนี้ ถ้าธาตุประจำตัวเป็นอย่างอื่น บทบาทจะเปลี่ยนไป</p>
  </div>
  <div class="rank-list">${rows}</div>

  <div class="note" style="margin-top:26px">
    เว็บนี้ใช้กติกาสิบเทพเป็นส่วนหนึ่งของคะแนนทั้ง 160 ตัวตน โดยเทียบกับธาตุตัวแทนของ MBTI แต่ละแบบ อ่านวิธีคิดได้ที่หน้า <a href="/about/" style="color:var(--brand-ink)">ที่มา</a>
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
    <p>เว็บนี้เป็นส่วนความรู้ BaZi × MBTI ของ ${brandLink()} — ชวนมองตัวเองจากสองมุม คือบุคลิกภาพและธาตุ ไม่ใช่คำทำนาย</p>
  </div>

  <div class="card" style="margin-bottom:18px">
    <h3>MBTI 16 แบบ</h3>
    <p style="color:var(--ink-2)">
      มาจากทฤษฎีบุคลิกภาพที่ใช้แบ่งคนออกเป็นสี่กลุ่ม (NT, NF, SJ, SP) ตามการรับรู้ข้อมูล และวิธีตัดสินใจ
      เว็บนี้ดูว่าคนแบบนี้มักใช้พลังไปกับเรื่องอะไร แล้วเทียบกับธาตุที่ใกล้เคียงกัน
    </p>
    <p style="color:var(--ink-2)">
      ภาพตัวละครและชื่อเรียกภาษาไทยของ MBTI ทั้ง 16 แบบ เป็นของ <a href="https://www.16personalities.com/th/" target="_blank" rel="noopener noreferrer" style="color:var(--brand-ink)">16Personalities</a> นำมาใช้โดยได้รับอนุญาต
      ส่วนไอคอนเคลื่อนไหวมาจาก <a href="https://useanimations.com" target="_blank" rel="noopener noreferrer" style="color:var(--brand-ink)">useAnimations</a>
    </p>
  </div>

  <div class="card" style="margin-bottom:18px">
    <h3>10 เสา (天干) ในศาสตร์ปาจื้อ</h3>
    <p style="color:var(--ink-2)">
      ดวงปาจื้อมีสี่เสา คือ ปี เดือน วัน และเวลาเกิด เสาของวันเกิดเรียกว่า "เสาวัน" (日主) ใช้แทนตัวคุณเอง
      เว็บนี้เรียกสั้น ๆ ว่า "ธาตุประจำตัว" มีทั้งหมด 10 แบบ เพราะธาตุทั้งห้าแบ่งเป็นหยางกับหยิน
      คำนวณจากวันเกิดด้วยวิธีมาตรฐาน หรือจะเลือกเองก็ได้ถ้ารู้อยู่แล้ว
    </p>
  </div>

  <div class="card" style="margin-bottom:18px">
    <h3>กติกาสิบเทพ</h3>
    <p style="color:var(--ink-2)">
      กติกา "ดูธาตุก่อน แล้วดูหยาง–หยิน" เป็นกติกามาตรฐานของศาสตร์ปาจื้อ เราเทียบครบทั้ง 100 คู่ (ธาตุประจำตัว 10 × เสา 10) กับแหล่งอ้างอิงแล้ว ตรงกันทุกคู่
    </p>
    <details class="tg-faq" style="margin-bottom:14px"><summary>ดูแหล่งอ้างอิง 5 แห่ง${icon('chevronDown')}</summary>
    <ul class="source-list" style="margin:0;padding:0 20px 18px">
      <li>${icon('externalLink')}<a href="https://www.daokeyi.com/ming/bazi/shishen/" target="_blank" rel="noopener">道可易 — ตารางสิบเทพ (十神对照表)</a> — ตารางห้าแถว × สองคอลัมน์ ตรงกันทุกช่อง</li>
      <li>${icon('externalLink')}<a href="https://guanyitang.com/wiki/shishen" target="_blank" rel="noopener">观易堂百科 — 十神详解</a> — ตารางสิบเสาวันครบ พร้อมอธิบายกติกาทีละขั้ว</li>
      <li>${icon('externalLink')}<a href="https://minglimr.com/learn/bazi/shi-shen" target="_blank" rel="noopener">命理先生 — 十神對照表</a> — ระบุกติกา "เหมือนขั้วเป็น偏 ต่างขั้วเป็น正" ชัดเจน</li>
      <li>${icon('externalLink')}<a href="https://bazipilot.com/wiki/ten-gods" target="_blank" rel="noopener">BaziPilot — Ten Gods</a> — อธิบายการหาโดยดูธาตุแล้วดูหยาง–หยินสองขั้น</li>
      <li>${icon('externalLink')}<a href="https://www.baziinsight.com/learn/ten-gods-in-bazi" target="_blank" rel="noopener">BaziInsight — Ten Gods in BaZi</a> — ยืนยันว่าชื่อสิบเทพขึ้นกับเสาวันของแต่ละคน</li>
    </ul></details>
    <p style="color:var(--ink-3);font-size:0.88rem;margin-bottom:0">
      ชื่อสิบเทพไม่ได้แปลว่าดีหรือแย่ในตัวเอง การอ่านดวงจริงต้องดูส่วนอื่นร่วมด้วย เว็บนี้จึงใช้เป็นมุมมองหนึ่ง ไม่ใช่คำตัดสิน
    </p>
  </div>

  <div class="card" style="margin-bottom:18px">
    <h3>คะแนนของทั้ง 160 ตัวตนมาจากอะไร</h3>
    <p style="color:var(--ink-2)">
      ส่วนที่มาจากศาสตร์ปาจื้อคือกติกา <a href="/tengods/" style="color:var(--brand-ink)">สิบเทพ (十神)</a>
      ส่วนที่เป็นการตีความของเราเองคือ MBTI แบบไหนถนัดธาตุไหน ธาตุตัวแทนของ MBTI แต่ละแบบ และน้ำหนักของคะแนน
      เพราะยังไม่มีตารางมาตรฐานที่เชื่อมสองศาสตร์นี้
    </p>
    <p style="color:var(--ink-2);margin-bottom:0">
      คะแนนจึงเหมาะใช้ชวนคิดเรื่องตัวเอง มากกว่าใช้ตัดสินว่าใครดีกว่าใคร <a href="/matrix/#score" style="color:var(--brand-ink)">ดูระดับคะแนน ${icon('arrowRight')}</a>
    </p>
  </div>

  <div class="note">
    เว็บนี้ทำขึ้นเพื่อชวนสำรวจตัวเองในมุมของศาสตร์ปาจื้อ ไม่ใช่คำทำนาย และไม่ควรใช้ตัดสินใจเรื่องสำคัญ
    ถ้าอยากอ่านดวงแบบละเอียด แนะนำให้ปรึกษาผู้เชี่ยวชาญที่ดูครบทั้งสี่เสา
  </div>
</section>`;
  return { body };
}

