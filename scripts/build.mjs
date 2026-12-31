// สร้างเว็บไซต์แบบไฟล์คงที่ (static site) — ออกไฟล์ไว้ที่ app/dist
import { mkdirSync, writeFileSync, rmSync, cpSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { TYPES } from '../src/data/mbti.js';
import { STEMS } from '../src/data/stems.js';
import { ALL_PAIRS } from '../src/data/pairs.js';
import { layout, MEMBER, SITE_URL } from '../src/lib/layout.js';
import { baziCalculatorPage } from '../src/lib/bazi-page.js';
import { fullChartPage } from '../src/lib/full-chart-page.js';
import { mePage, privacyPage, RESTORE_WINDOW, termsPage } from '../src/lib/member-pages.js';
import { iconsJs } from '../src/lib/icons.js';
import { searchIndexJs } from '../src/lib/search-index.js';
import {
  homePage,
  matrixPage,
  mbtiIndexPage,
  mbtiPage,
  stemPage,
  pairPage,
  elementsStemsPage,
  knowledgePage,
  tengodsPage,
  aboutPage,
} from '../src/lib/pages.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const dist = join(root, 'dist');

// โดเมนไซต์ — คำนวณใน src/lib/layout.js (ใช้ร่วมกับ og:image)
const siteUrl = SITE_URL;

let pages = 0;
const sitemap = [];

function write(relPath, html) {
  const file = join(dist, relPath);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html, 'utf8');
  pages++;
}

// กำหนดความสำคัญ/ความถี่ในการอัปเดตของแต่ละหน้า สำหรับ sitemap
function seo(relPath) {
  const url = '/' + relPath.replace(/index\.html$/, '');
  if (url === '/') return { url, priority: '1.0', freq: 'weekly' };
  if (url.startsWith('/pair/')) return { url, priority: '0.6', freq: 'monthly' };
  if (url.startsWith('/mbti/')) return { url, priority: '0.8', freq: 'monthly' };
  if (url.startsWith('/stems/')) return { url, priority: '0.8', freq: 'monthly' };
  if (url.startsWith('/matrix')) return { url, priority: '0.9', freq: 'weekly' };
  return { url, priority: '0.7', freq: 'monthly' };
}

function page(relPath, opts) {
  write(relPath, layout(opts));
  sitemap.push(seo(relPath));
}

// เปิดให้ทุกคนใช้ระบบสมาชิกก่อนบอกระยะสำรองข้อมูลจริงไม่ได้ ต้องหยุดก่อนลบ dist
if (MEMBER === 'on' && !RESTORE_WINDOW) {
  console.error('ยังเปิด MEMBER_MODE=on ไม่ได้: หน้าความเป็นส่วนตัวยังไม่บอกระยะเก็บสำรองข้อมูล ให้ตั้ง RESTORE_WINDOW ใน src/lib/member-pages.js ตามค่า History window ใน Neon Console (Settings > Postgres) ก่อน');
  process.exit(1);
}

// ---------- ล้างโฟลเดอร์ผลลัพธ์ ----------
if (existsSync(dist)) rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

// ---------- หน้าแรก ----------
{
  const { body, scripts } = homePage();
  page('index.html', {
    title: null,
    description:
      'อ่านความสอดคล้องระหว่าง MBTI 16 แบบ กับ 10 เสา (天干) ในศาสตร์ปาจื้อ ครบทั้ง 160 ตัวตน พร้อมคำนวณธาตุประจำตัวจากวันเกิด',
    active: 'home',
    body,
    scripts,
  });
}

// ---------- ตาราง ----------
{
  const { body } = matrixPage();
  page('matrix/index.html', {
    title: '160 ตัวตน จาก MBTI × 10 เสา',
    description: 'ตารางคะแนนความสอดคล้องของ MBTI 16 แบบ กับ 10 เสาในศาสตร์ปาจื้อ ครบทั้ง 160 ตัวตน',
    active: 'matrix',
    crumbs: [{ label: '160 ตัวตน' }],
    body,
  });
}

