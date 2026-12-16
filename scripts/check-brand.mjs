// ตรวจว่าไฟล์ที่ build ออกมาเป็นแบรนด์ Destiny Code ครบ — อ่านไฟล์ใน dist อย่างเดียว ไม่ต้องเปิดเบราว์เซอร์
// ใช้: node scripts/check-brand.mjs   (ต้อง build ก่อน)
import { readdirSync, statSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ELEMENTS } from '../src/data/elements.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dist = resolve(__dirname, '..', 'dist');

const SECTION = 'BaZi × MBTI';
const BRAND = 'Destiny Code';
const BANNER = 'destiny-code-banner.webp';
const ELEMENT_COLORS = {
  wood: '#42cda6',
  fire: '#f05a83',
  earth: '#e9a84c',
  metal: '#c5d0e0',
  water: '#538beb',
};
const CORE_COLORS = ['#111321', '#8056e8', '#d84ead', '#f1eef8'];
const OLD_MARKS = ['ธาตุกับ MBTI', 'e6c07a', '230, 192, 122'];

const problems = [];
const files = [];
(function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full);
    else files.push(full);
  }
})(dist);

const rel = (f) => relative(dist, f).replace(/\\/g, '/');
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');

for (const file of files) {
  const ext = extname(file);
  if (!['.html', '.js', '.css', '.svg'].includes(ext)) continue;
  const text = readFileSync(file, 'utf8');
  const lower = text.toLowerCase();

  // ของเก่าต้องไม่เหลือ
  for (const mark of OLD_MARKS) {
    if (lower.includes(mark.toLowerCase())) problems.push(`${rel(file)}: ยังมี "${mark}" ของดีไซน์เดิม`);
  }

  if (ext !== '.html') continue;
  const page = rel(file);
  const isHome = page === 'index.html';

  const title = unesc((text.match(/<title>([^<]*)<\/title>/) || [])[1] || '');
  if (isHome) {
    if (title !== `${SECTION} — ${BRAND}`) problems.push(`${page}: title หน้าแรกเป็น "${title}"`);
  } else if (!title.endsWith(` — ${SECTION} | ${BRAND}`)) {
    problems.push(`${page}: title ไม่ลงท้ายด้วยชื่อแบรนด์ ("${title}")`);
  }

  const og = (text.match(/<meta property="og:image" content="([^"]*)"/) || [])[1] || '';
  if (!og.endsWith(`/assets/brand/${BANNER}`)) problems.push(`${page}: ไม่มี og:image ชี้ไปที่ภาพ banner`);

  // ภาพใหญ่ต้องโหลดเฉพาะหน้าแรก (ไม่นับ og:image)
  if (!isHome) {
    const withoutOg = text.replace(/<meta property="og:image"[^>]*>/g, '');
    if (withoutOg.includes(BANNER)) problems.push(`${page}: โหลดภาพ banner ทั้งที่ไม่ใช่หน้าแรก`);
  }
}

// ไฟล์ภาพแบรนด์
for (const name of ['destiny-code-logo.webp', BANNER]) {
  if (!existsSync(join(dist, 'assets', 'brand', name))) problems.push(`ไม่มีไฟล์ assets/brand/${name}`);
}

// ระบบสี
const cssPath = join(dist, 'assets', 'site.css');
if (existsSync(cssPath)) {
  const css = readFileSync(cssPath, 'utf8').toLowerCase();
  for (const c of CORE_COLORS) if (!css.includes(c)) problems.push(`site.css: ไม่มีสีหลัก ${c}`);
  for (const [k, c] of Object.entries(ELEMENT_COLORS)) {
    if (!css.includes(c)) problems.push(`site.css: ไม่มีสีธาตุ ${k} ${c}`);
  }
  if (css.includes('@keyframes')) problems.push('site.css: มี @keyframes — งานนี้ต้องไม่มี animation');
} else {
  problems.push('ไม่มีไฟล์ assets/site.css');
}

for (const [k, c] of Object.entries(ELEMENT_COLORS)) {
  const got = String(ELEMENTS[k]?.color || '').toLowerCase();
  if (got !== c) problems.push(`src/data/elements.js: สีธาตุ ${k} เป็น ${got} ต้องเป็น ${c}`);
}

// วงแหวนห้าธาตุ (รอบที่ 2) — ตรวจเมื่อมีแล้วเท่านั้น จนกว่าจะเปิดใช้ด้วย --ring
if (process.argv.includes('--ring')) {
  for (const page of ['index.html', 'elements/index.html']) {
    const html = readFileSync(join(dist, page), 'utf8');
    const count = (html.match(/class="element-ring"/g) || []).length;
    if (count !== 1) { problems.push(`${page}: ต้องมีวงแหวนห้าธาตุ 1 วง พบ ${count}`); continue; }
    const fig = html.slice(html.indexOf('class="element-ring"'), html.indexOf('</figure>', html.indexOf('class="element-ring"')));
    for (const ch of ['木', '火', '土', '金', '水']) if (!fig.includes(ch)) problems.push(`${page}: วงแหวนไม่มีอักษร ${ch}`);
    if (!/<title[\s>]/.test(fig)) problems.push(`${page}: วงแหวนไม่มี <title> สำหรับโปรแกรมอ่านจอ`);
    const gen = (fig.match(/class="ring-gen"/g) || []).length;
    const ctl = (fig.match(/class="ring-ctl"/g) || []).length;
    if (gen !== 5) problems.push(`${page}: เส้นวงจรหล่อเลี้ยงต้องมี 5 พบ ${gen}`);
    if (ctl !== 5) problems.push(`${page}: เส้นวงจรควบคุมต้องมี 5 พบ ${ctl}`);
  }
}

if (problems.length) {
  const shown = problems.slice(0, 30);
  console.log(shown.map((p) => '  ✗ ' + p).join('\n'));
  if (problems.length > shown.length) console.log(`  … และอีก ${problems.length - shown.length} รายการ`);
  console.log(`\nพบปัญหา ${problems.length} รายการ`);
  process.exit(1);
}
console.log('แบรนด์ Destiny Code ครบ — ผ่านทั้งหมด');
