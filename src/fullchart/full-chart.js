// หน้าจอของผังดวงฉบับเต็ม — อ่านฟอร์ม เรียกตัวคำนวณ แล้ววาดผังทั้งหน้า
import { STEMS, BRANCHES, ELEMENTS, stemElement, branchElement, isYang } from '../bazi/engine.js';
import { initBirthForm, toBirth, hm, signed } from '../bazi/form.js';
import { ELEMENT_TH, BRANCH_TH, NAYIN, STARS, STAR_GROUP, USEFUL_TIP, INTERACTIONS, INTERACTION_ORDER } from '../bazi/text.js';
import { fullChartOf, annualOf, monthsOf, currentSelection, phaseInteractions } from './chart.js';
import { zodiacArt } from './zodiac-art.js';
import { stemArt } from '../badges/badge-art.js';
import { renderChart, saveJpg } from './export-jpg.js';
import {
  STAGES, PILLAR_SHORT, PILLAR_HAN, PALACE_TH, ROW_TH, SECTION_TH, FAMILY_TH, OTHER_TH, STAR_TABLE_TH, ACT_GROUP_TH, EXTRA, DIFFERENCES,
} from './text.js';

const D = window.__FC__;
const $ = (id) => document.getElementById(id);
const icon = window.uaIcon || (() => '');
const PILLARS = ['hour', 'day', 'month', 'year']; // ซ้ายไปขวา
const STRIP = ['annual', 'luck', ...PILLARS]; // แถบเสาย่อ ซ้ายไปขวา
const HOUR = 3600000;

const stemEl = (s) => ELEMENTS[stemElement(s)];
const branchEl = (b) => ELEMENTS[branchElement(b)];
const color = (el) => `style="--el:${D.elements[el].color}"`;
const zh = (t) => (t ? `<span class="bz-zh" lang="zh">${t}</span>` : '');
const yinYang = (i) => (isYang(i) ? 'หยาง' : 'หยิน');
const be = (y) => y + 543;
const thisYear = () => new Date().getFullYear();
const label = ([han, thai]) => `${thai} ${zh(han)}`;
const extra = `<span class="fc-extra">${EXTRA}</span>`;
const god = (g) => `${D.gods[g].thai} ${zh(D.gods[g].hanzi)}`;
const row = (key, html, cls = '') => `<div class="fc-row ${cls}"><span class="fc-label">${ROW_TH[key][1]}</span>${html}</div>`;
const half = (key, cls) => `<div class="fc-half ${cls}"><b>${ROW_TH[key][1]}</b> ${zh(ROW_TH[key][0])}</div>`;
const months = (n) => D.months[n - 1];

let state = null; // { chart, form, cycle: ลำดับวัยจรหรือ 'before', year, act: การ์ดปฏิกิริยาที่เลือก }

/* ---------- สี่เสาและเรือน ---------- */

function pillar(key, p) {
  const head = `<div class="fc-head"><b>${PILLAR_SHORT[key]}</b> ${zh(PILLAR_HAN[key])}</div>`;
  if (!p) return `<div class="fc-pillar is-empty" data-pillar="${key}">${head}<p>ไม่ทราบเวลา<br>จึงไม่แสดงเสานี้</p></div>`;
  const ny = NAYIN[Math.floor(p.index / 2)];
  const stage = STAGES[p.stage];
  return `<div class="fc-pillar${key === 'day' ? ' is-day' : ''}" data-pillar="${key}" style="--up:${D.elements[stemEl(p.stem)].color};--low:${D.elements[branchEl(p.branch)].color}">${head}
    ${half('stem', 'is-up')}
    ${row('god', key === 'day' ? '<b>ดิถี (ตัวคุณ)</b>' : `<b>${god(p.god)}</b>`, 'is-up')}
    <div class="fc-stem is-up" ${color(stemEl(p.stem))}><svg class="fc-art" viewBox="0 0 220 70" preserveAspectRatio="xMidYMax slice" fill="currentColor" aria-hidden="true">${D.stemArt[p.stem]}</svg>
      <b class="fc-char" lang="zh">${STEMS[p.stem]}</b><span>${ELEMENT_TH[stemEl(p.stem)]} · ${yinYang(p.stem)}</span></div>
    ${half('branch', 'is-low')}
    <div class="fc-animal is-low">${zodiacArt(p.branch)}<span>${BRANCH_TH[p.branch][1]} (${BRANCH_TH[p.branch][2]})</span></div>
    <div class="fc-branch is-low" ${color(branchEl(p.branch))}><b class="fc-char" lang="zh">${BRANCHES[p.branch]}</b><span>${ELEMENT_TH[branchEl(p.branch)]} · ${yinYang(p.branch)}</span></div>
    ${row('branchGod', `<b>${god(p.branchGod)}</b>`, 'is-low')}
    ${row('hidden', `<div class="fc-hidden">${p.hidden.map((h) => `<span ${color(stemEl(h.stem))}><b lang="zh">${STEMS[h.stem]}</b><small>${ELEMENT_TH[stemEl(h.stem)]} · ${D.gods[h.god].thai}</small></span>`).join('')}</div>`, 'is-low')}
    ${row('stage', `<b>${stage[1]} ${zh(stage[0])}</b>`, 'is-low')}
    ${row('nayin', `<span>${ny[1]} ${zh(ny[0])}</span>`)}
    ${row('stars', p.stars.length ? `<ul class="fc-stars">${p.stars.map((s) => `<li class="is-${STARS[s][2]}">${STARS[s][1]} ${zh(STARS[s][0])}</li>`).join('')}</ul>` : '<span class="fc-dim">ไม่มีดาวเด่น</span>')}
  </div>`;
}

