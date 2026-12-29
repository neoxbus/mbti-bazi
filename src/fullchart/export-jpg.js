// วาดผังฉบับเต็มเป็นภาพ JPG จากข้อมูลดวงโดยตรง (ไม่ใช่ถ่ายหน้าจอ) ทุกเครื่องจึงได้ภาพเดียวกัน
import { STEMS, BRANCHES, ELEMENTS, stemElement, branchElement, isYang } from '../bazi/engine.js';
import { hm } from '../bazi/form.js';
import { ELEMENT_TH, BRANCH_TH, NAYIN, STARS, INTERACTIONS, INTERACTION_ORDER } from '../bazi/text.js';
import { annualOf, yearsAround, monthsAround, phaseInteractions } from './chart.js';
import { zodiacArt } from './zodiac-art.js';
import { stemArt } from '../badges/badge-art.js';
import {
  STAGES, PILLAR_SHORT, PILLAR_HAN, PALACE_TH, ROW_TH, SECTION_TH, FAMILY_TH, OTHER_TH, STAR_TABLE_TH, ACT_GROUP_TH,
} from './text.js';

const D = window.__FC__;
const FILE = 'full-bazi-chart.jpg';
const W = 2000;
const PAD = 56;
const IN = W - PAD * 2;
const MAX_H = 8000; // กว้าง × สูงไม่เกิน 16 ล้านพิกเซล ตามที่ iPhone วาดได้
const FONT = "'IBM Plex Sans Thai Looped', 'IBM Plex Sans Thai', 'Noto Sans SC', sans-serif";
const HANZI = "'Noto Sans SC', sans-serif";

const THEMES = {
  light: {
    bg: '#f6f4fb', card: '#ffffff', head: '#f2eff9', line: '#cbc5df', soft: '#e0dbee', ink: '#1a1830', ink2: '#43465e', ink3: '#62677f', brand: '#6136c9',
    wood: '#0a7257', fire: '#c42357', earth: '#8c5a06', metal: '#536072', water: '#2456bd', good: '#0b7f58', mix: '#865c00', care: '#b93434',
  },
  dark: {
    bg: '#111321', card: '#181b2e', head: '#1f2239', line: '#363a5e', soft: '#282c49', ink: '#f1eef8', ink2: '#c5d0e0', ink3: '#9aa2bf', brand: '#bba6f7',
    wood: '#42cda6', fire: '#f05a83', earth: '#e9a84c', metal: '#c5d0e0', water: '#538beb', good: '#4fd6a0', mix: '#e8be6a', care: '#e07a7a',
  },
};

const ORDER = ['annual', 'luck', 'hour', 'day', 'month', 'year'];
const be = (y) => y + 543;
const stemEl = (s) => ELEMENTS[stemElement(s)];
const branchEl = (b) => ELEMENTS[branchElement(b)];
const yinYang = (i) => (isYang(i) ? 'หยาง' : 'หยิน');
const god = (g) => `${D.gods[g].thai} ${D.gods[g].hanzi}`;
const pair = ([han, thai]) => [thai, han].filter(Boolean).join(' ');
const nayin = (p) => { const n = NAYIN[Math.floor(p.index / 2)]; return `${n[1]} ${n[0]}`; };
const stage = (p) => pair(STAGES[p.stage]);

/* ---------- ตัดบรรทัดและวาดข้อความ ---------- */

const words = (() => {
  const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
  const memo = new Map();
  return (t) => {
    if (!memo.has(t)) {
      // คำจีนติดกันห้ามแยก ส่วนไทยตัดตามคำถ้าเบราว์เซอร์รองรับ
      memo.set(t, t.split(/(\p{Script=Han}+|\s+)/u).filter(Boolean).flatMap((x) => (!seg || /^(\p{Script=Han}|\s)/u.test(x) ? [x] : [...seg.segment(x)].map((s) => s.segment))));
    }
    return memo.get(t);
  };
})();

const fontOf = (o) => `${o.weight || 400} ${o.size}px ${o.hanzi ? HANZI : FONT}`;

