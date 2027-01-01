// ทดสอบปุ่มบัญชี กล่องเก็บดวง และหน้าดวงของฉันใน Chrome จริง กับฐานข้อมูลและ Google จำลอง
// ใช้: node scripts/test-member-page.mjs   (SHOTS=โฟลเดอร์ เพื่อเก็บภาพหน้าจอ)
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { STEM_KEYS, chartOf } from '../src/bazi/engine.js';
import { PLACES } from '../src/bazi/places.js';
import { BRANCH_TH, PILLAR_TH } from '../src/bazi/text.js';
import { buildDaily } from '../src/data/daily.js';
import { AREAS, READINGS } from '../src/data/daily-pillars.js';
import { calendarBirth } from '../src/member/birth.js';
import { thoughtOf } from '../src/member/daily.js';
import { nextDay, readingOf, touchOf } from '../src/member/touch.js';
import { openBrowser, fillForm, sleep } from './browser.mjs';

let failed = 0;
const check = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`  ${ok ? 'OK  ' : 'FAIL'} ${name}${ok ? '' : ` ได้ ${JSON.stringify(got)} ควรเป็น ${JSON.stringify(want)}`}`);
};

const CALC = '/bazi-calculator/', FULL = '/full-bazi-chart/';
const A = { day: 15, month: 8, year: 1990, hour: 14, minute: 30, gender: 'female' };
const RESULT = { [CALC]: '#bzResult .bz-me', [FULL]: '#fcResult .fc-pillar' };
const JPG = { [CALC]: 'bzJpg', [FULL]: 'fcJpg' };
const SAVE = "document.querySelector('[data-save]')";
const DIALOG = "document.querySelector('dialog.dc-dialog[open]')";
const FORM = `${DIALOG}.querySelector('form')`;
const SUBMIT = `${DIALOG}.querySelector('[type=submit]')`;
const SEEN = 'const seen = (e) => !!e && e.getClientRects().length > 0;';
const VALUES = "['bzDay','bzMonth','bzYear','bzHour','bzMinute'].map((i) => document.getElementById(i).value).join()";

const b = await openBrowser({ env: { MEMBER_FAKE: '1' } });
const urls = await b.watchUrls();
const shot = async (name) => { if (process.env.SHOTS) await b.shot(`${process.env.SHOTS}/${name}.png`); };