// ช่องย่อของเรือนและแถบจร แบ่งเป็นครึ่งบน (ราศีบน) กับครึ่งล่าง (ราศีล่าง)
const upper = (p, note) => `<span class="fc-up" ${color(stemEl(p.stem))}><span class="fc-g">${god(p.god)}</span>${stemArt(p.stem)}
    <span class="fc-c"><b class="fc-mid" lang="zh">${STEMS[p.stem]}</b><small>${note}</small></span></span>`;
const lower = (p, note, rest) => `<span class="fc-low" ${color(branchEl(p.branch))}>${zodiacArt(p.branch)}
    <span class="fc-c"><b class="fc-mid" lang="zh">${BRANCHES[p.branch]}</b><small>${note}</small></span>${rest}</span>`;

function palace(key, p) {
  const stage = STAGES[p.stage];
  const ny = NAYIN[Math.floor(p.index / 2)];
  return `<div class="fc-palace" data-palace="${key}"><div class="fc-head"><b>${PALACE_TH[key][1]}</b> ${zh(PALACE_TH[key][0])}</div>
    ${upper(p, `${ELEMENT_TH[stemEl(p.stem)]} · ${yinYang(p.stem)}`)}
    ${lower(p, `${BRANCH_TH[p.branch][1]} · ${ELEMENT_TH[branchEl(p.branch)]}`, `<span class="fc-g">${stage[1]} ${zh(stage[0])}</span>`)}
    <span class="fc-dim">${ny[1]} ${zh(ny[0])}</span></div>`;
}

/* ---------- สมดุล ค่าอื่น ๆ และดาว ---------- */

const branchName = (b) => `<b lang="zh" class="bz-zh fc-el" ${color(branchEl(b))}>${BRANCHES[b]}</b> ${BRANCH_TH[b][1]}`;
const elementName = (el) => `<span class="fc-dot" ${color(el)}>ธาตุ${ELEMENT_TH[el]} ${zh(D.elements[el].hanzi)}</span>`;

function others(c) {
  const s = c.strength;
  return `<dl class="fc-facts">
    <div><dt>${label(OTHER_TH.void)}</dt><dd>${c.voids.map(branchName).join(' · ')}</dd></div>
    <div><dt>${label(OTHER_TH.treasury)} ${extra}</dt><dd>${branchName(c.treasury)}</dd></div>
    <div><dt>${label(OTHER_TH.child)} ${extra}</dt><dd>${elementName(c.child)}</dd></div>
    <div><dt>ธาตุที่ช่วย ${zh('用神')}</dt><dd>${elementName(s.useful)}</dd><dd class="fc-dim">${USEFUL_TIP[s.useful]}${s.borderline || !state.form.knowTime ? ' (ประเมินเบื้องต้น)' : ''}</dd></div>
  </dl>`;
}