// ---------- ดัชนี MBTI ----------
{
  const { body } = mbtiIndexPage();
  page('mbti/index.html', {
    title: 'MBTI 16 แบบ',
    description: 'บุคลิกภาพ MBTI ทั้ง 16 แบบ พร้อมเสาธาตุในศาสตร์ปาจื้อ ที่เข้ากันในแต่ละแบบ',
    active: 'mbti',
    crumbs: [{ label: '16 MBTI' }],
    body,
  });
}

// ---------- หน้า MBTI แต่ละชนิด ----------
for (const t of TYPES) {
  const { body } = mbtiPage(t);
  page(`mbti/${t.code.toLowerCase()}/index.html`, {
    title: `${t.code} ${t.nameTh} — คู่กับ 10 เสาในศาสตร์ปาจื้อ`,
    description: `${t.code} (${t.nameTh}) ${t.tagline} — ดูความสอดคล้องกับ 10 เสาในศาสตร์ปาจื้อ พร้อมคะแนนและคำอ่าน`,
    active: 'mbti',
    body,
  });
}

// ---------- ดัชนีเสา ----------
{
  const { body } = elementsStemsPage();
  page('stems/index.html', {
    title: 'ธาตุทั้งห้า และ 10 เสา (天干) ในศาสตร์ปาจื้อ',
    description: 'ธาตุทั้งห้า ไม้ ไฟ ดิน โลหะ น้ำ กับวงจรหล่อเลี้ยงและควบคุม และ 10 เสาที่ได้จากการแบ่งหยางกับหยิน',
    active: 'stems',
    crumbs: [{ label: 'ธาตุและเสา' }],
    body,
  });
}

// ---------- หน้าเสาแต่ละเสา ----------
for (const s of STEMS) {
  const { body } = stemPage(s);
  page(`stems/${s.key}/index.html`, {
    title: `${s.thai} ${s.hanzi} — กับ MBTI 16 แบบ`,
    description: `เสา${s.inline} (${s.hanzi} อ่านว่า ${s.read}) — ดูความสอดคล้องกับ MBTI ทั้ง 16 แบบ`,
    active: 'stems',
    body,
  });
}

// ---------- ถอดรหัสปาจื้อ ----------
page('bazi-calculator/index.html', {
  title: 'ถอดรหัสปาจื้อของคุณ ดูดวงปาจื้อสี่เสาฟรี',
  description: 'ถอดรหัสปาจื้อของคุณฟรี ดูดวงปาจื้อสี่เสาจากวัน เวลา และที่เกิด เห็นผังดวง ธาตุ สิบเทพ และวัยจร พร้อมคำอธิบายเบื้องต้น',
  active: 'bazi',
  crumbs: [{ label: 'ถอดรหัสปาจื้อ' }],
  ...baziCalculatorPage(),
});

// ---------- ผังดวงฉบับเต็ม ----------
page('full-bazi-chart/index.html', {
  title: 'Full BaZi Chart Plotting ผังดวงปาจื้อฉบับเต็ม',
  description: 'ตั้งผังดวงปาจื้อฉบับเต็มฟรี เห็นสี่เสา ราศีแฝง 12 ช่วงชีวิต สมดุลธาตุ ดาว วัยจร ปีจร และเดือนจรในหน้าเดียว มีคำไทยกำกับอักษรจีน',
  active: 'fullchart',
  crumbs: [{ label: 'ถอดรหัสปาจื้อ', href: '/bazi-calculator/' }, { label: 'ผังดวงฉบับเต็ม' }],
  ...fullChartPage(),
});

// ---------- หน้าคู่ทั้งหมด 160 คู่ ----------
for (const p of ALL_PAIRS) {
  const { body } = pairPage(p);
  page(`pair/${p.type.toLowerCase()}-${p.stem}/index.html`, {
    title: `${p.type} × ${STEMS.find((s) => s.key === p.stem).thai}`,
    description: p.summary,
    active: 'matrix',
    body,
  });
}

