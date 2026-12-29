// ภาพ 12 นักษัตร: หัวสัตว์สีขาวในวงกลมไล่สีตามธาตุ มีแสงเหลื่อมและเงาบางใต้ภาพ กรอบ 0 0 64 64
// สีฝังในภาพ (ไม่พึ่ง CSS) หน้าเว็บทั้งสองธีมและ JPG จึงใช้ภาพเดียวกันได้
import { ELEMENTS, branchElement } from '../bazi/engine.js';

// [สีอ่อนซ้ายบน, สีเข้มขวาล่าง]
export const BADGE_COLORS = {
  wood: ['#55c47c', '#0b7560'], fire: ['#ff8552', '#c3165c'], earth: ['#efae32', '#8f500f'], metal: ['#a3b2c8', '#47556e'], water: ['#45aef2', '#2440b8'],
};

// ---------- เรขาคณิต ----------
// แปลงเส้น (M L C Z พิกัดเต็ม) เป็นรายการจุด เพื่อสะท้อนซ้ายขวาได้
function points(d) {
  const out = [];
  for (const [, cmd, args] of d.matchAll(/([MLC])([^MLCZ]*)/g)) {
    const n = args.trim().split(/[\s,]+/).map(Number);
    if (cmd !== 'C') { for (let i = 0; i < n.length; i += 2) out.push([n[i], n[i + 1]]); continue; }
    for (let i = 0; i < n.length; i += 6) {
      const [x0, y0] = out[out.length - 1];
      for (let k = 1; k <= 7; k++) {
        const t = k / 7, u = 1 - t;
        const at = (p0, p1, p2, p3) => u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
        out.push([at(x0, n[i], n[i + 2], n[i + 4]), at(y0, n[i + 1], n[i + 3], n[i + 5])]);
      }
    }
  }
  return out;
}
const flip = (list) => list.map(([x, y]) => [64 - x, y]).reverse();
const front = (d) => { const p = points(d); return [...p, ...flip(p)]; }; // d คือครึ่งขวา จากกลางบนถึงกลางล่าง
const both = (list) => [list, flip(list)];
const oval = (cx, cy, rx, ry = rx) => Array.from({ length: 16 }, (_, i) => [cx + rx * Math.cos(i * Math.PI / 8), cy + ry * Math.sin(i * Math.PI / 8)]);
// เส้นหนาที่ความกว้างค่อย ๆ เปลี่ยน ใช้กับลำตัวงู
function tube(d, w0, w1) {
  const p = points(d);
  const side = (s) => p.map(([x, y], i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const w = s * (w0 + (w1 - w0) * Math.min(1, i / (p.length * 0.25))) / 2;
    return [x - (b[1] - a[1]) / len * w, y + (b[0] - a[0]) / len * w];
  });
  return [...side(1), ...side(-1).reverse()];
}

const num = (v) => String(Math.round(v * 10) / 10);
const toPath = (list) => `M${list.map(([x, y]) => `${num(x)} ${num(y)}`).join('L')}Z`;