function balance(c) {
  const max = Math.max(...c.balance.rows.map((r) => r.total), 1);
  return `<div class="card fc-balance"><h3>${label(SECTION_TH.balance)} ${extra}</h3>
    <div class="fc-bal"><div class="fc-sums"><p><span>ดิถีรวม</span><b>${c.balance.self}</b><small>ดิถี + ส่งเสริม</small></p><p><span>บริวารรวม</span><b>${c.balance.others}</b><small>ถ่ายเท + ลาภ + ขุนนาง</small></p></div>
    <div>${c.balance.rows.map((r) => `<div class="fc-bar" ${color(r.element)}><span>${FAMILY_TH[r.family]} <b class="fc-el">${ELEMENT_TH[r.element]} ${zh(D.elements[r.element].hanzi)}</b></span><i><i style="width:${(r.total / max) * 100}%"></i></i><span>${r.power} × ${r.count} = <b>${r.total}</b></span></div>`).join('')}</div></div>
    <p class="bz-small">กำลังตามฤดูเกิด (1–5) คูณจำนวนที่พบใน ${c.balance.chars} อักษร${c.balance.chars === 6 ? ' เพราะไม่ทราบเวลาเกิด' : ''} ตัวเลขนี้ใช้เทียบน้ำหนัก ไม่ได้ตัดสินว่าดวงแข็งหรืออ่อน</p></div>`;
}

function target(ch) {
  const b = BRANCHES.indexOf(ch);
  if (b >= 0) return branchName(b);
  const s = STEMS.indexOf(ch);
  return `<b lang="zh" class="bz-zh fc-el" ${color(stemEl(s))}>${ch}</b> ${ELEMENT_TH[stemEl(s)]}${yinYang(s)}`;
}

function starTable(c) {
  return `<div class="card fc-startable"><h3>${label(SECTION_TH.stars)} ${extra}</h3>
    <div class="fc-groups">${Object.entries(c.starTable).map(([group, list]) => `<div><h4>${STAR_TABLE_TH[group]}</h4><ul>${list.map((s) => `<li${s.present ? ' class="is-here"' : ''}><span>${STARS[s.key][1]} ${zh(STARS[s.key][0])}</span><span>${s.targets.length ? s.targets.map(target).join(' · ') : '<span class="fc-dim">ไม่มีสำหรับดิถีนี้</span>'}</span>${s.present ? '<em>มีในดวง</em>' : ''}</li>`).join('')}</ul></div>`).join('')}</div>
    <p class="bz-small">ตารางนี้เทียบดาวกลุ่มปีจากปีเกิดอย่างเดียว ส่วนดาวใต้สี่เสาเทียบทั้งปีและวัน จึงอาจมีดาวมากกว่า</p></div>`;
}

/* ---------- วัยจร ปีจร เดือนจร ---------- */

function phase(p, tag, attrs, top, sub, { now = false } = {}) {
  const stage = STAGES[p.stage];
  return `<${tag} class="fc-phase${now ? ' is-now' : ''}" ${attrs}><span class="fc-ptop"><b>${top}</b><small>${sub}</small>${now ? '<em>ปัจจุบัน</em>' : ''}</span>
    ${upper(p, ELEMENT_TH[stemEl(p.stem)])}
    ${lower(p, BRANCH_TH[p.branch][1], `<span class="fc-g">${god(p.branchGod)}</span><span class="fc-g fc-stage">${stage[1]} ${zh(stage[0])}</span>`)}</${tag}>`;
}

const yearsOf = () => {
  const { luck } = state.chart;
  if (state.cycle === 'before') return luck.before;
  const { from } = luck.cycles[state.cycle];
  return Array.from({ length: 10 }, (_, i) => from + i);
};

// วาดแถวใหม่โดยไม่ให้แถบเลื่อนและจุดโฟกัสหายไป
function strip(id, html, keep) {
  const box = $(id);
  const left = box.scrollLeft;
  box.innerHTML = html;
  if (keep) { box.scrollLeft = left; return; }
  const on = box.querySelector('[aria-pressed="true"]') || box.querySelector('.is-now');
  box.scrollLeft = on ? on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2 : 0;
}

