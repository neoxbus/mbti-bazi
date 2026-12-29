// สร้างไฟล์ภาพ 12 นักษัตร 10 ก้านฟ้า และ 5 ธาตุ (SVG + PNG พื้นโปร่งใส) กับหน้าแสดงผล ลงใน src/assets/badges
// ใช้: npm run badges  (ภาพต้นฉบับ: src/badges/badge-art.js ส่วนนักษัตรอยู่ที่ src/fullchart/zodiac-art.js)
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser } from './browser.mjs';
import { STEM_BADGES, ELEMENT_BADGES, stemBadge, elementBadge } from '../src/badges/badge-art.js';
import { zodiacArt } from '../src/fullchart/zodiac-art.js';
import { BRANCHES, ELEMENTS as ELEMENT_KEYS, branchElement, isYang } from '../src/bazi/engine.js';
import { BRANCH_TH } from '../src/bazi/text.js';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../src/assets/badges');
const PNG = { large: 512, small: 128 };

const STEMS = {
  jia: ['甲', 'เจี่ย', 'ไม้หยาง', 'ต้นไม้ใหญ่'], yi: ['乙', 'อี่', 'ไม้หยิน', 'ไม้เลื้อย'],
  bing: ['丙', 'ปิ่ง', 'ไฟหยาง', 'ดวงอาทิตย์'], ding: ['丁', 'ติง', 'ไฟหยิน', 'เปลวเทียน'],
  wu: ['戊', 'อู้', 'ดินหยาง', 'ภูเขา'], ji: ['己', 'จี่', 'ดินหยิน', 'ดินเพาะปลูก'],
  geng: ['庚', 'เกิง', 'โลหะหยาง', 'ดาบและขวาน'], xin: ['辛', 'ซิน', 'โลหะหยิน', 'แหวนอัญมณี'],
  ren: ['壬', 'เหริน', 'น้ำหยาง', 'คลื่นทะเล'], gui: ['癸', 'กุ่ย', 'น้ำหยิน', 'สายฝน'],
};
// [อักษร, ชื่อไทย, ภาพ, ให้กำเนิดธาตุถัดไปอย่างไร]
const ELEMENTS = {
  wood: ['木', 'ไม้', 'ใบไม้', 'ไม้เป็นเชื้อให้ไฟ'], fire: ['火', 'ไฟ', 'เปลวไฟ', 'ไฟเผาแล้วกลายเป็นดิน'], earth: ['土', 'ดิน', 'หินซ้อน', 'ดินให้กำเนิดโลหะ'],
  metal: ['金', 'โลหะ', 'ก้อนทอง', 'โลหะให้กำเนิดน้ำ'], water: ['水', 'น้ำ', 'หยดน้ำ', 'น้ำหล่อเลี้ยงไม้'],
};

