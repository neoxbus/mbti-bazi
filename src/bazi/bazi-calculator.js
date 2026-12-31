// หน้าจอของหน้าดูดวงปาจื้อ — อ่านฟอร์ม เรียกตัวคำนวณ แล้ววาดผล
import {
  chartOf, STEMS, BRANCHES, STEM_KEYS, ELEMENTS, hiddenStems, stemElement, branchElement, isYang, godOf, yearPillarOf, interactionsOf,
} from './engine.js';
import { PLACES } from './places.js';
import { initBirthForm, viewSwitch, toBirth, hm, signed } from './form.js';
import {
  ELEMENT_TH, PILLAR_TH, BRANCH_TH, NAYIN, STRENGTH, USEFUL_TIP, PATTERN_SELF, STARS, STAR_GROUP, INTERACTIONS, INTERACTION_ORDER,
} from './text.js';
import { zodiacArt } from '../fullchart/zodiac-art.js';
import { stemArt, elementBadge } from '../badges/badge-art.js';
import { exportJpg } from './jpg-kit.js';
import { initSave, saveButton } from '../member/save.js';
import { renderReading } from './reading-jpg.js';

const D = window.__BZ__;
const $ = (id) => document.getElementById(id);
const icon = window.uaIcon || (() => '');
const KEYS = ['year', 'month', 'day', 'hour']; // ลำดับที่ส่งให้ตัวคำนวณ
// ลำดับที่แสดงจากซ้ายไปขวา ตรงกับผังเต็ม: ยามซ้ายสุด ปีขวาสุด
const SHOWN = ['annual', 'luck', 'hour', 'day', 'month', 'year'];
const PILLARS = SHOWN.slice(2);
const HOUR = 3600000;

const stemEl = (s) => ELEMENTS[stemElement(s)];
const branchEl = (b) => ELEMENTS[branchElement(b)];
const color = (el) => `style="--el:${D.elements[el].color}"`;
const zh = (t) => `<span class="bz-zh" lang="zh">${t}</span>`;
const yinYang = (i) => (isYang(i) ? 'หยาง' : 'หยิน');
const godName = (g) => D.gods[g].thai;
const be = (y) => y + 543;

