// วาดผังฉบับเต็มเป็นภาพ JPG จากข้อมูลดวงโดยตรง (ไม่ใช่ถ่ายหน้าจอ) ทุกเครื่องจึงได้ภาพเดียวกัน
import { STEMS, BRANCHES, ELEMENTS, stemElement, branchElement, isYang } from '../bazi/engine.js';
import { hm } from '../bazi/form.js';
import { ELEMENT_TH, BRANCH_TH, NAYIN, STARS, STAR_GROUP, USEFUL_TIP, INTERACTIONS, INTERACTION_ORDER } from '../bazi/text.js';
import { annualOf, yearsAround, monthsAround, phaseInteractions, annualLifeOf } from './chart.js';
import { PAD, block, box, table, footer, renderJpg } from '../bazi/jpg-kit.js';
import {
  STAGES, PILLAR_SHORT, PILLAR_HAN, PALACE_TH, ROW_TH, SECTION_TH, FAMILY_TH, OTHER_TH, STAR_TABLE_TH, ACT_GROUP_TH, TERMS, TABLE_STARS, NOTES, EXTRA,
} from './text.js';

const D = window.__FC__;
const W = 2000;
const IN = W - PAD * 2;

const ORDER = ['annual', 'luck', 'hour', 'day', 'month', 'year'];
const be = (y) => y + 543;
const stemEl = (s) => ELEMENTS[stemElement(s)];
const branchEl = (b) => ELEMENTS[branchElement(b)];
const yinYang = (i) => (isYang(i) ? 'หยาง' : 'หยิน');
const god = (g) => `${D.gods[g].thai} ${D.gods[g].hanzi}`;
const pair = ([han, thai]) => [thai, han].filter(Boolean).join(' ');
const nayin = (p) => { const n = NAYIN[Math.floor(p.index / 2)]; return `${n[1]} ${n[0]}`; };
const stage = (p) => pair(STAGES[p.stage]);

/* ---------- ทั้งผัง ---------- */