async function wait(condition, times = 100) {
  for (let i = 0; i < times; i++) {
    try { if (await b.run(`return !!(${condition})`)) return true; } catch { /* กำลังเปลี่ยนหน้า */ }
    await sleep(80);
  }
  return false;
}
// รันโค้ดที่พาออกจากหน้านี้ แล้วรอหน้าใหม่ที่ path นั้น
async function leave(code, to) {
  await b.run(`window.__old = true; setTimeout(() => { ${code} }, 0);`);
  const there = await wait(`!window.__old && location.pathname === ${JSON.stringify(to)} && document.readyState === 'complete'`);
  if (there) await b.run('await document.fonts.ready; await new Promise((r) => setTimeout(r, 200))');
  return there;
}
const visit = (url, to = url.split('?')[0]) => leave(`location.href = ${JSON.stringify(url)}`, to);
// เรียก /api ตรง ๆ จากหน้าเว็บ เพื่อเตรียมข้อมูลและตรวจของจริงในฐานข้อมูล
const api = (method, path, body) => b.run(`const r = await fetch(${JSON.stringify(path)}, { method: '${method}', ${body ? `headers: { 'Content-Type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(body))}` : ''} });
  if (!r.ok) throw new Error('${method} ${path} ' + r.status);
  const t = await r.text(); return { status: r.status, data: t ? JSON.parse(t) : null };`);
const me = async () => (await api('GET', '/api/me/')).data;
const BIRTH = { day: 1, month: 2, year: 1980, hour: null, minute: null, gender: 'male', country: 'ไทย', city: 'กรุงเทพมหานคร', longitude: null, zone: null, solar: true, lateZi: 'next' };
const friend = (nickname) => ({ self: false, nickname, relation: 'friend', mbti: null, birth: BIRTH });
const dropAll = async () => { for (const p of (await me()).others) await api('DELETE', '/api/people/', { id: p.id }); };
async function chart(page = CALC, width = 1280, options) {
  await b.open(page, width, options);
  await b.run(fillForm(A));
}
// กดเก็บตอนเข้าสู่ระบบแล้ว รอจนฟอร์มในกล่องพร้อม
const VISIBLE = (selector) => `${DIALOG}?.querySelector('${selector}')?.getClientRects().length`;
// ดวงที่เก็บไว้แล้วจะถามก่อน ข้อทดสอบทั่วไปตั้งใจเก็บอีกชุด
async function ready() {
  await wait(`${VISIBLE('[name=nickname]')} || ${VISIBLE('[data-full]')} || ${VISIBLE('[data-known]')}`);
  if (await b.run(`return !!${VISIBLE('[data-known]')}`)) await b.run(`${SUBMIT}.click()`);
  return b.run(`return !!${VISIBLE('[name=nickname]')}`);
}
async function openForm() {
  await b.run(`${SAVE}.click()`);
  return ready();
}
const fill = (v) => b.run(`const f = ${FORM}.elements;
  for (const [k, x] of Object.entries(${JSON.stringify(v)})) { if (k === 'owner') [...f.owner].find((r) => r.value === x).click(); else f[k].value = x; }`);
const say = () => b.run(`return ${DIALOG}?.querySelector('[role=alert]').textContent ?? null`);
const closed = () => wait(`!${DIALOG}`);
// บนจอมือถือจำลอง innerWidth กว้างตามเนื้อหาที่ล้น จึงเทียบกับ clientWidth
const FITS = 'document.documentElement.scrollWidth <= document.documentElement.clientWidth';
const FLAG = "document.cookie = 'dc_in=1; Path=/; Secure; SameSite=Lax';";
const down = `window.fetch = async () => new Response('{"error":"unavailable"}', { status: 503 });`;

try {
  // ---------- ค่าตอน build ----------
  const modeOf = (mode) => {
    const env = { ...process.env, MEMBER_MODE: mode };
    if (mode === undefined) delete env.MEMBER_MODE;
    return spawnSync(process.execPath, ['--input-type=module', '-e', "const { layout } = await import('./src/lib/layout.js'); console.log(layout({ body: '' }).match(/data-member=\"(.*?)\"/)?.[1]);"], { env, encoding: 'utf8' }).stdout.trim();
  };
  check('MEMBER_MODE ตอน build', [undefined, 'hidden', 'on', 'off', 'พิมพ์ผิด'].map(modeOf), ['hidden', 'hidden', 'on', 'off', 'off']);

  // หน้าดวงเดิม import ไฟล์พวกนี้ ไวยากรณ์ใหม่กว่าที่หน้าเดิมใช้ทำให้เบราว์เซอร์เก่าดูดวงไม่ได้เลย
  const NEWER = /\|\|=|&&=|\?\?=|Object\.hasOwn|\.at\(|\.replaceAll\(|\(\?<|^\s*(?:static\b|#\w|await\b)/m;
  check('src/member ไม่ใช้ของที่ใหม่กว่าหน้าเดิม', readdirSync('src/member').filter((f) => f.endsWith('.js') && NEWER.test(readFileSync(join('src/member', f), 'utf8'))), []);

  // ---------- ความเป็นส่วนตัว ----------
  const readText = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : '');
  const footerOf = (html) => html.slice(html.indexOf('<footer'), html.indexOf('</footer>'));
  // หน้ารวมภาพใน assets ไม่ใช่หน้าของเว็บ
  const pages = readdirSync('dist', { recursive: true }).filter((f) => f.endsWith('.html') && !f.startsWith('assets'));
  check('ทุกหน้ามีลิงก์ /privacy/ ท้ายเว็บ', [pages.length > 190, pages.filter((f) => !footerOf(readText(join('dist', f))).includes('href="/privacy/"'))], [true, []]);
  const privacy = readText('dist/privacy/index.html');
  const main = privacy.slice(privacy.indexOf('<main'), privacy.indexOf('</main>'));
  check('หน้านโยบาย: ไม่มีอีเมล มีเพจ Facebook วันที่ปรับปรุง และอยู่ใน sitemap', [main.length > 0, /[\w.+-]+@[\w-]+\.\w+|mailto:/.test(privacy), main.includes('href="https://www.facebook.com/DestinyCode168"'), /อัปเดตล่าสุด \d{1,2} \S+ 25\d\d/.test(main), readText('dist/sitemap.xml').includes('/privacy/</loc>')], [true, false, true, true, true]);

  check('ทุกหน้ามีลิงก์ /terms/ ท้ายเว็บ', pages.filter((f) => !footerOf(readText(join('dist', f))).includes('href="/terms/"')), []);
  const terms = readText('dist/terms/index.html');
  const termsMain = terms.slice(terms.indexOf('<main'), terms.indexOf('</main>'));
  check('หน้าข้อกำหนด: ไม่มีอีเมล มีเพจ Facebook ลิงก์ความเป็นส่วนตัว วันที่ปรับปรุง และอยู่ใน sitemap', [termsMain.length > 0, /[\w.+-]+@[\w-]+\.\w+|mailto:/.test(terms), termsMain.includes('href="https://www.facebook.com/DestinyCode168"'), termsMain.includes('href="/privacy/"'), /อัปเดตล่าสุด \d{1,2} \S+ 25\d\d/.test(termsMain), readText('dist/sitemap.xml').includes('/terms/</loc>')], [true, false, true, true, true, true]);

  check('robots.txt ไม่ให้เก็บ /api/', readText('dist/robots.txt').split('\n').slice(0, 3), ['User-agent: *', 'Allow: /', 'Disallow: /api/']);

  // ข้อความตาม MEMBER_MODE ตอน build: สร้างจากฟังก์ชันใน process ลูก ไม่ build dist ใหม่
  const render = (mode) => {
    const code = `const [{ birthFormHtml }, { baziCalculatorPage }, { homePage }, m] = await Promise.all(['birth-form', 'bazi-page', 'pages', 'member-pages'].map((f) => import('./src/lib/' + f + '.js')));
      const text = (html) => html.replace(/<[^>]+>/g, '').replace(/\\s+/g, ' ').trim();
      const faq = baziCalculatorPage().body.split('<summary>ข้อมูลวันเกิดถูกส่งไปไหนไหม')[1].split('</details>')[0];
      console.log(JSON.stringify({
        form: text(birthFormHtml({ submitLabel: '' }).match(/<p class="bz-private">(.*?)<\\/p>/s)[1]),
        faq: text(faq.slice(faq.indexOf('<p>'))),
        promo: text(homePage().body.match(/<span class="bz-promo-note">(.*?)<\\/span>/s)[1]),
        window: m.RESTORE_WINDOW,
        unset: m.privacyPage?.(null).body, set: m.privacyPage?.('7 วัน').body,
      }));`;
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { env: { ...process.env, MEMBER_MODE: mode }, encoding: 'utf8' });
    try { return JSON.parse(r.stdout); } catch { console.log(r.stderr); return {}; }
  };
  const UNLESS = 'เว้นแต่คุณเข้าสู่ระบบแล้วกดเก็บดวงเอง';
  const OLD = {
    form: 'คำนวณในเครื่องของคุณ ไม่ส่งวันเกิดไปไหน และไม่บันทึกไว้',
    faq: 'ไม่ถูกส่งไปไหน การคำนวณทั้งหมดเกิดในเครื่องของคุณ และเว็บไม่ได้บันทึกวันเกิดไว้ ถ้ากดสลับไปผังเต็ม วันเกิดจะตามไปในแท็บเดิมแล้วลบทันทีที่หน้านั้นเปิด ปิดหน้านี้แล้วข้อมูลก็หายไป',
    promo: 'คำนวณในเครื่องของคุณ ไม่เก็บวันเกิด',
  };
  const [hidden, off, on] = ['hidden', 'off', 'on'].map(render);
  for (const [mode, got] of [['hidden', hidden], ['off', off]]) check(`${mode}: ข้อความเดิม`, { form: got.form, faq: got.faq, promo: got.promo }, OLD);
  check('on: ใต้ฟอร์ม คำถามที่พบบ่อย และหน้าแรก บอกข้อยกเว้น', [on.form, ...[on.faq, on.promo].map((t) => t?.includes(UNLESS)), on.faq?.includes('ไม่ได้บันทึกวันเกิดไว้')], [`คำนวณในเครื่องของคุณ ไม่ส่งวันเกิดไปไหน ${UNLESS}`, true, true, false]);
  // ค่าจริงเป็น null ก่อนเจ้าของอ่านจาก Neon แล้วเป็นข้อความ ข้อทดสอบต้องผ่านทั้งสองแบบ
  check('ระยะสำรอง: ค่าจริงเป็น null หรือข้อความไม่ว่าง', hidden.window === null || (typeof hidden.window === 'string' && hidden.window.trim() !== ''), true);
  check('ระยะสำรอง: ยังไม่ตั้งค่า ไม่บอกตัวเลข · ตั้งแล้วแสดง', [hidden.unset?.includes('หมดอายุเองหลังผ่านไประยะหนึ่ง'), hidden.unset?.includes('7 วัน'), hidden.set?.includes('หมดอายุเองภายใน 7 วัน'), hidden.set?.includes('ระยะหนึ่ง')], [true, false, true, false]);

  // build แบบ on ต้องหยุดก่อนลบอะไร จนกว่าจะตั้ง RESTORE_WINDOW · ลองกับสำเนาของโปรเจกต์ ไม่แตะ dist จริง
  const copy = mkdtempSync(join(tmpdir(), 'dc-build-'));
  try {
    for (const dir of ['src', 'scripts/build.mjs']) cpSync(dir, join(copy, dir), { recursive: true });
    cpSync('package.json', join(copy, 'package.json'));
    mkdirSync(join(copy, 'dist'));
    const sentinel = join(copy, 'dist', 'sentinel');
    writeFileSync(sentinel, 'x');
    const lib = join(copy, 'src/lib/member-pages.js');
    const setWindow = (value) => writeFileSync(lib, readFileSync(lib, 'utf8').replace(/RESTORE_WINDOW = [^;]*;/, `RESTORE_WINDOW = ${value};`));
    setWindow('null');
    const build = (mode) => spawnSync(process.execPath, [join(copy, 'scripts/build.mjs')], { env: { ...process.env, MEMBER_MODE: mode }, encoding: 'utf8' });
    const stopped = build('on');
    check('build on ยังไม่มีระยะสำรอง: หยุด บอกเป็นภาษาไทย ไม่ลบ dist', [stopped.status !== 0, stopped.stderr.includes('RESTORE_WINDOW'), stopped.stderr.includes('ยังเปิด MEMBER_MODE=on ไม่ได้'), existsSync(sentinel)], [true, true, true, true]);
    check('build hidden ยังผ่าน', build('hidden').status, 0);
    setWindow("'7 วัน'");
    const passed = build('on');
    check('build on มีระยะสำรองแล้ว: ผ่าน และหน้านโยบายแสดง', [passed.status, readText(join(copy, 'dist/privacy/index.html')).includes('หมดอายุเองภายใน 7 วัน')], [0, true]);
  } finally { rmSync(copy, { recursive: true, force: true }); }

  for (const width of [1280, 390]) for (const theme of ['dark', 'light']) {
    await b.open('/privacy/', width, { theme });
    check(`/privacy/ ${width} ${theme}: ไม่ล้น มีหัวข้อ`, await b.run(`return [${FITS}, document.querySelectorAll('h1').length, document.querySelectorAll('.privacy h2').length >= 7]`), [true, 1, true]);
    if (process.env.SHOTS) await b.shot(`${process.env.SHOTS}/privacy-${width}-${theme}.png`, true);
    await b.open('/terms/', width, { theme });
    check(`/terms/ ${width} ${theme}: ไม่ล้น มีหัวข้อ`, await b.run(`return [${FITS}, document.querySelectorAll('h1').length, document.querySelectorAll('.privacy h2').length >= 9]`), [true, 1, true]);
    if (process.env.SHOTS) await b.shot(`${process.env.SHOTS}/terms-${width}-${theme}.png`, true);
  }

  // ---------- คนทั่วไป ----------
  for (const page of ['/', CALC, FULL]) {
    await b.open(page);
    if (page !== '/') await b.run(fillForm(A));
    check(`${page} คนทั่วไปไม่เห็นอะไรใหม่`, await b.run(`${SEEN} return [document.querySelectorAll('[data-account]').length, [...document.querySelectorAll('[data-account]')].some(seen), !!${SAVE}]`), [2, false, false]);
  }
  check('คนทั่วไปไม่เรียก /api', urls.filter((u) => u.includes('/api/')), []);
  // ภาพ JPG ก่อนมีปุ่ม ไว้เทียบกับตอนมีปุ่ม
  const jpg = async (page) => {
    await chart(page);
    return b.run(`const make = URL.createObjectURL; let blob; URL.createObjectURL = (x) => { blob = x; return make.call(URL, x); }; HTMLAnchorElement.prototype.click = () => {};
      document.getElementById('${JPG[page]}').click();
      for (let i = 0; i < 200 && !blob; i++) await new Promise((r) => setTimeout(r, 100));
      return [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))].join()`);
  };
  const plain = [await jpg(CALC), await jpg(FULL)];

  // ---------- เปิดแบบทดลอง ----------
  await visit('/matrix/?preview=1&a=1');
  check('preview=1 จำในเครื่อง แล้วหายจาก URL', await b.run("return [localStorage.dcMember, location.search]"), ['1', '?a=1']);
  for (const width of [1440, 1280, 1240, 1101]) {
    await b.open('/', width);
    check(`${width} เห็นปุ่มเข้าสู่ระบบในแถบบน ไม่ล้นไม่ทับ`, await b.run(`${SEEN} const all = [...document.querySelectorAll('[data-account]')].filter(seen), r = all[0]?.getBoundingClientRect();
      const kids = [...document.querySelector('.site-header .bar').children].filter(seen).map((e) => e.getBoundingClientRect()).sort((p, q) => p.left - q.left);
      return [all.map((e) => [e.textContent.trim(), e.getAttribute('href')]), r?.height >= 44, kids.every((k, i) => !i || k.left >= kids[i - 1].right - 1), ${FITS}]`),
    [[['เข้าสู่ระบบ', '/api/auth/login/?next=%2F']], true, true, true]);
    if (width === 1280) await shot('1280-button');
    if (width === 1101) check('1101 ปุ่มค้นหากดง่าย', await b.run("const r = document.getElementById('searchBtn').getBoundingClientRect(); return r.width >= 44 && r.height >= 44"), true);
  }
  for (const width of [375, 320]) {
    await b.open('/', width);
    check(`${width} ปุ่มอยู่ในเมนู ไม่ล้น`, await b.run(`${SEEN} const all = () => [...document.querySelectorAll('[data-account]')].filter(seen); const before = all().length;
      document.getElementById('navToggle').click(); const now = all();
      return [before, now.map((e) => e.textContent.trim()), now[0]?.getBoundingClientRect().height >= 44, ${FITS}]`), [0, ['เข้าสู่ระบบ'], true, true]);
    await shot(`${width}-menu`);
  }
  check('off: ไม่เห็นแม้มี dcMember', await b.run("const { visible } = await import('/assets/member/api.js'); const { saveButton } = await import('/assets/member/save.js'); const root = document.documentElement, out = []; for (const m of ['off', 'hidden', 'on']) { root.dataset.member = m; out.push(visible(), !!saveButton()); } localStorage.removeItem('dcMember'); out.push(visible()); root.dataset.member = 'hidden'; out.push(visible()); localStorage.dcMember = '1'; return out"),
    [false, false, true, true, true, true, true, false]);
  check('ยังไม่เข้าสู่ระบบ ไม่เรียก /api', urls.filter((u) => u.includes('/api/')), []);
  check('ภาพ JPG เหมือนเดิมทุกไบต์เมื่อมีปุ่มเก็บดวง', [await jpg(CALC) === plain[0], await jpg(FULL) === plain[1], await b.run(`return !!${SAVE}`)], [true, true, true]);

  check('inApp', await b.run(`const { inApp } = await import('/assets/member/api.js'); return [
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.0.0',
    'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36 Line/14.0.0/IAB',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/440.0]',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 300.0',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'].map(inApp)`), ['line', 'line', 'other', 'other', null, null]);
  for (const [app, ua] of [['line', 'Safari Line/14.0.0'], ['other', 'Mobile Instagram 300.0']]) {
    await chart(CALC, 375);
    await b.run(`Object.defineProperty(navigator, 'userAgent', { value: '${ua}' }); ${SAVE}.click();`);
    check(`ใน ${app}: บอกให้เปิดเบราว์เซอร์อื่น ไม่พาไป Google ไม่ฝากวันเกิดค้างไว้`, await b.run(`const d = ${DIALOG}; if (!d) return null; return [d.textContent.includes('Safari หรือ Chrome'), d.textContent.includes('กรอกใหม่'), d.querySelector('a')?.getAttribute('href') ?? d.querySelector('input').value, !!d.querySelector('[data-copy]'), location.pathname, sessionStorage.length, ${FITS}]`),
      [true, true, `${b.base}${CALC}${app === 'line' ? '?openExternalBrowser=1&preview=1' : ''}`, app === 'other', CALC, 0, true]);
    await shot(`375-inapp-${app}`);
    if (app === 'line') {
      await b.run(`${DIALOG}.close(); document.documentElement.dataset.member = 'on'; ${SAVE}.click();`);
      check('LINE เมื่อเปิดให้ทุกคนแล้ว: ลิงก์ไม่มี preview', await b.run(`return ${DIALOG}.querySelector('a').getAttribute('href')`), `${b.base}${CALC}?openExternalBrowser=1`);
    }
    await b.run(`${DIALOG}.close(); document.querySelector('[data-account]').click();`);
    check(`ใน ${app}: ปุ่มเข้าสู่ระบบก็บอกเหมือนกัน`, await b.run(`return [!!${DIALOG}, sessionStorage.length]`), [true, 0]);
  }

  // ---------- เก็บ → Google → กลับมาเก็บต่อ ทั้งสองหน้า ----------
  for (const [page, width] of [[CALC, 1280], [FULL, 375]]) {
    await chart(page, width);
    const before = await b.run(`return ${VALUES}`);
    urls.length = 0;
    check(`${page} กดเก็บแล้วกลับมาหน้าเดิม ผลเดิมยังอยู่`, [await leave(`${SAVE}.click()`, page), await b.run(`return [${VALUES}, !!document.querySelector('${RESULT[page]}'), location.search]`)], [true, [before, true, '']]);
    check(`${page} กล่องเปิดเอง เลือก "ฉัน" ไว้ บอกว่าเก็บอะไร`, [await wait(`${DIALOG} && ${FORM}.elements.nickname.getClientRects().length`), await b.run(`${SEEN} const d = ${DIALOG}; return [${FORM}.elements.owner.value, seen(${FORM}.elements.relation), d.textContent.includes('เราเก็บชื่อเล่น ความสัมพันธ์ MBTI (ถ้าใส่) วันเวลาเกิด เพศกำเนิด และที่เกิด เพื่อให้คุณกลับมาดูดวงได้ ลบได้ทุกเมื่อ'), seen(d.querySelector('a[href="/privacy/"]')), sessionStorage.length]`)], [true, ['self', false, true, true, 0]]);
    await shot(`${width}-consent`);
    // ตัวสุ่มของ OAuth อาจมีเลขตรงกับปีเกิดโดยบังเอิญ จึงตัดออกก่อนตรวจ เลขพอร์ตก็เช่นกัน
    const clean = urls.map((u) => { const x = new URL(u); for (const k of ['state', 'nonce', 'code', 'code_challenge']) x.searchParams.delete(k); return decodeURIComponent(x.pathname + x.search).replaceAll(b.base, ''); });
    check(`${page} ไม่มีวันเกิดใน URL`, [clean.filter((u) => u.startsWith('/api/auth/login/')), clean.some((u) => u.startsWith('/fake-google/')), clean.filter((u) => !u.startsWith('/assets/') && /1990|2533|15|bz[A-Z]/.test(u))], [[`/api/auth/login/?next=${page}`], true, []]);
    check(`${page} ปุ่มบัญชีเปลี่ยนเป็นดวงของฉัน`, await b.run("return [...document.querySelectorAll('[data-account]')].map((e) => [e.textContent.trim(), e.getAttribute('href')])"), Array(2).fill(['ดวงของฉัน', '/me/']));
    await fill({ nickname: '<b>แม่</b>', mbti: 'INFJ' });
    await b.run(`${SUBMIT}.click()`);
    check(`${page} เก็บแล้วบอกในหน้า พร้อมลิงก์ ชื่อเล่นเป็นข้อความ`, [await closed(), await b.run(`const n = document.querySelector('[data-saved]'); return [n.textContent.includes('<b>แม่</b>'), !!n.querySelector('b'), n.querySelector('a').getAttribute('href'), document.activeElement === ${SAVE}, ${FITS}]`)], [true, [true, false, '/me/', true, true]]);
    await shot(`${width}-saved`);
    const saved = (await me()).self;
    check(`${page} ข้อมูลที่เก็บตรงกับฟอร์ม`, [saved.nickname, saved.mbti, saved.relation, saved.birth], ['<b>แม่</b>', 'INFJ', null, { day: 15, month: 8, year: 1990, hour: 14, minute: 30, gender: 'female', country: 'ไทย', city: 'กรุงเทพมหานคร', longitude: null, zone: null, solar: true, lateZi: 'next' }]);
    if (page === CALC) { await api('DELETE', '/api/me/', { confirm: true }); }
  }

  // ---------- เข้าสู่ระบบแล้ว ----------
  await chart();
  await openForm();
  check('มีดวงตัวเองแล้ว เลือก "คนอื่น" ไว้ก่อน', await b.run(`${SEEN} const d = ${DIALOG}; return [${FORM}.elements.owner.value, seen(${FORM}.elements.relation), d.textContent.includes('เก็บวันเกิดของคนอื่น ควรบอกเจ้าตัวก่อนนะ'), seen(d.querySelector('a[href="/privacy/"]'))]`), ['other', true, true, false]);
  await shot('1280-dialog');
  await b.run(`${SUBMIT}.click()`);
  check('ไม่ใส่ชื่อเล่น: บอกและโฟกัสที่ช่อง', [(await say()).includes('ชื่อเล่น'), await b.run(`return document.activeElement === ${FORM}.elements.nickname`)], [true, true]);
  await fill({ nickname: 'ก'.repeat(31), relation: 'work' });
  await b.run(`${SUBMIT}.click()`);
  check('ชื่อเล่นยาวเกิน: เซิร์ฟเวอร์ไม่รับ กล่องบอกจำนวน', [await wait(`${DIALOG}.querySelector('[role=alert]').textContent.includes('30')`), await b.run(`return ${FORM}.elements.nickname.value.length`)], [true, 31]);
  await fill({ nickname: 'นัท' });
  await b.run(`${SUBMIT}.click(); ${SUBMIT}.click(); ${FORM}.requestSubmit();`);
  await closed();
  await sleep(400);
  check('กดเก็บรัว ๆ ได้คนเดียว', (await me()).others.map((p) => [p.nickname, p.relation, p.mbti]), [['นัท', 'work', null]]);

  await openForm();
  await fill({ owner: 'self', nickname: 'ฉันคนใหม่' });
  await b.run(`${SUBMIT}.click()`);
  check('มีตัวเองแล้วเลือก "ฉัน": ถามก่อนแทนที่', [await wait(`${DIALOG}.textContent.includes('แทนที่') && ${SUBMIT}.textContent.includes('แทนที่')`), (await me()).self.nickname], [true, '<b>แม่</b>']);
  await shot('1280-replace');
  await b.run(`${DIALOG}.querySelector('[data-cancel]').click()`);
  check('ย้อนกลับแล้วชื่อที่พิมพ์ยังอยู่', await b.run(`${SEEN} return [seen(${FORM}.elements.nickname), ${FORM}.elements.nickname.value]`), [true, 'ฉันคนใหม่']);
  await b.run(`${SUBMIT}.click(); ${SUBMIT}.click()`);
  await closed();
  check('ยืนยันแล้วแทนที่', (await me()).self.nickname, 'ฉันคนใหม่');

  // อีกแท็บเก็บดวงตัวเองไปก่อน: เซิร์ฟเวอร์ตอบ has_self ทั้งที่กล่องไม่รู้
  await api('DELETE', '/api/people/', { id: (await me()).self.id });
  await openForm();
  await fill({ nickname: 'แท็บนี้' });
  await api('POST', '/api/people/', { ...friend('อีกแท็บ'), self: true });
  await b.run(`${SUBMIT}.click()`);
  check('อีกแท็บเก็บตัวเองไปก่อน: ถามก่อนแทนที่เหมือนกัน', [await wait(`${SUBMIT}.textContent.includes('แทนที่')`), (await me()).self.nickname], [true, 'อีกแท็บ']);
  await b.run(`${SUBMIT}.click()`);
  await closed();
  check('แล้วแทนที่ได้', (await me()).self.nickname, 'แท็บนี้');

  // ---------- คีย์บอร์ด ----------
  await b.run(`${SAVE}.focus()`);
  await openForm();
  const inside = [];
  for (let i = 0; i < 9; i++) { await b.key('Tab', 'Tab', 9); inside.push(await b.run(`return document.activeElement === document.body || ${DIALOG}.contains(document.activeElement)`)); }
  check('โฟกัสไม่หลุดไปหลังกล่อง', inside.every(Boolean), true);
  await b.run(`${SUBMIT}.focus()`);
  await b.key('/', 'Slash', 191);
  await b.key('Escape', 'Escape', 27);
  check('Esc ปิดกล่อง โฟกัสกลับที่ปุ่ม และไม่มีช่องค้นหาเปิดค้าง', [await closed(), await b.run(`return [document.activeElement === ${SAVE}, document.getElementById('searchModal').hidden]`)], [true, [true, true]]);

  // ---------- ระบบล่ม ----------
  await openForm();
  await fill({ nickname: 'พิมพ์ไว้แล้ว' });
  await b.run(`window.__fetch = window.fetch; ${down} ${SUBMIT}.click()`);
  check('ตอบ 503: บอก และชื่อที่พิมพ์ยังอยู่', [await wait(`${DIALOG}.querySelector('[role=alert]').textContent.includes('ตอนนี้ยังเก็บไม่ได้')`), await b.run(`return ${FORM}.elements.nickname.value`)], [true, 'พิมพ์ไว้แล้ว']);
  await shot('1280-error');
  await b.run(`window.fetch = async () => { throw new TypeError('offline'); }; ${SUBMIT}.click()`);
  check('เน็ตหลุด: บอกเหมือนกัน กดใหม่ได้', [await wait(`${SUBMIT}.textContent === 'เก็บไว้' && ${DIALOG}.querySelector('[role=alert]').textContent.includes('ตอนนี้ยังเก็บไม่ได้')`)], [true]);
  await b.run(`${DIALOG}.close(); document.querySelector('[data-tab="luck"]').click()`);
  check('ผลดวงยังใช้ได้ปกติ', await b.run("return !document.getElementById('bzPanel-luck').hidden"), true);
  await b.run(`${down} ${SAVE}.click()`);
  check('ล่มตั้งแต่เปิดกล่อง: บอก พร้อมปุ่มลองใหม่', [await wait(`${DIALOG}?.querySelector('[role=alert]').textContent.includes('ตอนนี้ยังเก็บไม่ได้')`), await b.run(`return ${SUBMIT}.textContent`)], [true, 'ลองใหม่']);
  await b.run(`window.fetch = window.__fetch; ${SUBMIT}.click()`);
  check('กดลองใหม่แล้วได้ฟอร์ม', await ready(), true);
  await b.run(`${DIALOG}.close(); window.fetch = (...a) => new Promise((ok) => setTimeout(() => ok(window.__fetch(...a)), 1200)); ${SAVE}.click()`);
  check('ฐานข้อมูลเพิ่งตื่น: เห็น "กำลังเปิด"', await b.run(`${SEEN} const w = ${DIALOG}.querySelector('[role=status]'); return [seen(w), w.textContent.includes('กำลังเปิด')]`), [true, true]);

  // ---------- เซิร์ฟเวอร์เก็บแล้วแต่คำตอบหาย ----------
  await dropAll();
  const names = async () => (await me()).others.map((p) => p.nickname);
  const loseReply = (method) => b.run(`window.__fetch ??= window.fetch; window.fetch = async (url, init) => { const r = await window.__fetch(url, init); if (init?.method !== '${method}') return r; window.fetch = window.__fetch; throw new TypeError('lost'); };`);
  const loseThenSay = async (submit = `${SUBMIT}.click()`, method = 'POST') => { await loseReply(method); await b.run(submit); return wait(`${DIALOG}?.querySelector('[role=alert]').textContent.includes('ตอนนี้ยังเก็บไม่ได้')`); };
  await chart();
  await openForm();
  await fill({ nickname: 'คำตอบหาย', relation: 'work' });
  check('คำตอบหาย: บอกว่ายังเก็บไม่ได้ แต่เซิร์ฟเวอร์เก็บแล้ว', [await loseThenSay(), await names()], [true, ['คำตอบหาย']]);
  await b.run(`${down} ${SUBMIT}.click()`);
  check('ถามบัญชีไม่ได้: ยังบอกเหมือนเดิม', [await wait(`${SUBMIT}.textContent === 'เก็บไว้'`), (await say()).includes('ตอนนี้ยังเก็บไม่ได้')], [true, true]);
  await b.run(`window.fetch = window.__fetch; ${SUBMIT}.click()`);
  check('กดอีกครั้ง: ถือว่าเก็บแล้ว ไม่ได้คนซ้ำ', [await closed(), await b.run("return document.querySelector('[data-saved]').textContent.includes('คำตอบหาย')"), await names()], [true, true, ['คำตอบหาย']]);
  await openForm();
  await fill({ nickname: 'คำตอบหาย', relation: 'work' });
  await b.run(`${SUBMIT}.click()`);
  check('ตั้งใจเก็บคนเดิมอีกครั้งในกล่องใหม่ได้', [await closed(), await names()], [true, ['คำตอบหาย', 'คำตอบหาย']]);
  await openForm();
  await fill({ nickname: 'คำตอบหาย', relation: 'work' });
  await b.run(`window.fetch = async () => { throw new TypeError('offline'); }; ${SUBMIT}.click()`);
  await wait(`${DIALOG}.querySelector('[role=alert]').textContent`);
  await b.run(`window.fetch = window.__fetch; ${SUBMIT}.click()`);
  check('คำขอไปไม่ถึงเซิร์ฟเวอร์: คนชื่อซ้ำที่มีอยู่ก่อนไม่นับว่าเก็บแล้ว', [await closed(), (await names()).length], [true, 3]);
  await dropAll();
  await openForm();
  await fill({ nickname: 'ชื่อแรก' });
  await loseThenSay();
  await fill({ nickname: 'ชื่อที่แก้', mbti: 'ISTP' });
  await b.run(`${SUBMIT}.click()`);
  check('คำตอบหายแล้วแก้ชื่อก่อนกดใหม่: ได้คนเดียว เป็นชื่อล่าสุด', [await closed(), (await me()).others.map((p) => [p.nickname, p.mbti])], [true, [['ชื่อที่แก้', 'ISTP']]]);
  await dropAll();
  await openForm();
  await fill({ nickname: 'ครั้งที่หนึ่ง' });
  await loseThenSay();
  await fill({ nickname: 'ครั้งที่สอง' });
  check('แก้ชื่อแล้วคำตอบหายอีก: เซิร์ฟเวอร์แก้แล้วแต่เราไม่รู้', [await loseThenSay(undefined, 'PATCH'), await names()], [true, ['ครั้งที่สอง']]);
  await fill({ nickname: 'ครั้งที่สาม' });
  await b.run(`${SUBMIT}.click()`);
  check('กดครั้งที่สาม: ยังได้คนเดียว', [await closed(), await names()], [true, ['ครั้งที่สาม']]);
  // ดวงตัวเอง: แทนที่ของเดิม แล้วเก็บครั้งแรก
  await openForm();
  await fill({ owner: 'self', nickname: 'ฉันแทนที่' });
  await b.run(`${SUBMIT}.click()`);
  await loseThenSay();
  await b.run(`${DIALOG}.querySelector('[data-cancel]').click(); ${SUBMIT}.click()`);
  check('แทนที่แล้วคำตอบหาย: กดใหม่ไม่ถามแทนที่ซ้ำ', [await closed(), (await me()).self.nickname], [true, 'ฉันแทนที่']);
  await openForm();
  await fill({ owner: 'self', nickname: 'ฉันอีกรอบ' });
  await b.run(`${SUBMIT}.click()`);
  await loseThenSay();
  await b.run(`${DIALOG}.querySelector('[data-cancel]').click()`);
  await fill({ nickname: 'ก'.repeat(31) });
  await b.run(`${SUBMIT}.click()`);
  await wait(`${DIALOG}.querySelector('[role=alert]').textContent.includes('30')`);
  await fill({ nickname: 'ฉันแก้แล้ว' });
  await b.run(`${SUBMIT}.click()`);
  check('คำตอบหาย แล้วพิมพ์ชื่อผิด แล้วแก้: ไม่ถามแทนที่ดวงที่เพิ่งเก็บ', [await closed(), (await me()).self.nickname], [true, 'ฉันแก้แล้ว']);
  await api('DELETE', '/api/people/', { id: (await me()).self.id });
  await chart();
  await openForm();
  await fill({ nickname: 'ฉันครั้งแรก' });
  await loseThenSay();
  await b.run(`${SUBMIT}.click()`);
  check('เก็บดวงตัวเองแล้วคำตอบหาย: กดใหม่ไม่ถามว่าจะแทนที่', [await closed(), (await me()).self.nickname], [true, 'ฉันครั้งแรก']);

  // ---------- เต็ม ----------
  await dropAll();
  for (const n of ['หนึ่ง', 'สอง', 'สาม', 'สี่']) await api('POST', '/api/people/', friend(n));
  await chart();
  await openForm();
  await fill({ nickname: 'คนที่หก' });
  await api('POST', '/api/people/', friend('ห้า')); // อีกแท็บเก็บคนที่ห้าไปก่อน
  await b.run(`${SUBMIT}.click()`);
  const FULL_SEEN = `${DIALOG}?.querySelector('[data-full]').getClientRects().length`;
  check('เต็มระหว่างทาง: บอกว่าเต็ม', [await wait(FULL_SEEN), (await me()).others.length], [true, 5]);
  for (const width of [1280, 375]) {
    await chart(CALC, width);
    await openForm();
    check(`${width} ครบ 5 คน: บอกว่าเต็ม มีลิงก์ไปลบ ไม่มีปุ่มเก็บ`, await b.run(`${SEEN} const f = ${DIALOG}.querySelector('[data-full]'); return [f.textContent.includes('5 คน'), f.querySelector('a').getAttribute('href'), seen(${SUBMIT})]`), [true, '/me/', false]);
    await shot(`${width}-full`);
    await fill({ owner: 'self' });
    check(`${width} เต็มแล้วยังเก็บดวงตัวเองได้`, await b.run(`${SEEN} return [seen(${FORM}.elements.nickname), seen(${SUBMIT})]`), [true, true]);
  }
  await dropAll();

  // ---------- หน้าตาที่จอเล็ก และเป้านิ้ว ----------
  for (const width of [375, 320]) for (const theme of ['dark', 'light']) {
    await chart(CALC, width, { theme });
    await openForm();
    check(`${width} ${theme} กล่องพอดีจอ ปุ่มสูงพอ`, await b.run(`${SEEN} const d = ${DIALOG}, r = d.getBoundingClientRect(); return [r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, d.scrollWidth <= d.clientWidth, [...d.querySelectorAll('button, select, input:not([type=radio]), .bz-seg label')].filter(seen).filter((e) => e.getBoundingClientRect().height < 44).length, ${FITS}]`), [true, true, 0, true]);
    await shot(`${width}-dialog-${theme}`);
    await fill({ nickname: 'W'.repeat(30) });
    await b.run(`${SUBMIT}.click()`);
    await closed();
    check(`${width} ${theme} ชื่อเล่นยาวไม่มีช่องว่าง: หน้าไม่ล้น`, await b.run(`return [document.querySelector('[data-saved]').textContent.includes('W'.repeat(30)), ${FITS}]`), [true, true]);
    await shot(`${width}-long-name-${theme}`);
  }
  await dropAll();

  // ---------- แก้ไข ----------
  await api('POST', '/api/people/', { ...friend('เดิม'), mbti: 'ENTP' });
  const person = (await me()).others[0];
  const edit = (p) => b.run(`window.__edited = undefined; const { editDialog } = await import('/assets/member/save.js'); editDialog(${JSON.stringify(p)}).then((x) => { window.__edited = x; });`);
  await edit(person);
  check('แก้ไข: เติมค่าเดิม ไม่ถามว่าเป็นของใคร', await b.run(`${SEEN} const f = ${FORM}.elements; return [f.nickname.value, f.relation.value, f.mbti.value, [...f.owner].some(seen)]`), ['เดิม', 'friend', 'ENTP', false]);
  await fill({ nickname: 'ใหม่', relation: 'family', mbti: '' });
  await b.run(`${SUBMIT}.click()`);
  await closed();
  const edited = await b.run('return window.__edited');
  check('แก้ไข: คืนคนที่แก้แล้ว MBTI ที่ลบหายจริง', [[edited.id, edited.nickname, edited.relation, edited.mbti], (await me()).others[0].nickname], [[person.id, 'ใหม่', 'family', null], 'ใหม่']);
  await edit((await me()).self);
  check('แก้ไขตัวเอง: ไม่มีความสัมพันธ์', await b.run(`${SEEN} return seen(${FORM}.elements.relation)`), false);
  await b.run(`${DIALOG}.querySelector('[data-cancel]').click()`);
  await closed();
  await wait('window.__edited !== undefined');
  check('ยกเลิกการแก้ไขคืน null', await b.run('return window.__edited'), null);

  // ---------- session หาย ----------
  await chart(FULL);
  await openForm();
  await fill({ nickname: 'ก่อนหลุด', relation: 'family', mbti: 'ENFP' });
  urls.length = 0;
  await b.run("await fetch('/api/auth/logout/', { method: 'POST' }); document.cookie = 'dc_in=1; Path=/; Secure; SameSite=Lax';");
  check('session หายตอนกดเก็บ: เข้าสู่ระบบใหม่แล้วกล่องเปิดต่อ', [await leave(`${SUBMIT}.click()`, FULL), await ready(), await b.run(`return !!document.querySelector('${RESULT[FULL]}')`)], [true, true, true]);
  check('ที่พิมพ์ไว้ก่อนหลุดกลับมาครบ ไม่ผ่าน URL และไม่ค้าง', [await b.run(`const f = ${FORM}.elements; return [f.owner.value, f.nickname.value, f.relation.value, f.mbti.value, sessionStorage.length]`), urls.filter((u) => /ก่อนหลุด|ENFP|family/.test(decodeURIComponent(u)))], [['other', 'ก่อนหลุด', 'family', 'ENFP', 0], []]);
  await fill({ nickname: 'เก็บต่อ' });
  await b.run(`${SUBMIT}.click()`);
  await closed();
  check('แล้วเก็บต่อได้', (await me()).others.map((p) => p.nickname).includes('เก็บต่อ'), true);
  await chart();
  await b.run("await fetch('/api/auth/logout/', { method: 'POST' }); document.cookie = 'dc_in=1; Path=/; Secure; SameSite=Lax';");
  check('session หายตอนเปิดกล่อง: เข้าสู่ระบบใหม่เหมือนกัน', [await leave(`${SAVE}.click()`, CALC), await ready()], [true, true]);

  // ---------- เข้าสู่ระบบไม่สำเร็จ ----------
  const NOTICE = "document.querySelector('.dc-notice')";
  await api('POST', '/api/auth/logout/');
  // กลับมาโดยไม่ได้เข้าสู่ระบบ
  // กดเก็บจริง แล้วเปลี่ยนปลายทางก่อนออกจากหน้า
  const comeBack = (to, extra = '') => leave(`${SAVE}.click(); ${extra} location.href = '${to}';`, to.split('?')[0]);
  for (const [name, query] of [['ยกเลิกที่ Google', ''], ['เข้าสู่ระบบล้มเหลว', '?login=error']]) {
    await chart();
    await comeBack(CALC + query);
    check(`${name}: ผลดวงยังอยู่ กล่องไม่เปิด URL สะอาด`, await b.run(`return [!!document.querySelector('${RESULT[CALC]}'), !!${DIALOG}, location.search, sessionStorage.length, ${NOTICE}?.textContent.includes('เข้าสู่ระบบยังไม่สำเร็จ') ?? null]`), [true, false, '', 0, query ? true : null]);
  }
  await shot('1280-login-error');
  await b.run(`${NOTICE}.querySelector('button').click()`);
  check('ปิดข้อความได้', await b.run(`return !!${NOTICE}`), false);

  // กลับจาก Google โดยไม่มี cookie ของความพยายามนั้น (เกิน 10 นาที หรืออีกแท็บแทนที่ไปแล้ว)
  const LATE = '/api/auth/callback/?code=x&state=y';
  await visit(LATE, '/');
  check('กลับมาช้าเกินไป: บอกที่หน้าแรก URL สะอาด', await b.run(`return [${NOTICE}?.querySelector('p').textContent, location.search, document.cookie.includes('dc_in')]`), ['เข้าสู่ระบบยังไม่สำเร็จ ลองใหม่อีกครั้งนะ', '', false]);
  await shot('1280-login-late');
  await b.run("localStorage.removeItem('dcMember')");
  await visit(LATE, '/');
  check('กลับมาช้าเกินไป แต่ไม่ใช่ผู้ทดสอบ: ไม่ขึ้นข้อความ', await b.run(`return [!!${NOTICE}, location.search]`), [false, '']);
  await b.run("localStorage.dcMember = '1'");

  // เบราว์เซอร์ทิ้ง cookie ของ session: กลับมาแล้วยังได้ 401 ต้องไม่วนไป Google ไม่รู้จบ
  await chart();
  urls.length = 0;
  await comeBack(CALC, FLAG);
  check('เพิ่งกลับจาก Google แต่ไม่มี session: บอก ไม่พาวนซ้ำ', [await wait(`${NOTICE}?.textContent.includes('เข้าสู่ระบบยังไม่สำเร็จ')`), await b.run(`return !!${DIALOG}`), urls.filter((u) => u.includes('/api/auth/login/')).length], [true, false, 1]); // 1 = ครั้งที่เรายกเลิกเองใน comeBack
  await chart();
  await b.run(`${FLAG} document.querySelector('[data-account-label]').textContent = 'ดวงของฉัน'; Object.defineProperty(navigator, 'userAgent', { value: 'Safari Line/14.0.0' }); ${SAVE}.click();`);
  await wait(`${DIALOG}?.textContent.includes('Safari หรือ Chrome')`);
  check('401 แล้วปุ่มบัญชีกลับเป็นเข้าสู่ระบบ', await b.run("return [...document.querySelectorAll('[data-account]')].map((e) => [e.textContent.trim(), e.getAttribute('href')])"), Array(2).fill(['เข้าสู่ระบบ', `/api/auth/login/?next=${encodeURIComponent(CALC)}`]));

  // ---------- เบราว์เซอร์เก่าที่ไม่มีกล่อง ----------
  const NO_DIALOG = 'delete HTMLDialogElement.prototype.showModal;';
  const OLD_SAID = `return [${NOTICE}?.textContent.includes('อัปเดตเบราว์เซอร์') ?? null, document.querySelectorAll('dialog').length, location.pathname, sessionStorage.length]`;
  for (const [name, cookie] of [['ยังไม่เข้าสู่ระบบ', ''], ['เข้าสู่ระบบแล้ว', FLAG]]) {
    await chart();
    b.errors.length = 0;
    await b.run(`${NO_DIALOG} ${cookie} ${SAVE}.click()`);
    await sleep(300);
    check(`ไม่มี showModal ${name}: กดเก็บแล้วบอก ไม่พาไปไหน`, [await b.run(OLD_SAID), b.errors], [[true, 0, CALC, 0], []]);
  }
  await shot('1280-no-dialog');
  await b.run("document.cookie = 'dc_in=; Max-Age=0; Path=/; Secure; SameSite=Lax'");
  await b.open('/');
  await b.run(`${NO_DIALOG} Object.defineProperty(navigator, 'userAgent', { value: 'Safari Line/14.0.0' }); document.querySelector('[data-account]').click()`);
  await sleep(300);
  check('ไม่มี showModal ใน LINE: บอกให้เปิดเบราว์เซอร์อื่น', await b.run(`return [${NOTICE}?.textContent.includes('Safari หรือ Chrome') ?? null, location.pathname]`), [true, '/']);

  // ---------- ของที่ฝากไว้ต้องไม่ไปโผล่หน้าอื่น ----------
  await chart();
  await comeBack('/');
  check('กลับมาลงหน้าแรก: ไม่มีวันเกิดค้างในแท็บ', await b.run('return sessionStorage.length'), 0);
  await leave("document.querySelector('[data-account]').click()", '/');
  await visit(FULL);
  await sleep(300);
  check('เข้าสู่ระบบทีหลังแล้วเปิดอีกหน้า: ฟอร์มว่าง กล่องไม่เปิดเอง', await b.run(`return [document.getElementById('bzDay').value, !!${DIALOG}]`), ['', false]);
  await api('POST', '/api/auth/logout/');
  await chart();
  await comeBack(FULL, FLAG);
  await sleep(300);
  check('ฝากจากหน้าหนึ่งแล้วไปลงอีกหน้า: กล่องไม่เปิดเอง', await b.run(`return [!!${DIALOG}, !!${NOTICE}, sessionStorage.length]`), [false, false, 0]);
  await api('POST', '/api/auth/logout/');
  await chart();
  check('กดย้อนกลับจาก Google มาหน้าที่จำไว้: ล้างของที่ฝาก', await b.run("sessionStorage.bzCarry = '{}'; sessionStorage.dcSave = '1'; window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); return sessionStorage.length"), 0);
  await b.run("Object.defineProperty(navigator, 'cookieEnabled', { value: false })");
  for (const button of [SAVE, "document.querySelector('[data-account]')"]) {
    await b.run(`${NOTICE}?.remove(); ${button}.click()`);
    await sleep(300);
    check('ปิดคุกกี้: บอกก่อน ไม่พาไป Google', await b.run(`return [${NOTICE}?.textContent.includes('คุกกี้') ?? null, location.pathname, sessionStorage.length]`), [true, CALC, 0]);
  }
  await api('POST', '/api/auth/logout/');

  await b.run("sessionStorage.dcSave = '{พัง'");
  await visit(CALC);
  check('ของที่ฝากเสีย: เปิดหน้าได้ปกติ และไม่ค้าง', await b.run(`return [sessionStorage.length, !!${DIALOG}]`), [0, false]);

  // ---------- ปุ่มเข้าสู่ระบบบนแถบ: ผลดวงตามกลับมา แต่ไม่เปิดกล่อง ----------
  await chart();
  check('เข้าสู่ระบบจากแถบบน: ผลดวงยังอยู่ กล่องไม่เปิด', [await leave("document.querySelector('[data-account]').click()", CALC), await b.run(`return [!!document.querySelector('${RESULT[CALC]}'), document.getElementById('bzDay').value, !!${DIALOG}, sessionStorage.length]`)], [true, [true, '15', false, 0]]);
  await api('POST', '/api/auth/logout/');

  // ---------- ปิด sessionStorage ----------
  const blocked = "const set = Storage.prototype.setItem; Storage.prototype.setItem = function (...a) { if (this === sessionStorage) throw new Error('blocked'); return set.apply(this, a); };";
  await chart();
  await leave(`${blocked} document.querySelector('[data-account]').click()`, CALC);
  check('ฝากวันเกิดไม่ได้ตอนเข้าสู่ระบบจากแถบบน: บอกเหมือนกัน', await b.run(`return ${NOTICE}?.textContent.includes('กรอกวันเกิดใหม่') ?? null`), true);
  await api('POST', '/api/auth/logout/');
  await b.open(CALC);
  await leave(`${blocked} document.querySelector('[data-account]').click()`, CALC);
  check('ยังไม่ได้กรอกอะไร ไม่ต้องบอกให้กรอกใหม่', await b.run(`return !!${NOTICE}`), false);
  await api('POST', '/api/auth/logout/');
  for (const width of [1280, 375]) {
    await chart(CALC, width);
    await leave(`${blocked} ${SAVE}.click()`, CALC);
    check(`${width} ฝากวันเกิดไม่ได้: กลับมาบอกให้กรอกใหม่ ไม่มีกล่อง`, await b.run(`return [${NOTICE}?.textContent.includes('กรอกวันเกิดใหม่'), !!${DIALOG}, document.getElementById('bzDay').value, location.search, ${FITS}]`), [true, false, '', '', true]);
    await shot(`${width}-refill`);
    await visit(CALC);
    check(`${width} บอกครั้งเดียว`, await b.run(`return !!${NOTICE}`), false);
    await api('POST', '/api/auth/logout/');
  }

  // ---------- ข้อมูลเกิดแปลงไม่ได้ ----------
  await chart();
  await b.run(`document.cookie = 'dc_in=1; Path=/; Secure; SameSite=Lax'; const { initSave, saveButton } = await import('/assets/member/save.js');
    const root = document.createElement('div'); root.id = 'odd'; root.innerHTML = saveButton(); document.body.append(root); initSave({ root, current: () => ({ bzCountry: 'ไม่มีจริง' }), carry: () => false }); root.querySelector('button').click();`);
  check('แปลงข้อมูลเกิดไม่ได้: บอกว่าเก็บไม่ได้ หน้าไม่พัง', await b.run(`return [document.querySelector('#odd [data-saved]').textContent.includes('เก็บไม่ได้'), !!${DIALOG}]`), [true, false]);

  // ---------- ข้อคิดประจำวัน: กติกาเดียวกันทั้งหน้าแรกและ /me/ ----------
  // คิดแยกจากโค้ดของเว็บ: วันที่นับจาก 1 ม.ค. 1970 และขึ้นวันใหม่ตอน 23:00
  const DATA = buildDaily();
  const noteFor = (now, meStem) => {
    const n = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000 + (now.getHours() === 23 ? 1 : 0);
    const dayStem = STEM_KEYS[(n + 7) % 10];
    const [title, text, tryThis] = DATA.gods[DATA.map[meStem][dayStem]].items[Math.floor(n / 10) % 3];
    return { dayStem, title, text, tryThis };
  };
  const stemOfDay = (iso) => { const [year, month, day] = iso.split('-').map(Number); return STEM_KEYS[chartOf({ year, month, day, knowTime: false, zone: 0, longitude: 0, gender: 'male' }).dayMaster]; };
  const wrong = [];
  for (let i = 0; i < 800; i++) {
    const now = new Date(2026, 11, 1 + Math.floor(i / 4), [0, 14, 22, 23][i % 4], 59);
    const got = thoughtOf({ meStem: 'ren', now, data: DATA, stemOfDay });
    const want = noteFor(now, 'ren');
    if (Object.keys(want).some((k) => got[k] !== want[k]) || got.late !== (now.getHours() === 23)) wrong.push(String(now));
  }
  check('thoughtOf: 200 วัน ทุกช่วงเวลา ตรงกติกาวันของปาจื้อ', wrong, []);
  check('thoughtOf: วันที่หลัง 23:00 เป็นของวันใหม่ ข้ามปีได้', [22, 23].map((h) => thoughtOf({ meStem: 'ren', now: new Date(2026, 11, 31, h, 30), data: DATA, stemOfDay }).dateLabel), ['วันพฤหัสบดีที่ 31 ธันวาคม 2569', 'วันศุกร์ที่ 1 มกราคม 2570']);

  // ---------- /me/ ----------
  const ME = "document.getElementById('me')";
  const named = (text, within = ME) => `[...${within}.querySelectorAll('button, a')].find((e) => e.getClientRects().length && e.textContent.trim() === '${text}')`;
  const row = (name) => `[...${ME}.querySelectorAll('[data-person]')].find((e) => e.querySelector('[data-name]').textContent === ${JSON.stringify(name)})`;
  const says = (text) => wait(`${ME}?.innerText.includes(${JSON.stringify(text)})`);
  const opened = () => says('fake@example.test');
  const openMe = async (...a) => { await b.open('/me/', ...a); return opened(); };
  const shownNames = () => b.run(`return [...${ME}.querySelectorAll('[data-person]')].map((e) => e.querySelector('[data-name]').textContent)`);
  const calls = () => urls.filter((u) => u.includes('/api/')).map((u) => new URL(u).pathname);
  const signInFrom = async (path) => { await b.open(path); return leave("document.querySelector('[data-account]').click()", path); };
  const at = (local) => `(() => { const Real = Date, shift = new Real('${local}').getTime() - Real.now(); window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } }; })();`;
  const slow = "const real = window.fetch; window.fetch = (...a) => new Promise((ok) => setTimeout(() => ok(real(...a)), 2000));";
  const MINE = { ...BIRTH, day: 15, month: 8, year: 1990, hour: 23, minute: 50, gender: 'female' }; // ปาจื้อนับเป็นวันที่ 16
  const stemOf = (birth) => STEM_KEYS[chartOf({ ...birth, knowTime: birth.hour !== null, ...PLACES[birth.country].find((c) => c.name === birth.city) }).dayMaster];
  const saveSelf = (birth, more = {}) => api('POST', '/api/people/', { self: true, replace: true, nickname: 'ฉันเอง', relation: null, mbti: null, birth, ...more });

  const page = spawnSync(process.execPath, ['-e', "const fs = require('fs'); const html = fs.readFileSync('dist/me/index.html', 'utf8'); console.log(JSON.stringify([html.includes('<meta name=\"robots\" content=\"noindex\">'), fs.readFileSync('dist/sitemap.xml', 'utf8').includes('/me/'), fs.readFileSync('dist/assets/search-index.js', 'utf8').includes('/me/')]))"], { encoding: 'utf8' }).stdout;
  check('/me/ เป็น noindex ไม่อยู่ใน sitemap และช่องค้นหา', page.trim(), '[true,false,false]');

  // ยังไม่เปิดให้คนทั่วไป
  await api('POST', '/api/auth/logout/');
  await b.run('localStorage.removeItem("dcMember")');
  const CLOSED = `return [!!${named('กลับหน้าแรก')}, ${named('กลับหน้าแรก')}?.getAttribute('href'), !!${named('เข้าสู่ระบบด้วย Google')}, ${ME}.querySelectorAll('[data-person]').length]`;
  urls.length = 0;
  await b.open('/me/');
  check('/me/ คนที่ไม่ใช่ผู้ทดสอบ: มีแค่ทางกลับ ไม่เรียก /api', [await b.run(CLOSED), calls()], [[true, '/', false, 0], []]);
  await b.run(`localStorage.dcMember = '1'; ${FLAG}`);
  let undo = await b.early("document.addEventListener('readystatechange', () => { document.documentElement.dataset.member = 'off'; }, { once: true });");
  urls.length = 0;
  await b.open('/me/');
  check('/me/ โหมด off: เหมือนกันแม้เคยเข้าสู่ระบบ', [await b.run(CLOSED), calls()], [[true, '/', false, 0], []]);
  await undo();
  await b.run("document.cookie = 'dc_in=; Max-Age=0; Path=/; Secure; SameSite=Lax'; localStorage.removeItem('dcMember')");
  await visit('/me/?preview=1');
  check('/me/?preview=1: เปิดให้ผู้ทดสอบ URL สะอาด', await b.run(`return [location.search, !!${named('เข้าสู่ระบบด้วย Google')}]`), ['', true]);

  // ยังไม่เข้าสู่ระบบ
  urls.length = 0;
  for (const [width, theme] of [[1440, 'dark'], [768, 'light'], [390, 'dark'], [390, 'light']]) {
    await b.open('/me/', width, { theme });
    check(`/me/ ${width} ${theme} ยังไม่เข้าสู่ระบบ: ชวน มีปุ่ม และลิงก์ความเป็นส่วนตัว`, await b.run(`${SEEN} return [${ME}.innerText.includes('ทุกวัน'), seen(${named('เข้าสู่ระบบด้วย Google')}), seen(${ME}.querySelector('a[href="/privacy/"]')), ${FITS}]`), [true, true, true, true]);
    await shot(`me-${width}-${theme}-login`);
  }
  check('ยังไม่เข้าสู่ระบบ: ไม่เรียก /api', calls(), []);
  await b.run(FLAG);
  await b.open('/me/');
  check('มี cookie แต่ session หมดแล้ว: ชวนเข้าสู่ระบบ ไม่พาไปเอง', [await wait(named('เข้าสู่ระบบด้วย Google')), await b.run("return [location.pathname, document.querySelector('[data-account-label]').textContent]")], [true, ['/me/', 'เข้าสู่ระบบ']]);
  check('กดเข้าสู่ระบบแล้วกลับมา /me/', [await leave(`${named('เข้าสู่ระบบด้วย Google')}.click()`, '/me/'), await opened()], [true, true]);
  await api('DELETE', '/api/me/', { confirm: true });
  await signInFrom('/me/');

  // ยังไม่มีดวง
  for (const [width, theme] of [[1440, 'light'], [768, 'dark'], [390, 'light'], [390, 'dark']]) {
    await openMe(width, { theme });
    check(`/me/ ${width} ${theme} ยังไม่มีดวง: มีปุ่มไปถอดรหัสปาจื้อ`, await b.run(`${SEEN} return [seen(${ME}.querySelector('a.btn-primary[href="/bazi-calculator/"]')), ${ME}.innerText.includes('0/5'), ${ME}.querySelectorAll('[data-person]').length, ${FITS}]`), [true, true, 0, true]);
    await shot(`me-${width}-${theme}-empty`);
  }

  // วันนี้ของคุณ เทียบกับหน้าแรก
  await saveSelf(MINE);
  await api('POST', '/api/people/', { self: false, nickname: '<b>แม่</b>', relation: 'family', mbti: 'ISFJ', birth: BIRTH });
  await api('POST', '/api/people/', { ...friend('นัท'), relation: 'partner', birth: { ...MINE, hour: 0, minute: 0, country: 'ประเทศอื่น', city: null, longitude: -0.5, zone: 0, solar: false, lateZi: 'same' } });
  check('ดวงทดสอบเกิดหลัง 23:00 จริง ธาตุต่างจากวันตามปฏิทิน', stemOf(MINE) !== stemOf({ ...MINE, hour: 12 }), true);
  // เรื่องของวันจากสี่เสา (กติกาตรวจแยกใน test-daily.mjs) ที่นี่ตรวจว่าหน้าแสดงถูกเรื่อง
  const dayOf = (iso) => { const [year, month, day] = iso.split('-').map(Number); return chartOf({ year, month, day, knowTime: false, zone: 0, longitude: 0 }).pillars.day; };
  const isoOf = (now) => new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + (now.getHours() === 23 ? 1 : 0))).toISOString().slice(0, 10);
  const touchFor = (birth, iso) => touchOf(chartOf({ ...birth, knowTime: birth.hour !== null, ...PLACES[birth.country].find((c) => c.name === birth.city) }).pillars, dayOf(iso));
  const wantFor = (now, birth) => { const iso = isoOf(now), touch = touchFor(birth, iso), next = touchFor(birth, nextDay(iso));
    const r = touch ? readingOf(touch, iso, READINGS) : noteFor(now, stemOf(birth));
    return [touch ? `วันนี้แตะ${AREAS[touch.at]}` : null, r.title, r.text, r.tryThis, `${now.getHours() === 23 ? 'วันถัดไป' : 'พรุ่งนี้'}: ${next ? `แตะ${AREAS[next.at]}` : 'วันเบา ๆ มีข้อคิดใหม่รออยู่'}`]; };
  const readMe = () => b.run("const q = (s) => document.querySelector('#me ' + s)?.textContent.trim() ?? null; return [q('.daily-area'), q('h3'), q('h3 + p'), q('.daily-try p'), q('.daily-next')]");
  const read = (root) => b.run(`const q = (s) => document.querySelector('${root} ' + s)?.textContent.trim(); return [q('.daily-date'), q('h3'), q('h3 + p'), q('.daily-try p'), q('.daily-why')]`);
  for (const local of ['2026-12-31T14:00:00', '2026-12-31T23:30:00']) {
    for (const [name, birth] of [['รู้เวลาเกิด', MINE], ['ไม่รู้เวลาเกิด', BIRTH]]) {
      undo = await b.early(at(local));
      await b.open('/matrix/');
      await saveSelf(birth);
      await openMe();
      const mine = await read('#me');
      const want = noteFor(new Date(local), stemOf(birth));
      const now = new Date(local);
      check(`${local.slice(11, 16)} ${name}: วันนี้ของคุณถูกเรื่อง โดยไม่มี MBTI`, await readMe(), wantFor(now, birth));
      // ดูหน้าแรกแบบคนทั่วไปที่จำธาตุเดียวกันไว้
      await b.run(`localStorage.removeItem('dcMember'); localStorage.myElement = '{"t":"INFJ","s":"${stemOf(birth)}"}'`);
      await b.open('/');
      check(`${local.slice(11, 16)} ${name}: หน้าแรกยังเป็นข้อคิดเดิม วันและธาตุตรงกัน`, await (async () => { const home = await read('#dailyBody'); return [home.slice(0, 4), home[4].split(' เพราะธาตุ')[0]]; })(), [[mine[0], want.title, want.text, want.tryThis], `วันนี้ชวนคุณเรื่อง${DATA.gods[DATA.map[stemOf(birth)][want.dayStem]].theme}`]);
      check(`${local.slice(11, 16)} บอกเรื่อง 23:00`, mine[0].includes('23:00'), local.includes('T23'));
      await b.run("localStorage.dcMember = '1'; localStorage.removeItem('myElement')");
      await undo();
    }
  }
  await saveSelf(MINE);
  // เปิดหน้าค้างไว้ข้ามวัน
  undo = await b.early(at('2026-12-31T14:00:00'));
  await openMe();
  const kept = await read('#me');
  await b.run(`${at('2027-01-05T10:00:00')} document.dispatchEvent(new Event('visibilitychange'));`);
  check('เปิดค้างข้ามวันแล้วกลับมาดู: ได้เรื่องของวันใหม่', [await readMe(), kept[1] === (await read('#me'))[1]], [wantFor(new Date(2027, 0, 5, 10), MINE), false]);
  await undo();
  // ครบทุกจังหวะ และวันที่ไม่แตะเสาไหน
  const days = {};
  for (let i = 0; i < 400; i++) { const now = new Date(2027, 0, 1 + i, 10); const t = touchFor(MINE, isoOf(now)); days[t ? t.kind : 'none'] ??= now; }
  const HOW = { clash: 'ปะทะ (ชง) กับ', six: 'ประสานกับ', same: 'ซ้ำกับ' };
  const whyFor = (now) => { const iso = isoOf(now), t = touchFor(MINE, iso); if (!t) return null;
    const day = dayOf(iso), mine = chartOf({ ...MINE, knowTime: true, ...PLACES['ไทย'].find((c) => c.name === MINE.city) }).pillars[t.at], tail = `${PILLAR_TH[t.at]}ของคุณ`;
    if (t.kind !== 'stem') return `เพราะวัน${BRANCH_TH[day.branch][1]}${HOW[t.kind]}${BRANCH_TH[mine.branch][1]}ใน${tail}`;
    const name = (s) => { const { name: n, hanzi } = DATA.stems[STEM_KEYS[s]]; return `${n} ${hanzi}`; };
    return `เพราะราศีบนของวัน ${name(day.stem)} รวมกับ ${name(mine.stem)} ใน${tail}`; };
  for (const [kind, now] of Object.entries(days)) {
    undo = await b.early(at(`${isoOf(now)}T10:00:00`));
    await openMe(kind === 'clash' ? 320 : 390, { theme: kind === 'six' ? 'light' : 'dark' });
    const why = await b.run("return document.querySelector('#me .daily-touch')?.textContent ?? null");
    check(`วันแบบ ${kind}: เรื่อง เหตุผล และพรุ่งนี้ถูก ไม่ล้น`, [await readMe(), why, await b.run(`return ${FITS}`)], [wantFor(now, MINE), whyFor(now), true]);
    await shot(`daily-${kind}`);
    await undo();
  }
  check('เจอครบทุกจังหวะ', Object.keys(days).sort(), ['clash', 'none', 'same', 'six', 'stem']);
  undo = await b.early(at(`${isoOf(days.clash)}T10:00:00`));
  await openMe(1280, { theme: 'light' });
  await shot('daily-clash-1280');
  // แก้ดวงตัวเองจากที่อื่นระหว่างเปิดหน้านี้ค้างไว้
  const [, wasTitle] = await readMe();
  await saveSelf(BIRTH);
  await b.run("document.dispatchEvent(new Event('visibilitychange'))");
  await wait(`document.querySelector('#me h3').textContent !== ${JSON.stringify(wasTitle)}`);
  check('แก้ดวงระหว่างเปิดหน้า: เรื่องของวันเปลี่ยนตาม', [await readMe(), (await readMe())[1] !== wasTitle], [wantFor(days.clash, BIRTH), true]);
  await saveSelf(MINE);
  await undo();

  // คนของฉัน
  await openMe();
  check('ชื่อเล่นเป็นข้อความ และตัวนับ', [await shownNames(), await b.run(`return [${ME}.innerText.includes('2/5'), ${ME}.querySelectorAll('[data-name] b').length, ${row('<b>แม่</b>')}.innerText.includes('ครอบครัว'), ${row('<b>แม่</b>')}.innerText.includes('ISFJ')]`)], [['ฉันเอง', '<b>แม่</b>', 'นัท'], [true, 0, true, true]]);
  check('ปุ่มของแต่ละคนบอกชื่อให้โปรแกรมอ่านจอ', await b.run(`return [...${row('นัท')}.querySelectorAll('button')].map((e) => e.getAttribute('aria-label'))`), ['ดูดวง นัท', 'แก้ไข นัท', 'ลบ นัท']);
  const FORM_IDS = "['bzDay','bzMonth','bzYear','bzHour','bzMinute','bzCountry','bzCity','bzLon','bzZone','bzNoTime','bzSolar','bzLate'].map((i) => { const e = document.getElementById(i); return e.type === 'checkbox' ? e.checked : e.value; })";
  const BKK = String(PLACES['ไทย'].findIndex((c) => c.name === 'กรุงเทพมหานคร'));
  for (const [who, text, to, want] of [
    ['ฉันเอง', 'คำอ่าน', CALC, ['15', '8', '1990', '23', '50', 'ไทย', BKK, '', '', false, true, true]],
    ['ฉันเอง', 'ผังเต็ม', FULL, ['15', '8', '1990', '23', '50', 'ไทย', BKK, '', '', false, true, true]],
    ['<b>แม่</b>', 'ดูดวง', CALC, ['1', '2', '1980', '', '', 'ไทย', BKK, '', '', true, true, true]],
    ['นัท', 'ดูดวง', CALC, ['15', '8', '1990', '0', '0', 'ประเทศอื่น', null, '-0.5', '0', false, false, false]],
  ]) {
    await openMe();
    urls.length = 0;
    const there = await leave(`${named(text, row(who))}.click()`, to);
    const form = await b.run(`return ${FORM_IDS}`);
    if (want[6] === null) form[6] = null; // ช่องเมืองซ่อนอยู่ ค่าไม่ใช้
    check(`${who} ${text}: เห็นผลทันที ฟอร์มตรงกับที่เก็บ`, [there, await b.run(`return [!!document.querySelector('${RESULT[to]}'), location.search, sessionStorage.length]`), form], [true, [true, '', 0], want]);
    check(`${who} ${text}: ไม่มีวันเกิดใน URL`, urls.map((u) => new URL(u)).filter((u) => u.search && !u.pathname.startsWith('/assets/')).map(String), []);
  }
  await openMe();
  const NOTICE_ME = "document.querySelector('.dc-notice')";
  await b.run(`const set = Storage.prototype.setItem; Storage.prototype.setItem = function (...a) { if (this === sessionStorage) throw new Error('blocked'); return set.apply(this, a); }; ${named('คำอ่าน')}.click()`);
  await sleep(300);
  check('ฝากวันเกิดไม่ได้: บอก ไม่พาไปฟอร์มว่าง', await b.run(`return [!!${NOTICE_ME}, location.pathname]`), [true, '/me/']);

  // แก้ไข
  await openMe();
  await b.run(`${named('แก้ไข', row('นัท'))}.click()`);
  await fill({ nickname: 'นัทใหม่', relation: 'friend', mbti: 'ENTP' });
  await b.run(`${SUBMIT}.click()`);
  await closed();
  check('แก้ไข: หน้าเปลี่ยนตาม โฟกัสอยู่ที่ปุ่มเดิม', [await wait(row('นัทใหม่')), await b.run(`const r = ${row('นัทใหม่')}; return [r.innerText.includes('เพื่อน'), r.innerText.includes('ENTP'), document.activeElement === ${named('แก้ไข', 'r')}]`), (await me()).others[1].nickname], [true, [true, true, true], 'นัทใหม่']);
  await b.run(`${named('แก้ไข', row('นัทใหม่'))}.click()`);
  await b.key('Escape', 'Escape', 27);
  check('Esc: ไม่แก้อะไร โฟกัสกลับที่ปุ่ม', [await closed(), await sleep(100), await b.run(`return document.activeElement === ${named('แก้ไข', row('นัทใหม่'))}`)], [true, null, true]);
  await openMe();
  b.errors.length = 0;
  for (const what of ['แก้ไข', 'ลบ']) {
    await b.run(`${NOTICE_ME}?.remove(); delete HTMLDialogElement.prototype.showModal; ${named(what, row('นัทใหม่'))}.click()`);
    await sleep(300);
    check(`ไม่มี showModal: กด${what}แล้วบอก ข้อมูลอยู่ครบ`, [await b.run(`return [${NOTICE_ME}?.textContent.includes('อัปเดตเบราว์เซอร์') ?? null, document.querySelectorAll('dialog').length, !!${row('นัทใหม่')}]`), b.errors], [[true, 0, true], []]);
  }
  await openMe();
  const lose = `await fetch('/api/auth/logout/', { method: 'POST' }); ${FLAG}`;
  await b.run(`${named('แก้ไข', row('นัทใหม่'))}.click()`);
  await fill({ nickname: 'พิมพ์ก่อนหลุด', relation: 'work', mbti: '' });
  await b.run(lose);
  urls.length = 0;
  check('session หายตอนแก้ไข: เข้าสู่ระบบแล้วกล่องเปิดต่อ ที่พิมพ์ไว้ยังอยู่', [await leave(`${SUBMIT}.click()`, '/me/'), await wait(DIALOG), await b.run(`const f = ${FORM}.elements; return [f.nickname.value, f.relation.value, f.mbti.value, sessionStorage.length]`), urls.filter((u) => decodeURIComponent(u).includes('พิมพ์ก่อนหลุด'))], [true, true, ['พิมพ์ก่อนหลุด', 'work', '', 0], []]);
  await b.run(`${SUBMIT}.click()`);
  await closed();
  check('แล้วบันทึกต่อได้', [await wait(row('พิมพ์ก่อนหลุด')), (await me()).others.map((p) => [p.nickname, p.relation, p.mbti])[1]], [true, ['พิมพ์ก่อนหลุด', 'work', null]]);
  await openMe();
  check('โหลดซ้ำแล้วกล่องไม่เปิดเอง', await b.run(`return !!${DIALOG}`), false);

  // แก้ไขคนที่อีกแท็บลบไปแล้ว
  const passing = await api('POST', '/api/people/', friend('ผ่านมา'));
  await openMe();
  await b.run(`${named('แก้ไข', row('ผ่านมา'))}.click()`);
  await api('DELETE', '/api/people/', { id: passing.data.person.id });
  await b.run(`${SUBMIT}.click()`);
  check('แก้ไขคนที่ถูกลบไปแล้ว: บอก แล้วแถวหายเมื่อปิดกล่อง', [await wait(`${DIALOG}?.querySelector('[role=alert]').textContent.includes('ไม่พบดวงนี้แล้ว')`), await b.run(`${DIALOG}.querySelector('[data-cancel]').click()`), await wait(`!${row('ผ่านมา')}`), await b.run("return document.activeElement.id")], [true, null, true, 'mePeople']);

  // ลบ
  const ASK = `${DIALOG}?.querySelector('[data-yes]')`;
  await b.run(`${named('ลบ', row('<b>แม่</b>'))}.click()`);
  check('ลบ: ถามก่อน บอกชื่อเป็นข้อความ โฟกัสที่ยกเลิก', await b.run(`const d = ${DIALOG}; return [d.innerText.includes('<b>แม่</b>'), d.innerText.includes('กู้คืนไม่ได้'), d.querySelectorAll('b').length, document.activeElement.textContent]`), [true, true, 0, 'ยกเลิก']);
  await b.key('Escape', 'Escape', 27);
  check('Esc: ไม่ลบ โฟกัสกลับที่ปุ่มลบ', [await closed(), await sleep(100), await b.run(`return document.activeElement === ${named('ลบ', row('<b>แม่</b>'))}`), (await me()).others.length], [true, null, true, 2]);
  await b.run(`window.__fetch = window.fetch; ${down} ${named('ลบ', row('<b>แม่</b>'))}.click(); ${ASK}.click()`);
  check('ลบตอนระบบล่ม: บอก และกดใหม่ได้', [await wait(`${DIALOG}?.querySelector('[role=alert]').textContent.includes('ยังไม่รู้ว่าลบสำเร็จไหม')`), await b.run(`return ${ASK}.getAttribute('aria-disabled')`), (await shownNames()).length], [true, 'false', 3]);
  await b.run(`window.fetch = window.__fetch; ${ASK}.click(); ${ASK}.click()`);
  check('ลบแล้ว: หายจากหน้า ตัวนับลด โฟกัสที่หัวข้อ', [await closed(), await wait(`!${row('<b>แม่</b>')}`), await b.run(`return [${ME}.innerText.includes('1/5'), document.activeElement.textContent.includes('คนของฉัน')]`), (await me()).others.length], [true, true, [true, true], 1]);
  await api('DELETE', '/api/people/', { id: (await me()).others[0].id });
  await b.run(`${named('ลบ', row('พิมพ์ก่อนหลุด'))}.click(); ${ASK}.click()`);
  check('อีกแท็บลบไปแล้ว: หายไปเฉย ๆ', [await closed(), await wait(`${ME}.innerText.includes('0/5')`), await b.run(`return !!${NOTICE_ME}`)], [true, true, false]);
  await b.run(`${named('ลบ', row('ฉันเอง'))}.click(); ${ASK}.click()`);
  check('ลบดวงตัวเอง: กลับไปเป็นคำชวนถอดรหัส', [await closed(), await wait(`${ME}.querySelector('a.btn-primary[href="/bazi-calculator/"]')`), (await me()).self], [true, true, null]);

  // Esc ปิดกล่องระหว่างรอ แล้วลบไม่สำเร็จ
  await api('POST', '/api/people/', friend('ปิดก่อน'));
  await openMe();
  await b.run(`window.__fetch = window.fetch; window.fetch = async () => { await new Promise((r) => setTimeout(r, 300)); return new Response('{}', { status: 503 }); }; ${named('ลบ', row('ปิดก่อน'))}.click(); ${ASK}.click(); ${DIALOG}.close()`);
  check('กล่องปิดไปก่อนแล้วลบไม่สำเร็จ: บอกในหน้า', [await wait(`${NOTICE_ME}?.textContent.includes('ยังไม่รู้ว่าลบสำเร็จไหม')`), await shownNames()], [true, ['ปิดก่อน']]);
  await b.run('window.fetch = window.__fetch');

  // ดวงที่เก็บไว้แล้ว: เปิดจาก /me/ แล้วกดเก็บซ้ำ
  await dropAll();
  await saveSelf(MINE, { nickname: '<b>ฉัน</b>' });
  await api('POST', '/api/people/', friend('เพื่อนเก่า'));
  for (const [who, text, more] of [['<b>ฉัน</b>', 'คำอ่าน', 'ฝาแฝด'], ['เพื่อนเก่า', 'ดูดวง', 'เกิดพร้อมกัน']]) {
    await openMe(who === 'เพื่อนเก่า' ? 390 : 1440);
    await leave(`${named(text, row(who))}.click()`, CALC);
    await b.run(`${SAVE}.click()`);
    check(`${who} เก็บซ้ำ: บอกชื่อที่เก็บไว้เป็นข้อความ มีลิงก์ ไม่มีฟอร์ม`, [await wait(VISIBLE('[data-known]')), await b.run(`${SEEN} const k = ${DIALOG}.querySelector('[data-known]'); return [k.textContent.includes('ดวงนี้เก็บไว้แล้วในชื่อ ' + ${JSON.stringify(who)}), k.querySelector('a').getAttribute('href'), seen(${FORM}.elements.nickname), document.activeElement === ${DIALOG}.querySelector('[data-cancel]'), ${FITS}]`)], [true, [true, '/me/', false, true, true]]);
    await shot(`known-${who === 'เพื่อนเก่า' ? 390 : 1440}`);
    const count = (await me()).others.length;
    await b.run(`${DIALOG}.querySelector('[data-cancel]').click()`);
    check(`${who} ปิด: ไม่ได้เก็บเพิ่ม`, [await closed(), (await me()).others.length], [true, count]);
    await openForm();
    await fill({ nickname: more });
    check(`${who} ตั้งใจเก็บอีกชุด แม้คำตอบหาย: ได้คนเดียว`, [await loseThenSay(), await b.run(`${SUBMIT}.click()`), await closed(), (await me()).others.length], [true, null, true, count + 1]);
  }

  // หน้าที่เปิดค้างไว้ ข้อมูลเปลี่ยนจากที่อื่น
  const back = "document.dispatchEvent(new Event('visibilitychange'));";
  const asked = () => calls().filter((p) => p === '/api/me/').length;
  await dropAll();
  for (const n of ['หนึ่ง', 'สอง', 'สาม']) await api('POST', '/api/people/', friend(n));
  await openMe(390);
  await b.run(`document.documentElement.style.scrollBehavior = 'auto'; ${named('ลบ', row('สาม'))}.focus(); window.scrollTo(0, 300); window.__same = ${row('สาม')}`);
  await api('DELETE', '/api/people/', { id: (await me()).others[1].id });
  urls.length = 0;
  await b.run(`for (let i = 0; i < 12; i++) ${back} window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));`);
  check('กลับมาที่หน้า: ข้อมูลใหม่มาเอง ไม่ผ่าน "กำลังเปิด" โฟกัสและตำแหน่งเดิม', [await b.run(`return ${ME}.innerText.includes('กำลังเปิด')`), await wait(`!${row('สอง')}`), await b.run(`return [document.activeElement === ${named('ลบ', row('สาม'))}, scrollY]`)], [false, true, [true, 300]]);
  await b.run(`window.__same = ${row('สาม')}; ${back} ${back}`);
  await sleep(5600);
  check('สลับแท็บรัว ๆ: ถามครั้งละหนึ่งคำขอ ข้อมูลเท่าเดิมไม่วาดใหม่', [asked(), await b.run(`return window.__same === ${row('สาม')}`)], [2, true]);
  await api('DELETE', '/api/people/', { id: (await me()).others[1].id });
  await b.run(`${named('แก้ไข', row('หนึ่ง'))}.click(); ${FORM}.elements.nickname.value = 'กำลังพิมพ์'; ${back}`);
  await sleep(5600);
  check('มีกล่องเปิดอยู่: ไม่วาดหน้าใหม่ ที่พิมพ์ยังอยู่', await b.run(`return [!!${row('สาม')}, ${FORM}.elements.nickname.value]`), [true, 'กำลังพิมพ์']);
  await b.run(`${DIALOG}.querySelector('[data-cancel]').click()`);
  check('ปิดกล่องแล้วค่อยเปลี่ยน', await wait(`!${row('สาม')}`), true);
  await b.run(`window.__fetch = window.fetch; ${down} ${back}`);
  await sleep(5600);
  check('ถามไม่ได้: หน้าเดิมยังอยู่', await b.run(`return [!!${row('หนึ่ง')}, !!${named('ลองใหม่')}]`), [true, false]);
  await b.run(`window.fetch = async () => new Response('{"error":"login"}', { status: 401 }); ${back}`);
  check('session หมด (401): ชวนเข้าสู่ระบบ ไม่เหลือดวงบนจอ', [await wait(named('เข้าสู่ระบบด้วย Google')), await b.run(`return [${ME}.querySelectorAll('[data-person]').length, ${ME}.innerText.includes('คุณออกจากระบบแล้ว เข้าสู่ระบบอีกครั้งนะ')]`)], [true, [0, true]]);

  // อีกแท็บเข้าสู่ระบบด้วยบัญชีอื่น แล้วกดลบบัญชีที่หน้านี้
  await openMe();
  const swapTo = (email, people) => `window.__fetch = window.fetch; window.__sent = []; window.fetch = async (url, init) => { window.__sent.push(init.method); return init.method === 'GET' ? Response.json({ email: '${email}', limit: 5, consented: true, self: null, others: ${people} }) : new Response(null, { status: 204 }); };`;
  await b.run(`${swapTo('other@example.test', '[]')} ${named('ลบบัญชีและข้อมูลทั้งหมด')}.click(); ${ASK}.click()`);
  check('เป็นบัญชีอื่นไปแล้ว: ไม่ลบอะไร บอก และแสดงบัญชีปัจจุบัน', [await says('other@example.test'), await b.run(`return [window.__sent, !!${DIALOG}, location.pathname, ${NOTICE_ME}?.textContent.includes('ยังไม่ได้ลบ')]`)], [true, [['GET'], false, '/me/', true]]);
  await shot('me-1280-other-account');
  await openMe();
  await b.run(`${swapTo('fake@example.test', '[]')} ${named('ลบบัญชีและข้อมูลทั้งหมด')}.click(); ${ASK}.click()`);
  check('อีเมลเดิมแต่ดวงที่เก็บไม่ตรงกับที่แสดง: ไม่ลบเหมือนกัน', [await says('0/5'), await b.run('return window.__sent')], [true, ['GET']]);
  await openMe();
  await dropAll();

  // เปิดค้างไว้จนขึ้นวันใหม่โดยไม่แตะหน้าเลย
  for (const path of ['/me/', '/']) {
    const box = path === '/' ? '#dailyBody' : '#me';
    for (const [local, next] of [['2026-12-31T22:59:45', new Date(2026, 11, 31, 23)], ['2026-12-31T23:59:45', new Date(2027, 0, 1)]]) {
      if (path === '/') await b.run(`localStorage.removeItem('dcMember'); localStorage.myElement = '{"t":"INFJ","s":"${stemOf(MINE)}"}'`);
      undo = await b.early(at(local));
      await b.open(path);
      await wait(`document.querySelector('${box} .daily-try')`);
      const first = await read(box);
      await wait(`document.querySelector('${box} .daily-date').textContent.trim() !== ${JSON.stringify(first[0])}`, 400);
      const later = await read(box);
      check(`${path} เปิดค้าง ${local.slice(11, 16)}: เปลี่ยนเองเมื่อถึงเวลา`, [first[0] !== later[0], later[1], later[0].includes('23:00')], [true, path === '/' ? noteFor(next, stemOf(MINE)).title : wantFor(next, MINE)[1], next.getHours() === 23]);
      await undo();
    }
    // เครื่องหลับ: ตัวจับเวลาหยุดไปด้วย จึงต้องตรวจนาฬิกาเป็นระยะ และมีตัวเดียว
    undo = await b.early(`${at('2026-12-31T14:00:00')} { const set = window.setTimeout; window.__long = []; window.setTimeout = (f, ms, ...a) => (ms > 15000 ? window.__long.push([f, ms]) : set(f, ms, ...a)); }`);
    await b.open(path);
    await wait(`document.querySelector('${box} .daily-try')`);
    await b.run(`${at('2027-01-05T10:00:00')} const [[f]] = window.__long; f();`);
    check(`${path} ตื่นจากหลับข้ามวัน: ได้ของวันใหม่`, [(await read(box))[1], await b.run('return window.__long.map((x) => x[1])')], [path === '/' ? noteFor(new Date(2027, 0, 5, 10), stemOf(MINE)).title : wantFor(new Date(2027, 0, 5, 10), MINE)[1], [60000, 60000]]);
    await undo();
  }
  await b.run("localStorage.dcMember = '1'; localStorage.removeItem('myElement')");

  // ข้อความที่ขึ้นบรรทัดใหม่ชิดซ้ายเท่ากัน
  await openMe(390);
  check('390 ลิงก์ธาตุและปุ่มแก้ไขชิดซ้ายตรงกับข้อความข้างบน', await b.run(`const left = (e) => { const r = document.createRange(); r.selectNodeContents(e); return Math.round(r.getBoundingClientRect().left); };
    const link = ${named('อ่านเรื่องธาตุนี้')}, edit = ${named('แก้ไข')}; return [left(link) - left(document.querySelector('.daily-me')), left(edit) - Math.round(document.querySelector('section.me-person img').getBoundingClientRect().left), edit.getBoundingClientRect().height >= 44, edit.getBoundingClientRect().width >= 44]`), [0, 0, true, true]);

  // เมืองที่ไม่มีในรายการแล้ว
  const LOST_CITY = "const real = window.fetch; window.fetch = async (url, init) => { const r = await real(url, init); if (url !== '/api/me/' || init.method !== 'GET') return r; const d = await r.json(); for (const p of [d.self, ...d.others]) if (p) p.birth.city = 'เมืองที่หายไป'; return Response.json(d); };";
  await saveSelf(MINE);
  await api('POST', '/api/people/', friend('เมืองหาย'));
  undo = await b.early(LOST_CITY);
  await openMe(390);
  check('เมืองไม่มีในรายการ: บอกให้ลบแล้วเก็บใหม่ ไม่มีปุ่มเปิด ไม่เดาธาตุ', await b.run(`const rows = [...${ME}.querySelectorAll('[data-person]')]; return [rows.map((r) => r.innerText.includes('ลบดวงนี้แล้วเก็บใหม่')), rows.map((r) => [...r.querySelectorAll('button')].map((x) => x.textContent)), !!${ME}.querySelector('.daily-try, .daily-stem'), ${FITS}]`), [[true, true], [['แก้ไข', 'ลบ'], ['แก้ไข', 'ลบ']], false, true]);
  await shot('me-390-lost-city');
  await undo();

  // ช้าและล่ม
  for (const [width, theme] of [[1440, 'dark'], [768, 'light'], [390, 'dark'], [390, 'light']]) {
    undo = await b.early(slow);
    await b.open('/me/', width, { theme });
    check(`${width} ${theme} ช้า 2 วินาที: เห็น "กำลังเปิด" แล้วเห็นดวง`, [await b.run(`${SEEN} const w = ${ME}.querySelector('[role=status]'); return [seen(w), w?.textContent.includes('กำลังเปิด')]`), await shot(`me-${width}-${theme}-loading`), await opened()], [[true, true], null, true]);
    await undo();
    undo = await b.early(`window.__fetch = window.fetch; ${down}`);
    await b.open('/me/', width, { theme });
    check(`${width} ${theme} ตอบ 503: บอก มีปุ่มลองใหม่`, [await wait(named('ลองใหม่')), await b.run(`return [${ME}.querySelector('[role=alert]').textContent.includes('ยังเปิดไม่ได้'), ${FITS}]`)], [true, [true, true]]);
    await shot(`me-${width}-${theme}-error`);
    await undo();
  }
  await b.run(`window.fetch = async () => { throw new TypeError('offline'); }; ${named('ลองใหม่')}.click()`);
  await sleep(200);
  check('เน็ตหลุด: บอกเหมือนกัน', await wait(named('ลองใหม่')), true);
  await b.run(`window.fetch = window.__fetch; ${named('ลองใหม่')}.click()`);
  check('กดลองใหม่แล้วเห็นดวง', await opened(), true);

  // หน้าตา ครบ 5 คนและชื่อยาว
  await dropAll();
  await saveSelf(MINE, { nickname: 'ม'.repeat(30), mbti: 'INFJ' });
  for (const [nickname, relation] of [['แม่', 'family'], ['W'.repeat(30), 'work'], ['นัท', 'partner'], ['พี่หนึ่ง', 'friend'], ['ห้า', 'other']]) await api('POST', '/api/people/', { ...friend(nickname), relation, mbti: relation === 'work' ? 'ESTJ' : null });
  for (const width of [1440, 768, 390, 320]) for (const theme of ['dark', 'light']) {
    await openMe(width, { theme });
    check(`/me/ ${width} ${theme} ครบ 5 คน: ไม่ล้น ปุ่มสูงพอ วันนี้มาก่อน`, await b.run(`${SEEN} return [${FITS}, [...${ME}.querySelectorAll('button, a.btn')].filter(seen).filter((e) => e.getBoundingClientRect().height < 44).length, [...${ME}.querySelectorAll('[data-person], .daily')].filter((e) => e.scrollWidth > e.clientWidth).length, ${ME}.innerText.includes('5/5'), !!${named('เพิ่มคน')}, ${ME}.querySelector('.daily').getBoundingClientRect().top < ${ME}.querySelector('[data-person]').getBoundingClientRect().top]`), [true, 0, 0, true, false, true]);
    if (process.env.SHOTS) await b.shot(`${process.env.SHOTS}/me-${width}-${theme}-full.png`, true);
    await b.run(`${named('ลบ', row('W'.repeat(30)))}.click()`);
    check(`${width} ${theme} กล่องถามก่อนลบไม่ล้น`, await b.run(`const d = ${DIALOG}; return [d.scrollWidth <= d.clientWidth, ${FITS}]`), [true, true]);
    await shot(`me-${width}-${theme}-delete`);
    await b.run(`${DIALOG}.close(); ${named('ลบบัญชีและข้อมูลทั้งหมด')}.click()`);
    await shot(`me-${width}-${theme}-delete-account`);
  }

  // ---------- หน้าแรกของสมาชิก ----------
  await b.run(`localStorage.myElement = '{"t":"ENFJ","s":"ren"}'`);
  for (const [width, theme] of [[1440, 'dark'], [1440, 'light'], [768, 'light'], [390, 'dark'], [390, 'light']]) {
    urls.length = 0;
    await b.open('/', width, { theme });
    await b.run("document.querySelector('[data-pick-type=INTJ]').click(); document.querySelector('[data-pick-stem=jia]').click()");
    check(`หน้าแรก ${width} ${theme} สมาชิก: ลิงก์แทนข้อคิด เทียบ MBTI ยังใช้ได้ ไม่มีปุ่มจำไว้ ไม่เรียก /api`, [await b.run(`${SEEN} const a = document.querySelector('#dailyBody a[href="/me/"]'); return [seen(a) && a.textContent.trim(), a?.getBoundingClientRect().height >= 44, !!document.querySelector('#dailyBody h3, #dailyForget'), !!document.getElementById('saveMine'), seen(document.getElementById('finderResult')), localStorage.myElement, ${FITS}]`), calls()], [['ดูวันนี้ของคุณ', true, false, false, true, '{"t":"ENFJ","s":"ren"}', true], []]);
    await b.run("document.documentElement.style.scrollBehavior = 'auto'; document.getElementById('today').scrollIntoView()");
    await sleep(400);
    await shot(`home-${width}-${theme}-member`);
  }
  check('กดแล้วไป /me/', [await leave("document.querySelector('#dailyBody a').click()", '/me/'), await opened()], [true, true]);

  // ---------- ปฏิทินของฉัน ----------
  const cal = (birth) => { const c = calendarBirth({ ...BIRTH, ...birth }); return c && [JSON.parse(c.value).date, JSON.parse(c.value).time, c.timeless]; };
  check('วันเกิดที่ส่งให้ปฏิทิน: ส่งเวลาเมื่อเสาตรงเท่านั้น', [
    cal({}), cal({ hour: 3, minute: 5 }), cal({ hour: 23, minute: 50 }),
    cal({ day: 12, month: 8, year: 1947, hour: 7, minute: 17, city: 'บุรีรัมย์' }), // ยามต่างจากกรุงเทพฯ
    cal({ hour: 23, minute: 50, lateZi: 'same' }), // เสาวันต่างเมื่อมีเวลา ตรงเมื่อไม่มี
    cal({ hour: 23, minute: 5, solar: false }), // นับเป็นวันถัดไปแล้ว ไม่ส่งเวลาก็ยังไม่ตรง
    cal({ city: 'ไม่มีเมืองนี้' }),
  ], [
    ['1980-02-01', '', false], ['1980-02-01', '03:05', false], ['1980-02-01', '23:50', false],
    ['1947-08-12', '', true], ['1980-02-01', '', true], null, null,
  ]);
  const before = (await me()).self;
  const CAL = `${ME}.querySelector('a[href="/calendar/"]')`;
  const inCal = () => b.run('return [localStorage.birthday ?? null, localStorage.dcCal ?? null]');
  // กดจริงแต่ไม่เปิดแท็บ · บอกว่าลิงก์ทำงานตามปกติไหม
  const press = (target) => b.run(`let went = null; const stop = (e) => { went = !e.defaultPrevented; e.preventDefault(); }; window.addEventListener('click', stop, { once: true }); ${target}.click(); await new Promise((r) => setTimeout(r, 60)); return went`);
  const sentOf = (birth) => calendarBirth(birth).value;
  await b.run('localStorage.removeItem("birthday"); localStorage.removeItem("dcCal")');
  await saveSelf(MINE);
  await openMe();
  check('ปุ่มปฏิทิน: มีของตัวเองปุ่มเดียว เปิดแท็บใหม่ ไม่มีวันเกิดในลิงก์', await b.run(`return [${ME}.querySelectorAll('a[href^="/calendar/"]').length, ${CAL}.textContent, ${CAL}.target, ${CAL}.rel, !!${CAL}.closest('section.me-person')]`), [1, 'ดูปฏิทินของฉัน (เปิดในแท็บใหม่)', '_blank', 'noopener', true]);
  check('แค่เปิดหน้า ยังไม่ฝากวันเกิด', await inCal(), [null, null]);
  check('กดแล้วฝากวันเกิด', [await press(CAL), await inCal()], [true, [sentOf(MINE), sentOf(MINE)]]);
  await visit('/calendar/');
  check('ปฏิทินอ่านวันเกิดได้', await b.run('return document.getElementById("birthday").textContent'), sentOf(MINE));

  // ผู้ใช้กรอกวันเกิดอื่นในปฏิทินเอง
  const TYPED = '{"date":"1955-03-09","time":""}';
  await openMe();
  await b.run(`localStorage.birthday = '${TYPED}'`);
  check('มีวันเกิดที่กรอกเอง: ถามก่อน ยังไม่เปิดและไม่แทนที่', [await press(CAL), (await inCal())[0], await b.run(`return [${DIALOG}?.innerText.includes('9/3/2498'), document.activeElement.textContent]`)], [false, TYPED, [true, 'ยกเลิก']]);
  await shot('me-calendar-ask');
  await b.run(`${named('ยกเลิก', DIALOG)}.click()`);
  check('ยกเลิก: วันเกิดเดิมอยู่ โฟกัสกลับที่ปุ่ม', [(await inCal())[0], await b.run(`return document.activeElement === ${CAL}`)], [TYPED, true]);
  await press(CAL);
  check('ใช้วันเกิดเดิม: เปิดโดยไม่แทนที่ กล่องปิด', [await press(`${DIALOG}.querySelectorAll('a')[1]`), (await inCal())[0], await b.run(`return !!${DIALOG}`)], [true, TYPED, false]);
  await press(CAL);
  check('ใช้ดวงของฉัน: แทนที่แล้วเปิด', [await press(`${DIALOG}.querySelector('a')`), await inCal(), await b.run(`return !!${DIALOG}`)], [true, [sentOf(MINE), sentOf(MINE)], false]);
  // กรอกเองไว้ตรงกับดวงพอดี: ไม่ใช่ของเรา จึงไม่ลบตอนออกจากระบบ
  await b.run(`localStorage.removeItem('dcCal'); localStorage.birthday = ${JSON.stringify(sentOf(MINE))}`);
  check('กรอกเองไว้ตรงกัน: เปิดได้ ไม่จดว่าเป็นของเรา', [await press(CAL), await inCal()], [true, [sentOf(MINE), null]]);
  // กล่องถามเปิดค้าง แล้วออกจากระบบในอีกแท็บ
  await b.run(`localStorage.birthday = '${TYPED}'`);
  await press(CAL);
  await b.run("document.cookie = 'dc_in=; Max-Age=0; Path=/; Secure; SameSite=Lax'");
  check('ออกจากระบบไปแล้วจากแท็บอื่น: ไม่ฝากวันเกิด ไม่เปิดปฏิทิน', [await press(`${DIALOG}.querySelector('a')`), await inCal(), await b.run(`return [!!${DIALOG}, !!${named('เข้าสู่ระบบด้วย Google')}]`)], [false, [TYPED, null], [false, true]]);
  await b.run(FLAG);
  await openMe();
  await b.run('localStorage.birthday = "เสีย"');
  check('ค่าในปฏิทินเสีย: ไม่ error แทนที่ได้เลย', [await press(CAL), (await inCal())[0]], [true, sentOf(MINE)]);

  // ดวงเปลี่ยน บัญชีเปลี่ยน หรือไม่ได้เข้าสู่ระบบ
  await saveSelf({ ...BIRTH, hour: 23, minute: 50, lateZi: 'same' });
  await openMe();
  check('ดวงตัวเองเปลี่ยน: ลบของเก่า และบอกว่าไม่ใช้เวลา', [await inCal(), await says('โดยไม่ใช้เวลาเกิด')], [[null, null], true]);
  await press(CAL);
  await b.run(`localStorage.birthday = '${TYPED}'`);
  await b.run("document.cookie = 'dc_in=; Max-Age=0; Path=/; Secure; SameSite=Lax'");
  await b.open('/about/');
  check('ไม่ได้เข้าสู่ระบบแล้ว: ไม่ลบวันเกิดที่กรอกเอง', await inCal(), [TYPED, null]);
  await b.run(FLAG);
  await b.run('localStorage.removeItem("birthday")');
  await openMe();
  await press(CAL);
  await b.run("document.cookie = 'dc_in=; Max-Age=0; Path=/; Secure; SameSite=Lax'");
  await b.open('/about/');
  check('ไม่ได้เข้าสู่ระบบแล้ว: หน้าไหนก็ลบวันเกิดที่ฝากไว้', await inCal(), [null, null]);
  await b.run(FLAG);
  await openMe();
  await b.run(`const set = Storage.prototype.setItem; Storage.prototype.setItem = function (...a) { if (this === localStorage) throw new Error('blocked'); return set.apply(this, a); }; Storage.prototype.getItem = () => { throw new Error('blocked'); };`);
  check('ที่เก็บถูกปิด: ปฏิทินยังเปิดได้ และบอกว่าต้องกรอกเอง', [await press(CAL), await b.run(`return ${NOTICE_ME}?.textContent.includes('ต้องกรอกวันเกิดในปฏิทินเอง')`)], [true, true]);
  for (const [width, theme] of [[1440, 'dark'], [390, 'light'], [320, 'dark']]) {
    await openMe(width, { theme });
    check(`ปุ่มปฏิทิน ${width} ${theme}: ไม่ล้น ปุ่มสูงพอ`, await b.run(`return [${FITS}, ${CAL}.getBoundingClientRect().height >= 44]`), [true, true]);
    await shot(`me-${width}-${theme}-calendar`);
  }
  // ลบดวงตัวเอง
  await openMe();
  await press(CAL);
  await b.run(`[...document.querySelectorAll('section.me-person button')].find((e) => e.textContent === 'ลบ').click(); ${ASK}.click()`);
  check('ลบดวงตัวเอง: วันเกิดหายจากปฏิทินด้วย', [await wait(`!document.querySelector('section.me-person')`), await inCal()], [true, [null, null]]);
  // session หมดแต่คุกกี้บอกสถานะยังอยู่
  await saveSelf(MINE);
  await openMe();
  await press(CAL);
  await api('POST', '/api/auth/logout/');
  await b.run(FLAG);
  await b.open('/me/');
  check('session หมด (401): วันเกิดหายจากปฏิทิน', [await wait(named('เข้าสู่ระบบด้วย Google')), await inCal()], [true, [null, null]]);
  await signInFrom('/me/');
  await opened();
  await saveSelf(before.birth, { nickname: before.nickname, mbti: before.mbti });
  await openMe();
  await press(CAL);
  check('ก่อนออกจากระบบมีวันเกิดฝากอยู่', (await inCal())[0], sentOf(before.birth));
  // อ่านก่อนสคริปต์ของหน้าถัดไปทำงาน เพราะหน้านั้นลบให้อยู่แล้ว
  const early = await b.early('try { window.__cal = localStorage.birthday ?? null; } catch { /* หน้าว่างระหว่างเปลี่ยนหน้าไม่มีที่เก็บ */ }');

  // ---------- ออกจากระบบ ----------
  await b.run(`window.__fetch = window.fetch; ${down} ${named('ออกจากระบบ')}.click()`);
  check('ออกจากระบบไม่สำเร็จ: บอก ยังอยู่หน้าเดิม', [await wait(`${NOTICE_ME}?.textContent.includes('ยังออกจากระบบไม่ได้')`), await b.run('return location.pathname')], [true, '/me/']);
  await b.run('window.fetch = window.__fetch');
  check('ออกจากระบบ: กลับหน้าแรก', [await leave(`${named('ออกจากระบบ')}.click()`, '/'), await b.run("return [document.cookie.includes('dc_in'), document.querySelector('[data-account-label]').textContent]")], [true, [false, 'เข้าสู่ระบบ']]);
  check('ออกแล้ววันเกิดไม่ค้างในปฏิทิน', [await b.run('return window.__cal'), await inCal()], [null, [null, null]]);
  check('ออกแล้วหน้าแรกกลับเป็นของเดิมที่จำไว้', await b.run("return [document.querySelector('.daily-me')?.textContent.includes('ENFJ'), !!document.querySelector('#dailyBody a[href=\"/me/\"]')]"), [true, false]);
  await b.run("localStorage.removeItem('myElement')");

  // ---------- กลับมาเจอหน้าที่เบราว์เซอร์จำไว้ ----------
  await signInFrom('/me/');
  await opened();
  await b.run("await fetch('/api/auth/logout/', { method: 'POST' }); window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))");
  check('ออกจากระบบแล้วกดย้อนกลับ: ไม่เห็นดวงเดิม', await b.run(`return [${ME}.querySelectorAll('[data-person]').length, !!${named('เข้าสู่ระบบด้วย Google')}]`), [0, true]);

  // ---------- ลบบัญชี ----------
  await signInFrom('/me/');
  await opened();
  await b.run(`${named('ลบบัญชีและข้อมูลทั้งหมด')}.click()`);
  await shot('me-1280-delete-account');
  check('ลบบัญชี: ถามก่อน บอกอีเมล ลบอะไร และกู้คืนไม่ได้', await b.run(`const t = ${DIALOG}.innerText; return [t.includes('fake@example.test'), t.includes('อีเมล'), t.includes('ดวงของคุณ'), t.includes('คนอื่น'), t.includes('กู้คืนไม่ได้')]`), [true, true, true, true, true]);
  await b.run(`${DIALOG}.querySelector('[data-no]').click()`);
  check('ยกเลิก: บัญชียังอยู่ โฟกัสกลับที่ปุ่ม', [await closed(), await sleep(100), await b.run(`return document.activeElement === ${named('ลบบัญชีและข้อมูลทั้งหมด')}`), (await me()).others.length], [true, null, true, 5]);
  await b.run(`${lose} ${named('ลบบัญชีและข้อมูลทั้งหมด')}.click(); ${ASK}.click()`);
  check('session หายตอนลบบัญชี: บอกว่ายังไม่ได้ลบ ให้เข้าสู่ระบบใหม่', [await wait(named('เข้าสู่ระบบด้วย Google')), await b.run(`return [${ME}.innerText.includes('ยังไม่ได้ลบบัญชี'), location.pathname]`)], [true, [true, '/me/']]);
  await signInFrom('/me/');
  await opened();
  // คำตอบที่หายไปจริงลบ cookie ไม่ได้ จึงใส่ dc_in กลับ
  const loseDelete = async () => { await loseReply('DELETE'); await b.run(`${named('ลบบัญชีและข้อมูลทั้งหมด')}.click(); ${ASK}.click()`); const said = await wait(`${DIALOG}?.querySelector('[role=alert]').textContent.includes('ยังไม่รู้ว่าลบสำเร็จไหม')`); await b.run(FLAG); return said; };
  // มีแค่ 204 ที่แปลว่าลบแล้ว ผลที่ไม่รู้ต้องบอกว่าไม่รู้: [ข้อความกลาง, "ลบแล้ว", "ยังไม่ได้ลบ", หน้า]
  const DELETE_ALL = named('ลบบัญชีและข้อมูลทั้งหมด');
  const neutral = async () => { await wait(named('เข้าสู่ระบบด้วย Google')); return b.run(`const t = ${ME}?.innerText ?? ''; return [t.includes('ไม่รู้ว่าลบบัญชีสำเร็จไหม'), t.includes('ลบบัญชีและข้อมูลทั้งหมดแล้ว'), t.includes('ยังไม่ได้ลบ'), location.pathname]`); };
  const NEUTRAL = [true, false, false, '/me/'];
  const SAME_ACCOUNT = `return ${ME}.querySelector('.me-why')?.textContent.includes('เข้าสู่ระบบด้วยบัญชีเดิม')`;
  // DELETE ไปไม่ถึงเซิร์ฟเวอร์ แล้วยกเลิก หน้าถามใหม่ได้ 200 · offline = ถามใหม่ก็ไม่ได้
  const neverSent = async (offline) => {
    await b.run(`window.__fetch = window.fetch; window.fetch = async (url, init) => { if (init?.method === 'DELETE') throw new TypeError('offline'); return window.__fetch(url, init); }; ${DELETE_ALL}.click(); ${ASK}.click()`);
    const said = await wait(`${DIALOG}?.querySelector('[role=alert]').textContent.includes('ยังไม่รู้ว่าลบสำเร็จไหม')`);
    await b.run(`window.fetch = ${offline ? "async () => { throw new TypeError('offline'); }" : 'window.__fetch'}; ${DIALOG}.querySelector('[data-no]').click()`);
    await sleep(500);
    await b.run('window.fetch = window.__fetch');
    return said;
  };
  check('ลบไปไม่ถึงเซิร์ฟเวอร์ ยกเลิก แล้วออกจากระบบในอีกแท็บ: บอกว่าไม่รู้ผล', [await neverSent(true), await b.run(`await fetch('/api/auth/logout/', { method: 'POST' }); ${back}`), await neutral()], [true, null, NEUTRAL]);
  check('ไม่รู้ผล: บอกให้เข้าด้วยบัญชีเดิม', await b.run(SAME_ACCOUNT), true);
  await b.run("window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))");
  check('กลับมาจากหน้าที่จำไว้: ยังบอกว่าไม่รู้ผล', await neutral(), NEUTRAL);
  await signInFrom('/me/');
  await opened();
  check('ดวงยังอยู่ครบจริง', (await me()).others.length, 5);
  await neverSent();
  await b.run(`${swapTo('other@example.test', '[]')} ${DELETE_ALL}.click(); ${ASK}.click()`);
  check('ไม่รู้ผลแล้วบัญชีเปลี่ยน: ไม่บอกว่ายังไม่ได้ลบ', [await says('other@example.test'), await b.run(`const t = ${NOTICE_ME}?.textContent ?? ''; return [t.includes('เปลี่ยนไป'), t.includes('ยังไม่ได้ลบ')]`)], [true, [true, false]]);
  await openMe(390);
  await neverSent();
  await b.run(`await fetch('/api/me/', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: '{"confirm":true}' }); ${FLAG} ${DELETE_ALL}.click(); ${ASK}.click()`);
  check('เซิร์ฟเวอร์ลบทีหลัง ถามแล้วเคยได้ 200 กดลบอีกครั้งได้ 401: บอกว่าไม่รู้ผล', await neutral(), NEUTRAL);
  check('390 เลื่อนอยู่ท้ายหน้า: เห็นข้อความบนจอ', await b.run(`const r = ${ME}.querySelector('.me-why').getBoundingClientRect(); return r.top >= 76 && r.bottom <= innerHeight`), true);
  await shot('me-390-delete-unknown');
  await signInFrom('/me/');
  await opened();
  await loseDelete();
  await b.run(`${ASK}.click()`);
  await neutral();
  await shot('me-1280-delete-unknown');
  await signInFrom('/me/');
  await opened();
  check('คำตอบหาย กดอีกครั้งในกล่องเดิม: บอกว่าไม่รู้ผล', [await loseDelete(), await b.run(`${ASK}.click()`), await neutral()], [true, null, NEUTRAL]);
  await signInFrom('/me/');
  await opened();
  await loseDelete();
  await b.run(`window.fetch = async () => { throw new TypeError('offline'); }; ${DIALOG}.querySelector('[data-no]').click()`);
  await sleep(300);
  check('คำตอบหาย ยกเลิก แล้วลบอีกครั้งในกล่องใหม่: บอกว่าไม่รู้ผล', [await b.run(`window.fetch = window.__fetch; ${DELETE_ALL}.click(); ${ASK}.click()`), await neutral()], [null, NEUTRAL]);
  await signInFrom('/me/');
  await opened();
  await loseDelete();
  await b.run(`${DIALOG}.querySelector('[data-no]').click()`);
  check('คำตอบหาย ยกเลิก หน้าไปถามเองได้ 401: บอกว่าไม่รู้ผล', await neutral(), NEUTRAL);
  await signInFrom('/me/');
  await opened();
  check('บัญชีเดิมไม่เหลือดวง', [(await me()).self, (await me()).others.length], [null, 0]);
  await saveSelf(MINE);
  await openMe();
  await press(CAL);
  check('ก่อนลบบัญชีมีวันเกิดฝากอยู่', (await inCal())[0], sentOf(MINE));
  await b.run(`${named('ลบบัญชีและข้อมูลทั้งหมด')}.click()`);
  check('ลบบัญชีเสร็จ: กลับหน้าแรกแบบไม่ได้เข้าสู่ระบบ', [await leave(`${ASK}.click()`, '/'), await b.run("return [document.cookie.includes('dc_in'), document.querySelector('[data-account-label]').textContent]")], [true, [false, 'เข้าสู่ระบบ']]);
  check('ลบบัญชีแล้ววันเกิดไม่ค้างในปฏิทิน', [await b.run('return window.__cal'), await inCal()], [null, [null, null]]);
  await early();

  check('ไม่มี error', b.errors, []);
} finally { await b.close(); }
console.log(failed ? `\nไม่ผ่าน ${failed} ข้อ` : '\nผ่านทั้งหมด');
process.exit(failed ? 1 : 0);
