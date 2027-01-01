import { esc } from './html.js';
import { icon } from './icons.js';

// แบรนด์หลักคือ Destiny Code — เว็บนี้เป็นส่วนความรู้ BaZi × MBTI ภายใต้แบรนด์นั้น
export const SITE = {
  name: 'Destiny Code',
  section: 'BaZi × MBTI',
  tagline: 'Decode Your Life.',
  // URL ของเว็บหลัก Destiny Code — ยังไม่มี ปล่อยว่างไว้ เมื่อมีแล้วใส่ค่าเดียวตรงนี้
  // ส่วนท้ายเว็บและหน้า "ที่มา" จะลิงก์ไปให้เอง
  parentUrl: '',
  description:
    'BaZi × MBTI โดย Destiny Code — อ่านความสอดคล้องระหว่าง MBTI 16 แบบ กับ 10 เสา (天干) ในศาสตร์ปาจื้อ ครบทั้ง 160 ตัวตน พร้อมคำนวณธาตุประจำตัวจากวันเกิด',
};

// โดเมนไซต์ — ตั้งค่าผ่าน env SITE_URL ตอน build (บน Vercel ให้ใส่ใน Project Settings > Environment Variables)
// ถ้าไม่ได้ตั้งจะเดาโดเมนจากตัวแปรที่ Vercel ส่งมาให้ แล้วค่อย fallback เป็น example.com
const vercelHost =
  process.env.VERCEL_ENV === 'production'
    ? process.env.VERCEL_PROJECT_PRODUCTION_URL
    : process.env.VERCEL_URL;
export const SITE_URL = (
  process.env.SITE_URL ||
  (vercelHost ? `https://${vercelHost}` : '') ||
  'https://example.com'
).replace(/\/$/, '');

const YEAR = new Date().getFullYear();

// ช่องทางโซเชียลในส่วนท้าย — เพิ่มช่องทางใหม่ได้โดยเพิ่มบรรทัดในรายการนี้
// icon คือชื่อไอคอนในชุด useAnimations (src/vendor/useanimations/icons.json)
export const SOCIALS = [
  { label: 'Facebook', icon: 'facebook', url: 'https://www.facebook.com/DestinyCode168' },
];
const OG_IMAGE = `${SITE_URL}/assets/brand/destiny-code-banner.webp`;

// ชื่อแบรนด์ — เป็นลิงก์ไปเว็บหลักเมื่อมี parentUrl
export function brandLink(label = SITE.name) {
  return SITE.parentUrl ? `<a href="${esc(SITE.parentUrl)}">${esc(label)}</a>` : esc(label);
}

// ปฏิทินดวง (เว็บ Chinese Calendar) — เว็บอีกตัวของ Destiny Code · vercel.json ดึงมาแสดงใต้ที่อยู่นี้ หน้านั้นไม่มีเมนูของเว็บเรา จึงเปิดในแท็บใหม่
export const CALENDAR = { url: '/calendar/', label: 'ปฏิทินดวง' };

// เมนูบน — menuOnly: ไม่แสดงในแถบบนจอกว้าง (โลโก้พากลับหน้าแรกอยู่แล้ว) แต่มีในเมนูของจอเล็ก · external: เปิดเว็บอื่นในแท็บใหม่
const NAV = [
  { href: '/', label: 'หน้าแรก', key: 'home', menuOnly: true },
  { href: '/stems/', label: 'ธาตุและเสา', key: 'stems' },
  { href: '/mbti/', label: '16 MBTI', key: 'mbti' },
  { href: '/matrix/', label: '160 ตัวตน', key: 'matrix' },
  { href: '/knowledge/', label: 'ความรู้', key: 'knowledge' },
  { href: CALENDAR.url, label: CALENDAR.label, external: true },
];
// รายการในส่วนท้ายเว็บ กลุ่ม "ความรู้"
const FOOT_KNOWLEDGE = [
  { href: '/knowledge/', label: 'ความรู้ทั้งหมด' },
  { href: '/tengods/', label: 'สิบเทพ' },
  { href: '/about/', label: 'ที่มา' },
  { href: '/privacy/', label: 'ความเป็นส่วนตัว' },
  { href: '/terms/', label: 'ข้อกำหนดการใช้งาน' },
];
const navLink = (n, active) => (n.external
  ? `<a class="nav-ext" href="${n.href}" target="_blank" rel="noopener"><span data-day-element>${esc(n.label)}</span>${icon('externalLink')}<span class="visually-hidden"> (เปิดในแท็บใหม่)</span></a>`
  : `<a href="${n.href}"${n.menuOnly ? ' class="nav-home"' : ''}${active === n.key ? ' aria-current="page"' : ''}>${esc(n.label)}</a>`);