function paint(ctx, state, C, img, draw) {
  const { chart: c, form: f } = state;
  const el = (e) => C[e];
  const T = (t, size, color = C.ink, more) => ({ t, size, color, ...more });
  const H = (t, size, color) => T(t, size, color, { hanzi: true, weight: 700, lh: 1.2 });
  const put = (items, x, y, w, align = 'left') => block(ctx, items, x, y, w, { draw, align });
  const card = (x, y, w, h) => draw && box(ctx, x, y, w, h, 24, C.card, C.line);
  const pill = { t: EXTRA, size: 19, color: C.ink3, weight: 500, pill: C.line }; // ป้าย "คำนวณเพิ่ม" แบบเดียวกับหน้าเว็บ
  const heading = (key, size, { extra, note } = {}) => ({ size, color: C.ink, weight: 700, runs: [{ t: pair(SECTION_TH[key]) }, ...(extra ? [pill] : []), ...(note ? [{ t: note, size: 25, weight: 500, color: C.ink2 }] : [])] });
  let y = PAD;

  // หัวผัง
  y += put([{ size: 52, color: C.ink, weight: 700, lh: 1.4, runs: [{ t: 'ผังดวงของคุณ', space: 22 }, { t: 'Full BaZi Chart Plotting', size: 30, color: C.ink2, weight: 500 }] }], PAD, y, IN);
  const l = c.lunarDate;
  const term = TERMS.findIndex((x) => x[0] === c.birthTerm.name);
  const start = new Date(c.birthTerm.start);
  y += put([{ size: 27, color: C.ink2, runs: [
    `${f.day} ${D.months[f.month - 1]} พ.ศ. ${be(f.year)} (${f.year})${f.knowTime ? ` เวลา ${hm(c.time.local)} น.` : ' ไม่ทราบเวลาเกิด'}`,
    `วันจีน ${l.day} เดือน ${l.leap ? 'อธิกมาส ' : ''}${l.month} ปี ${l.year}`, `สารทที่ ${term + 1} ${TERMS[term][1]} ${TERMS[term][0]} เริ่ม ${start.getUTCDate()} ${D.months[start.getUTCMonth()]}${c.birthTerm.approx ? ' (โดยประมาณ)' : ''}`,
    f.knowTime && c.time.used ? `เวลาสุริยะ ${hm(c.time.solar)} น.` : '', f.gender === 'male' ? 'ชาย' : 'หญิง', f.place.name,
  ].filter(Boolean).map((t) => ({ t, space: 28 })) }], PAD, y, IN);
  if (c.nearTerm) y += put([T(NOTES.near(f.knowTime), 25, C.care, { weight: 600 })], PAD, y, IN);
  y += 26;

  // สี่เสา (ขวา) เรือนและค่าอื่น (ซ้าย)
  const sideW = 610;
  const pw = (IN - sideW - 26 - 14 * 3) / 4;
  const lab = (key) => T(ROW_TH[key][1], 21, C.ink3);
  const val = (t) => T(t, 27, C.ink, { weight: 600 });
  const half = (key, tint) => ({ tint, deep: 0.24, items: [T(pair(ROW_TH[key]), 22, C.ink2, { weight: 600, lh: 1.2 })] });
  const split = { head: C.bg, items: [] }; // ร่องคั่นราศีบนกับราศีล่าง
  const headFill = '#7a45cf';
  const cols = ['hour', 'day', 'month', 'year'].map((k) => {
    const p = c.pillars[k];
    const me = k === 'day';
    const head = { head: me ? headFill : C.head, items: [T(`${PILLAR_SHORT[k]} ${PILLAR_HAN[k]}`, 31, me ? '#ffffff' : C.ink, { weight: 700 })] };
    if (!p) return { rows: [head, { fill: true, items: [T('ไม่ทราบเวลา', 30, C.ink2, { weight: 600 }), T('จึงไม่แสดงเสานี้', 25, C.ink3)] }] };
    return {
      border: me ? headFill : null,
      rows: [head, half('stem', el(stemEl(p.stem))),
        { tint: el(stemEl(p.stem)), items: [lab('god'), val(me ? 'ดิถี (ตัวคุณ)' : god(p.god))] },
        { tint: el(stemEl(p.stem)), items: [{ img: img.large[p.stem], size: 132 }] },
        { tint: el(stemEl(p.stem)), join: true, items: [H(STEMS[p.stem], 104, el(stemEl(p.stem))), T(`${ELEMENT_TH[stemEl(p.stem)]} · ${yinYang(p.stem)}`, 26, C.ink2)] },
        split, half('branch', el(branchEl(p.branch))),
        { tint: el(branchEl(p.branch)), items: [{ img: img.animals[p.branch], size: 132 }, T(`${BRANCH_TH[p.branch][1]} (${BRANCH_TH[p.branch][2]})`, 27, C.ink2, { gap: 4 })] },
        { tint: el(branchEl(p.branch)), join: true, items: [H(BRANCHES[p.branch], 104, el(branchEl(p.branch))), T(`${ELEMENT_TH[branchEl(p.branch)]} · ${yinYang(p.branch)}`, 26, C.ink2)] },
        { tint: el(branchEl(p.branch)), items: [lab('branchGod'), val(god(p.branchGod))] },
        { tint: el(branchEl(p.branch)), top: true, items: [lab('hidden'), { cols: p.hidden.map((h) => [H(STEMS[h.stem], 46, el(stemEl(h.stem))), T(`${ELEMENT_TH[stemEl(h.stem)]} · ${D.gods[h.god].thai}`, 21, C.ink2, { lh: 1.35 })]) }] },
        { tint: el(branchEl(p.branch)), items: [lab('stage'), val(stage(p))] },
        { items: [lab('nayin'), T(nayin(p), 26, C.ink)] },
        { top: true, items: [lab('stars'), ...(p.stars.length ? p.stars.map((s) => T(`${STARS[s][1]} ${STARS[s][0]}`, 23, C.ink, { dot: C[STARS[s][2]] })) : [T('ไม่มีดาวเด่น', 23, C.ink3)])] },
      ],
    };
  });
  const pillarsH = table(ctx, cols, PAD + sideW + 26, y, pw, { gap: 14, pad: 12, C, draw, rules: true });
  const palaces = ['body', 'conception', 'life'].filter((k) => c.palaces[k]);
  const palW = (sideW - 24) / 3;
  const palH = table(ctx, palaces.map((k) => {
    const p = c.palaces[k];
    return { rows: [
      { head: C.head, items: [T(pair(PALACE_TH[k]), 25, C.ink, { weight: 700 })] }, { tint: el(stemEl(p.stem)), items: [T(god(p.god), 22, C.ink2)] },
      { tint: el(stemEl(p.stem)), items: [{ img: img.badges[p.stem], size: 74 }] },
      { tint: el(stemEl(p.stem)), items: [H(STEMS[p.stem], 58, el(stemEl(p.stem))), T(`${ELEMENT_TH[stemEl(p.stem)]} · ${yinYang(p.stem)}`, 21, C.ink2)] },
      split, { tint: el(branchEl(p.branch)), items: [{ img: img.animals[p.branch], size: 74 }] },
      { tint: el(branchEl(p.branch)), items: [H(BRANCHES[p.branch], 58, el(branchEl(p.branch))), T(`${BRANCH_TH[p.branch][1]} · ${ELEMENT_TH[branchEl(p.branch)]}`, 21, C.ink2)] },
      { tint: el(branchEl(p.branch)), items: [T(stage(p), 22, C.ink)] }, { items: [T(nayin(p), 21, C.ink3)] }] };
  }), PAD, y, palW, { gap: 12, pad: 7, C, draw });
  const branchRuns = (b) => [{ t: BRANCHES[b], color: el(branchEl(b)), weight: 700, space: 8 }, { t: BRANCH_TH[b][1] }];
  const elRuns = (e) => [{ t: `ธาตุ${ELEMENT_TH[e]} ${D.elements[e].hanzi}`, dot: el(e) }];
  const fact = (title, runs, extra) => [{ size: 25, color: C.ink2, runs: [{ t: title }, ...(extra ? [pill] : [])] }, { size: 29, color: C.ink, weight: 600, runs }];
  const line = [{ gap: 14 }, { rule: C.soft }, { gap: 12 }];
  const other = [T(SECTION_TH.other[1], 32, C.ink, { weight: 700 }), { gap: 6 },
    ...fact(pair(OTHER_TH.void), c.voids.flatMap((b, i) => [...(i ? [{ t: '·' }] : []), ...branchRuns(b)])), ...line,
    ...fact(pair(OTHER_TH.treasury), branchRuns(c.treasury), true), ...line,
    ...fact(pair(OTHER_TH.child), elRuns(c.child), true), ...line,
    ...fact('ธาตุที่ช่วย 用神', elRuns(c.strength.useful)),
    T(NOTES.useful(USEFUL_TIP[c.strength.useful], c.strength.borderline || !f.knowTime), 24, C.ink3),
    ...(f.knowTime ? [] : [T(NOTES.noHour, 23, C.ink3, { gap: 16 })])];
  const otherY = y + palH + 18;
  const otherH = block(ctx, other, 0, 0, sideW - 60) + 52;
  card(PAD, otherY, sideW, otherH);
  put(other, PAD + 30, otherY + 26, sideW - 60);
  y += Math.max(pillarsH, palH + 18 + otherH) + 26;

  // สมดุลธาตุ และดาวพิเศษ: การ์ดเต็มความกว้างเรียงกันเหมือนหน้าเว็บ
  const wide = (paintCard) => { const h = paintCard(false); card(PAD, y, IN, h); if (draw) paintCard(true); y += h + 26; };
  const inX = PAD + 34, inW = IN - 68;
  wide((d) => {
    let t = y + 26;
    const p = (items, x, w, align = 'left', top = t) => block(ctx, items, x, top, w, { draw: d, align });
    t += p([heading('balance', 32, { extra: true })], inX, inW) + 14;
    const rows = c.balance.rows, rowH = 50, sumW = (inW * 0.34 - 16) / 2, barX = inX + inW * 0.34 + 40, barW = inX + inW - barX;
    const sums = [['ดิถีรวม', c.balance.self, 'ดิถี + ส่งเสริม'], ['บริวารรวม', c.balance.others, 'ถ่ายเท + ลาภ + ขุนนาง']]
      .map(([a, n, z]) => [T(a, 26, C.ink2), T(n, 52, C.ink, { weight: 700, lh: 1.25 }), T(z, 22, C.ink2)]);
    const sumH = Math.max(...sums.map((x) => block(ctx, x, 0, 0, sumW - 20))) + 36;
    const sumY = t + (rowH * rows.length - sumH) / 2;
    sums.forEach((x, i) => { const sx = inX + i * (sumW + 16); if (d) box(ctx, sx, sumY, sumW, sumH, 22, C.head); p(x, sx + 10, sumW - 20, 'center', sumY + 18); });
    const max = Math.max(1, ...rows.map((r) => r.total));
    rows.forEach((r, i) => {
      const top = t + i * rowH, trackX = barX + 235, trackW = barW - 235 - 165;
      p([{ size: 26, color: C.ink, runs: [{ t: FAMILY_TH[r.family] }, { t: `${ELEMENT_TH[r.element]} ${D.elements[r.element].hanzi}`, color: el(r.element), weight: 600 }] }], barX, 235, 'left', top + 5);
      p([{ size: 26, color: C.ink, runs: [{ t: `${r.power} × ${r.count} =` }, { t: String(r.total), weight: 700 }] }], barX + barW - 135, 160, 'left', top + 5);
      if (d) { box(ctx, trackX, top + 17, trackW, 16, 8, C.soft); if (r.total) box(ctx, trackX, top + 17, Math.max(16, trackW * r.total / max), 16, 8, el(r.element)); }
    });
    t += rowH * rows.length + 14;
    return t + p([T(NOTES.balance(c.balance.chars), 23, C.ink3)], inX, inW) + 24 - y;
  });
  wide((d) => {
    let t = y + 26;
    const p = (items, x, w, top) => block(ctx, items, x, top, w, { draw: d, align: 'left' });
    t += p([heading('stars', 32, { extra: true })], inX, inW, t) + 8;
    const gw = (inW - 80) / 3;
    const target = (ch) => { const b = BRANCHES.indexOf(ch); if (b >= 0) return branchRuns(b); const e = stemEl(STEMS.indexOf(ch)); return [{ t: ch, color: el(e), weight: 700, space: 8 }, { t: `${ELEMENT_TH[e]}${yinYang(STEMS.indexOf(ch))}` }]; };
    const hs = Object.entries(c.starTable).map(([g, list], i) => {
      const x = inX + i * (gw + 40), nameW = gw * 0.6 - 14;
      let top = t + p([T(STAR_TABLE_TH[g], 27, C.ink2, { weight: 700 })], x, gw, t) + 4;
      for (const s of list) {
        const name = [T(`${TABLE_STARS[s.key][1]} ${TABLE_STARS[s.key][0]}`, 24, C.ink)];
        const to = [s.targets.length ? { size: 24, color: C.ink, runs: s.targets.flatMap((ch, k) => [...(k ? [{ t: '·' }] : []), ...target(ch)]) } : T('ไม่มีสำหรับดิถีนี้', 23, C.ink3)];
        const h = Math.max(block(ctx, name, 0, 0, nameW), block(ctx, to, 0, 0, gw * 0.4 - 14));
        const full = h + (s.present ? 30 : 0) + 16;
        if (d && s.present) box(ctx, x, top + 1, gw, full - 2, 14, C.head); else if (d) { ctx.fillStyle = C.soft; ctx.fillRect(x, top, gw, 2); }
        p(name, x + 14, nameW, top + 8);
        p(to, x + gw * 0.6 + 4, gw * 0.4 - 14, top + 8);
        if (s.present) p([T('มีในดวง', 21, C.brand, { weight: 600, lh: 1.35 })], x + 14, gw - 28, top + 8 + h);
        top += full;
      }
      return top;
    });
    t = Math.max(...hs) + 14;
    return t + p([T(NOTES.stars, 23, C.ink3)], inX, inW, t) + 24 - y;
  });
  y += 14;

  // วัยจร ปีจร เดือนจร
  const title = (key, opts, hint) => { y += put([heading(key, 34, opts), ...(hint ? [T(hint, 23, C.ink3)] : [])], PAD, y, IN) + 10; };
  const thisYear = new Date().getFullYear();
  const headRow = (top, sub, { now, size = 27 }) => ({ head: now ? headFill : C.head, items: [T(top, size, now ? '#ffffff' : C.ink, { weight: 700, lh: 1.4 }), T(sub, 20, now ? '#ffffff' : C.ink2, { lh: 1.35 }), ...(now ? [T('ปัจจุบัน', 20, '#ffffff', { weight: 700, lh: 1.35 })] : [])] });
  const phase = (p, top, sub, { on = false, now = false, size = 27 } = {}) => ({
    border: on ? headFill : null,
    rows: [headRow(top, sub, { now, size }),
      { tint: el(stemEl(p.stem)), items: [T(god(p.god), 21, C.ink2, { lh: 1.35 })] },
      { tint: el(stemEl(p.stem)), items: [{ img: img.badges[p.stem], size: 60 }] },
      { tint: el(stemEl(p.stem)), items: [H(STEMS[p.stem], 54, el(stemEl(p.stem))), T(ELEMENT_TH[stemEl(p.stem)], 21, C.ink2, { lh: 1.35 })] },
      split, { tint: el(branchEl(p.branch)), items: [{ img: img.animals[p.branch], size: 60 }] },
      { tint: el(branchEl(p.branch)), items: [H(BRANCHES[p.branch], 54, el(branchEl(p.branch))), T(BRANCH_TH[p.branch][1], 21, C.ink2, { lh: 1.35 })] },
      { tint: el(branchEl(p.branch)), items: [T(god(p.branchGod), 21, C.ink2, { lh: 1.35 })] }, { tint: el(branchEl(p.branch)), items: [T(stage(p), 21, C.ink, { lh: 1.35 })] }],
  });
  const strip = (list, slots) => {
    const w = (IN - 10 * (slots - 1)) / slots;
    y += table(ctx, list, PAD + (slots - list.length) * (w + 10), y, w, { gap: 10, pad: 6, C, draw }) + 40;
  };
  const { luck } = c;
  const age = [luck.startYears ? `${luck.startYears} ปี` : '', luck.startMonths ? `${luck.startMonths} เดือน` : ''].filter(Boolean).join(' ') || 'แรกเกิด';
  title('luck', { note: `เริ่มเมื่ออายุ ${age}${luck.approx ? ' โดยประมาณ เพราะไม่ทราบเวลาเกิด' : ''}` }, `อ่านจากขวาไปซ้าย · ${NOTES.luck}`);
  const cells = luck.cycles.map((p, i) => phase(p, `อายุ ${p.age}`, `${be(p.from)}–${be(p.to)}`, { on: state.cycle === i, now: thisYear >= p.from && thisYear <= p.to })).reverse();
  if (luck.before.length) {
    const now = thisYear >= luck.before[0] && thisYear < luck.cycles[0].from;
    cells.push({ border: state.cycle === 'before' ? headFill : null, rows: [headRow('อายุ 1', `${be(luck.before[0])}–${be(luck.cycles[0].from - 1)}`, { now }), { fill: true, items: [T('ก่อนเข้า', 24, C.ink2), T('วัยจร', 24, C.ink2)] }] });
  }
  strip(cells, cells.length);
  const cycle = state.cycle === 'before' ? null : luck.cycles[state.cycle];
  const years = yearsAround(c, state.center);
  title('annual', { note: cycle ? `ปีที่เลือกอยู่ในวัยจรอายุ ${cycle.age}–${cycle.age + 9}` : NOTES.noLuck });
  strip(years.map((v) => phase(annualOf(v, c.dayMaster, window.Solar), be(v), `${v} · อายุ ${v - f.year + 1}`, { on: v === state.year, now: v === thisYear })).reverse(), 11);
  if (c.palaces.life) {
    title('annualLife', { extra: true, note: NOTES.annualLife });
    strip(years.map((v) => phase(annualLifeOf(c, v), be(v), `${v} · อายุ ${v - f.year + 1}`, { on: v === state.year, now: v === thisYear })).reverse(), 11);
  }
  const monthList = monthsAround(state.year, c.dayMaster, window.Solar);
  title('months', { note: `${[monthList[0], monthList[10]].map((m) => `${D.months[m.month - 1]} ${be(m.year)}`).join(' – ')}` });
  strip(monthList.map((m) => phase(m, D.months[m.month - 1], `${m.month}/${be(m.year)}`, { now: m.now, size: 25 })), 11);
  y -= 28;
  y += put([T(NOTES.months, 23, C.ink3)], PAD, y, IN) + 36;

  // ปฏิกิริยา: ภาพกดไม่ได้ จึงแสดงทุกคู่พร้อมกัน หนึ่งคู่ต่อหนึ่งแถว ลากเส้นระหว่างคอลัมน์ของเสาที่เกี่ยวข้อง
  title('acts', { note: 'หนึ่งแถวคือหนึ่งปฏิกิริยา เส้นเชื่อมเสาที่เกี่ยวข้องกัน' });
  const annual = annualOf(state.year, c.dayMaster, window.Solar);
  const acts = phaseInteractions(c, cycle, annual);
  const at = { ...c.pillars, luck: cycle, annual };
  const shown = ORDER.filter((k) => at[k]);
  const under = { luck: cycle ? `อายุ ${cycle.age}–${cycle.age + 9}` : '', annual: be(state.year) };
  const colW = 158, cellW = 142, chipW = 112, chipH = 58;
  const colX = (k) => PAD + 24 + shown.indexOf(k) * colW + colW / 2; // กึ่งกลางคอลัมน์ของเสา
  const sayX = PAD + 24 + shown.length * colW + 34, sayW = PAD + IN - 30 - sayX;
  const mini = shown.map((k) => [T(PILLAR_SHORT[k], 21, C.ink2, { lh: 1.4 }), H(STEMS[at[k].stem], 40, el(stemEl(at[k].stem))), H(BRANCHES[at[k].branch], 40, el(branchEl(at[k].branch))),
    T(BRANCH_TH[at[k].branch][1], 21, C.ink2, { lh: 1.4 }), ...(under[k] ? [T(under[k], 19, C.ink3, { lh: 1.4 })] : [])]);
  const miniH = Math.max(...mini.map((x) => block(ctx, x, 0, 0, cellW - 12))) + 20;
  card(PAD, y, IN, miniH + 40);
  mini.forEach((x, i) => {
    const left = colX(shown[i]) - cellW / 2;
    if (draw) { ctx.setLineDash(under[shown[i]] ? [8, 7] : []); box(ctx, left, y + 20, cellW, miniH, 18, null, C.line, 2); ctx.setLineDash([]); }
    put(x, left + 6, y + 30, cellW - 12, 'center');
  });
  const legend = Object.entries(STAR_GROUP).flatMap(([k, t]) => [{ size: 25, color: C.ink, weight: 600, runs: [{ t, dot: C[k] }] }, { gap: 6 }]);
  put(legend, sayX, y + 20 + (miniH - block(ctx, legend, 0, 0, sayW)) / 2, sayW);
  y += miniH + 40 + 24;
  for (const [key, name] of Object.entries(ACT_GROUP_TH)) {
    const list = [...acts[key]].sort((a, b) => INTERACTION_ORDER.indexOf(a.type) - INTERACTION_ORDER.indexOf(b.type));
    y += put([{ size: 28, color: C.ink, weight: 700, runs: [{ t: name }, { t: list.length ? `พบ ${list.length}` : 'ไม่พบ', size: 24, weight: 500, color: C.ink2 }] }], PAD, y, IN) + 10;
    if (!list.length) { y += put([T(key === 'luck' && !cycle ? NOTES.noLuck : NOTES.noActs, 24, C.ink3)], PAD, y, IN) + 24; continue; }
    const used = shown.filter((k) => (key === 'natal' ? !(k in under) : key === 'luck' ? k !== 'annual' : true));
    const rows = list.map((x) => {
      const [, label, tone, say] = INTERACTIONS[x.type];
      const text = [{ size: 25, color: C.ink, weight: 700, runs: [{ t: label, dot: C[tone] }] }, T(say(x.parts[0].char, x.parts[1].char, x.element ? ELEMENT_TH[x.element] : ''), 23, C.ink2, { lh: 1.5 })];
      const textH = block(ctx, text, 0, 0, sayW);
      return { x, text, textH, tone: C[tone], h: Math.max(chipH, textH) + 26 };
    });
    const headH = 46, total = headH + rows.reduce((a, r) => a + r.h, 0) + 8;
    card(PAD, y, IN, total);
    for (const k of used) put([T(PILLAR_SHORT[k], 21, C.ink2, { weight: 600 })], colX(k) - colW / 2, y + 9, colW, 'center');
    let top = y + headH;
    for (const r of rows) {
      const mid = top + r.h / 2;
      if (draw) {
        ctx.fillStyle = C.soft; ctx.fillRect(PAD + 2, top, IN - 4, 2);
        const cells = [...r.x.parts].sort((a, b) => ORDER.indexOf(a.at) - ORDER.indexOf(b.at));
        // จุดจางบอกคอลัมน์ของเสาที่ไม่เกี่ยวกับแถวนี้ เว้นช่วงที่เส้นลากผ่าน
        for (const k of used) if (colX(k) < colX(cells[0].at) || colX(k) > colX(cells[cells.length - 1].at)) { ctx.fillStyle = C.line; ctx.beginPath(); ctx.arc(colX(k), mid, 5, 0, 7); ctx.fill(); }
        ctx.strokeStyle = r.tone; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(colX(cells[0].at), mid); ctx.lineTo(colX(cells[cells.length - 1].at), mid); ctx.stroke();
        for (const p of cells) {
          const left = colX(p.at) - chipW / 2, isStem = STEMS.includes(p.char);
          box(ctx, left, mid - chipH / 2, chipW, chipH, 16, C.card);
          ctx.globalAlpha = 0.13; box(ctx, left, mid - chipH / 2, chipW, chipH, 16, el(p.element)); ctx.globalAlpha = 1;
          box(ctx, left, mid - chipH / 2, chipW, chipH, 16, null, r.tone, 3);
          ctx.drawImage(isStem ? img.badges[STEMS.indexOf(p.char)] : img.animals[BRANCHES.indexOf(p.char)], left + 10, mid - 21, 42, 42);
          block(ctx, [H(p.char, 36, el(p.element), { lh: 1.2 })], left + 54, mid - 22, 50, { draw: true });
        }
      }
      put(r.text, sayX, mid - r.textH / 2, sayW);
      top += r.h;
    }
    y += total + 26;
  }
  y += 8;

  // ท้ายภาพ
  put([T(NOTES.source, 22, C.ink3), T('เป็นการตีความตามตำราเพื่อสำรวจตัวเอง ไม่ใช่คำทำนาย', 22, C.ink3)], PAD + 900, y + 32, IN - 900);
  return footer(ctx, { C, img, y, width: IN, path: '/full-bazi-chart/', textWidth: 760, draw });
}

export const renderChart = (state) => renderJpg(paint, state, W);