function drawLuck(keep) {
  const { luck } = state.chart;
  const now = thisYear();
  const cells = luck.cycles.map((c, i) => phase(c, 'button', `type="button" data-cycle="${i}" aria-pressed="${state.cycle === i}"`, `อายุ ${c.age}`, `${be(c.from)}–${be(c.to)}`, { now: now >= c.from && now <= c.to })).reverse();
  if (luck.before.length) {
    const here = now < luck.cycles[0].from && now >= luck.before[0];
    cells.push(`<button type="button" class="fc-phase fc-before${here ? ' is-now' : ''}" data-cycle="before" aria-pressed="${state.cycle === 'before'}"><span class="fc-ptop"><b>อายุ 1</b><small>${be(luck.before[0])}–${be(luck.cycles[0].from - 1)}</small>${here ? '<em>ปัจจุบัน</em>' : ''}</span><span>ก่อนเข้า<br>วัยจร</span></button>`);
  }
  strip('fcLuck', cells.join(''), keep);
}

function drawAnnual(keep) {
  const now = thisYear();
  const c = state.chart;
  $('fcAnnualHead').innerHTML = `${label(SECTION_TH.annual)} <small>${state.cycle === 'before' ? 'ก่อนเข้าวัยจรแรก' : `ในวัยจรอายุ ${c.luck.cycles[state.cycle].age}–${c.luck.cycles[state.cycle].age + 9}`}</small>`;
  strip('fcAnnual', yearsOf().map((y) => phase(annualOf(y, c.dayMaster, window.Solar), 'button', `type="button" data-year="${y}" aria-pressed="${state.year === y}"`, be(y), `${y} · อายุ ${y - state.form.year + 1}`, { now: y === now })).reverse().join(''), keep);
}

function drawMonths() {
  // เดือนปัจจุบันนับตามสารท จึงเทียบทั้งก้านและกิ่งของเสาเดือนวันนี้ (ต้นมกราคมยังเป็นเดือนของปีก่อน จึงไม่มีช่องไหนตรง)
  const today = window.Solar.fromDate(new Date()).getLunar().getMonthInGanZhiExact();
  $('fcMonthsHead').innerHTML = `${label(SECTION_TH.months)} <small>พ.ศ. ${be(state.year)} (${state.year})</small>`;
  strip('fcMonths', monthsOf(state.year, state.chart.dayMaster, window.Solar).map((m) => phase(m, 'div', `data-month="${m.month}"`, months(m.month), `เดือน ${m.month}`, { now: STEMS[m.stem] + BRANCHES[m.branch] === today })).join(''), false);
}

/* ---------- ปฏิกิริยาระหว่างเสา ---------- */

const cycleNow = () => (state.cycle === 'before' ? null : state.chart.luck.cycles[state.cycle]);

function drawActs() {
  const c = state.chart;
  const luck = cycleNow();
  const annual = annualOf(state.year, c.dayMaster, window.Solar);
  const groups = phaseInteractions(c, luck, annual);
  const at = { ...c.pillars, luck, annual };
  const sub = { luck: luck ? `อายุ ${luck.age}–${luck.age + 9}` : '', annual: be(state.year) };
  const cells = STRIP.filter((k) => at[k]).map((k) => `<div class="fc-at${sub[k] ? ' is-over' : ''}" data-at="${k}"><small>${PILLAR_SHORT[k]}</small>
    <b lang="zh"><span class="fc-el" ${color(stemEl(at[k].stem))}>${STEMS[at[k].stem]}</span><span class="fc-el" ${color(branchEl(at[k].branch))}>${BRANCHES[at[k].branch]}</span></b><small>${BRANCH_TH[at[k].branch][1]}</small>${sub[k] ? `<small class="fc-dim">${sub[k]}</small>` : ''}</div>`).join('');
  const card = (group) => (x, i) => {
    const [, name, tone, say] = INTERACTIONS[x.type];
    const parts = [...x.parts].sort((a, b) => STRIP.indexOf(a.at) - STRIP.indexOf(b.at));
    return `<button type="button" class="fc-act" data-act="${group}-${i}" data-parts="${parts.map((p) => p.at).join(',')}" aria-pressed="false">
      <span class="fc-act-row">${parts.map((p) => `<span class="fc-act-c" ${color(p.element)}><b lang="zh">${p.char}</b><small>${PILLAR_SHORT[p.at]}</small></span>`).join('')}<span class="bz-dot is-${tone}">${name}</span></span>
      <span class="fc-act-say">${say(zh(x.parts[0].char), zh(x.parts[1].char), x.element ? ELEMENT_TH[x.element] : '')}</span></button>`;
  };
  const group = ([key, title]) => {
    const list = [...groups[key]].sort((a, b) => INTERACTION_ORDER.indexOf(a.type) - INTERACTION_ORDER.indexOf(b.type));
    const none = key === 'luck' && !luck ? 'ปีที่เลือกยังไม่เข้าวัยจรแรก' : 'ไม่พบปฏิกิริยาเด่นในส่วนนี้';
    return `<section data-group="${key}"><h4>${title} <small>${list.length ? `พบ ${list.length}` : 'ไม่พบ'}</small></h4>${list.length ? `<div class="fc-acts">${list.map(card(key)).join('')}</div>` : `<p class="fc-hint">${none}</p>`}</section>`;
  };
  $('fcActs').innerHTML = `<h3 class="fc-h">${label(SECTION_TH.acts)}</h3>
    <p class="fc-hint">กดการ์ดเพื่อดูว่าเสาไหนเชื่อมกัน วัยจรและปีจรเปลี่ยนตามที่เลือกด้านบน</p>
    <div class="fc-strip"><div class="fc-ats">${cells}</div><svg id="fcLink" aria-hidden="true"></svg></div>
    <div class="bz-legend">${Object.entries(STAR_GROUP).map(([k, t]) => `<span class="bz-dot is-${k}">${t}</span>`).join('')}</div>
    ${Object.entries(ACT_GROUP_TH).map(group).join('')}`;
  selectAct(document.querySelector('[data-act]'));
}

