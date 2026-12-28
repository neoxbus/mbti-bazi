// หน้าจอของหน้าดูดวงปาจื้อ — อ่านฟอร์ม เรียกตัวคำนวณ แล้ววาดผล
import {
  chartOf, STEMS, BRANCHES, STEM_KEYS, ELEMENTS, hiddenStems, stemElement, branchElement, isYang, godOf, yearPillarOf, interactionsOf,
} from './engine.js';
import { PLACES, OTHER } from './places.js';
import {
  ELEMENT_TH, PILLAR_TH, BRANCH_TH, NAYIN, STRENGTH, USEFUL_TIP, PATTERN_SELF, STARS, STAR_GROUP, INTERACTIONS, INTERACTION_ORDER,
} from './text.js';

const D = window.__BZ__;
const $ = (id) => document.getElementById(id);
const icon = window.uaIcon || (() => '');
const pad = (n) => String(n).padStart(2, '0');
const KEYS = ['year', 'month', 'day', 'hour'];
const HOUR = 3600000;

const stemEl = (s) => ELEMENTS[stemElement(s)];
const branchEl = (b) => ELEMENTS[branchElement(b)];
const color = (el) => `style="--el:${D.elements[el].color}"`;
const zh = (t) => `<span class="bz-zh" lang="zh">${t}</span>`;
const hm = (ms) => { const d = new Date(ms); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
const signed = (n) => `${n < 0 ? '−' : '+'}${Math.abs(n).toFixed(1)} นาที`;
const yinYang = (i) => (isYang(i) ? 'หยาง' : 'หยิน');
const godName = (g) => D.gods[g].thai;
const be = (y) => y + 543;

/* ---------- ฟอร์ม ---------- */

function place() {
  if ($('bzCountry').value === OTHER) {
    if ($('bzLon').value === '' || $('bzZone').value === '') return null;
    const lon = Number($('bzLon').value);
    const zone = Number($('bzZone').value);
    if (!(Math.abs(lon) <= 180) || !(zone >= -12 && zone <= 14)) return null;
    return { name: 'ที่เกิดที่ระบุเอง', longitude: lon, zone: zone * 60 };
  }
  return PLACES[$('bzCountry').value][Number($('bzCity').value)] || null;
}

function readForm() {
  const num = (id) => ($(id).value === '' ? null : Number($(id).value));
  const knowTime = !$('bzNoTime').checked;
  const gender = document.querySelector('input[name="bzGender"]:checked');
  return {
    day: num('bzDay'), month: num('bzMonth'), year: num('bzYear'),
    hour: knowTime ? num('bzHour') : 12, minute: knowTime ? num('bzMinute') : 0,
    knowTime, gender: gender && gender.value, place: place(),
    solar: $('bzSolar').checked, lateZi: $('bzLate').checked ? 'next' : 'same',
  };
}

// คืน [ข้อความ, id ของช่องที่ต้องแก้] หรือ null ถ้าครบ
function problem(f) {
  if (!f.day || !f.month || !f.year) return ['เลือกวัน เดือน และปีเกิดให้ครบก่อนนะ', !f.day ? 'bzDay' : !f.month ? 'bzMonth' : 'bzYear'];
  const d = new Date(Date.UTC(f.year, f.month - 1, f.day));
  if (d.getUTCMonth() !== f.month - 1) return [`เดือน${D.months[f.month - 1]} พ.ศ. ${be(f.year)} ไม่มีวันที่ ${f.day} ลองเลือกวันใหม่`, 'bzDay'];
  if (f.hour === null || f.minute === null) return ['เลือกเวลาเกิด หรือติ๊ก "ไม่รู้เวลาเกิด"', f.hour === null ? 'bzHour' : 'bzMinute'];
  if (!f.gender) return ['เลือกเพศกำเนิด เพื่อนับทิศทางของวัยจร', null];
  if (!f.place) return ['ใส่ลองจิจูดและเขตเวลาของที่เกิดให้ครบ', 'bzLon'];
  if (d.getTime() > Date.now() + 24 * HOUR) return ['วันที่นี้ยังมาไม่ถึง ลองตรวจปีเกิดอีกครั้ง', 'bzYear'];
  return null;
}

const compute = (f) => chartOf({ ...f, zone: f.place.zone, longitude: f.place.longitude });

function previewSolar() {
  const f = readForm();
  const box = $('bzSolarBox');
  const ready = f.day && f.month && f.year && f.knowTime && f.hour !== null && f.minute !== null && f.place;
  let c = null;
  try { c = ready ? compute({ ...f, gender: f.gender || 'male' }) : null; } catch (e) { c = null; }
  $('bzLateBox').hidden = !(c && c.late);
  box.hidden = !(c && f.solar);
  if (box.hidden) return;
  const t = c.time;
  const clock = Math.floor(((new Date(t.local).getUTCHours() + 1) % 24) / 2);
  const sun = c.pillars.hour.branch;
  const utc = Math.round((t.offset / 60) * 100) / 100;
  box.innerHTML = `<div class="bz-solar-main">${icon('clock')}<span>เวลานาฬิกา <b>${hm(t.local)}</b></span>${icon('arrowRight')}<span>เวลาสุริยะ <b>${hm(t.solar)}</b></span></div>
    <p>${f.place.name} ลองจิจูด ${Math.abs(f.place.longitude).toFixed(2)}° ${f.place.longitude < 0 ? 'ตะวันตก' : 'ตะวันออก'} · UTC${utc < 0 ? '−' : '+'}${Math.abs(utc)}</p>
    <p>ปรับตามที่ตั้ง ${signed(t.longitudeFix)} · ปรับตามวันของปี ${signed(t.eot)} · รวม <b>${signed(t.total)}</b></p>
    <p>ยาม${BRANCH_TH[sun][1]} ${zh(BRANCHES[sun])} ${BRANCH_TH[sun][3]}</p>
    ${clock !== sun ? `<p class="bz-shift">เปลี่ยนจากยาม${BRANCH_TH[clock][1]} เสาเวลาจึงต่างจากการดูตามนาฬิกา</p>` : ''}`;
}

function fillCities() {
  const country = $('bzCountry').value;
  const other = country === OTHER;
  $('bzCityBox').hidden = other;
  $('bzLonBox').hidden = !other;
  $('bzZoneBox').hidden = !other;
  if (!other) $('bzCity').innerHTML = PLACES[country].map((c, i) => `<option value="${i}">${c.name}</option>`).join('');
}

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
      <b class="bz-char" lang="zh">${STEMS[p.stem]}</b>
      <span class="bz-sub">${ELEMENT_TH[stemEl(p.stem)]} · ${yinYang(p.stem)}</span>
    </div>
    <div class="bz-p-branch" ${color(branchEl(p.branch))}>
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
    <div class="card"><h3>ห้าธาตุในดวง</h3>${ELEMENTS.map((e) => bar(`${zh(D.elements[e].hanzi)} ${ELEMENT_TH[e]}`, c.elements[e], maxE, e, c.elements[e])).join('')}
      <p class="bz-small">นับจากราศีบน ราศีล่าง และธาตุที่ซ่อนอยู่ทั้งหมด</p></div>
    <div class="card"><h3>สิบเทพในดวง</h3>${Object.keys(D.gods).map((g) => bar(`${godName(g)} ${zh(D.gods[g].hanzi)}`, c.gods[g] || 0, maxG, null, c.gods[g] || '–')).join('')}
      <p class="bz-small"><a href="/tengods/">สิบเทพแต่ละตัวหมายถึงอะไร ${icon('arrowRight')}</a></p></div>
  </div>
  <div class="card bz-says"><h3>ดวงนี้บอกอะไร</h3>${summary(c)}</div>`;
}

function phase(p, attrs, top, sub, now) {
  return `<button type="button" class="bz-phase${now ? ' is-now' : ''}" ${attrs}><span class="bz-ph-top">${top}<small>${now ? '<span class="bz-now">ตอนนี้ · </span>' : ''}${sub}</small></span>
    <span class="bz-ph-c" ${color(stemEl(p.stem))}><b class="bz-char" lang="zh">${STEMS[p.stem]}</b><small>${ELEMENT_TH[stemEl(p.stem)]}</small></span>
    <span class="bz-ph-c" ${color(branchEl(p.branch))}><b class="bz-char" lang="zh">${BRANCHES[p.branch]}</b><small>${BRANCH_TH[p.branch][1]}</small></span></button>`;
}

const CAL_LINK = `<p class="result-more bz-cal">อยากรู้ว่าวันนี้ควรทำหรือควรเลี่ยงอะไร <a href="https://chinese-calendar-pied.vercel.app/" target="_blank" rel="noopener">เปิดปฏิทินดวง ${icon('arrowRight')}<span class="visually-hidden"> (เปิดในแท็บใหม่)</span></a></p>`;

function panelLuck(c) {
  if (state.live) return '<div class="note">วัยจรนับจากวันเกิดและเพศกำเนิด กรอกข้อมูลของคุณด้านบนแล้วกด "ถอดรหัสของฉัน" เพื่อดูส่วนนี้</div>';
  const now = new Date().getFullYear();
  const sel = state.luck === null ? null : c.luck[state.luck];
  const y = Math.floor(c.startMonths / 12);
  const m = c.startMonths % 12;
  const start = [y ? `${y} ปี` : '', m ? `${m} เดือน` : ''].filter(Boolean).join(' ') || 'แรกเกิด';
  let out = `<p class="bz-lead">วัยจรคือบรรยากาศของชีวิตที่เปลี่ยนทุก 10 ปี ของคุณเริ่มเมื่ออายุราว ${start} เลือกช่วงวัยเพื่อวางทับดวงด้านบน แล้วเลือกปีที่อยากดู</p>
    <h3 class="bz-h">วัยจร 10 ปี ${zh('大运')}</h3>
    <div class="bz-phases is-8">${c.luck.map((p, i) => phase(p, `data-luck="${i}" aria-pressed="${state.luck === i}"`, `อายุ ${p.age}`, `${be(p.from)}–${be(p.to)}`, now >= p.from && now <= p.to)).join('')}</div>`;
  if (!sel) return out + CAL_LINK;

  const years = Array.from({ length: 10 }, (_, i) => sel.from + i);
  const annual = state.annual ? yearPillarOf(state.annual) : null;
  const natal = KEYS.filter((k) => c.pillars[k]).map((k) => ({ at: k, ...c.pillars[k] }));
  const over = [{ at: 'luck', ...sel }];
  if (annual) over.push({ at: 'annual', ...annual });
  const list = interactionsOf([...natal, ...over], (ats) => ats.some((a) => a === 'luck' || a === 'annual'));
  const god = godOf(c.dayMaster, sel.stem);
  const yearGod = annual && godOf(c.dayMaster, annual.stem);
  out += `<h3 class="bz-h">ปีจรในช่วงอายุ ${sel.age}–${sel.age + 9} ${zh('流年')}</h3>
    <div class="bz-phases is-10">${years.map((yr) => phase(yearPillarOf(yr), `data-annual="${yr}" aria-pressed="${state.annual === yr}"`, be(yr), yr, yr === now)).join('')}</div>
    <div class="card bz-says"><h3>ช่วงนี้ชวนคุณเรื่องอะไร</h3>
      <p>วัยจร ${zh(STEMS[sel.stem] + BRANCHES[sel.branch])} นำบทบาท <b>${godName(god)}</b> เข้ามา ${D.gods[god].role}</p>
      ${annual ? `<p>พ.ศ. ${be(state.annual)} เป็นปี${BRANCH_TH[annual.branch][1]} นำบทบาท <b>${godName(yearGod)}</b> เข้ามาเสริม ${D.gods[yearGod].role}</p>` : ''}
    </div>
    <h3 class="bz-h">สิ่งที่ช่วงนี้ทำกับดวงเดิม</h3>${interactionList(list)}`;
  return out + CAL_LINK;
}

function panelStars(c) {
  const keys = KEYS.filter((k) => c.stars[k]);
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
    const chars = x.parts.map((p) => `<span class="bz-act-c" ${color(p.element)}><b lang="zh">${p.char}</b><small>${PILLAR_TH[p.at]}</small></span>`).join('');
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
    if (state.annual) over += pillarCard('annual', yearPillarOf(state.annual), dm, ` <small>${be(state.annual)}</small>`);
    over = `<div class="bz-pillars is-overlay">${over}</div>`;
  }
  $('bzPillars').innerHTML = `<div class="bz-pillars">${KEYS.map((k) => pillarCard(k, c.pillars[k], dm)).join('')}</div>${over}`;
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

function draw() {
  const { chart: c, form: f, live } = state;
  const dm = c.dayMaster;
  const me = D.stems[dm];
  const s = c.strength;
  const t = c.time;
  const pat = PATTERN_SELF[c.pattern]
    || [`${D.gods[c.pattern].hanzi}格`, `โครงสร้าง${godName(c.pattern)}`, `พลังหลักของเดือนเกิดคือบทบาทนี้ ${D.gods[c.pattern].role}`];
  const facts = [
    `${f.day} ${D.months[f.month - 1]} พ.ศ. ${be(f.year)}${f.knowTime ? ` เวลา ${hm(t.local)} น.` : ' ไม่ทราบเวลาเกิด'}`,
    live ? '' : (f.gender === 'male' ? 'ชาย' : 'หญิง'),
    f.place.name,
    t.used ? `เวลาสุริยะ ${hm(t.solar)} น. (${signed(t.total)})` : '',
  ].filter(Boolean).join(' · ');
  const use = (el, label) => `<div class="bz-use-i" ${color(el)}><span>${label}</span><b>${zh(D.elements[el].hanzi)} ${ELEMENT_TH[el]}</b></div>`;

  $('bzResult').innerHTML = `
  <div class="bz-top">
    <div><h2>${live ? 'ดวงของเวลานี้' : 'ดวงปาจื้อของคุณ'}</h2><p>${facts}</p>
      ${live ? '<p>นี่คือตัวอย่างผังจากวันและเวลาปัจจุบัน กรอกวันเกิดด้านบนเพื่อดูผังของคุณเอง</p>' : ''}</div>
    ${live ? '' : `<div class="bz-tools"><button type="button" class="btn" id="bzPrint">${icon('printer')} พิมพ์หรือบันทึก PDF</button><button type="button" class="btn" id="bzNew">${icon('rotateCcw')} กรอกข้อมูลใหม่</button></div>`}
  </div>
  ${c.nearTerm ? `<div class="note bz-near">${icon('alertCircle')} ${f.knowTime ? 'เวลาเกิดนี้ห่างจากรอยต่อเดือนปาจื้อไม่ถึงหนึ่งชั่วโมง' : 'วันเกิดนี้ใกล้รอยต่อเดือนปาจื้อ'} ถ้าเวลาเกิดคลาดไป เสาเดือนหรือเสาปีอาจเปลี่ยน ลองเทียบกับสูติบัตรอีกครั้ง</div>` : ''}

  <div class="card bz-me" ${color(stemEl(dm))}>
    <div class="bz-me-char"><b lang="zh">${STEMS[dm]}</b></div>
    <div class="bz-me-body">
      <p class="bz-kick">ธาตุประจำตัว (${zh('日主')})</p>
      <h3>${me.name}</h3>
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
  <div id="bzPillars"></div>

  <div class="bz-tabs" role="tablist" aria-label="ส่วนของผลดวง">${TABS.map(([k, th, cn]) => `<button type="button" role="tab" id="bzTab-${k}" aria-controls="bzPanel-${k}" data-tab="${k}">${th} ${zh(cn)}</button>`).join('')}</div>
  ${TABS.map(([k, th]) => `<div class="bz-panel" role="tabpanel" id="bzPanel-${k}" aria-labelledby="bzTab-${k}" data-title="${th}"></div>`).join('')}`;
  drawPillars();
  for (const [k] of TABS) drawPanel(k);
  selectTab(state.tab);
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

const form = $('bzForm');
const lockTime = () => { for (const id of ['bzHour', 'bzMinute']) $(id).disabled = $('bzNoTime').checked; };

form.addEventListener('change', (e) => {
  if (e.target.id === 'bzCountry') fillCities();
  lockTime();
  $('bzError').textContent = '';
  previewSolar();
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = readForm();
  const bad = problem(f);
  if (bad) {
    $('bzError').textContent = bad[0];
    (bad[1] ? $(bad[1]) : document.querySelector('input[name="bzGender"]')).focus();
    return;
  }
  show(f, false);
  $('bzResult').focus({ preventScroll: true });
  $('bzResult').scrollIntoView({ block: 'start' });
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
  } else if (b.id === 'bzPrint') window.print();
  else if (b.id === 'bzNew') {
    startOver();
    form.scrollIntoView({ block: 'start' });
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

// เบราว์เซอร์อาจจำค่าฟอร์มไว้ตอนโหลดซ้ำ ให้เริ่มใหม่เสมอเพราะวันเกิดเป็นข้อมูลส่วนตัว
function startOver() {
  form.reset();
  fillCities();
  lockTime();
  previewSolar();
  showNow();
}
startOver();