// ---------- ภาพ ----------
// [รูปทึบ, ช่องเจาะ] ช่องเจาะซ้อนในช่องเจาะจะกลับเป็นสีขาว
const HEADS = [
  // 子 หนู
  [[front('M32 19C36 18 39 19 41 21C40 12 47 8 52 12C58 17 56 28 47 30C47 36 42 42 38 46C36 49 34 50 32 50'),
    points('M30 48L34 48L34 55L30 55Z'), ...both(points('M41 40L54 36L54 37.4L41 42.4Z')), ...both(points('M40 43L53 44L52.6 45.4L39 45Z'))],
  [...both(oval(38.5, 31, 2.3)), oval(32, 46, 2.8, 2.1), ...both(oval(48.5, 19.5, 3.4, 4))]],
  // 丑 วัว
  [[front('M32 19L38 19C46 19 49 14 47 8C57 13 57 25 46 27C50 27 54 28 57 31C53 36 47 36 43 34C43 40 41 43 41 48C42 54 37 57 32 57')],
    [...both(points('M36.5 33L41 31.5C41 34 39 36 36.5 33Z')), ...both(oval(36, 51, 1.8, 1.4))]],
  // 寅 เสือ
  [[front('M32 12C36 12 40 13 42 15C44 9 53 10 53 17C54 21 52 24 50 25C52 29 53 32 54 35L50 36L54 41L49 42L50 47C46 48 43 50 40 52C37 55 34 56 32 56')],
    [points('M31 15L33 15L32.6 24L31.4 24Z'), ...both(points('M36 16L38.6 17L35.4 23Z')), ...both(points('M36.5 30L44 27C44 31 40 34 36.5 30Z')),
      ...both(points('M52 31L45 33.5L52 33.8Z')), ...both(points('M51.5 38.5L44.5 38L50.5 40.8Z')), points('M28 39L36 39L32.8 43L32.8 46C35 48 37 48 39 46.5C37 50.5 34 50.5 32 48.5C30 50.5 27 50.5 25 46.5C27 48 29 48 31.2 46L31.2 43Z'),
      ...both(oval(47.5, 16.5, 2.2))]],
  // 卯 กระต่าย
  [[front('M32 29C34 28 35 28 36 27C33 18 36 6 42 7C48 8 47 21 42 29C50 33 50 44 45 50C41 55 36 56 32 56')],
    [...both(points('M39.5 25C37.5 19 38.5 11 41.5 11C44.5 12 43 20 39.5 25Z')), ...both(oval(39, 39, 2.3, 2.7)), points('M29.6 45L34.4 45L32.7 47.4L32.7 51L31.3 51L31.3 47.4Z')]],
  // 辰 มังกร
  [[points('M7 33C7 28 11 25 16 27C20 27 23 25 25 22C24 18 27 16 30 17C33 11 41 7 51 9C45 12 42 15 41 19L57 21C52 23 50 25 49 28L59 34C53 33 50 35 49 38L55 47C50 45 47 45 45 47L46 57C40 54 35 51 33 46C28 50 19 50 12 44C18 45 23 43 26 39L23.5 38L21.5 42L19 37.5L15 37L13 41L11 37C8 37 7 35 7 33Z'),
    points('M12 27C8 20 11 13 19 12C15 15 13 20 16 27Z')],
  [points('M26 27.5L34 24C34 29 29 31.5 26 27.5Z'), oval(12.5, 30.5, 1.3), points('M38 28L45 26L40 32Z'), points('M37 36L44 36L38 40Z')]],
  // 巳 งู
  [[points('M40 19C41 10 33 6 26 7C19 8 13 12 12 17C15 22 25 24 32 23C37 23 39 21 40 19Z'),
    tube('M57 43C54 54 14 57 14 46C14 36 48 44 48 31C48 21 34 26 34 17', 1.5, 8.8), points('M13 16L8 17L4.5 14.5L7 18L5 21L9 18.6L13 18.5Z')],
  [oval(26, 13.5, 2.2)]],
  // 午 ม้า
  [[points('M36 5L39 13C48 15 54 26 54 39C54 45 52 50 50 54L29 58C33 52 35 46 33 40C29 41 26 43 23 47C20 51 14 50 12 46C10 43 12 39 14 36C17 30 19 24 23 19C26 15 29 13 31 12Z')],
    [oval(25.5, 25, 2), oval(15.8, 43.5, 1.4), points('M38 17C45 20 47 25 48 31C45 26 42 22 38 17Z'), points('M39 25C45 29 47 35 47 41C45 35 42 30 39 25Z'), points('M39 34C43 38 45 43 44 50C43 44 41 39 39 34Z')]],
  // 未 แพะ
  [[front('M32 21C34 20 35 20 36 20C37 14 41 9 48 7C46 13 45 20 41 25C46 24 51 24 55 28C51 32 45 32 42 31C42 38 39 42 38 46C37 49 36 50 35 51L32 60')],
    [...both(points('M35.6 32L40 30.5C40 33 38 35 35.6 32Z')), points('M29 44L35 44L32.6 46.6L32.6 49L31.4 49L31.4 46.6Z')]],
  // 申 ลิง
  [[front('M32 11C41 11 47 16 48 24C54 21 59 26 58 32C57 38 51 40 47 37C45 47 39 53 32 53')],
    [front('M32 24C35 19 44 19 44 28C44 31 42 33 42 35C45 43 38 49 32 49'), ...both(oval(37.6, 28.5, 2.4, 2.8)), ...both(oval(33.7, 36.5, 1)), points('M25.5 40.5C29 44.5 35 44.5 38.5 40.5C36 47 28 47 25.5 40.5Z'), ...both(oval(52.5, 31, 2, 2.8))]],
  // 酉 ไก่
  [[points('M9 30L20 24C20 21 21 19 23 18C18 14 21 8 26 11C26 4 33 4 35 9C39 5 45 8 43 14C48 14 49 20 45 23C46 30 50 38 55 45L48 45L48 54L41 49L36 58L32 49L25 53C27 47 28 42 27 38C28 45 20 48 18 41C17 38 19 36 21 33Z')],
    [oval(29, 24, 2.2), points('M12 29.5L22 28L22 29.6Z'), points('M33 36L36 43L30.5 40Z'), points('M40 35L43.5 42L37.8 39.5Z')]],
  // 戌 สุนัข
  [[front('M32 15C37 14 41 14 43 16C51 14 57 26 55 38C54 44 48 44 46 38C46 42 43 44 42 47C40 53 36 55 32 55')],
    [...both(points('M43.5 19C46.5 24 46.8 31 45.4 37C44.6 31 44 25 43.5 19Z')), ...both(oval(38, 30, 2.4)), points('M27 38C29 36 35 36 37 38C37 41 34.5 42 32.7 43L32.7 46C35 48.5 37.5 47.5 39 45.5C38 50.5 34 50.5 32 48.5C30 50.5 26 50.5 25 45.5C26.5 47.5 29 48.5 31.3 46L31.3 43C29.5 42 27 41 27 38Z')]],
  // 亥 หมู
  [[front('M32 15C36 15 39 16 41 17C44 11 51 9 55 11C57 18 55 24 51 28C54 41 46 54 32 54')],
    [...both(oval(41, 29, 2.3)), oval(32, 40.5, 10.5, 7.6), oval(32, 40.5, 8.6, 5.8), ...both(oval(35.2, 40.5, 1.5, 2.4)), ...both(points('M45 18C48 15 50 14.5 52 14.5C52 18 51 21 49 23Z'))]],
];

