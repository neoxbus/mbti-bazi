// เครื่องมือวาดภาพ JPG ที่ผังเต็มกับหน้าคำอ่านใช้ร่วมกัน: สี ข้อความ ตาราง ภาพสัญลักษณ์ ท้ายภาพ และการบันทึกไฟล์
import { STEMS, BRANCHES, ELEMENTS } from './engine.js';
import { zodiacArt } from '../fullchart/zodiac-art.js';
import { stemArt, elementBadge, ELEMENT_BADGES } from '../badges/badge-art.js';

export const PAD = 56;
const MAX_AREA = 16000000; // กว้าง × สูงไม่เกิน 16 ล้านพิกเซล ตามที่ iPhone วาดได้ ภาพที่สูงกว่านั้นย่อทั้งภาพ
const FONT = "'IBM Plex Sans Thai Looped', 'IBM Plex Sans Thai', 'Noto Sans SC', sans-serif";
const HANZI = "'Noto Sans SC', sans-serif";

// JPG มีพื้นสว่างแบบเดียว ใช้สีชุดธีมสว่างของเว็บ
const COLORS = {
  bg: '#f6f4fb', card: '#ffffff', head: '#f2eff9', line: '#cbc5df', soft: '#e0dbee', ink: '#1a1830', ink2: '#43465e', ink3: '#62677f', brand: '#6136c9',
  wood: '#0a7257', fire: '#c42357', earth: '#8c5a06', metal: '#536072', water: '#2456bd', good: '#0b7f58', mix: '#865c00', care: '#b93434',
};

/* ---------- ตัดบรรทัดและวาดข้อความ ---------- */