// ปุ่มชวนไปหน้าถอดรหัสปาจื้อ — อยู่ระหว่างเมนูกับช่องค้นหา บนจอเล็กเป็นปุ่มลอยด้านล่างจอ และมีในเมนูด้วย
const CTA = { href: '/bazi-calculator/', label: 'ถอดรหัสปาจื้อ', key: 'bazi' };
const ctaLink = (cls, active) => `<a class="nav-cta ${cls}" href="${CTA.href}"${active === CTA.key ? ' aria-current="page"' : ''}>${icon('explore')}${esc(CTA.label)}</a>`;

// ปุ่มบัญชี — ซ่อนไว้ก่อนเสมอ src/member/member.js เป็นคนแสดงและใส่คำกับลิงก์ตามสถานะ
// MEMBER_MODE: ไม่ตั้ง = hidden · ค่าที่ไม่รู้จัก = off
export const MEMBER = ['on', 'hidden'].find((m) => m === (process.env.MEMBER_MODE || 'hidden')) ?? 'off';
const accountLink = (cls) => `<a class="${cls}" href="/me/" data-account hidden>${icon('user')}<span data-account-label>ดวงของฉัน</span></a>`;

export function layout({ title, description, active, body, scripts = '', bodyClass = '', head = '', crumbs = null }) {
  const pageTitle = title ? `${title} — ${SITE.section} | ${SITE.name}` : `${SITE.section} — ${SITE.name}`;
  return `<!DOCTYPE html>
<html lang="th" data-member="${MEMBER}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(pageTitle)}</title>
<meta name="description" content="${esc(description || SITE.description)}">
<meta property="og:title" content="${esc(pageTitle)}">
<meta property="og:description" content="${esc(description || SITE.description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(SITE.name)}">
<meta property="og:image" content="${OG_IMAGE}">
<meta property="og:locale" content="th_TH">
<meta name="color-scheme" content="dark light">
<script>
// ตั้งธีมก่อนวาดหน้า กันหน้ากะพริบ — ใช้ค่าที่ผู้ใช้เคยเลือก ถ้าไม่เคยเลือกให้ตามการตั้งค่าของเครื่อง
(function () {
  var t = null;
  try { t = localStorage.getItem('theme'); } catch (e) {}
  if (t !== 'light' && t !== 'dark') {
    t = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  document.documentElement.setAttribute('data-theme', t);
})();
</script>
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/assets/fonts/ibm-plex-sans-thai-looped-400-thai.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/ibm-plex-sans-thai-looped-400-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/fonts.css">
<link rel="stylesheet" href="/assets/site.css">
<link rel="stylesheet" href="/assets/member/member.css">
${head}</head>
<body${bodyClass ? ` class="${bodyClass}"` : ''}>
<header class="site-header">
  <div class="wrap bar">
    <a class="brand" href="/" aria-label="${esc(SITE.section)} โดย ${esc(SITE.name)} — หน้าแรก">
      <span class="brand-mark" aria-hidden="true"></span>
      <span class="brand-text"><span class="brand-section">${SITE.section.split(' × ').map((w, i) => `<span class="bs-${i + 1}">${esc(w)}</span>`).join(' × ')}</span><span class="brand-by">โดย ${esc(SITE.name)}</span></span>
    </a>
    ${ctaLink('nav-cta--bar', active)}
    <button class="search-btn" id="searchBtn" type="button" aria-label="ค้นหาในเว็บนี้" aria-haspopup="dialog" title="ค้นหา — กด /">
      ${icon('searchToX', 'toggle')}
      <span class="search-btn-text">ค้นหา</span>
    </button>
    ${accountLink('account-bar')}
    <button class="theme-btn" id="themeBtn" type="button" aria-label="สลับธีมสว่าง/มืด" title="สลับธีมสว่าง/มืด">
      <span class="icon-sun">${icon('sun')}</span>
      <span class="icon-moon">${icon('moon')}</span>
    </button>
    <button class="nav-toggle" id="navToggle" aria-expanded="false" aria-controls="siteNav" aria-label="เปิดเมนู">${icon('menu2', 'toggle')}</button>
    <nav class="nav" id="siteNav">
      ${NAV.map((n) => navLink(n, active)).join('\n      ')}
      ${accountLink('account-menu')}
      ${ctaLink('nav-cta--menu', active)}
    </nav>
  </div>
</header>
${active === CTA.key ? '' : ctaLink('nav-cta--float', active)}
<main>
${crumbs ? breadcrumb(crumbs) : ''}${body}
</main>
<footer class="site-footer">
  <div class="wrap footer-grid">
    <div class="footer-col footer-brand">
      <div class="footer-brand-row">
        <span class="footer-logo" aria-hidden="true"></span>
        <strong class="footer-name">${brandLink()}</strong>
      </div>
      <p class="footer-about">${esc(SITE.section)} — Exploring Personality Through the Four Pillars of Destiny</p>
      <span class="footer-badge"><span class="footer-badge-dot" aria-hidden="true"></span>${esc(SITE.tagline)}</span>
      <p class="footer-note">ทุกคำอ่านคือการตีความแนวโน้มตามหลักศาสตร์ ไม่ใช่การกำหนดอนาคต เพราะทุกการตัดสินใจยังเป็นของคุณ</p>
    </div>
    <nav class="footer-col" aria-label="เมนูส่วนท้าย: สำรวจ">
      <h2 class="footer-head">สำรวจ</h2>
      <ul class="footer-list">
        ${[...NAV.filter((n) => !n.external && n.key !== 'knowledge'), CTA, { href: '/full-bazi-chart/', label: 'Full BaZi Chart' }].map((n) => `<li><a href="${n.href}">${esc(n.label)}</a></li>`).join('')}
        <li><a href="${CALENDAR.url}" target="_blank" rel="noopener"><span data-day-element>${esc(CALENDAR.label)}</span><span class="visually-hidden"> (เปิดในแท็บใหม่)</span></a></li>
      </ul>
    </nav>
    <nav class="footer-col" aria-label="เมนูส่วนท้าย: ความรู้">
      <h2 class="footer-head">ความรู้</h2>
      <ul class="footer-list">
        ${FOOT_KNOWLEDGE.map((n) => `<li><a href="${n.href}">${esc(n.label)}</a></li>`).join('')}
      </ul>
    </nav>
    ${SOCIALS.length ? `<div class="footer-col">
      <h2 class="footer-head">ติดตาม</h2>
      <div class="footer-social">
        ${SOCIALS.map((s) => `<a class="social-btn" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(s.label)} ของ ${esc(SITE.name)} (เปิดในแท็บใหม่)" title="${esc(s.label)}">${icon(s.icon)}</a>`).join('')}
      </div>
      <p class="footer-note">ติดตามเนื้อหาใหม่ของ ${esc(SITE.name)}</p>
    </div>` : ''}
  </div>
  <div class="wrap footer-bottom">
    <span>© ${YEAR} ${esc(SITE.name)} · Crafted with <span class="visually-hidden">love</span>${icon('heart2', 'view')} Powered by <span class="visually-hidden">coffee</span>${icon('coffee', 'view')}</span>
    <span class="footer-bottom-right">${esc(SITE.section)}<span class="footer-sep" aria-hidden="true"></span>16 × 10 = 160 ตัวตน</span>
  </div>
</footer>
<div class="search-modal" id="searchModal" role="dialog" aria-modal="true" aria-labelledby="searchTitle" hidden>
  <div class="search-panel">
    <h2 class="visually-hidden" id="searchTitle">ค้นหาในเว็บนี้</h2>
    <div class="search-field">
      ${icon('searchToX', 'toggle')}
      <input id="searchInput" type="search" placeholder="ค้นหา MBTI, เสา หรือตัวตน — เช่น ENFJ, ไฟ หยิน, 甲" autocomplete="off" spellcheck="false" aria-label="พิมพ์คำค้นหา">
      <button type="button" class="search-close" id="searchClose" aria-label="ปิดการค้นหา">${icon('plusToX', 'toggle')}</button>
    </div>
    <div class="search-results" id="searchResults" aria-label="ผลการค้นหา"></div>
    <p class="search-foot"><kbd>Esc</kbd> ปิด · <kbd>↑</kbd><kbd>↓</kbd> เลือก · <kbd>Enter</kbd> เปิด</p>
  </div>
</div>
<script src="/assets/icons.js" defer></script>
<script src="/assets/app.js" defer></script>
<script src="/assets/search-index.js" defer></script>
<script src="/assets/search.js" defer></script>
<script type="module" src="/assets/member/member.js"></script>
${scripts}
</body>
</html>`;
}

export function breadcrumb(items) {
  const parts = [`<a href="/">หน้าแรก</a>`];
  items.forEach((it, i) => {
    parts.push('<span class="sep">/</span>');
    parts.push(it.href ? `<a href="${it.href}">${esc(it.label)}</a>` : `<span>${esc(it.label)}</span>`);
  });
  return `<div class="wrap" style="padding-top:8px"><nav class="breadcrumb" aria-label="เส้นทาง">${parts.join('')}</nav></div>\n`;
}