// ---------- หน้ากลางความรู้ ----------
{
  const { body } = knowledgePage();
  page('knowledge/index.html', {
    title: 'ความรู้',
    description: 'รวมความรู้พื้นฐานของศาสตร์ปาจื้อที่ใช้ในเว็บนี้ ธาตุทั้งห้า 10 เสา สิบเทพ และที่มาของข้อมูล',
    active: 'knowledge',
    crumbs: [{ label: 'ความรู้' }],
    body,
  });
}

// ---------- หน้าสิบเทพ ----------
{
  const { body } = tengodsPage();
  page('tengods/index.html', {
    title: 'สิบเทพ (十神) — บทบาทของเสาทั้งสิบ',
    description: 'สิบเทพในศาสตร์ปาจื้อคืออะไร — อธิบายครบทั้ง 10 บทบาท ความหมาย ข้อดี เรื่องที่ควรดูแล และวิธีหาจากธาตุประจำตัวของคุณ',
    active: 'knowledge',
    crumbs: [{ label: 'ความรู้', href: '/knowledge/' }, { label: 'สิบเทพ' }],
    body,
  });
}

// ---------- หน้าเกี่ยวกับ ----------
{
  const { body } = aboutPage();
  page('about/index.html', {
    title: 'ที่มาของข้อมูล',
    description: 'ที่มาของข้อมูล MBTI 16 แบบ กับ 10 เสาในศาสตร์ปาจื้อ และวิธีคำนวณคะแนนของทั้ง 160 ตัวตน',
    active: 'knowledge',
    crumbs: [{ label: 'ความรู้', href: '/knowledge/' }, { label: 'ที่มา' }],
    body,
  });
}

// ---------- ความเป็นส่วนตัว ----------
page('privacy/index.html', {
  title: 'ความเป็นส่วนตัว',
  description: 'เว็บนี้เก็บข้อมูลอะไร เก็บไว้ทำไม อยู่ที่ไหน และลบได้อย่างไร',
  crumbs: [{ label: 'ความเป็นส่วนตัว' }],
  ...privacyPage(),
});

// ---------- ข้อกำหนดการใช้งาน ----------
page('terms/index.html', {
  title: 'ข้อกำหนดการใช้งาน',
  description: 'ข้อตกลงในการใช้เว็บ คำอ่านดวง บัญชีสมาชิก และดวงที่เก็บไว้',
  crumbs: [{ label: 'ข้อกำหนดการใช้งาน' }],
  ...termsPage(),
});

// ---------- ดวงของฉัน ----------
// หน้าส่วนตัว: noindex และใช้ write จึงไม่อยู่ใน sitemap
write('me/index.html', layout({
  title: 'ดวงของฉัน',
  description: 'ข้อคิดของวันนี้จากธาตุประจำตัวของคุณ และดวงที่คุณเก็บไว้',
  ...mePage(),
}));

// ---------- 404 ----------
write(
  '404.html',
  layout({
    title: 'ไม่พบหน้านี้',
    description: 'ไม่พบหน้าที่คุณต้องการ',
    body: `<section class="section wrap wrap-narrow" style="text-align:center">
      <div class="kicker" style="color:var(--brand-ink);letter-spacing:0.14em;font-size:0.82rem">404</div>
      <h1 style="margin-top:10px">ไม่พบหน้านี้</h1>
      <p style="color:var(--ink-2)">ลิงก์อาจไม่ถูกต้อง หรือหน้าถูกย้าย</p>
      <a class="btn btn-primary" href="/">กลับหน้าแรก</a>
    </section>`,
  })
);