export const words = (() => {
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

// บล็อกคือรายการของ { t, size } หรือ { img, size } หรือ { runs: [{ t, color, weight, pill, dot }], size } หรือ { cols: [บล็อก] } หรือ { rule: สี } หรือ { gap } วางซ้อนจากบนลงล่าง คืนความสูงที่ใช้
export function block(ctx, items, x, y, width, { draw = false, align = 'center' } = {}) {
  let top = y;
  for (const o of items) {
    if (o.gap) top += o.gap;
    if (o.cols) {
      const w = width / o.cols.length;
      top += Math.max(...o.cols.map((c, i) => block(ctx, c, x + i * w, top, w, { draw, align })));
    } else if (o.rule) {
      if (draw) { ctx.fillStyle = o.rule; ctx.fillRect(x, top, width, 2); }
      top += 2;
    } else if (o.runs) {
      // ข้อความหลายสีในบรรทัดเดียว (ชิดซ้าย) ขึ้นบรรทัดใหม่เมื่อเต็มความกว้าง · pill = ป้ายขอบมน
      const lh = o.size * (o.lh || 1.5);
      let left = x;
      for (const run of o.runs) {
        const f = { ...o, ...run };
        ctx.font = fontOf(f);
        const side = run.pill ? 13 : run.dot ? f.size * 1.05 : 0;
        const w = ctx.measureText(run.t).width + side * (run.pill ? 2 : 1);
        if (left > x && left + w > x + width) { left = x; top += lh; }
        if (draw) {
          const mid = top + lh * 0.5;
          if (run.pill) box(ctx, left, mid - f.size * 0.85, w, f.size * 1.7, f.size * 0.85, null, run.pill);
          if (run.dot) { ctx.fillStyle = run.dot; ctx.beginPath(); ctx.arc(left + f.size * 0.28, mid, f.size * 0.26, 0, 7); ctx.fill(); }
          ctx.fillStyle = f.color;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(run.t, left + side, mid + f.size * 0.34);
        }
        left += w + (run.space === undefined ? 10 : run.space);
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

export function box(ctx, x, y, w, h, r, fill, stroke, lw = 2) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  for (const [a, b, c, d] of [[x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y], [x, y, x + w, y]]) ctx.arcTo(a, b, c, d, r);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

// คอลัมน์ที่แถวตรงกันทุกช่อง: cols = [{ rows: [{ items, tint, head, join }], border }]
export function table(ctx, cols, x, y, w, { gap, pad, C, draw, rules = false }) {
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

async function loadImages() {
  const animals = await Promise.all(BRANCHES.map((_, i) => svgImage(zodiacArt(i), 260, 260)));
  const badges = await Promise.all(STEMS.map((_, i) => svgImage(stemArt(i), 260, 260)));
  const large = await Promise.all(STEMS.map((_, i) => svgImage(stemArt(i, 'large'), 264, 264)));
  const elements = Object.fromEntries(await Promise.all(ELEMENTS.map(async (e, i) => [e, await svgImage(elementBadge(ELEMENT_BADGES[i]).replace('xmlns="http://www.w3.org/2000/svg" ', ''), 264, 264)])));
  let logo = null;
  try { logo = new Image(); logo.src = '/assets/brand/destiny-code-logo.webp'; await logo.decode(); } catch { logo = null; } // ไม่มีโลโก้ก็ยังบันทึกผังได้
  return { animals, badges, large, elements, logo };
}

/* ---------- ท้ายภาพ ---------- */

// เส้นคั่น โลโก้ ชื่อเว็บ และที่อยู่หน้า คืนความสูงทั้งภาพ
export function footer(ctx, { C, img, y, width, path, textWidth, draw }) {
  if (draw) {
    ctx.fillStyle = C.line;
    ctx.fillRect(PAD, y, width, 2);
    if (img.logo) {
      const s = 88, bw = s * 1.57, bh = bw * img.logo.naturalHeight / img.logo.naturalWidth;
      ctx.save();
      ctx.beginPath(); ctx.arc(PAD + s / 2, y + 24 + s / 2, s / 2, 0, 7); ctx.clip();
      ctx.drawImage(img.logo, PAD + (s - bw) / 2, y + 24 + (s - bh) * 0.15, bw, bh);
      ctx.restore();
    }
  }
  block(ctx, [{ t: 'BaZi × MBTI โดย Destiny Code', size: 30, color: C.ink, weight: 700, lh: 1.45 }, { t: `${window.location.host}${path}`, size: 25, color: C.brand, lh: 1.45 }], PAD + 108, y + 28, textWidth, { draw, align: 'left' });
  return Math.ceil(y + 24 + 88 + 36);
}

/* ---------- สร้างและบันทึกภาพ ---------- */

// ผืนผ้าใบจำลอง: เก็บข้อความกับฟอนต์ที่จะใช้ เพื่อสั่งโหลดเฉพาะที่จำเป็นก่อนวาดจริง
async function loadFonts(paint, state, C, img) {
  const ctx = document.createElement('canvas').getContext('2d');
  const used = new Map();
  const measure = ctx.measureText.bind(ctx);
  ctx.measureText = (t) => { used.set(ctx.font, (used.get(ctx.font) || '') + t); return measure(t); };
  paint(ctx, state, C, img, false);
  await Promise.all([...used].map(([font, text]) => document.fonts.load(font, [...new Set(text)].join(''))));
}

// paint(ctx, ข้อมูล, สี, ภาพ, วาดจริงไหม) คืนความสูงที่ใช้
export async function renderJpg(paint, state, W) {
  const C = COLORS;
  const img = await loadImages();
  await loadFonts(paint, state, C, img);
  const canvas = document.createElement('canvas');
  const probe = document.createElement('canvas').getContext('2d');
  const height = paint(probe, state, C, img, false);
  const scale = Math.min(1, Math.sqrt(MAX_AREA / (W * height)));
  canvas.width = Math.floor(W * scale);
  canvas.height = Math.floor(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  paint(ctx, state, C, img, true);
  return canvas;
}

async function saveJpg(canvas, name, wanted) {
  const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.92));
  if (!wanted()) return 'cancelled';
  if (!blob) throw new Error('สร้างไฟล์ภาพไม่ได้');
  const file = new File([blob], name, { type: 'image/jpeg' });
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
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return 'downloaded';
}

// ปุ่มบันทึก: กันกดซ้ำ บอกสถานะ และไม่บันทึกถ้าดวงเปลี่ยนระหว่างรอ
export async function exportJpg({ button, note, text, file, render, wanted }) {
  if (button.getAttribute('aria-disabled') === 'true') return;
  button.setAttribute('aria-disabled', 'true'); // ไม่ใช้ disabled เพราะโฟกัสจะหลุดจากปุ่ม
  button.textContent = 'กำลังสร้างภาพ…';
  note.textContent = 'กำลังสร้างภาพ…';
  note.classList.remove('is-error');
  let after = text;
  try {
    const done = await saveJpg(await render(), file, wanted);
    if (done !== 'cancelled') after = `บันทึกภาพแล้ว ${text}`;
  } catch (e) {
    after = 'สร้างภาพไม่สำเร็จ ลองกดอีกครั้ง หรือเปิดหน้านี้ในเบราว์เซอร์อื่น';
    note.classList.add('is-error');
  }
  note.textContent = after;
  button.textContent = 'บันทึก JPG';
  button.removeAttribute('aria-disabled');
}
