// ภาพ 10 ก้านฟ้า (กรอบสี่เหลี่ยม) และ 5 ธาตุ (กรอบห้าเหลี่ยม) หลักการเดียวกับ 12 นักษัตร: ภาพขาวบนพื้นไล่สีธาตุ มีเหลี่ยมแสงและเงาบาง
// แต่ละภาพมีสองแบบ: large รายละเอียดครบ, small เส้นหนาและน้อยชิ้น สำหรับแสดงไม่เกินราว 40px
// สีฝังในภาพ ใช้ได้ทั้งพื้นสว่างและพื้นมืด · แก้ภาพแล้วรัน npm run badges เพื่อสร้างไฟล์ใน src/assets/badges
import { BADGE_COLORS } from '../fullchart/zodiac-art.js';

const num = (v) => String(Math.round(v * 100) / 100);

// ---------- กรอบ ----------
const corner = 5; // ระยะลบมุมของห้าเหลี่ยม
const PENTAGON = (() => {
  const r = 33.6;
  const p = Array.from({ length: 5 }, (_, i) => [32 + r * Math.sin(i * Math.PI * 0.4), 35.2 - r * Math.cos(i * Math.PI * 0.4)]);
  const toward = ([x, y], [a, b]) => { const k = corner / Math.hypot(a - x, b - y); return `${num(x + (a - x) * k)} ${num(y + (b - y) * k)}`; };
  return `${p.map((v, i) => `${i ? 'L' : 'M'}${toward(v, p[(i + 4) % 5])}Q${num(v[0])} ${num(v[1])} ${toward(v, p[(i + 1) % 5])}`).join('')}Z`;
})();
const FRAMES = { square: 'M13 0H51Q64 0 64 13V51Q64 64 51 64H13Q0 64 0 51V13Q0 0 13 0Z', pentagon: PENTAGON };

// ---------- ชิ้นส่วน ----------
const fill = (d) => `<path d="${d}"/>`;
const line = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x, y, r, ry = r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}"/>`;
const turn = (a, x, y, body) => `<g transform="translate(${x} ${y}) rotate(${a})">${body}</g>`;
const leaf = (x, y, len, a, w = 0.36) => turn(a, x, y, fill(`M0 0C${num(len * 0.25)} ${num(-len * w)} ${num(len * 0.75)} ${num(-len * w)} ${len} 0C${num(len * 0.75)} ${num(len * w)} ${num(len * 0.25)} ${num(len * w)} 0 0Z`));
const drop = (x, y, h) => fill(`M${x} ${y}C${num(x + h * 0.16)} ${num(y + h * 0.3)} ${num(x + h * 0.38)} ${num(y + h * 0.45)} ${num(x + h * 0.38)} ${num(y + h * 0.64)}A${num(h * 0.38)} ${num(h * 0.37)} 0 0 1 ${num(x - h * 0.38)} ${num(y + h * 0.64)}C${num(x - h * 0.38)} ${num(y + h * 0.45)} ${num(x - h * 0.16)} ${num(y + h * 0.3)} ${x} ${y}Z`);
const spark = (x, y, r) => fill(`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`);
const rays = (n, from, to, half, start = 0) => Array.from({ length: n }, (_, i) => turn(num(start + i * 360 / n), 32, 32, fill(`M${-half} ${-from}L0 ${-to}L${half} ${-from}Z`))).join('');