// ---------- ไฟล์ประกอบ ----------
mkdirSync(join(dist, 'assets'), { recursive: true });
cpSync(join(root, 'src/styles/site.css'), join(dist, 'assets/site.css'));
cpSync(join(root, 'src/styles/fonts.css'), join(dist, 'assets/fonts.css'));
writeFileSync(join(dist, 'assets/icons.js'), iconsJs(), 'utf8');
cpSync(join(root, 'src/client/app.js'), join(dist, 'assets/app.js'));
cpSync(join(root, 'src/client/search.js'), join(dist, 'assets/search.js'));

cpSync(join(root, 'src/bazi'), join(dist, 'assets/bazi'), { recursive: true });
cpSync(join(root, 'src/fullchart'), join(dist, 'assets/fullchart'), { recursive: true });
cpSync(join(root, 'src/member'), join(dist, 'assets/member'), { recursive: true });
mkdirSync(join(dist, 'assets/vendor'), { recursive: true });
cpSync(join(root, 'src/vendor/lunar-javascript/lunar.js'), join(dist, 'assets/vendor/lunar.js'));
cpSync(join(root, 'src/vendor/lunar-javascript/LICENSE'), join(dist, 'assets/vendor/lunar.LICENSE.txt'));

// ดัชนีสำหรับช่องค้นหา — สร้างจากข้อมูลจริงทุกครั้งที่ build
writeFileSync(join(dist, 'assets/search-index.js'), searchIndexJs(), 'utf8');

// ฟอนต์ที่ฝังไว้ในเว็บเอง — ให้หน้าตาเหมือนกันทุกเครื่องและใช้งานแบบออฟไลน์ได้
cpSync(join(root, 'src/assets/fonts'), join(dist, 'assets/fonts'), { recursive: true });

// ภาพแบรนด์ Destiny Code — โลโก้ (ใช้ทุกหน้า) และภาพ banner (ใช้เฉพาะหน้าแรกกับ og:image)
cpSync(join(root, 'src/assets/brand'), join(dist, 'assets/brand'), { recursive: true });
cpSync(join(root, 'src/assets/mbti'), join(dist, 'assets/mbti'), { recursive: true });
// ภาพ 12 นักษัตร 10 ก้านฟ้า 5 ธาตุ และหน้าแสดงผล /assets/badges/badges.html
cpSync(join(root, 'src/assets/badges'), join(dist, 'assets/badges'), { recursive: true });
cpSync(join(root, 'src/badges/badge-art.js'), join(dist, 'assets/badges/badge-art.js'));

// favicon — วงแหวนไล่สีม่วง-ชมพูกับอักษร DC (โลโก้จริงย่อเหลือ 32px แล้วอ่านไม่ออก)
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#8056E8"/>
      <stop offset="1" stop-color="#D84EAD"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="14" fill="#111321"/>
  <circle cx="32" cy="32" r="24" fill="none" stroke="url(#g)" stroke-width="3"/>
  <text x="32" y="41" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="25" font-weight="700" fill="#F1EEF8" letter-spacing="-1">DC</text>
</svg>`;
writeFileSync(join(dist, 'assets/favicon.svg'), favicon, 'utf8');

// robots — ชี้ sitemap ด้วย URL แบบเต็มตามมาตรฐาน (ต้องเป็น absolute URL)
writeFileSync(
  join(dist, 'robots.txt'),
  `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${siteUrl}/sitemap.xml\n`,
  'utf8'
);

// sitemap — ให้ผู้ค้นหาเก็บทุกหน้าได้ครบ
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemap
  .map(
    (s) => `  <url>
    <loc>${siteUrl}${s.url}</loc>
    <changefreq>${s.freq}</changefreq>
    <priority>${s.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;
writeFileSync(join(dist, 'sitemap.xml'), sitemapXml, 'utf8');

console.log(`สร้างเสร็จ ${pages} หน้า -> ${dist}`);
console.log(`  MBTI ${TYPES.length} · เสา ${STEMS.length} · คู่ ${ALL_PAIRS.length}`);
console.log(`  sitemap ${sitemap.length} รายการ`);