// 12 นักษัตรมีภาพเดียวใช้ทุกขนาด จึงไม่มีไฟล์ -small
const ZODIAC_KEYS = ['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'goat', 'monkey', 'rooster', 'dog', 'pig'];
const zodiacBadge = (key) => zodiacArt(ZODIAC_KEYS.indexOf(key)).replace('<svg class="zodiac" ', '<svg xmlns="http://www.w3.org/2000/svg" ');
const ZODIAC = Object.fromEntries(ZODIAC_KEYS.map((key, i) => {
  const [reading, year, animal] = BRANCH_TH[i];
  return [key, [BRANCHES[i], reading, `${ELEMENTS[ELEMENT_KEYS[branchElement(i)]][1]}${isYang(i) ? 'หยาง' : 'หยิน'}`, `${year} (${animal})`]];
}));

const SETS = [['zodiac', ZODIAC_KEYS, zodiacBadge, ZODIAC], ['stems', STEM_BADGES, stemBadge, STEMS], ['elements', ELEMENT_BADGES, elementBadge, ELEMENTS]];

// ---------- หน้าแสดงผล ----------
const sizes = (art, key) => `<span class="sizes"><i style="width:48px">${art(key, 'small')}</i><i style="width:32px">${art(key, 'small')}</i><i style="width:20px">${art(key, 'small')}</i></span>`;
const card = (dir, art, key, [han, ...text]) => `<li><span class="big">${art(key)}</span>${sizes(art, key)}<h3><b lang="zh">${han}</b> ${text[0]}</h3><p>${dir !== 'elements' ? `${text[1]} · ${text[2]}` : text[1]}</p><code>${dir}/${key}</code></li>`;

// ธาตุที่ i ควบคุมธาตุที่ i + 2 (เส้นประรูปดาวด้านใน)
const CONTROLS = ['รากไม้ยึดดิน', 'ไฟหลอมโลหะ', 'ดินกั้นน้ำ', 'โลหะตัดไม้', 'น้ำดับไฟ'];
const CONTROL_ORDER = [0, 2, 4, 1, 3];

function cycle(size, control = false) {
  const at = (deg, r) => [50 + r * Math.sin(deg * Math.PI / 180), 50 - r * Math.cos(deg * Math.PI / 180)];
  const arrows = ELEMENT_BADGES.map((_, i) => {
    const [a, b] = [i * 72 + 25, i * 72 + 47];
    const [x1, y1] = at(a, 38), [x2, y2] = at(b, 38);
    const tip = [at(b + 3.5, 38), at(b - 2, 40.4), at(b - 2, 35.6)].map((p) => p.map((v) => v.toFixed(2)).join(' ')).join('L');
    return `<path d="M${x1.toFixed(2)} ${y1.toFixed(2)}A38 38 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M${tip}Z" fill="currentColor"/>`;
  }).join('');
  const stars = control ? ELEMENT_BADGES.map((_, i) => {
    const [x1, y1] = at(i * 72, 38), [x2, y2] = at((i + 2) * 72, 38);
    const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
    const on = (d, side = 0) => `${(x1 + ux * d - uy * side).toFixed(2)} ${(y1 + uy * d + ux * side).toFixed(2)}`;
    return `<path d="M${on(14)}L${on(len - 18)}" fill="none" stroke="currentColor" stroke-width="1.1" stroke-dasharray="2.6 1.9"/><path d="M${on(len - 13.5)}L${on(len - 18.5, 2.3)}L${on(len - 18.5, -2.3)}Z" fill="currentColor"/>`;
  }).join('') : '';
  const nodes = ELEMENT_BADGES.map((k, i) => { const [x, y] = at(i * 72, 38); return `<span style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%">${elementBadge(k, size)}</span>`; }).join('');
  return `<div class="cycle ${size}" role="img" aria-label="วงจรหล่อเลี้ยง ไม้ ไฟ ดิน โลหะ น้ำ แล้ววนกลับมาที่ไม้${control ? ' และวงจรควบคุม ไม้ ดิน น้ำ ไฟ โลหะ แล้ววนกลับมาที่ไม้' : ''}"><svg viewBox="0 0 100 100">${arrows}<g class="control">${stars}</g></svg>${nodes}</div>`;
}

const line = (dash) => `<svg viewBox="0 0 40 10" aria-hidden="true"><path d="M1 5H32" fill="none" stroke="currentColor" stroke-width="2.4"${dash}/><path d="M40 5L31 .5V9.5Z" fill="currentColor"/></svg>`;
const theme = (name, title) => `<section class="${name}"><div class="wrap">
<h2>${title}</h2>
<h3 class="set">12 นักษัตร <small>กรอบวงกลม</small></h3><ul class="zodiac">${ZODIAC_KEYS.map((k) => card('zodiac', zodiacBadge, k, ZODIAC[k])).join('')}</ul>
<h3 class="set">10 ก้านฟ้า <small>กรอบสี่เหลี่ยม</small></h3><ul class="stems">${STEM_BADGES.map((k) => card('stems', stemBadge, k, STEMS[k])).join('')}</ul>
<h3 class="set">5 ธาตุ <small>กรอบห้าเหลี่ยม</small></h3><ul class="elements">${ELEMENT_BADGES.map((k) => card('elements', elementBadge, k, ELEMENTS[k])).join('')}</ul>
<h3 class="set">ตัวอย่างวงจรหล่อเลี้ยง <small>แบบใหญ่และแบบเล็ก</small></h3>
<div class="demo">${cycle('large')}<div>${cycle('small')}<ol>${ELEMENT_BADGES.map((k) => `<li>${ELEMENTS[k][3]}</li>`).join('')}</ol></div></div>
<h3 class="set">ตัวอย่างวงจรหล่อเลี้ยง + ควบคุม <small>แบบใหญ่และแบบเล็ก</small></h3>
<div class="demo">${cycle('large', true)}<div>${cycle('small', true)}<div class="keys">
<div><h4>${line('')}หล่อเลี้ยง</h4><ol>${ELEMENT_BADGES.map((k) => `<li>${ELEMENTS[k][3]}</li>`).join('')}</ol></div>
<div><h4 class="control">${line(' stroke-dasharray="5 3.6"')}ควบคุม</h4><ol>${CONTROL_ORDER.map((i) => `<li>${CONTROLS[i]}</li>`).join('')}</ol></div></div></div></div>
</div></section>`;

const page = `<!DOCTYPE html>
<html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>ภาพ 12 นักษัตร 10 ก้านฟ้า และ 5 ธาตุ — BaZi × MBTI | Destiny Code</title>
<meta name="description" content="ภาพสัญลักษณ์ 12 นักษัตร 10 ก้านฟ้า และ 5 ธาตุ พร้อมวงจรหล่อเลี้ยงและควบคุม บนพื้นสว่างและพื้นมืด">
<meta property="og:title" content="ภาพ 12 นักษัตร 10 ก้านฟ้า และ 5 ธาตุ — BaZi × MBTI | Destiny Code">
<meta property="og:description" content="ภาพสัญลักษณ์ 12 นักษัตร 10 ก้านฟ้า และ 5 ธาตุ พร้อมวงจรหล่อเลี้ยงและควบคุม บนพื้นสว่างและพื้นมืด">
<meta property="og:image" content="https://app-iota-roan-55.vercel.app/assets/brand/destiny-code-banner.webp">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<!-- สร้างจาก scripts/make-badges.mjs อย่าแก้ไฟล์นี้โดยตรง -->
<style>
@font-face{font-family:'Plex Thai';src:url('../fonts/ibm-plex-sans-thai-looped-400-thai.woff2') format('woff2');font-weight:400;unicode-range:U+0E00-0E7F}
@font-face{font-family:'Plex Thai';src:url('../fonts/ibm-plex-sans-thai-looped-600-thai.woff2') format('woff2');font-weight:600 700;unicode-range:U+0E00-0E7F}
*{box-sizing:border-box}body{margin:0;font:16px/1.6 'Plex Thai','IBM Plex Sans Thai Looped','Leelawadee UI','Noto Sans Thai','Thonburi','Noto Sans SC','Microsoft YaHei','PingFang SC',sans-serif}
.light{background:#f6f4fb;color:#1a1830;--dim:#62677f;--card:#fff;--line:#cbc5df;--brand:#6136c9;--control:#c02a4e}.dark{background:#111321;color:#f1eef8;--dim:#9aa2bf;--card:#181b2e;--line:#363a5e;--brand:#bba6f7;--control:#ff9aa8}
.wrap{max-width:1160px;margin:auto;padding:48px 20px 56px}h1,h2,h3,p,ul,ol{margin:0;padding:0}
header{padding:0 0 28px}h1{font-size:clamp(1.6rem,4vw,2.2rem);line-height:1.35}h2{font-size:1.5rem}header p,p,small{color:var(--dim)}
.set{margin:32px 0 14px;font-size:1.15rem}.set small{font-weight:400;font-size:.95rem;margin-left:6px}
ul{list-style:none;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:16px}
ul.zodiac{grid-template-columns:repeat(6,minmax(0,1fr))}
ul li{padding:18px 12px 14px;border:1px solid var(--line);border-radius:18px;background:var(--card);text-align:center}
svg{display:block;width:100%;height:auto}.big{display:block;width:min(128px,82%);margin:auto}.sizes{display:flex;justify-content:center;align-items:end;gap:10px;margin:14px 0 8px}
li h3{font-size:1.05rem}li h3 b{font-size:1.3rem;margin-right:2px}li p{font-size:.92rem;line-height:1.45}code{display:block;margin-top:6px;font-size:.8rem;color:var(--dim)}
.demo{display:grid;grid-template-columns:minmax(0,460px) minmax(0,1fr);gap:40px;align-items:center;padding:24px;border:1px solid var(--line);border-radius:18px;background:var(--card)}
.cycle{position:relative;width:100%;aspect-ratio:1;color:var(--brand)}.cycle>svg{position:absolute;inset:0}.cycle span{position:absolute;width:24%;transform:translate(-50%,-50%)}.cycle.small{width:150px}
h4{display:flex;align-items:center;gap:10px;margin:0;color:var(--brand)}h4 svg{width:40px}.control,h4.control{color:var(--control)}
.keys{display:flex;flex-wrap:wrap;gap:20px 36px;margin-top:24px}.keys ol{margin-top:8px}
ol{margin:20px 0 0 1.3em}ol li{padding:2px 0}
@media(max-width:820px){ul,ul.zodiac{grid-template-columns:repeat(3,minmax(0,1fr))}.demo{grid-template-columns:1fr;gap:24px}}
@media(max-width:520px){ul,ul.zodiac{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.wrap{padding:32px 14px 40px}.demo{padding:16px}}
</style></head><body>
<div class="light"><header class="wrap" style="padding-bottom:0"><h1>ภาพ 12 นักษัตร 10 ก้านฟ้า และ 5 ธาตุ</h1>
<p>ก้านฟ้าและธาตุมีแบบใหญ่ และแบบเล็กที่เส้นหนากว่าสำหรับแสดงไม่เกินราว 48px ส่วนนักษัตรใช้ภาพเดียวทุกขนาด · ไฟล์: <code style="display:inline">ชื่อ.svg</code> <code style="display:inline">ชื่อ-small.svg</code> และ .png ชื่อเดียวกัน</p></header></div>
${theme('light', 'พื้นสว่าง')}${theme('dark', 'พื้นมืด')}
</body></html>
`;

// ---------- เขียนไฟล์ ----------
const b = await openBrowser();
try {
  await b.open('/404.html', 600);
  for (const [dir, keys, art] of SETS) {
    mkdirSync(join(OUT, dir), { recursive: true });
    for (const key of keys) for (const [size, px] of Object.entries(PNG)) {
      if (dir === 'zodiac' && size === 'small') continue;
      const svg = art(key, size);
      const name = join(OUT, dir, size === 'large' ? key : `${key}-small`);
      writeFileSync(`${name}.svg`, svg);
      const png = await b.run(`const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(${JSON.stringify(svg.replace('<svg ', `<svg width="${px}" height="${px}" `))}); await i.decode();
        const c = document.createElement('canvas'); c.width = c.height = ${px}; c.getContext('2d').drawImage(i, 0, 0, ${px}, ${px}); return c.toDataURL('image/png').split(',')[1];`);
      writeFileSync(`${name}.png`, Buffer.from(png, 'base64'));
    }
  }
} finally { await b.close(); }
writeFileSync(join(OUT, 'badges.html'), page);
console.log('สร้างภาพ 27 ชุด และ badges.html ใน src/assets/badges');