// ---------- ภาพ: [ส่วนสีขาว, ส่วนที่เจาะออก] ----------
const STEMS = {
  // 甲 ต้นไม้ใหญ่
  jia: { element: 'wood',
    large: [dot(32, 18, 10.5) + dot(20.5, 26, 9.5) + dot(43.5, 26, 9.5) + dot(26, 32, 7) + dot(38, 32, 7) + fill('M28.6 34H35.4C35.4 44 36.6 50 44 55H20C27.4 50 28.6 44 28.6 34Z'),
      line('M32 40V20M32 33L24 26.5M32 28.5L39.5 22', 2) + line('M29.5 49.5C29 51.5 28 53 26.5 54.8M34.5 49.5C35 51.5 36 53 37.5 54.8', 1.1)],
    small: [dot(32, 20, 13) + dot(20, 29, 10.5) + dot(44, 29, 10.5) + fill('M27 32H37C37 45 38 50 45 55H19C26 50 27 45 27 32Z'), line('M32 40V24M32 34L24.5 28M32 34L39.5 28', 3.4)] },
  // 乙 ไม้เลื้อย
  yi: { element: 'wood',
    large: [line('M22 56C36 53 43 46 38 38.5C33.5 32 22 32.5 22.5 23C23 13.5 36 9.5 42 16.5C46 22 40.5 28 35.5 25.5C32.5 23.8 33.5 20.2 36.5 20.2', 3.2) + leaf(39.8, 42, 15, -28) + leaf(33.5, 34.5, 15, -14) + leaf(24, 29.5, 13.5, 158) + leaf(33, 52, 15, 200) + leaf(37, 48.5, 14, 24), ''],
    small: [line('M20 56C40 52 44 42 34 35.5C24 29 22 18 32 13C40 9.5 46 17 40 21.5', 5) + leaf(37, 38, 20, -24, 0.42) + leaf(28, 30.5, 19, 170, 0.42), ''] },
  // 丙 ดวงอาทิตย์
  bing: { element: 'fire',
    large: [dot(32, 32, 11.5) + rays(8, 15, 25.5, 4.2) + rays(8, 15.5, 21, 2.2, 22.5), line('M25.2 31A7 7 0 0 1 31 25.2', 1.8)],
    small: [dot(32, 32, 12) + rays(8, 15.5, 27, 5), ''] },
  // 丁 เปลวเทียน
  ding: { element: 'fire',
    large: [fill('M32 7C38.5 14 40.5 18.5 38.6 23.2C37.4 26.3 34.8 28 32 28C29.2 28 26.6 26.3 25.4 23.2C23.5 18.5 25.5 14 32 7Z') + line('M32 27V32', 1.8) + fill('M24.5 33.5Q32 30 39.5 33.5V52H24.5Z') + fill('M15 50.5H49C48 55 44 57 39 57H25C20 57 16 55 15 50.5Z') + line('M47 52.5C54 52 54.5 45 49 45.5', 2.4),
      fill('M32 16C34.6 19.2 35 21 34.4 22.8C34 24.2 33 24.9 32 24.9C31 24.9 30 24.2 29.6 22.8C29 21 29.4 19.2 32 16Z') + line('M28.5 34V40M32 34V37.5M35.5 34V43', 1.5) + line('M24 49.6H40', 1.2)],
    small: [fill('M32 5C42 15 44 21 41 27C39 31 35.5 33 32 33C28.5 33 25 31 23 27C20 21 22 15 32 5Z') + line('M32 32V40', 3) + fill('M20 39.5Q32 36 44 39.5V58H20Z'), fill('M32 17C36 22 36.4 24.4 35.4 26.6C34.6 28.2 33.4 29 32 29C30.6 29 29.4 28.2 28.6 26.6C27.6 24.4 28 22 32 17Z') + line('M27 41V47M37 41V50', 2.8)] },
  // 戊 ภูเขา
  wu: { element: 'earth',
    large: [fill('M6 53L18.5 33L23 38.5L36 13L49 37L51.5 33.5L59 53Z'), line('M27.6 29.5L32 33.5L35.5 28.5L39.5 33L44.6 28.8', 2) + line('M23 38.5L30 53M49 37L43.5 53', 1.4)],
    small: [fill('M4 54L18 31L23.5 37L36 11L60 54Z'), line('M27 30L32 35.5L36.5 29.5L41 35L47 31', 3.2)] },
  // 己 ดินเพาะปลูก
  ji: { element: 'earth',
    large: [fill('M8 47Q32 34 56 47V52Q56 56 52 56H12Q8 56 8 52Z') + line('M32 42V25', 3) + leaf(32, 30, 19, -38, 0.4) + leaf(32, 27, 19, 218, 0.4) + line('M16.5 40V34M47.5 40V34', 2) + leaf(16.5, 35, 7, -40, 0.42) + leaf(16.5, 35, 7, 220, 0.42) + leaf(47.5, 35, 7, -40, 0.42) + leaf(47.5, 35, 7, 220, 0.42),
      line('M32 45V57M24.5 45.5L20 57M39.5 45.5L44 57M17 47.5L10 55M47 47.5L54 55', 1.7) + line('M34 28.4L42 22M30 25.4L22 19', 1.1)],
    small: [fill('M7 48Q32 36 57 48V57H7Z') + line('M32 44V26', 5) + leaf(32, 31, 24, -38, 0.42) + leaf(32, 31, 24, 218, 0.42), line('M25 48L20 58M39 48L44 58', 3)] },
  // 庚 ดาบกับขวาน
  geng: { element: 'metal',
    large: [`<g transform="translate(2.1 3.2) scale(.92)">${turn(-45, 32, 32, fill('M0 -30L4 -24V9H-4V-24Z') + fill('M-9 10.5H9V14H-9Z') + fill('M-2.2 14H2.2V23H-2.2Z') + dot(0, 25.5, 3.2)) + turn(45, 32, 32, fill('M-2 -27H2V28H-2Z') + fill('M2 -23C8 -23 12 -25.5 15 -29C20.5 -21 20.5 -10 15 -2C12 -5.5 8 -8 2 -8Z') + fill('M-2 -21H-7.5V-10H-2Z'))}</g>`,
      `<g transform="translate(2.1 3.2) scale(.92)">${turn(-45, 32, 32, line('M0 -24V6', 1.1)) + turn(45, 32, 32, line('M15.3 -24.5C17.6 -18.5 17.6 -12.5 15.3 -6.5', 1.2))}</g>`],
    small: [turn(35, 28.5, 34, fill('M-3 -27H3V27H-3Z') + fill('M3 -23C10 -23 15 -25 19 -30C27 -20 27 -4 19 6C15 1 10 -1 3 -1Z') + fill('M-3 -20H-11V-4H-3Z')), ''] },
  // 辛 แหวนอัญมณี
  xin: { element: 'metal',
    large: [`<circle cx="32" cy="41.5" r="12.5" fill="none" stroke="currentColor" stroke-width="4.6"/>` + fill('M25 9H39L46 16.5L32 32L18 16.5Z') + spark(12.5, 27, 5) + spark(52, 31, 4.2) + spark(51, 11.5, 3.2),
      line('M18.5 16.5H45.5M25 9L28 16.5L32 31.5L36 16.5L39 9M28 16.5L32 9.5L36 16.5', 1.3)],
    small: [`<circle cx="32" cy="43" r="12" fill="none" stroke="currentColor" stroke-width="6"/>` + fill('M22 6H42L51 16.5L32 36L13 16.5Z'), line('M14 16.5H50M25 16.5L32 34L39 16.5', 2.6)] },
  // 壬 คลื่นทะเล
  ren: { element: 'water',
    large: [fill('M7 46C9 27 21 12 38 11.5C49 11.2 56.5 18.5 56 27.5C53.5 23 48.5 21 44 23C38 25.7 38.5 33.5 44.5 36.5C48.5 38.5 53 38 57 36V46C53.5 49 50 49 46.5 46.5C42.5 43.6 39 43.6 35 46.5C31 49.4 27.5 49.4 23.5 46.5C18 42.8 12 43 7 46Z') + line('M8 53C13 49.5 18 49.8 22.5 52.8C27 55.8 31 55.8 35.5 52.8C40 49.8 43 49.8 47 52.8C50 55 53 55 56 53', 2.8),
      line('M14.5 40C17.5 28 26 19 37 18', 1.9) + line('M22.5 40.5C24 32 28 26.5 34 24.5', 1.7)],
    small: [fill('M5 52C6 28 19 10 39 10C51 10 60 19 59 31C55 25 49 23.5 45 27C40 31.5 44 39 51 39.5C54 39.7 57 39 59 38V52Q59 55 56 55H8Q5 55 5 52Z'), line('M15 47C17 33 24 23 35 20', 3.4)] },
  // 癸 ฝนและน้ำค้าง
  gui: { element: 'water',
    large: [dot(32, 19.5, 11) + dot(20, 25, 8) + dot(44, 24.5, 8.5) + fill('M20 22H44V33H20Z') + drop(19.5, 36.5, 9.5) + drop(32, 37, 12) + drop(44.5, 36.5, 9.5) + drop(25.5, 47, 9.5) + drop(38.5, 47, 9.5), line('M24.5 20.5C25.5 16.5 28.5 14 32.5 13.8', 1.8)],
    small: [dot(32, 19, 13) + dot(18.5, 25.5, 9.5) + dot(45.5, 25.5, 9.5) + fill('M18 21H46V35H18Z') + drop(18.5, 39, 14) + drop(45.5, 39, 14) + drop(32, 41, 17), ''] },
};

