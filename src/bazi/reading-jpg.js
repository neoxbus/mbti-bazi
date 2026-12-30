// วาดคำอ่านของหน้าถอดรหัสปาจื้อเป็นภาพ JPG ครบทุกแท็บ สีและภาพสัญลักษณ์ชุดเดียวกับผังเต็ม
import { STEMS, BRANCHES, ELEMENTS, hiddenStems, stemElement, branchElement, isYang, godOf } from './engine.js';
import { ELEMENT_TH, BRANCH_TH, PILLAR_TH, NAYIN, STRENGTH, STARS, STAR_GROUP, USEFUL_TIP, INTERACTIONS, INTERACTION_ORDER } from './text.js';
import { PAD, block, box, table, words, footer, renderJpg } from './jpg-kit.js';

const D = window.__BZ__;
const W = 1400; // แคบกว่าผังเต็ม เพราะเป็นคำอ่าน ตัวหนังสือจึงใหญ่พออ่านบนโทรศัพท์
const IN = W - PAD * 2;
const HEAD = '#7a45cf';
const stemEl = (s) => ELEMENTS[stemElement(s)];
const branchEl = (b) => ELEMENTS[branchElement(b)];
const yinYang = (i) => (isYang(i) ? 'หยาง' : 'หยิน');
const god = (g) => D.gods[g].thai;