function selectAct(card) {
  const on = card ? card.dataset.parts.split(',') : [];
  document.querySelectorAll('[data-act]').forEach((x) => x.setAttribute('aria-pressed', String(x === card)));
  document.querySelectorAll('[data-at]').forEach((x) => { if (on.includes(x.dataset.at)) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); });
  drawLink();
}

// เส้นเชื่อมใต้แถบเสา: ลงจากกลางเสาแต่ละต้นมาบรรจบกัน
function drawLink() {
  const svg = $('fcLink');
  if (!svg) return;
  const left = svg.getBoundingClientRect().left;
  const xs = [...document.querySelectorAll('[data-at][aria-current="true"]')].map((e) => { const r = e.getBoundingClientRect(); return Math.round((r.left + r.width / 2 - left) * 10) / 10; });
  svg.dataset.x = xs.join(',');
  svg.innerHTML = xs.length ? `<path d="${xs.map((x) => `M${x} 0V12`).join('')}M${Math.min(...xs)} 12H${Math.max(...xs)}"/>` : '';
}

/* ---------- ที่มาการคำนวณ ---------- */

function stamp(ms) {
  const d = new Date(ms);
  return `${d.getUTCDate()} ${months(d.getUTCMonth() + 1)} ${be(d.getUTCFullYear())} ${hm(ms)} น.`;
}

const startText = (l) => [l.startYears ? `${l.startYears} ปี` : '', l.startMonths ? `${l.startMonths} เดือน` : ''].filter(Boolean).join(' ') || 'แรกเกิด';

function source() {
  const { chart: c, form: f } = state;
  const t = c.time;
  const zone = t.offset / 60;
  const steps = [
    ['เวลาตามนาฬิกา', f.knowTime ? stamp(t.local) : 'ไม่ทราบเวลา จึงสมมติเที่ยงวันเพื่อหาเสาปี เดือน และวัยจร'],
    ['ที่เกิด', `${f.place.name} ลองจิจูด ${f.place.longitude.toFixed(2)}° เขตเวลา UTC${zone < 0 ? '−' : '+'}${Number(Math.abs(zone).toFixed(2))}`],
    ['ปรับเวลาสุริยะ', t.used ? `ตามที่ตั้ง ${signed(t.longitudeFix)} · ตามวันของปี ${signed(t.eot)} · รวม ${signed(t.total)}` : 'ไม่ได้ปรับ'],
    ['เสาวันและเสายาม', `ใช้เวลา ${t.used ? 'สุริยะ' : 'นาฬิกา'} ${f.knowTime ? stamp(t.solar) : '(เฉพาะเสาวัน)'} · หลัง 23:00 ${f.lateZi === 'same' ? 'ยังนับเป็นวันเดิม' : 'นับเป็นวันใหม่'}`],
    ['เสาปี เสาเดือน และวัยจร', `เทียบสารทจีนที่เวลา UTC+8 คือ ${stamp(t.local - t.offset * 60000 + 8 * HOUR)}`],
    ['เริ่มวัยจร', `อายุ ${startText(c.luck)} นับสารท${c.luck.forward ? 'ถัดไป' : 'ก่อนหน้า'} โดย 3 วันเท่ากับ 1 ปี`],
  ];
  return `<details class="card fc-source"><summary>${SECTION_TH.source[1]}${icon('chevronDown')}</summary>
      <ol>${steps.map(([k, v]) => `<li><b>${k}</b> ${v}</li>`).join('')}</ol>
      <p class="bz-small">สี่เสา วัยจร ปีจร เดือนจร และวันจีนคำนวณด้วย lunar-javascript 1.8.2 ส่วนที่ติดป้าย "${EXTRA}" เว็บนี้คำนวณเพิ่มตามกติกามาตรฐาน</p></details>
    <details class="card fc-source"><summary>${SECTION_TH.differences[1]}${icon('chevronDown')}</summary>
      <dl>${DIFFERENCES.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></details>`;
}