function wrap(ctx, o, width) {
  ctx.font = fontOf(o);
  const lines = [];
  let line = '';
  for (const w of words(String(o.t))) {
    if (line.trim() && ctx.measureText((line + w).trimEnd()).width > width) { lines.push(line.trim()); line = w.trimStart(); } else line += w;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

// บล็อกคือรายการของ { t, size } หรือ { img, size } หรือ { chips: [{ img, t }], size } หรือ { cols: [บล็อก] } หรือ { gap } วางซ้อนจากบนลงล่าง คืนความสูงที่ใช้
function block(ctx, items, x, y, width, { draw = false, align = 'center' } = {}) {
  let top = y;
  for (const o of items) {
    if (o.gap) top += o.gap;
    if (o.cols) {
      const w = width / o.cols.length;
      top += Math.max(...o.cols.map((c, i) => block(ctx, c, x + i * w, top, w, { draw, align })));
    } else if (o.chips) {
      // ภาพเล็กคู่ข้อความเรียงต่อกัน ขึ้นบรรทัดใหม่เมื่อเต็มความกว้าง (ชิดซ้าย)
      ctx.font = fontOf(o);
      const lh = o.size * 1.7, side = o.size * 1.35;
      let left = x;
      for (const c of o.chips) {
        const w = side + 7 + ctx.measureText(c.t).width;
        if (left > x && left + w > x + width) { left = x; top += lh; }
        if (draw) {
          ctx.drawImage(c.img, left, top + (lh - side) / 2, side, side);
          ctx.fillStyle = o.color;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(c.t, left + side + 7, top + lh * 0.5 + o.size * 0.34);
        }
        left += w + 20;
      }
      top += lh;
    } else if (o.img) {
      if (draw) ctx.drawImage(o.img, align === 'center' ? x + (width - o.size) / 2 : x, top, o.size, o.size);
      top += o.size;
    } else if (o.t !== undefined) {
      const side = o.dot ? o.size * 0.75 : 0;
      const lh = o.size * (o.lh || 1.5);
      for (const [i, line] of wrap(ctx, o, width - side).entries()) {
        if (draw) {
          const w = ctx.measureText(line).width;
          const left = align === 'center' ? x + (width - w + side) / 2 : x + side;
          ctx.fillStyle = o.color;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(line, left, top + lh * 0.5 + o.size * 0.34);
          if (o.dot && i === 0) { ctx.fillStyle = o.dot; ctx.beginPath(); ctx.arc(left - o.size * 0.45, top + lh * 0.5, o.size * 0.22, 0, 7); ctx.fill(); }
        }
        top += lh;
      }
    }
  }
  return top - y;
}

function box(ctx, x, y, w, h, r, fill, stroke, lw = 2) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  for (const [a, b, c, d] of [[x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y], [x, y, x + w, y]]) ctx.arcTo(a, b, c, d, r);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

// คอลัมน์ที่แถวตรงกันทุกช่อง: cols = [{ rows: [{ items, tint, head, join }], border }]
function table(ctx, cols, x, y, w, { gap, pad, C, draw, rules = false }) {
  const n = Math.max(...cols.map((c) => c.rows.length));
  const heights = Array.from({ length: n }, (_, r) => Math.max(0, ...cols.map((c) => (c.rows[r] && !c.rows[r].fill ? block(ctx, c.rows[r].items, 0, 0, w - 12) + pad * 2 : 0))));
  const total = heights.reduce((a, b) => a + b, 0);
  if (draw) {
    cols.forEach((c, i) => {
      const left = x + i * (w + gap);
      ctx.save();
      box(ctx, left, y, w, total, 20, C.card);
      ctx.clip();
      let top = y;
      c.rows.forEach((row, r) => {
        const h = row.fill ? total - (top - y) : heights[r];
        if (row.head) { ctx.fillStyle = row.head; ctx.fillRect(left, top, w, h); }
        if (row.tint) { ctx.globalAlpha = row.deep || 0.11; ctx.fillStyle = row.tint; ctx.fillRect(left, top, w, h); ctx.globalAlpha = 1; }
        if (rules && r && !row.join) { ctx.fillStyle = C.soft; ctx.fillRect(left, top, w, 2); }
        const used = block(ctx, row.items, 0, 0, w - 12);
        block(ctx, row.items, left + 6, top + (row.top ? pad : (h - used) / 2), w - 12, { draw: true });
        top += h;
      });
      ctx.restore();
      box(ctx, left, y, w, total, 20, null, c.border || C.line, c.border ? 5 : 2);
    });
  }
  return total;
}

/* ---------- รูปภาพ ---------- */

async function svgImage(svg, w, h) {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" `))}`;
  await img.decode();
  return img;
}

async function loadImages(C) {
  const animals = await Promise.all(BRANCHES.map((_, i) => svgImage(zodiacArt(i), 260, 260)));
  const badges = await Promise.all(STEMS.map((_, i) => svgImage(stemArt(i), 260, 260)));
  const large = await Promise.all(STEMS.map((_, i) => svgImage(stemArt(i, 'large'), 264, 264)));
  let logo = null;
  try { logo = new Image(); logo.src = '/assets/brand/destiny-code-logo.webp'; await logo.decode(); } catch { logo = null; } // ไม่มีโลโก้ก็ยังบันทึกผังได้
  return { animals, badges, large, logo };
}

/* ---------- ทั้งผัง ---------- */

function paint(ctx, state, C, img, draw) {
  const { chart: c, form: f } = state;
  const el = (e) => C[e];
  const T = (t, size, color = C.ink, more) => ({ t, size, color, ...more });
  const H = (t, size, color) => T(t, size, color, { hanzi: true, weight: 700, lh: 1.2 });
  const put = (items, x, y, w, align = 'left') => block(ctx, items, x, y, w, { draw, align });
  const card = (x, y, w, h) => draw && box(ctx, x, y, w, h, 24, C.card, C.line);
  let y = PAD;

  // หัวผัง
  y += put([T('Full BaZi Chart Plotting', 56, C.ink, { weight: 700, lh: 1.35 })], PAD, y, IN);
  const l = c.lunarDate;
  y += put([T([
    `${f.day} ${D.months[f.month - 1]} พ.ศ. ${be(f.year)} (${f.year})${f.knowTime ? ` เวลา ${hm(c.time.local)} น.` : ' ไม่ทราบเวลาเกิด'}`,
    `วันจีน ${l.day} เดือน ${l.leap ? 'อธิกมาส ' : ''}${l.month} ปี ${l.year}`,
    f.knowTime && c.time.used ? `เวลาสุริยะ ${hm(c.time.solar)} น.` : '', f.gender === 'male' ? 'ชาย' : 'หญิง', f.place.name,
  ].filter(Boolean).join('  ·  '), 28, C.ink2)], PAD, y, IN);
  if (c.nearTerm) y += put([T('เกิดใกล้รอยต่อเดือนปาจื้อ ถ้าเวลาเกิดคลาดไป เสาเดือนหรือเสาปีอาจเปลี่ยน', 25, C.care, { weight: 600 })], PAD, y, IN);
  y += 26;

  // สี่เสา (ขวา) เรือนและค่าอื่น (ซ้าย)
  const sideW = 610;
  const pw = (IN - sideW - 26 - 14 * 3) / 4;
  const lab = (key) => T(ROW_TH[key][1], 21, C.ink3);
  const val = (t) => T(t, 27, C.ink, { weight: 600 });
  const half = (key, tint) => ({ tint, deep: 0.24, items: [T(pair(ROW_TH[key]), 22, C.ink2, { weight: 600, lh: 1.2 })] });
  const split = { head: C.bg, items: [] }; // ร่องคั่นราศีบนกับราศีล่าง
  const headFill = C === THEMES.light ? '#7a45cf' : '#8056e8';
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
        { tint: el(branchEl(p.branch)), top: true, items: [lab('hidden'), { cols: p.hidden.map((h) => [H(STEMS[h.stem], 46, el(stemEl(h.stem))), T(ELEMENT_TH[stemEl(h.stem)], 21, C.ink2), T(D.gods[h.god].thai, 21, C.ink2, { lh: 1.35 })]) }] },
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
  const branchName = (b) => `${BRANCHES[b]} ${BRANCH_TH[b][1]} (${ELEMENT_TH[branchEl(b)]})`;
  const fact = (title, value, dot) => [T(title, 25, C.ink2, { gap: 14 }), T(value, 30, C.ink, { weight: 600, dot })];
  const elName = (e) => `ธาตุ${ELEMENT_TH[e]} ${D.elements[e].hanzi}`;
  const other = [T(SECTION_TH.other[1], 32, C.ink, { weight: 700 }),
    ...fact(pair(OTHER_TH.void), c.voids.map(branchName).join('  ·  ')),
    ...fact(`${pair(OTHER_TH.treasury)} *`, branchName(c.treasury)),
    ...fact(`${pair(OTHER_TH.child)} *`, elName(c.child), el(c.child)),
    ...fact(`ธาตุที่ช่วย 用神${c.strength.borderline || !f.knowTime ? ' (ประเมินเบื้องต้น)' : ''}`, elName(c.strength.useful), el(c.strength.useful)),
    ...(f.knowTime ? [] : [T('เรือนกายและลัคนาต้องใช้เวลาเกิด จึงไม่แสดง', 23, C.ink3, { gap: 16 })])];
  const otherY = y + palH + 18;
  const otherH = block(ctx, other, 0, 0, sideW - 60) + 52;
  card(PAD, otherY, sideW, otherH);
  put(other, PAD + 30, otherY + 26, sideW - 60);
  y += Math.max(pillarsH, palH + 18 + otherH) + 26;

  // สมดุลธาตุ และดาวพิเศษ
  const starW = IN - sideW - 26;
  const bal = (d) => {
    const x = PAD + 30, w = sideW - 60;
    let t = y + 26;
    const p = (items, px, pw2, align) => block(ctx, items, px, t, pw2, { draw: d, align: align || 'left' });
    t += p([T(`${pair(SECTION_TH.balance)} *`, 32, C.ink, { weight: 700 })], x, w) + 8;
    t += p([{ cols: [['ดิถีรวม', c.balance.self, 'ดิถี + ส่งเสริม'], ['บริวารรวม', c.balance.others, 'ถ่ายเท + ลาภ + ขุนนาง']].map(([a, n, z]) => [T(a, 26, C.ink2), T(n, 56, C.ink, { weight: 700, lh: 1.25 }), T(z, 21, C.ink3)]) }], x, w, 'center') + 14;
    const max = Math.max(1, ...c.balance.rows.map((r) => r.total));
    for (const r of c.balance.rows) {
      const h = p([T(`${FAMILY_TH[r.family]} ${ELEMENT_TH[r.element]} ${D.elements[r.element].hanzi}`, 25, el(r.element), { weight: 600 })], x, 215);
      p([T(`${r.power} × ${r.count} = ${r.total}`, 25, C.ink)], x + w - 125, 130);
      if (d) { box(ctx, x + 215, t + h / 2 - 7, w - 355, 14, 7, C.soft); if (r.total) box(ctx, x + 215, t + h / 2 - 7, Math.max(14, (w - 355) * r.total / max), 14, 7, el(r.element)); }
      t += h + 8;
    }
    return t + p([T(`กำลังตามฤดูเกิด (1–5) คูณจำนวนที่พบใน ${c.balance.chars} อักษร`, 21, C.ink3)], x, w) + 24 - y;
  };
  const stars = (d) => {
    const x = PAD + sideW + 26 + 30, w = starW - 60, gw = (w - 48) / 3;
    const h1 = block(ctx, [T(`${pair(SECTION_TH.stars)} *`, 32, C.ink, { weight: 700 })], x, y + 26, w, { draw: d, align: 'left' }) + 34;
    const target = (ch) => { const b = BRANCHES.indexOf(ch); const s = STEMS.indexOf(ch); return b >= 0 ? `${ch} ${BRANCH_TH[b][1]}` : `${ch} ${ELEMENT_TH[stemEl(s)]}${yinYang(s)}`; };
    const hs = Object.entries(c.starTable).map(([g, list], i) => block(ctx, [T(STAR_TABLE_TH[g], 27, C.ink2, { weight: 700 }),
      ...list.flatMap((s) => [T(`${STARS[s.key][1]} ${STARS[s.key][0]}`, 24, C.ink, { gap: 9, weight: s.present ? 700 : 400 }),
        T(`${s.targets.map(target).join(' · ') || 'ไม่มีสำหรับดิถีนี้'}${s.present ? '  มีในดวง' : ''}`, 23, s.present ? C.brand : C.ink3, { weight: s.present ? 700 : 400, lh: 1.35 })])], x + i * (gw + 24), y + h1, gw, { draw: d, align: 'left' }));
    return h1 + Math.max(...hs) + 26;
  };
  const midH = Math.max(bal(false), stars(false));
  card(PAD, y, sideW, midH);
  card(PAD + sideW + 26, y, starW, midH);
  if (draw) { bal(true); stars(true); }
  y += midH + 40;

  // วัยจร ปีจร เดือนจร
  const title = (t, note) => { y += put([T(t, 34, C.ink, { weight: 700 }), T(note, 24, C.ink2)], PAD, y, IN) + 10; };
  const phase = (p, top, sub, { on = false, size = 27 } = {}) => ({
    border: on ? headFill : null,
    rows: [{ head: on ? headFill : C.head, items: [T(top, size, on ? '#ffffff' : C.ink, { weight: 700, lh: 1.4 }), T(sub, 20, on ? '#ffffff' : C.ink2, { lh: 1.35 })] },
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
  title(pair(SECTION_TH.luck), `เริ่มเมื่ออายุ ${age}${luck.approx ? ' โดยประมาณ' : ''} · อ่านจากขวาไปซ้าย · อายุนับแบบจีน`);
  strip(luck.cycles.map((p, i) => phase(p, `อายุ ${p.age}`, `${be(p.from)}–${be(p.to)}`, { on: state.cycle === i })).reverse(), luck.cycles.length);
  const cycle = state.cycle === 'before' ? null : luck.cycles[state.cycle];
  const years = yearsAround(c, state.center);
  title(pair(SECTION_TH.annual), cycle ? `ปีที่เลือกอยู่ในวัยจรอายุ ${cycle.age}–${cycle.age + 9}` : 'ปีที่เลือกยังไม่เข้าวัยจรแรก');
  strip(years.map((v) => phase(annualOf(v, c.dayMaster, window.Solar), be(v), `${v} · อายุ ${v - f.year + 1}`, { on: v === state.year })).reverse(), 11);
  const monthList = monthsAround(state.year, c.dayMaster, window.Solar);
  title(pair(SECTION_TH.months), `${[monthList[0], monthList[10]].map((m) => `${D.months[m.month - 1]} ${be(m.year)}`).join(' – ')} · เปลี่ยนที่สารทต้นเดือน ราววันที่ 4–8`);
  strip(monthList.map((m) => phase(m, D.months[m.month - 1], `${m.month}/${be(m.year)}`, { on: m.now, size: 25 })), 11);

  // ปฏิกิริยา
  title(pair(SECTION_TH.acts), `วัยจร${cycle ? `อายุ ${cycle.age}–${cycle.age + 9}` : 'ยังไม่เริ่ม'} และปีจร พ.ศ. ${be(state.year)}`);
  const acts = phaseInteractions(c, cycle, annualOf(state.year, c.dayMaster, window.Solar));
  const aw = (IN - 36) / 3;
  const lists = Object.entries(ACT_GROUP_TH).map(([k, t]) => [T(`${t} (${acts[k].length})`, 28, C.ink, { weight: 700 }),
    ...(acts[k].length ? [...acts[k]].sort((a, b) => INTERACTION_ORDER.indexOf(a.type) - INTERACTION_ORDER.indexOf(b.type)).flatMap((x) => [
      T(INTERACTIONS[x.type][1] + (x.element ? ` · ธาตุ${ELEMENT_TH[x.element]}` : ''), 25, C.ink, { weight: 600, dot: C[INTERACTIONS[x.type][2]], gap: 9, lh: 1.4 }),
      { size: 24, color: C.ink2, chips: [...x.parts].sort((a, b) => ORDER.indexOf(a.at) - ORDER.indexOf(b.at)).map((p) => ({ t: `${PILLAR_SHORT[p.at].replace(' (ดิถี)', '')} ${p.char}`, img: STEMS.includes(p.char) ? img.badges[STEMS.indexOf(p.char)] : img.animals[BRANCHES.indexOf(p.char)] })) }])
      : [T(k === 'luck' && !cycle ? 'ยังไม่เข้าวัยจรแรก' : 'ไม่พบปฏิกิริยาเด่น', 24, C.ink3)])]);
  const actH = Math.max(...lists.map((x) => block(ctx, x, 0, 0, aw - 52))) + 48;
  lists.forEach((x, i) => { card(PAD + i * (aw + 18), y, aw, actH); put(x, PAD + i * (aw + 18) + 26, y + 24, aw - 52); });
  y += actH + 34;

  // ท้ายภาพ
  if (draw) {
    ctx.fillStyle = C.line;
    ctx.fillRect(PAD, y, IN, 2);
    if (img.logo) {
      const s = 88, bw = s * 1.57, bh = bw * img.logo.naturalHeight / img.logo.naturalWidth;
      ctx.save();
      ctx.beginPath(); ctx.arc(PAD + s / 2, y + 24 + s / 2, s / 2, 0, 7); ctx.clip();
      ctx.drawImage(img.logo, PAD + (s - bw) / 2, y + 24 + (s - bh) * 0.15, bw, bh);
      ctx.restore();
    }
  }
  put([T('BaZi × MBTI โดย Destiny Code', 30, C.ink, { weight: 700, lh: 1.45 }), T(`${window.location.host}/full-bazi-chart/`, 25, C.brand, { lh: 1.45 })], PAD + 108, y + 28, 760);
  put([T('สี่เสา วัยจร ปีจร เดือนจร และวันจีนคำนวณด้วย lunar-javascript 1.8.2 ส่วนที่เหลือ รวมทั้งที่มี * เว็บนี้คำนวณตามกติกามาตรฐาน', 22, C.ink3), T('เป็นการตีความตามตำราเพื่อสำรวจตัวเอง ไม่ใช่คำทำนาย', 22, C.ink3)], PAD + 900, y + 32, IN - 900);
  return Math.ceil(y + 24 + 88 + 36);
}

// ผืนผ้าใบจำลอง: เก็บข้อความกับฟอนต์ที่จะใช้ เพื่อสั่งโหลดเฉพาะที่จำเป็นก่อนวาดจริง
async function loadFonts(state, C, img) {
  const ctx = document.createElement('canvas').getContext('2d');
  const used = new Map();
  const measure = ctx.measureText.bind(ctx);
  ctx.measureText = (t) => { used.set(ctx.font, (used.get(ctx.font) || '') + t); return measure(t); };
  paint(ctx, state, C, img, false);
  await Promise.all([...used].map(([font, text]) => document.fonts.load(font, [...new Set(text)].join(''))));
}

export async function renderChart(state, theme) {
  const C = THEMES[theme];
  const img = await loadImages(C);
  await loadFonts(state, C, img);
  const canvas = document.createElement('canvas');
  const probe = document.createElement('canvas').getContext('2d');
  const height = paint(probe, state, C, img, false);
  if (height > MAX_H) throw new Error('ภาพสูงเกินขนาดที่โทรศัพท์วาดได้');
  canvas.width = W;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, height);
  paint(ctx, state, C, img, true);
  return canvas;
}

export async function saveJpg(canvas, wanted = () => true) {
  const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.92));
  if (!wanted()) return 'cancelled';
  if (!blob) throw new Error('สร้างไฟล์ภาพไม่ได้');
  const file = new File([blob], FILE, { type: 'image/jpeg' });
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (e) {
      if (e.name === 'AbortError') return 'cancelled'; // ผู้ใช้ปิดหน้าต่างแชร์เอง
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = FILE;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return 'downloaded';
}