// view = { chart, facts, near, pattern, summary, start, over: [{ at, note, ...เสา }], luck, years, says, phaseActs, order }
// summary กับ says เป็น HTML ชุดเดียวกับที่หน้าเว็บแสดง
function paint(ctx, view, C, img, draw) {
  const c = view.chart;
  const dm = c.dayMaster;
  const me = D.stems[dm];
  const s = c.strength;
  const el = (e) => C[e];
  const T = (t, size, color = C.ink, more) => ({ t, size, color, ...more });
  const H = (t, size, color) => T(t, size, color, { hanzi: true, weight: 700, lh: 1.2 });
  const put = (items, x, y, w, align = 'left', d = draw) => block(ctx, items, x, y, w, { draw: d, align });
  const wash = (x, y, w, h, r, color, deep = 0.11) => { ctx.globalAlpha = deep; box(ctx, x, y, w, h, r, color); ctx.globalAlpha = 1; };
  // HTML → ย่อหน้าที่มีตัวหนาปนได้ ตัดบรรทัดทีละคำ
  const rich = (html, size, color = C.ink2) => [...new DOMParser().parseFromString(html, 'text/html').querySelectorAll('p')].flatMap((p, i) => {
    const runs = [];
    const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const bold = walk.currentNode.parentElement.closest('b');
      for (const w of words(walk.currentNode.textContent.replace(/\s+/g, ' '))) {
        if (w === ' ') { if (runs.length) runs[runs.length - 1].space = size * 0.27; } else runs.push({ t: w, space: 0, ...(bold ? { weight: 700, color: C.ink } : {}) });
      }
    }
    return [...(i ? [{ gap: 14 }] : []), { size, color, lh: 1.65, runs }];
  });
  let y = PAD;
  const title = (t, note) => { y += put([{ size: 38, color: C.ink, weight: 700, runs: [{ t, space: 16 }, ...(note ? [{ t: note, size: 26, weight: 500, color: C.ink2 }] : [])] }], PAD, y, IN) + 12; };
  // การ์ดเรียงเป็นแถว สูงเท่ากันทั้งแถว: cards = [(x, y, กว้าง, วาดไหม) => ความสูง]
  const grid = (cards, n) => {
    const gap = 20, w = (IN - gap * (n - 1)) / n;
    for (let i = 0; i < cards.length; i += n) {
      const row = cards.slice(i, i + n);
      const h = Math.max(...row.map((f) => f(0, 0, w - 60, false))) + 52;
      if (draw) row.forEach((f, k) => { const x = PAD + k * (w + gap); box(ctx, x, y, w, h, 24, C.card, C.line); f(x + 30, y + 26, w - 60, true); });
      y += h + gap;
    }
  };

  // หัวภาพ
  y += put([T('ดวงปาจื้อของคุณ', 54, C.ink, { weight: 700, lh: 1.4 }), T(view.facts, 28, C.ink2, { lh: 1.6 }), ...(view.near ? [T(view.near, 26, C.care, { weight: 600, gap: 8, lh: 1.6 })] : [])], PAD, y, IN) + 28;

  // ธาตุประจำตัว
  {
    const mine = el(stemEl(dm)), x = PAD + 40, w = IN - 80, side = 250, bx = x + side + 40, bw = w - side - 40;
    const about = [T('ธาตุประจำตัว (日主)', 26, C.ink3), T(`${me.name} ${STEMS[dm]}`, 52, mine, { weight: 700, lh: 1.4 }), T(me.side, 29, C.ink2, { lh: 1.6 })];
    const aboutH = block(ctx, about, 0, 0, bw);
    const meterH = 128;
    const topH = Math.max(side, aboutH + 22 + meterH);
    const uses = [[s.useful, 'ธาตุที่ช่วยปรับสมดุล', '用神'], [s.helper, 'ธาตุที่หนุนอีกแรง', '喜神'], [s.watch, 'ธาตุที่ไม่ควรมากเกิน', '忌神']];
    const uw = (w - 40) / 3, uh = 138;
    const tip = [{ size: 27, color: C.ink2, lh: 1.65, runs: [{ t: `ลองเติมธาตุ${ELEMENT_TH[s.useful]}:`, weight: 700, color: C.ink, space: 8 }, ...words(USEFUL_TIP[s.useful]).map((t) => ({ t, space: 0 }))] },
      ...(s.borderline || view.noHour ? [T(`${s.borderline ? 'ดวงนี้ใกล้จุดสมดุล' : 'ดวงนี้ยังไม่มีเสาเวลา'} ธาตุที่ช่วยจึงเป็นการประเมินเบื้องต้นเท่านั้น`, 24, C.ink3, { gap: 4 })] : [])];
    const tipH = block(ctx, tip, 0, 0, w);
    const pat = [T('โครงสร้างหลัก (格局)', 25, C.ink3), T(`${view.pattern[1]} ${view.pattern[0]}`, 34, C.ink, { weight: 700 }), T(view.pattern[2], 27, C.ink2, { lh: 1.65 })];
    const patH = block(ctx, pat, 0, 0, w);
    const total = 40 + topH + 32 + uh + 20 + tipH + 26 + 2 + 22 + patH + 34;
    if (draw) {
      box(ctx, PAD, y, IN, total, 28, C.card);
      wash(PAD, y, IN, total, 28, mine, 0.07);
      box(ctx, PAD, y, IN, total, 28, null, mine, 3);
      ctx.drawImage(img.large[dm], x, y + 40, side, side);
      put(about, bx, y + 40, bw);
      const my = y + 40 + aboutH + 22;
      put([T('ความแข็งแรงของธาตุประจำตัว', 26, C.ink2)], bx, my, bw);
      const level = [T(STRENGTH[s.level][0], 29, C.ink, { weight: 700, lh: 1.35 })];
      ctx.font = `700 29px 'IBM Plex Sans Thai Looped', 'IBM Plex Sans Thai', 'Noto Sans SC', sans-serif`;
      put(level, bx + bw - ctx.measureText(STRENGTH[s.level][0]).width - 2, my, 300);
      const by = my + 54;
      box(ctx, bx, by, bw, 18, 9, C.card);
      const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      g.addColorStop(0, `${mine}30`); g.addColorStop(1, mine);
      box(ctx, bx, by, bw, 18, 9, g);
      box(ctx, bx + bw * Math.min(98, Math.max(2, s.position)) / 100 - 8, by - 10, 16, 38, 8, C.ink, '#ffffff', 4);
      STRENGTH.forEach((l, i) => put([T(l[0], 23, i === s.level ? C.ink : C.ink3, { weight: i === s.level ? 700 : 400 })], bx + i * bw / 5, by + 34, bw / 5, 'center'));
      const uy = y + 40 + topH + 32;
      uses.forEach(([e, name, han], i) => {
        const ux = x + i * (uw + 20);
        box(ctx, ux, uy, uw, uh, 22, C.card);
        wash(ux, uy, uw, uh, 22, el(e), 0.16);
        ctx.drawImage(img.elements[e], ux + 14, uy + 23, 92, 92);
      });
    }
    const uy = y + 40 + topH + 32;
    uses.forEach(([e, name, han], i) => {
      const items = [T(`${name} (${han})`, 21, C.ink2, { lh: 1.35 }), T(`${D.elements[e].hanzi} ${ELEMENT_TH[e]}`, 36, el(e), { weight: 700, lh: 1.35 })];
      put(items, x + i * (uw + 20) + 118, uy + (uh - block(ctx, items, 0, 0, uw - 124)) / 2, uw - 124);
    });
    put(tip, x, uy + uh + 20, w);
    const py = uy + uh + 20 + tipH + 26;
    if (draw) { ctx.fillStyle = C.line; ctx.fillRect(x, py, w, 2); }
    put(pat, x, py + 24, w);
    y += total + 40;
  }

  // ผังสี่เสา และวัยจรกับปีจรที่เลือกวางทับไว้ทางซ้าย
  title('ผังสี่เสา');
  const split = { head: C.bg, items: [] };
  const over = Object.fromEntries(view.over.map((p) => [p.at, p]));
  const shown = view.order.filter((k) => over[k] || !['annual', 'luck'].includes(k));
  const n = shown.length, tight = n > 4;
  y += table(ctx, shown.map((k) => {
    const p = over[k] || c.pillars[k];
    const mine = k === 'day';
    const head = { head: mine ? HEAD : over[k] ? '#e4daf8' : C.head, items: [T(PILLAR_TH[k], 30, mine ? '#ffffff' : C.ink, { weight: 700, lh: 1.4 }), ...(tight ? [T(p?.note || ' ', 22, C.ink2, { lh: 1.3 })] : [])] };
    if (!p) return { rows: [head, { fill: true, items: [T('ไม่ทราบเวลาเกิด', 27, C.ink2, { weight: 600 }), T('จึงไม่อ่านเสานี้', 25, C.ink3)] }] };
    const a = stemEl(p.stem), b = branchEl(p.branch), ny = NAYIN[Math.floor(p.index / 2)];
    return { border: mine ? HEAD : null, rows: [head,
      { tint: el(a), deep: 0.2, items: [T(mine ? 'ตัวคุณ' : god(godOf(dm, p.stem)), 26, C.ink, { weight: 600, lh: 1.35 })] },
      { tint: el(a), join: true, items: [{ gap: 4 }, { img: img.large[p.stem], size: tight ? 108 : 128 }, H(STEMS[p.stem], 92, el(a)), T(`${ELEMENT_TH[a]} · ${yinYang(p.stem)}`, 25, C.ink2)] },
      split,
      { tint: el(b), join: true, items: [{ gap: 4 }, { img: img.animals[p.branch], size: tight ? 108 : 128 }, H(BRANCHES[p.branch], 92, el(b)), T(`${BRANCH_TH[p.branch][1]} · ${ELEMENT_TH[b]}`, 25, C.ink2)] },
      { tint: el(b), items: [T(`${ny[0]} ${ny[1]}`, 23, C.ink2, { lh: 1.4 })] },
      { top: true, items: [T('ธาตุที่ซ่อนอยู่', 22, C.ink3), { cols: hiddenStems(p.branch).map((h) => [H(STEMS[h], 42, el(stemEl(h))), T(god(godOf(dm, h)), 20, C.ink2, { lh: 1.35 })]) }] }] };
  }), PAD, y, (IN - 14 * (n - 1)) / n, { gap: 14, pad: 11, C, draw, rules: true }) + 44;

  // ผังดวง: ห้าธาตุ สิบเทพ และคำอ่าน
  title('ผังดวง', '命盘');
  const bars = (head, rows, note, labelW, rowH, size) => (x, top, w, d) => {
    let t = top + put([T(head, 31, C.ink, { weight: 700 })], x, top, w, 'left', d) + 10;
    const max = Math.max(1, ...rows.map((r) => r.n)), icon = rows[0].img ? size + 14 : 0, mid = rowH / 2, trackW = w - icon - labelW - 50;
    for (const r of rows) {
      if (d && r.img) ctx.drawImage(r.img, x, t + mid - size / 2, size, size);
      put([T(r.label, 25, r.color || C.ink, { weight: r.n ? 600 : 400 })], x + icon, t + mid - 19, labelW, 'left', d);
      if (d) { box(ctx, x + icon + labelW, t + mid - 8, trackW, 16, 8, C.soft); if (r.n) box(ctx, x + icon + labelW, t + mid - 8, Math.max(16, trackW * r.n / max), 16, 8, r.bar || r.color); }
      put([T(r.n || r.zero || 0, 26, C.ink, { weight: 700 })], x + w - 36, t + mid - 20, 40, 'center', d);
      t += rowH;
    }
    return t - top + (note ? put([T(note, 23, C.ink3, { gap: 10 })], x, t, w, 'left', d) : 0);
  };
  grid([
    bars('ห้าธาตุในดวง', ELEMENTS.map((e) => ({ label: `${D.elements[e].hanzi} ${ELEMENT_TH[e]}`, n: c.elements[e], color: el(e), img: img.elements[e] })), 'นับจากราศีบน ราศีล่าง และธาตุที่ซ่อนอยู่ทั้งหมด', 118, 84, 68),
    bars('สิบเทพในดวง', Object.keys(D.gods).map((g) => ({ label: `${god(g)} ${D.gods[g].hanzi}`, n: c.gods[g] || 0, zero: '–', bar: C.brand })), '', 328, 47, 0),
  ], 2);
  const says = (head, html) => (x, top, w, d) => put([T(head, 31, C.ink, { weight: 700 }), { gap: 8 }, ...rich(html, 28)], x, top, w, 'left', d);
  grid([says('ดวงนี้บอกอะไร', view.summary)], 1);
  y += 24;

  // วัยจรและปีจร
  const thisYear = new Date().getFullYear();
  const phase = (p, top, sub, on, now) => ({
    border: on ? HEAD : null,
    rows: [{ head: now ? HEAD : C.head, items: [T(top, 26, now ? '#ffffff' : C.ink, { weight: 700, lh: 1.4 }), T(sub, 20, now ? '#ffffff' : C.ink2, { lh: 1.35 }), ...(now ? [T('ปัจจุบัน', 20, '#ffffff', { weight: 700, lh: 1.35 })] : [])] },
      { tint: el(stemEl(p.stem)), items: [{ img: img.badges[p.stem], size: 62 }, H(STEMS[p.stem], 52, el(stemEl(p.stem))), T(ELEMENT_TH[stemEl(p.stem)], 22, C.ink2, { lh: 1.35 })] },
      split,
      { tint: el(branchEl(p.branch)), items: [{ img: img.animals[p.branch], size: 62 }, H(BRANCHES[p.branch], 52, el(branchEl(p.branch))), T(BRANCH_TH[p.branch][1], 22, C.ink2, { lh: 1.35 })] }],
  });
  const strip = (cells) => { y += table(ctx, cells, PAD, y, (IN - 10 * (cells.length - 1)) / cells.length, { gap: 10, pad: 8, C, draw }) + 36; };
  const acts = (list) => {
    if (!list.length) { grid([(x, top, w, d) => put([T('ไม่พบปฏิกิริยาเด่นในส่วนนี้ แปลว่าแต่ละเสาทำงานของตัวเองไปอย่างเงียบ ๆ', 26, C.ink2)], x, top, w, 'left', d)], 1); return; }
    // หัวข้อกลุ่มอยู่ในการ์ด การ์ดจึงเรียงสองคอลัมน์ต่อกันได้ไม่เปลืองที่
    const items = INTERACTION_ORDER.flatMap((t) => list.filter((i) => i.type === t));
    grid(items.map((a) => (x, y0, w, d) => {
      const [head, label, tone, say] = INTERACTIONS[a.type];
      const top = y0 + put([T(head, 24, C.ink2, { weight: 600 })], x, y0, w, 'left', d) + 10;
      const parts = [...a.parts].sort((m, k) => view.order.indexOf(m.at) - view.order.indexOf(k.at));
      const cw = 118, ch = 104;
      parts.forEach((p, i) => {
        const cx = x + i * (cw + 10), stem = STEMS.indexOf(p.char);
        if (d) {
          wash(cx, top, cw, ch, 18, el(p.element), 0.13);
          ctx.drawImage(stem >= 0 ? img.badges[stem] : img.animals[BRANCHES.indexOf(p.char)], cx + 10, top + 12, 46, 46);
        }
        put([H(p.char, 42, el(p.element))], cx + 58, top + 10, 54, 'center', d);
        put([T(PILLAR_TH[p.at], 22, C.ink2, { lh: 1.35 })], cx, top + 66, cw, 'center', d);
      });
      const lx = x + parts.length * (cw + 10) + 12, lw = w - (lx - x);
      const name = [T(label, 26, C.ink, { weight: 700, dot: C[tone], lh: 1.4 })];
      put(name, lx, top + (ch - block(ctx, name, 0, 0, lw)) / 2, lw, 'left', d);
      return top - y0 + ch + 14 + put([T(say(a.parts[0].char, a.parts[1].char, a.element ? ELEMENT_TH[a.element] : ''), 25, C.ink2, { lh: 1.6 })], x, top + ch + 14, w, 'left', d);
    }), 2);
  };
  title('วัยจร 10 ปี', '大运');
  y += put([T(`วัยจรคือบรรยากาศของชีวิตที่เปลี่ยนทุก 10 ปี ของคุณเริ่มเมื่ออายุราว ${view.start}`, 26, C.ink2)], PAD, y - 6, IN) + 14;
  strip(c.luck.map((p) => phase(p, `อายุ ${p.age}`, `${p.from + 543}–${p.to + 543}`, p === view.luck, thisYear >= p.from && thisYear <= p.to)));
  if (view.luck) {
    title(`ปีจรในช่วงอายุ ${view.luck.age}–${view.luck.age + 9}`, '流年');
    strip(view.years.map((p) => phase(p, String(p.year + 543), String(p.year), p.on, p.year === thisYear)));
    grid([says('ช่วงนี้ชวนคุณเรื่องอะไร', view.says)], 1);
    y += 14;
    title('สิ่งที่ช่วงนี้ทำกับดวงเดิม');
    acts(view.phaseActs);
  }
  y += 14;

  // ดาวพิเศษ: ภาพกดไม่ได้ จึงบอกความหมายของทุกดวงที่พบ
  title('ดาวพิเศษ', '神煞');
  y += put([{ size: 25, color: C.ink, weight: 600, runs: Object.entries(STAR_GROUP).map(([k, t]) => ({ t, dot: C[k], space: 30 })) }], PAD, y - 4, IN) + 12;
  const starred = view.order.filter((k) => c.stars[k]);
  y += table(ctx, starred.map((k) => ({ rows: [
    { head: C.head, items: [T(`${PILLAR_TH[k]} ${STEMS[c.pillars[k].stem]}${BRANCHES[c.pillars[k].branch]}`, 27, C.ink, { weight: 700 })] },
    { top: true, items: c.stars[k].length ? c.stars[k].map((x) => T(STARS[x][1], 24, C.ink, { dot: C[STARS[x][2]] })) : [T('ไม่มีดาวเด่นในเสานี้', 23, C.ink3)] }] })),
  PAD, y, (IN - 14 * (starred.length - 1)) / starred.length, { gap: 14, pad: 14, C, draw }) + 20;
  const found = Object.keys(STARS).filter((x) => starred.some((k) => c.stars[k].includes(x)));
  if (found.length) {
    grid([(x, top, w, d) => {
      const cw = (w - 44) / 2;
      let t = top;
      for (let i = 0; i < found.length; i += 2) {
        if (i) t += 18;
        t += Math.max(...found.slice(i, i + 2).map((key, k) => put([{ size: 26, color: C.ink, weight: 700, runs: [{ t: `${STARS[key][1]} ${STARS[key][0]}`, dot: C[STARS[key][2]] }] }, T(STARS[key][3], 24, C.ink2, { lh: 1.6 })], x + k * (cw + 44), t, cw, 'left', d)));
      }
      return t - top;
    }], 1);
  }
  y += put([T('ดาวพิเศษ (神煞) เป็นส่วนเสริมของตำรา ใช้เติมสีสันให้การอ่าน ไม่ได้มีน้ำหนักเท่าสี่เสาและห้าธาตุ', 23, C.ink3)], PAD, y - 4, IN) + 40;

  // ปฏิกิริยาระหว่างสี่เสา
  title('ปฏิกิริยา', '刑冲合');
  y += put([T('เสาทั้งสี่ไม่ได้อยู่แยกกัน บางคู่ช่วยกัน บางคู่ขัดกัน ตรงที่ขัดมักเป็นจุดที่คุณโตได้มากที่สุด', 26, C.ink2)], PAD, y - 6, IN) + 14;
  acts(c.interactions);
  y += 12;

  put([T('เป็นการตีความตามตำราเพื่อสำรวจตัวเอง ไม่ใช่คำทำนาย', 22, C.ink3)], PAD + 730, y + 46, IN - 730);
  return footer(ctx, { C, img, y, width: IN, path: '/bazi-calculator/', textWidth: 600, draw });
}

export const renderReading = (view) => renderJpg(paint, view, W);