/* ---------- บันทึก JPG ---------- */

const JPG_NOTE = 'ในภาพมีวันเวลาเกิดของคุณ ปีจรและเดือนจรในภาพเป็นชุดที่เลือกอยู่ตอนนี้';

async function exportJpg() {
  const button = $('fcJpg');
  const note = $('fcJpgNote');
  if (button.getAttribute('aria-disabled') === 'true') return;
  const chosen = state;
  const wanted = () => state === chosen; // กรอกใหม่ระหว่างรอ = ไม่เอาภาพนี้แล้ว
  button.setAttribute('aria-disabled', 'true'); // ไม่ใช้ disabled เพราะโฟกัสจะหลุดจากปุ่ม
  button.textContent = 'กำลังสร้างภาพ…';
  note.textContent = 'กำลังสร้างภาพ…';
  note.classList.remove('is-error');
  let text = JPG_NOTE;
  try {
    const done = await saveJpg(await renderChart({ ...state }, document.querySelector('input[name="fcTheme"]:checked').value), wanted);
    if (done !== 'cancelled') text = `บันทึกภาพแล้ว ${JPG_NOTE}`;
  } catch (e) {
    text = 'สร้างภาพไม่สำเร็จ ลองกดอีกครั้ง หรือเปิดหน้านี้ในเบราว์เซอร์อื่น';
    note.classList.add('is-error');
  }
  note.textContent = text;
  button.textContent = 'บันทึก JPG';
  button.removeAttribute('aria-disabled');
}

/* ---------- ทั้งหน้า ---------- */