const ELEMENTS = {
  // 木 ใบไม้
  wood: { element: 'wood',
    large: [fill('M32 9C45 18 49 30 44.5 40C41.5 46.5 36.5 49 32 49C27.5 49 22.5 46.5 19.5 40C15 30 19 18 32 9Z') + line('M32 46V56', 3.2), line('M32 18V49M32 27L38.5 21.5M32 27L25.5 21.5M32 35L41 28M32 35L23 28M32 43L40.5 36.5M32 43L23.5 36.5', 1.7)],
    small: [fill('M32 7C48 17 52 31 47 41C43 48 37 50 32 50C27 50 21 48 17 41C12 31 16 17 32 7Z') + line('M32 46V56', 5), line('M32 22V50M32 38L41 30M32 38L23 30', 3.2)] },
  // 火 เปลวไฟ
  fire: { element: 'fire',
    large: [fill('M34 8C36 17 47 22 48.5 35C49.7 47 42 55.5 32 55.5C22 55.5 14.5 48 15.5 37.5C16 31.5 19 28 21 23.5C23 26 24.5 28 25 31C30 26 34 18 34 8Z'), fill('M33.5 29C34.5 34 40 37 40 43.5C40 49 36.5 52 32 52C27.5 52 24 49 24 44.5C24 41.5 25.5 39.5 27 37.5C28 39 28.5 40 29 41C31.5 38 33.5 34 33.5 29Z')],
    small: [fill('M34 6C36 16 50 21 51 36C52 49 43 57 32 57C21 57 12 49 13 37C13.5 30 17 26 19 21C22 24 24 27 25 30C31 25 34 16 34 6Z'), fill('M33 32C34 37 39.5 39 39.5 45C39.5 49.5 36 52 32 52C28 52 24.5 49.5 24.5 45C24.5 40 31 38 33 32Z')] },
  // 土 หินซ้อนบนพื้นดิน
  earth: { element: 'earth',
    large: [fill('M26 21C25.5 16.5 28.5 13 33 13C37.5 13 40 16 39.5 20C39.2 23 36.5 24.5 32.5 24.5C28.5 24.5 26.3 23.6 26 21Z') + fill('M19.5 33C19 28.5 24 26 32 26C41 26 46 28.5 45.5 32.5C45 36.5 40 38 32.5 38C25 38 20 37 19.5 33Z') + fill('M12.5 47C12 41.5 19 39.5 31 39.5C44 39.5 52 41.5 51.5 47C51 51.5 44 52.5 32 52.5C20 52.5 13 51.5 12.5 47Z') + line('M20 56.5H44', 2.2),
      line('M29.5 18.5C30 16.8 31.3 16 33 16', 1.6) + line('M23.5 32C24 30.2 26.5 29.3 30 29.1', 1.7) + line('M17 45.8C17.6 44 21 43 26 42.7', 1.7) + dot(38, 33.5, 1.2) + dot(34.5, 35, 0.8) + dot(41, 47.5, 1.4) + dot(36.5, 49, 0.9) + dot(45, 45.3, 0.9)],
    small: [fill('M23 17C23 11.5 27 8.5 32.5 8.5C38 8.5 41.5 11.5 41.5 16C41.5 20 38 22 32.5 22C27 22 23 21 23 17Z') + fill('M15 32C15 27.5 21 25.5 32 25.5C43 25.5 49 27.5 49 32C49 36.5 43 38.5 32 38.5C21 38.5 15 36.5 15 32Z') + fill('M9.5 49.5C9.5 44 17 42 32 42C47 42 54.5 44 54.5 49.5C54.5 55 47 57 32 57C17 57 9.5 55 9.5 49.5Z'), ''] },
  // 金 ก้อนทอง
  metal: { element: 'metal',
    large: [fill('M8.5 25C12 30 17 33 23 34.5C29 36 35 36 41 34.5C47 33 52 30 55.5 25C57 37 50 51 40 51H24C14 51 7 37 8.5 25Z') + fill('M20.5 31.2C21 21.5 26 17 32 17C38 17 43 21.5 43.5 31.2C36 33.8 28 33.8 20.5 31.2Z') + spark(48.5, 19, 4.2) + spark(17, 20.5, 3), line('M26.5 26C27.2 23.5 28.8 22 31 21.5', 1.6) + line('M14 35.5C15.5 40.5 18.5 44.5 22.5 46.5', 1.8)],
    small: [fill('M5 24C10 31 17 35 24 36.5C29 37.5 35 37.5 40 36.5C47 35 54 31 59 24C61 39 52 54 41 54H23C12 54 3 39 5 24Z') + fill('M18.5 30.5C19 18.5 25 13.5 32 13.5C39 13.5 45 18.5 45.5 30.5C37 34 27 34 18.5 30.5Z'), ''] },
  // 水 หยดน้ำ
  water: { element: 'water',
    large: [fill('M32 8C36 18 46 25 46 35.5C46 43.5 39.5 49 32 49C24.5 49 18 43.5 18 35.5C18 25 28 18 32 8Z') + line('M17 54C22 51.5 27 51.5 32 54C37 56.5 42 56.5 47 54', 2.6), line('M23.5 36C24 40.5 27 43.5 31 44', 2.2) + line('M18 31.5C23 28.5 27.5 29 32 31.5C36.5 34 41 34.5 46 31.5', 1.5)],
    small: [fill('M32 6C37 18 50 26 50 39C50 49.5 42 56 32 56C22 56 14 49.5 14 39C14 26 27 18 32 6Z'), line('M22 40C23 45 26 48 31 48.5', 3.6)] },
};

