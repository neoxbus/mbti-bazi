import { esc } from './html.js';

// แบรนด์หลักคือ Destiny Code — เว็บนี้เป็นส่วนความรู้ BaZi × MBTI ภายใต้แบรนด์นั้น
export const SITE = {
  name: 'Destiny Code',
  section: 'BaZi × MBTI',
  tagline: 'Decode Your Life.',
  // URL ของเว็บหลัก Destiny Code — ยังไม่มี ปล่อยว่างไว้ เมื่อมีแล้วใส่ค่าเดียวตรงนี้
  // ส่วนท้ายเว็บและหน้า "ที่มา" จะลิงก์ไปให้เอง
  parentUrl: '',
  description:
    'BaZi × MBTI โดย Destiny Code — อ่านความสัมพันธ์ระหว่างบุคลิกภาพ MBTI 16 ชนิด กับ 10 เสาในศาสตร์ปาจื้อ (天干) ครบทั้ง 160 คู่ พร้อมคำนวณธาตุของตัวเองจากวันเกิด',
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
// icon ต้องมีชื่อตรงกับใน SOCIAL_ICONS ด้านล่าง
const SOCIALS = [
  { label: 'Facebook', icon: 'facebook', url: 'https://www.facebook.com/DestinyCode168' },
];

const SOCIAL_ICONS = {
  facebook:
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M13.6 21v-7.2h2.5l.4-3h-2.9V8.9c0-.9.3-1.5 1.5-1.5h1.5V4.7c-.3 0-1.200-.1-2.200-.1-2.200 0-3.700 1.300-3.700 3.800v2.400H8.200v3h2.500V21z"></path></svg>',
};
const OG_IMAGE = `${SITE_URL}/assets/brand/destiny-code-banner.webp`;

// ชื่อแบรนด์ — เป็นลิงก์ไปเว็บหลักเมื่อมี parentUrl
export function brandLink(label = SITE.name) {
  return SITE.parentUrl ? `<a href="${esc(SITE.parentUrl)}">${esc(label)}</a>` : esc(label);
}

const NAV = [
  { href: '/', label: 'หน้าแรก', key: 'home' },
  { href: '/matrix/', label: 'ตาราง 160 คู่', key: 'matrix' },
  { href: '/mbti/', label: '16 MBTI', key: 'mbti' },
  { href: '/stems/', label: '10 เสา', key: 'stems' },
  { href: '/elements/', label: '5 ธาตุ', key: 'elements' },
  { href: '/tengods/', label: 'สิบเทพ', key: 'tengods' },
  { href: '/about/', label: 'ที่มา', key: 'about' },
];

export function layout({ title, description, active, body, scripts = '', bodyClass = '', head = '' }) {
  const pageTitle = title ? `${title} — ${SITE.section} | ${SITE.name}` : `${SITE.section} — ${SITE.name}`;
  return `<!DOCTYPE html>
<html lang="th">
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
${head}</head>
<body${bodyClass ? ` class="${bodyClass}"` : ''}>
<header class="site-header">
  <div class="wrap bar">
    <a class="brand" href="/" aria-label="${esc(SITE.name)} — ${esc(SITE.section)} หน้าแรก">
      <span class="brand-mark" aria-hidden="true"></span>
      <span class="brand-text"><span class="brand-name">${esc(SITE.name)}</span><span class="brand-section">${esc(SITE.section)}</span></span>
    </a>
    <button class="search-btn" id="searchBtn" type="button" aria-label="ค้นหาในเว็บนี้" aria-haspopup="dialog" title="ค้นหา — กด /">
      <svg class="search-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"></circle><line x1="16.5" y1="16.5" x2="21" y2="21"></line></svg>
      <span class="search-btn-text">ค้นหา</span>
    </button>
    <button class="theme-btn" id="themeBtn" type="button" aria-label="สลับธีมสว่าง/มืด" title="สลับธีมสว่าง/มืด">
      <svg class="icon-sun" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"></path></svg>
      <svg class="icon-moon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"></path></svg>
    </button>
    <button class="nav-toggle" id="navToggle" aria-expanded="false" aria-controls="siteNav" aria-label="เปิดเมนู">☰</button>
    <nav class="nav" id="siteNav">
      ${NAV.map((n) => `<a href="${n.href}"${active === n.key ? ' aria-current="page"' : ''}>${esc(n.label)}</a>`).join('\n      ')}
    </nav>
  </div>
</header>
<main>
${body}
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
    </div>
    <nav class="footer-col" aria-label="เมนูส่วนท้าย: สำรวจ">
      <h2 class="footer-head">สำรวจ</h2>
      <ul class="footer-list">
        ${NAV.slice(0, 4).map((n) => `<li><a href="${n.href}">${esc(n.label)}</a></li>`).join('')}
      </ul>
    </nav>
    <nav class="footer-col" aria-label="เมนูส่วนท้าย: ความรู้">
      <h2 class="footer-head">ความรู้</h2>
      <ul class="footer-list">
        ${NAV.slice(4).map((n) => `<li><a href="${n.href}">${esc(n.label)}</a></li>`).join('')}
      </ul>
      <p class="footer-note">คำอ่านทั้งหมดเป็นการตีความ ไม่ใช่คำทำนาย</p>
    </nav>
    ${SOCIALS.length ? `<div class="footer-col">
      <h2 class="footer-head">ติดตาม</h2>
      <div class="footer-social">
        ${SOCIALS.map((s) => `<a class="social-btn" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(s.label)} ของ ${esc(SITE.name)} (เปิดในแท็บใหม่)" title="${esc(s.label)}">${SOCIAL_ICONS[s.icon] || ''}</a>`).join('')}
      </div>
      <p class="footer-note">ติดตามเนื้อหาใหม่ของ ${esc(SITE.name)}</p>
    </div>` : ''}
  </div>
  <div class="wrap footer-bottom">
    <span>© ${YEAR} ${esc(SITE.name)} · Crafted with ❤️ Powered by ☕</span>
    <span class="footer-bottom-right">${esc(SITE.section)}<span class="footer-sep" aria-hidden="true"></span>16 × 10 = 160 คู่</span>
  </div>
</footer>
<div class="search-modal" id="searchModal" role="dialog" aria-modal="true" aria-labelledby="searchTitle" hidden>
  <div class="search-panel">
    <h2 class="visually-hidden" id="searchTitle">ค้นหาในเว็บนี้</h2>
    <div class="search-field">
      <svg class="search-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"></circle><line x1="16.5" y1="16.5" x2="21" y2="21"></line></svg>
      <input id="searchInput" type="search" placeholder="ค้นหา MBTI, เสา หรือคู่ — เช่น ENFJ, เจี่ยไม้, 甲" autocomplete="off" spellcheck="false" aria-label="พิมพ์คำค้นหา">
      <button type="button" class="search-close" id="searchClose" aria-label="ปิดการค้นหา">✕</button>
    </div>
    <div class="search-results" id="searchResults" aria-label="ผลการค้นหา"></div>
    <p class="search-foot"><kbd>Esc</kbd> ปิด · <kbd>↑</kbd><kbd>↓</kbd> เลือก · <kbd>Enter</kbd> เปิด</p>
  </div>
</div>
<script src="/assets/app.js" defer></script>
<script src="/assets/search-index.js" defer></script>
<script src="/assets/search.js" defer></script>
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
  return `<nav class="wrap breadcrumb" aria-label="เส้นทาง">${parts.join('')}</nav>`;
}