function render() {
  const { chart: c, form: f } = state;
  const t = c.time;
  const l = c.lunarDate;
  const facts = [
    `${f.day} ${months(f.month)} พ.ศ. ${be(f.year)} (${f.year})${f.knowTime ? ` เวลา ${hm(t.local)} น.` : ' ไม่ทราบเวลาเกิด'}`,
    `วันจีน ${l.day} เดือน ${l.leap ? 'อธิกมาส ' : ''}${l.month} ปี ${l.year}`,
    f.knowTime && t.used ? `เวลาสุริยะ ${hm(t.solar)} น.` : '',
    f.gender === 'male' ? 'ชาย' : 'หญิง', f.place.name,
  ].filter(Boolean);
  const palaces = ['body', 'conception', 'life'].filter((k) => c.palaces[k]);
  $('fcResult').innerHTML = `<div class="bz-top"><div><h2>ผังดวงของคุณ</h2><ul class="fc-meta">${facts.map((x) => `<li>${x}</li>`).join('')}</ul></div>
      <div class="bz-tools" id="fcTools"><button type="button" class="btn" id="fcNew">${icon('rotateCcw')} กรอกข้อมูลใหม่</button></div></div>
    ${c.nearTerm ? `<div class="note bz-near">${icon('alertCircle')} ${f.knowTime ? 'เวลาเกิดนี้ห่างจากรอยต่อเดือนปาจื้อไม่ถึงหนึ่งชั่วโมง' : 'วันเกิดนี้ใกล้รอยต่อเดือนปาจื้อ'} ถ้าเวลาเกิดคลาดไป เสาเดือนหรือเสาปีอาจเปลี่ยน ลองเทียบกับสูติบัตรอีกครั้ง</div>` : ''}
    <div class="fc-save"><div class="bz-seg" role="radiogroup" aria-label="พื้นหลังของภาพ">
        <label><input type="radio" name="fcTheme" value="light" checked><span>พื้นสว่าง</span></label><label><input type="radio" name="fcTheme" value="dark"><span>พื้นเข้ม</span></label></div>
      <button type="button" class="btn btn-primary" id="fcJpg">บันทึก JPG</button>
      <p id="fcJpgNote" role="status">${JPG_NOTE}</p></div>
    <div class="fc-chart">
      <div class="fc-pillars">${PILLARS.map((k) => pillar(k, c.pillars[k])).join('')}</div>
      <div class="fc-side"><div class="fc-palaces">${palaces.map((k) => palace(k, c.palaces[k])).join('')}</div>
        ${f.knowTime ? '' : '<p class="bz-small">เรือนกายและลัคนาต้องใช้เวลาเกิด จึงไม่แสดง</p>'}
        <div class="card fc-other"><h3>${label(SECTION_TH.other)}</h3>${others(c)}</div></div>
    </div>
    ${balance(c)}${starTable(c)}
    <h3 class="fc-h">${label(SECTION_TH.luck)} <small>เริ่มเมื่ออายุ ${startText(c.luck)}${c.luck.approx ? ' โดยประมาณ เพราะไม่ทราบเวลาเกิด' : ''}</small></h3>
    <p class="fc-hint">อ่านจากขวาไปซ้าย กดช่วงวัยเพื่อเปลี่ยนชุดปีจร · ภาพสี่เหลี่ยมคือราศีบน ภาพวงกลมคือราศีล่าง · อายุนับแบบจีน (ปีเกิดนับเป็น 1) หน้าถอดรหัสปาจื้อปัดเป็นปีเต็ม จึงอาจต่างกันราวหนึ่งปี</p>
    <div class="fc-scroll" id="fcLuck" role="group" aria-label="วัยจร"></div>
    <h3 class="fc-h" id="fcAnnualHead"></h3><div class="fc-scroll" id="fcAnnual" role="group" aria-label="ปีจร"></div>
    <h3 class="fc-h" id="fcMonthsHead" aria-live="polite"></h3><div class="fc-scroll" id="fcMonths" role="group" aria-label="เดือนจร" tabindex="0"></div>
    <p class="fc-hint">เดือนจรเปลี่ยนที่สารทต้นเดือน (ราววันที่ 4–8) ไม่ใช่วันที่ 1</p>
    <div id="fcActs"></div>
    <div class="fc-sources">${source()}</div>`;
  drawLuck();
  drawAnnual();
  drawMonths();
  drawActs();
}

/* ---------- เหตุการณ์ ---------- */

const birthForm = initBirthForm({
  months: D.months,
  onSubmit(f) {
    if (!window.Solar) { $('bzError').textContent = 'โหลดตัวคำนวณไม่สำเร็จ ลองเช็กอินเทอร์เน็ตแล้วโหลดหน้านี้ใหม่'; return; }
    const chart = fullChartOf(toBirth(f), window.Solar);
    state = { chart, form: f, ...currentSelection(chart, thisYear()) };
    render();
    $('fcResult').focus({ preventScroll: true });
    $('fcResult').scrollIntoView({ block: 'start' });
  },
  onReset() { state = null; $('fcResult').innerHTML = ''; },
});

window.addEventListener('resize', drawLink);

$('fcResult').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.cycle) {
    state.cycle = b.dataset.cycle === 'before' ? 'before' : Number(b.dataset.cycle);
    const years = yearsOf();
    state.year = years.includes(thisYear()) ? thisYear() : years[0];
    drawLuck(true);
    drawAnnual();
    drawMonths();
    drawActs();
    document.querySelector(`[data-cycle="${b.dataset.cycle}"]`).focus({ preventScroll: true });
  } else if (b.dataset.year) {
    state.year = Number(b.dataset.year);
    drawAnnual(true);
    drawMonths();
    drawActs();
    document.querySelector(`[data-year="${state.year}"]`).focus({ preventScroll: true });
  } else if (b.dataset.act) selectAct(b);
  else if (b.id === 'fcJpg') exportJpg();
  else if (b.id === 'fcNew') {
    birthForm.reset();
    $('bzForm').scrollIntoView({ block: 'start' });
    $('bzDay').focus({ preventScroll: true });
  }
});

birthForm.reset();