// badge ชุดเดียวกับผังเต็ม ให้ id ภายในภาพไม่ซ้ำกัน เพราะบางแท็บซ่อนอยู่
let badgeNo = 0;
const unique = (svg) => { badgeNo += 1; return svg.replace(/(id="|url\(#)/g, `$1b${badgeNo}-`); };
const stemPic = (s, size) => unique(stemArt(s, size));
const elementPic = (el) => unique(elementBadge(el)).replace('<svg ', '<svg class="el-badge" focusable="false" aria-hidden="true" ');
const animalPic = (b) => unique(zodiacArt(b));
const charPic = (ch) => (STEMS.includes(ch) ? stemPic(STEMS.indexOf(ch)) : animalPic(BRANCHES.indexOf(ch)));

const compute = (f) => chartOf(toBirth(f));

/* ---------- ผลลัพธ์ ---------- */

let state = null; // { chart, form, live, luck, annual, tab }

function pillarCard(key, p, dm, extra = '') {
  if (!p) {
    return `<div class="bz-pillar is-empty"><div class="bz-p-head">${PILLAR_TH[key]}</div><p>ไม่ทราบเวลาเกิด จึงไม่อ่านเสานี้</p></div>`;
  }
  const isDay = key === 'day';
  const ny = NAYIN[Math.floor(p.index / 2)];
  const hidden = hiddenStems(p.branch)
    .map((s) => `<span class="bz-hid" ${color(stemEl(s))}><b lang="zh">${STEMS[s]}</b><small>${godName(godOf(dm, s))}</small></span>`).join('');
  return `<div class="bz-pillar${isDay ? ' is-day' : ''}">
    <div class="bz-p-head">${PILLAR_TH[key]}${extra}</div>
    <div class="bz-p-stem" ${color(stemEl(p.stem))}>
      <span class="bz-god">${isDay ? 'ตัวคุณ' : godName(godOf(dm, p.stem))}</span>
      ${stemPic(p.stem, 'large')}
      <b class="bz-char" lang="zh">${STEMS[p.stem]}</b>
      <span class="bz-sub">${ELEMENT_TH[stemEl(p.stem)]} · ${yinYang(p.stem)}</span>
    </div>
    <div class="bz-p-branch" ${color(branchEl(p.branch))}>
      ${animalPic(p.branch)}
      <b class="bz-char" lang="zh">${BRANCHES[p.branch]}</b>
      <span class="bz-sub">${BRANCH_TH[p.branch][1]} · ${ELEMENT_TH[branchEl(p.branch)]}</span>
      <span class="bz-nayin">${zh(ny[0])} ${ny[1]}</span>
    </div>
    <div class="bz-p-hidden"><span class="bz-hid-t">ธาตุที่ซ่อนอยู่</span>${hidden}</div>
  </div>`;
}

function bar(label, value, max, el, note) {
  return `<div class="bz-bar" ${el ? color(el) : ''}><span class="bz-bar-l">${label}</span><span class="bz-bar-t"><i style="width:${max ? (value / max) * 100 : 0}%"></i></span><span class="bz-bar-n">${note}</span></div>`;
}

function summary(c) {
  const dm = c.dayMaster;
  const me = D.stems[dm];
  const total = Object.values(c.elements).reduce((a, b) => a + b, 0);
  const sorted = Object.entries(c.elements).sort((a, b) => b[1] - a[1]);
  const names = (n) => sorted.filter((x) => x[1] === n).map((x) => `ธาตุ${ELEMENT_TH[x[0]]}`).join(' และ ');
  const most = sorted[0][1];
  const least = sorted[4][1];
  const gods = Object.entries(c.gods).sort((a, b) => b[1] - a[1]);
  const leads = gods.filter((x) => x[1] === gods[0][1]).map((x) => D.gods[x[0]]);
  const level = STRENGTH[c.strength.level];
  return `<p>ธาตุประจำตัวของคุณคือ <b>${me.name}</b> ${zh(STEMS[dm])} ${me.side} คุณเกิดใน${BRANCH_TH[c.pillars.month.branch][4]} ซึ่งเป็นฤดูที่กำหนดบรรยากาศของทั้งดวง</p>
    <p>เมื่อชั่งกับฤดูเกิดแล้ว ธาตุประจำตัวของคุณอยู่ในระดับ <b>${level[0]}</b> ${level[1]} คำว่าอ่อนหรือแข็งแรงไม่ได้แปลว่าดีหรือแย่ แค่บอกว่าดวงต้องการเติมหรือระบาย</p>
    <p>ธาตุที่พบมากที่สุดคือ <b>${names(most)}</b> (${most} จาก ${total} ตำแหน่ง) ${least === 0 ? `และไม่พบ <b>${names(0)}</b> เลย` : `ส่วนที่น้อยที่สุดคือ <b>${names(least)}</b>`} ความไม่เท่ากันตรงนี้มักเป็นจุดเริ่มต้นที่ดีในการอ่านดวง</p>
    ${leads.length === 1
    ? `<p>บทบาทที่พบบ่อยที่สุดคือ <b>${leads[0].thai}</b> ${zh(leads[0].hanzi)} ${gods[0][1]} ครั้ง ${leads[0].role}</p>`
    : `<p>ไม่มีบทบาทไหนเด่นเพียงตัวเดียว ที่พบเท่ากันตัวละ ${gods[0][1]} ครั้งคือ ${leads.map((g) => `<b>${g.thai}</b>`).join(', ')} คุณจึงสลับบทได้ตามสถานการณ์</p>`}
    <p class="bz-ask"><b>ถามตัวเอง</b> ช่วงนี้คุณกำลังเติมพลัง หรือกำลังใช้พลังอยู่มากกว่ากัน แล้วมันพอดีกับดวงแบบนี้ไหม</p>`;
}

function panelChart(c) {
  const maxE = Math.max(...Object.values(c.elements));
  const maxG = Math.max(...Object.values(c.gods));
  return `<div class="bz-two">
    <div class="card"><h3>ห้าธาตุในดวง</h3>${ELEMENTS.map((e) => bar(`${elementPic(e)}${zh(D.elements[e].hanzi)} ${ELEMENT_TH[e]}`, c.elements[e], maxE, e, c.elements[e])).join('')}
      <p class="bz-small">นับจากราศีบน ราศีล่าง และธาตุที่ซ่อนอยู่ทั้งหมด</p></div>
    <div class="card"><h3>สิบเทพในดวง</h3>${Object.keys(D.gods).map((g) => bar(`${godName(g)} ${zh(D.gods[g].hanzi)}`, c.gods[g] || 0, maxG, null, c.gods[g] || '–')).join('')}
      <p class="bz-small"><a href="/tengods/">สิบเทพแต่ละตัวหมายถึงอะไร ${icon('arrowRight')}</a></p></div>
  </div>
  <div class="card bz-says"><h3>ดวงนี้บอกอะไร</h3>${summary(c)}</div>`;
}

function phase(p, attrs, top, sub, now) {
  return `<button type="button" class="bz-phase${now ? ' is-now' : ''}" ${attrs}><span class="bz-ph-top">${top}<small>${now ? '<span class="bz-now">ตอนนี้ · </span>' : ''}${sub}</small></span>
    <span class="bz-ph-c" ${color(stemEl(p.stem))}>${stemPic(p.stem)}<b class="bz-char" lang="zh">${STEMS[p.stem]}</b><small>${ELEMENT_TH[stemEl(p.stem)]}</small></span>
    <span class="bz-ph-c" ${color(branchEl(p.branch))}>${animalPic(p.branch)}<b class="bz-char" lang="zh">${BRANCHES[p.branch]}</b><small>${BRANCH_TH[p.branch][1]}</small></span></button>`;
}

const CAL_LINK = `<p class="result-more bz-cal">อยากรู้ว่าวันนี้ควรทำหรือควรเลี่ยงอะไร <a href="https://chinese-calendar-pied.vercel.app/" target="_blank" rel="noopener">เปิดปฏิทินดวง ${icon('arrowRight')}<span class="visually-hidden"> (เปิดในแท็บใหม่)</span></a></p>`;

function startAge(c) {
  const y = Math.floor(c.startMonths / 12);
  const m = c.startMonths % 12;
  return [y ? `${y} ปี` : '', m ? `${m} เดือน` : ''].filter(Boolean).join(' ') || 'แรกเกิด';
}

// วัยจรที่เลือกและปีจรที่เลือก: ปีให้เลือก คำอ่าน และปฏิกิริยากับดวงเดิม
function luckView(c, sel) {
  const years = Array.from({ length: 10 }, (_, i) => sel.from + i);
  const annual = state.annual ? yearPillarOf(state.annual) : null;
  const natal = KEYS.filter((k) => c.pillars[k]).map((k) => ({ at: k, ...c.pillars[k] }));
  const over = [{ at: 'luck', ...sel }];
  if (annual) over.push({ at: 'annual', ...annual });
  const list = interactionsOf([...natal, ...over], (ats) => ats.some((a) => a === 'luck' || a === 'annual'));
  const god = godOf(c.dayMaster, sel.stem);
  const yearGod = annual && godOf(c.dayMaster, annual.stem);
  const says = `<p>วัยจร ${zh(STEMS[sel.stem] + BRANCHES[sel.branch])} นำบทบาท <b>${godName(god)}</b> เข้ามา ${D.gods[god].role}</p>
      ${annual ? `<p>พ.ศ. ${be(state.annual)} เป็นปี${BRANCH_TH[annual.branch][1]} นำบทบาท <b>${godName(yearGod)}</b> เข้ามาเสริม ${D.gods[yearGod].role}</p>` : ''}`;
  return { years, over, list, says };
}

function panelLuck(c) {
  if (state.live) return '<div class="note">วัยจรนับจากวันเกิดและเพศกำเนิด กรอกข้อมูลของคุณด้านบนแล้วกด "ถอดรหัสของฉัน" เพื่อดูส่วนนี้</div>';
  const now = new Date().getFullYear();
  const sel = state.luck === null ? null : c.luck[state.luck];
  let out = `<p class="bz-lead">วัยจรคือบรรยากาศของชีวิตที่เปลี่ยนทุก 10 ปี ของคุณเริ่มเมื่ออายุราว ${startAge(c)} เลือกช่วงวัยเพื่อวางทับดวงด้านบน แล้วเลือกปีที่อยากดู</p>
    <h3 class="bz-h">วัยจร 10 ปี ${zh('大运')}</h3>
    <div class="bz-phases is-8">${c.luck.map((p, i) => phase(p, `data-luck="${i}" aria-pressed="${state.luck === i}"`, `อายุ ${p.age}`, `${be(p.from)}–${be(p.to)}`, now >= p.from && now <= p.to)).join('')}</div>`;
  if (!sel) return out + CAL_LINK;

  const { years, says, list } = luckView(c, sel);
  out += `<h3 class="bz-h">ปีจรในช่วงอายุ ${sel.age}–${sel.age + 9} ${zh('流年')}</h3>
    <div class="bz-phases is-10">${years.map((yr) => phase(yearPillarOf(yr), `data-annual="${yr}" aria-pressed="${state.annual === yr}"`, be(yr), yr, yr === now)).join('')}</div>
    <div class="card bz-says"><h3>ช่วงนี้ชวนคุณเรื่องอะไร</h3>
      ${says}
    </div>
    <h3 class="bz-h">สิ่งที่ช่วงนี้ทำกับดวงเดิม</h3>${interactionList(list)}`;
  return out + CAL_LINK;
}

function panelStars(c) {
  const keys = PILLARS.filter((k) => c.stars[k]);
  const tags = (list) => (list.length
    ? list.map((s) => `<button type="button" class="bz-star is-${STARS[s][2]}" data-star="${s}" aria-pressed="false">${STARS[s][1]}</button>`).join('')
    : '<span class="bz-small">ไม่มีดาวเด่นในเสานี้</span>');
  return `<div class="bz-legend">${Object.entries(STAR_GROUP).map(([k, t]) => `<span class="bz-dot is-${k}">${t}</span>`).join('')}<span class="bz-small">กดที่ชื่อดาวเพื่ออ่านความหมาย</span></div>
    <div class="card bz-stardetail" id="bzStar" aria-live="polite" hidden></div>
    <div class="bz-starsgrid">${keys.map((k) => `<div class="card"><h3>${PILLAR_TH[k]} ${zh(STEMS[c.pillars[k].stem] + BRANCHES[c.pillars[k].branch])}</h3><div class="bz-stars">${tags(c.stars[k])}</div></div>`).join('')}</div>
    <p class="bz-small">ดาวพิเศษ (${zh('神煞')}) เป็นส่วนเสริมของตำรา ใช้เติมสีสันให้การอ่าน ไม่ได้มีน้ำหนักเท่าสี่เสาและห้าธาตุ</p>`;
}

function interactionList(list) {
  if (!list.length) return '<div class="note">ไม่พบปฏิกิริยาเด่นในส่วนนี้ แปลว่าแต่ละเสาทำงานของตัวเองไปอย่างเงียบ ๆ</div>';
  const groups = new Map();
  for (const t of INTERACTION_ORDER) {
    for (const x of list.filter((i) => i.type === t)) {
      const head = INTERACTIONS[t][0];
      if (!groups.has(head)) groups.set(head, []);
      groups.get(head).push(x);
    }
  }
  const one = (x) => {
    const [, label, tone, say] = INTERACTIONS[x.type];
    const chars = [...x.parts].sort((a, b) => SHOWN.indexOf(a.at) - SHOWN.indexOf(b.at)).map((p) => `<span class="bz-act-c" ${color(p.element)}>${charPic(p.char)}<b lang="zh">${p.char}</b><small>${PILLAR_TH[p.at]}</small></span>`).join('');
    return `<div class="card bz-act"><div class="bz-act-row">${chars}<span class="bz-dot is-${tone}">${label}</span></div>
      <p>${say(zh(x.parts[0].char), zh(x.parts[1].char), x.element ? ELEMENT_TH[x.element] : '')}</p></div>`;
  };
  return [...groups].map(([head, items]) => `<h4 class="bz-h4">${head}</h4><div class="bz-acts">${items.map(one).join('')}</div>`).join('');
}

const panelActs = (c) => `<p class="bz-lead">เสาทั้งสี่ไม่ได้อยู่แยกกัน บางคู่ช่วยกัน บางคู่ขัดกัน ตรงที่ขัดมักเป็นจุดที่คุณโตได้มากที่สุด</p>${interactionList(c.interactions)}`;

const TABS = [['chart', 'ผังดวง', '命盘', panelChart], ['luck', 'วัยจร', '大运', panelLuck], ['stars', 'ดาวพิเศษ', '神煞', panelStars], ['acts', 'ปฏิกิริยา', '刑冲合', panelActs]];

function drawPillars() {
  const c = state.chart;
  const dm = c.dayMaster;
  const sel = state.luck === null ? null : c.luck[state.luck];
  let over = '';
  if (sel) {
    over = pillarCard('luck', sel, dm, ` <small>อายุ ${sel.age}–${sel.age + 9}</small>`);
    if (state.annual) over = pillarCard('annual', yearPillarOf(state.annual), dm, ` <small>${be(state.annual)}</small>`) + over;
    over = `<div class="bz-pillars is-overlay">${over}</div>`;
  }
  $('bzPillars').innerHTML = `<div class="bz-pillars">${PILLARS.map((k) => pillarCard(k, c.pillars[k], dm)).join('')}</div>${over}`;
}

function drawPanel(id) {
  $(`bzPanel-${id}`).innerHTML = TABS.find((x) => x[0] === id)[3](state.chart);
}

function selectTab(id, focus) {
  state.tab = id;
  for (const [k] of TABS) {
    const b = $(`bzTab-${k}`);
    b.setAttribute('aria-selected', String(k === id));
    b.tabIndex = k === id ? 0 : -1;
    $(`bzPanel-${k}`).hidden = k !== id;
    if (k === id && focus) b.focus();
  }
}

function patternOf(c) {
  return PATTERN_SELF[c.pattern]
    || [`${D.gods[c.pattern].hanzi}格`, `โครงสร้าง${godName(c.pattern)}`, `พลังหลักของเดือนเกิดคือบทบาทนี้ ${D.gods[c.pattern].role}`];
}

function factsOf() {
  const { chart: { time: t }, form: f, live } = state;
  return [
    `${f.day} ${D.months[f.month - 1]} พ.ศ. ${be(f.year)}${f.knowTime ? ` เวลา ${hm(t.local)} น.` : ' ไม่ทราบเวลาเกิด'}`,
    live ? '' : (f.gender === 'male' ? 'ชาย' : 'หญิง'),
    f.place.name,
    t.used ? `เวลาสุริยะ ${hm(t.solar)} น. (${signed(t.total)})` : '',
  ].filter(Boolean).join(' · ');
}

function nearText() {
  const { chart: c, form: f } = state;
  return c.nearTerm ? `${f.knowTime ? 'เวลาเกิดนี้ห่างจากรอยต่อเดือนปาจื้อไม่ถึงหนึ่งชั่วโมง' : 'วันเกิดนี้ใกล้รอยต่อเดือนปาจื้อ'} ถ้าเวลาเกิดคลาดไป เสาเดือนหรือเสาปีอาจเปลี่ยน ลองเทียบกับสูติบัตรอีกครั้ง` : '';
}

function draw() {
  const { chart: c, form: f, live } = state;
  const dm = c.dayMaster;
  const me = D.stems[dm];
  const s = c.strength;
  const t = c.time;
  const pat = patternOf(c);
  const near = nearText();
  const use = (el, label) => `<div class="bz-use-i" ${color(el)}>${elementPic(el)}<span>${label}</span><b>${zh(D.elements[el].hanzi)} ${ELEMENT_TH[el]}</b></div>`;

  $('bzResult').innerHTML = `
  <div class="bz-top">
    <div><h2>${live ? 'ดวงของเวลานี้' : 'ดวงปาจื้อของคุณ'}</h2><p>${factsOf()}</p>
      ${live ? '<p>นี่คือตัวอย่างผังจากวันและเวลาปัจจุบัน กรอกวันเกิดด้านบนเพื่อดูผังของคุณเอง</p>' : ''}</div>
    ${live ? '' : `<div class="bz-tools"><button type="button" class="btn" id="bzNew">${icon('rotateCcw')} กรอกข้อมูลใหม่</button></div>`}
  </div>
  ${live ? '' : `${viewSwitch('/bazi-calculator/')}
  <div class="fc-save"><button type="button" class="btn btn-primary" id="bzJpg">บันทึก JPG</button>${saveButton()}<p id="bzJpgNote" role="status">${JPG_NOTE}</p></div>`}
  ${near ? `<div class="note bz-near">${icon('alertCircle')} ${near}</div>` : ''}

  <div class="card bz-me" ${color(stemEl(dm))}>
    <div class="bz-me-char">${stemPic(dm, 'large')}</div>
    <div class="bz-me-body">
      <p class="bz-kick">ธาตุประจำตัว (${zh('日主')})</p>
      <h3>${me.name} ${zh(STEMS[dm])}</h3>
      <p>${me.side}</p>
      <div class="bz-meter"><div class="bz-meter-h"><span>ความแข็งแรงของธาตุประจำตัว</span><b>${STRENGTH[s.level][0]}</b></div>
        <div class="bz-meter-t" role="img" aria-label="ระดับ ${STRENGTH[s.level][0]}"><i style="left:${Math.min(98, Math.max(2, s.position)).toFixed(1)}%"></i></div>
        <div class="bz-meter-l" aria-hidden="true">${STRENGTH.map((x, i) => `<span${i === s.level ? ' class="on"' : ''}>${x[0]}</span>`).join('')}</div></div>
      <a class="bz-more" href="/stems/${STEM_KEYS[dm]}/">อ่านเรื่อง${me.inline}แบบเต็ม ${icon('arrowRight')}</a>
    </div>
    <div class="bz-use">
      ${use(s.useful, `ธาตุที่ช่วยปรับสมดุล (${zh('用神')})`)}
      ${use(s.helper, `ธาตุที่หนุนอีกแรง (${zh('喜神')})`)}
      ${use(s.watch, `ธาตุที่ไม่ควรมากเกิน (${zh('忌神')})`)}
      <p><b>ลองเติมธาตุ${ELEMENT_TH[s.useful]}:</b> ${USEFUL_TIP[s.useful]}</p>
      ${s.borderline || !f.knowTime ? `<p class="bz-small">${s.borderline ? 'ดวงนี้ใกล้จุดสมดุล' : 'ดวงนี้ยังไม่มีเสาเวลา'} ธาตุที่ช่วยจึงเป็นการประเมินเบื้องต้นเท่านั้น</p>` : ''}
    </div>
    <div class="bz-pat"><span>โครงสร้างหลัก (${zh('格局')})</span><b>${pat[1]} ${zh(pat[0])}</b><p>${pat[2]}</p></div>
  </div>

  <h3 class="bz-h">ผังสี่เสา</h3>
  <p class="bz-lead"><a class="bz-more" href="/full-bazi-chart/">ดูผังเต็ม ${icon('arrowRight')}</a></p>
  <div id="bzPillars"></div>

  <div class="bz-tabs" role="tablist" aria-label="ส่วนของผลดวง">${TABS.map(([k, th, cn]) => `<button type="button" role="tab" id="bzTab-${k}" aria-controls="bzPanel-${k}" data-tab="${k}">${th} ${zh(cn)}</button>`).join('')}</div>
  ${TABS.map(([k, th]) => `<div class="bz-panel" role="tabpanel" id="bzPanel-${k}" aria-labelledby="bzTab-${k}" data-title="${th}"></div>`).join('')}`;
  drawPillars();
  for (const [k] of TABS) drawPanel(k);
  selectTab(state.tab);
}

/* ---------- บันทึก JPG ---------- */

const JPG_NOTE = 'ในภาพมีวันเวลาเกิดของคุณและคำอ่านครบทุกแท็บ ถ้าเลือกวัยจรหรือปีจรไว้ จะอยู่ในภาพด้วย';

function saveReading() {
  const chosen = state;
  const c = chosen.chart;
  const sel = chosen.luck === null ? null : c.luck[chosen.luck];
  const phase = sel && luckView(c, sel);
  const view = {
    chart: c, order: SHOWN, facts: factsOf(), near: nearText(), noHour: !chosen.form.knowTime, pattern: patternOf(c), summary: summary(c), start: startAge(c), over: [], luck: sel,
    ...(phase && {
      over: phase.over.map((p) => ({ ...p, note: p.at === 'luck' ? `อายุ ${sel.age}–${sel.age + 9}` : String(be(chosen.annual)) })),
      years: phase.years.map((year) => ({ year, on: year === chosen.annual, ...yearPillarOf(year) })), says: phase.says, phaseActs: phase.list,
    }),
  };
  exportJpg({ button: $('bzJpg'), note: $('bzJpgNote'), text: JPG_NOTE, file: 'bazi-reading.jpg', render: () => renderReading(view), wanted: () => state === chosen }); // กรอกใหม่ระหว่างรอ = ไม่เอาภาพนี้แล้ว
}

function show(f, live) {
  state = { chart: compute(f), form: f, live, tab: 'chart', luck: null, annual: null };
  draw();
}

// ตัวอย่างก่อนกรอกฟอร์ม: ดวงของเวลานี้ที่กรุงเทพฯ
function showNow() {
  const z = new Date(Date.now() + 7 * HOUR);
  show({
    day: z.getUTCDate(), month: z.getUTCMonth() + 1, year: z.getUTCFullYear(), hour: z.getUTCHours(), minute: z.getUTCMinutes(),
    knowTime: true, gender: 'male', place: PLACES['ไทย'][0], solar: true, lateZi: 'next',
  }, true);
}

/* ---------- เหตุการณ์ ---------- */

const birthForm = initBirthForm({
  months: D.months,
  onSubmit(f) {
    show(f, false);
    $('bzResult').focus({ preventScroll: true });
    $('bzResult').scrollIntoView({ block: 'start' });
  },
  onReset: showNow,
});

function pickPhase(attr, value) {
  // ผังด้านบนสูงขึ้นหรือเตี้ยลงเมื่อวางเสาทับ เลื่อนชดเชยให้ปุ่มที่กดอยู่ที่เดิม
  const before = document.querySelector(`[${attr}="${value}"]`).getBoundingClientRect().top;
  drawPillars();
  drawPanel('luck');
  const again = document.querySelector(`[${attr}="${value}"]`);
  if (!again) return;
  again.focus({ preventScroll: true });
  window.scrollBy({ top: again.getBoundingClientRect().top - before, behavior: 'instant' });
}

$('bzResult').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.tab) selectTab(b.dataset.tab);
  else if (b.dataset.luck) {
    const i = Number(b.dataset.luck);
    state.luck = state.luck === i ? null : i;
    state.annual = null;
    pickPhase('data-luck', i);
  } else if (b.dataset.annual) {
    const y = Number(b.dataset.annual);
    state.annual = state.annual === y ? null : y;
    pickPhase('data-annual', y);
  } else if (b.dataset.star) {
    const s = STARS[b.dataset.star];
    $('bzStar').hidden = false;
    $('bzStar').innerHTML = `<h3>${s[1]} ${zh(s[0])} <span class="bz-dot is-${s[2]}">${STAR_GROUP[s[2]]}</span></h3><p>${s[3]}</p>`;
    document.querySelectorAll('.bz-star').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  } else if (b.id === 'bzJpg') saveReading();
  else if (b.id === 'bzNew') {
    birthForm.reset();
    $('bzForm').scrollIntoView({ block: 'start' });
    $('bzDay').focus({ preventScroll: true });
  }
});

$('bzResult').addEventListener('keydown', (e) => {
  if (!e.target.matches('[role="tab"]') || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
  e.preventDefault();
  const i = TABS.findIndex((t) => t[0] === state.tab);
  let n = (i + (e.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length;
  if (e.key === 'Home') n = 0;
  if (e.key === 'End') n = TABS.length - 1;
  selectTab(TABS[n][0], true);
});

birthForm.reset();
birthForm.receive();
initSave({ root: $('bzResult'), current: birthForm.current, carry: birthForm.carry });