const ART = HEADS.map(([solid, holes], branch) => {
  const [main, ...rest] = solid;
  const element = ELEMENTS[branchElement(branch)];
  const [light, dark] = BADGE_COLORS[element];
  const extra = rest.length ? `<path d="${rest.map(toPath).join('')}"/>` : '';
  const head = `${extra}<path fill-rule="evenodd" d="${[main, ...holes].map(toPath).join('')}"/>`;
  // id ซ้ำกันในหน้าได้ เพราะทุกวงของธาตุเดียวกันนิยามเหมือนกัน
  return `<linearGradient id="zodiac-${element}" x1="0" y1=".25" x2="1" y2=".75"><stop stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient>`
    + `<circle cx="32" cy="32" r="32" fill="url(#zodiac-${element})"/>`
    + '<path fill="#fff" fill-opacity=".13" d="M30 0C46 20 42 42 10 55A32 32 0 0 1 30 0Z"/>'
    + '<path fill="#000" fill-opacity=".1" d="M64 34C46 24 28 36 22 62.4A32 32 0 0 0 64 34Z"/>'
    + `<g fill="#000" fill-opacity=".28" transform="translate(.7 1.7)">${head}</g><g fill="#fff">${head}</g>`;
});

export const zodiacArt = (branch) => `<svg class="zodiac" viewBox="0 0 64 64" focusable="false" aria-hidden="true">${ART[branch]}</svg>`;