// ---------- ประกอบภาพ ----------
function badge(frame, key, { element, ...art }, size) {
  const [solid, holes] = art[size];
  const [light, dark] = BADGE_COLORS[element];
  const id = `badge-${key}-${size}`;
  const picture = `<g${holes ? ` mask="url(#${id}-m)"` : ''}>${solid}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">`
    + `<defs><linearGradient id="${id}-g" x1="0" y1=".25" x2="1" y2=".75"><stop stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient><clipPath id="${id}-c"><path d="${FRAMES[frame]}"/></clipPath>`
    + `${holes ? `<mask id="${id}-m" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64"><path fill="#fff" d="M0 0H64V64H0Z"/><g color="#000" fill="currentColor">${holes}</g></mask>` : ''}</defs>`
    + `<g clip-path="url(#${id}-c)"><path fill="url(#${id}-g)" d="M0 0H64V64H0Z"/><path fill="#fff" fill-opacity=".13" d="M30 0C46 20 42 42 0 58V0Z"/><path fill="#000" fill-opacity=".1" d="M64 34C46 24 28 36 21 64H64Z"/>`
    + `<g color="#000" fill="currentColor" opacity=".28" transform="translate(.7 1.7)">${picture}</g><g color="#fff" fill="currentColor">${picture}</g></g></svg>`;
}

export const STEM_BADGES = Object.keys(STEMS);
export const ELEMENT_BADGES = Object.keys(ELEMENTS); // เรียงตามวงจรหล่อเลี้ยง 木 → 火 → 土 → 金 → 水
export const stemBadge = (key, size = 'large') => badge('square', key, STEMS[key], size);
// ภาพของก้านฟ้าลำดับที่ i (0–9) สำหรับแทรกในหน้าเว็บ
export const stemArt = (i, size = 'small') => stemBadge(STEM_BADGES[i], size).replace('<svg xmlns="http://www.w3.org/2000/svg" ', '<svg class="stem-badge" focusable="false" aria-hidden="true" ');
export const elementBadge = (key, size = 'large') => badge('pentagon', key, ELEMENTS[key], size);
