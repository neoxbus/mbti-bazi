// ทดสอบเครื่องมือ "หาธาตุของตัวเอง" และตัวกรองตาราง แบบอัตโนมัติ
// ใช้: node scripts/test-finder.mjs
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createConnection } from 'node:net';

const CHROME = 'C:/Users/somsak/AppData/Local/hermes/tools/chromium-1208/chrome-win64/chrome.exe';
const BASE = `http://127.0.0.1:${process.env.PORT || 4173}`;

const port = 9800 + Math.floor(Math.random() * 150);
const profile = mkdtempSync(join(tmpdir(), 'cany-finder-'));
const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu',
  '--hide-scrollbars', '--disable-extensions', '--disable-dev-shm-usage',
], { stdio: ['ignore', 'ignore', 'ignore'] });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let wsUrl;
for (let i = 0; i < 80; i++) {
  try {
    const t = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    const p = t.find((x) => x.type === 'page');
    if (p?.webSocketDebuggerUrl) { wsUrl = p.webSocketDebuggerUrl; break; }
  } catch {}
  await sleep(250);
}
if (!wsUrl) { console.error('chrome ไม่ตอบสนอง'); chrome.kill(); process.exit(1); }

const u = new URL(wsUrl);
const sock = createConnection({ host: u.hostname, port: Number(u.port) });
sock.on('error', () => {});
const key = Buffer.from(Math.random().toString(36)).toString('base64').slice(0, 22) + '==';
let buf = Buffer.alloc(0);
const waiters = new Map();
let id = 0;
let resolveOpen;
const opened = new Promise((r) => (resolveOpen = r));

sock.on('connect', () => {
  sock.write(
    `GET ${u.pathname} HTTP/1.1\r\nHost: ${u.host}\r\nUpgrade: websocket\r\n` +
    `Connection: Upgrade\r\nSec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`
  );
});

sock.on('data', (d) => {
  buf = Buffer.concat([buf, d]);
  // ตัดหัวข้อ HTTP ของ handshake ทิ้งก่อน ไม่งั้นเฟรมจะเริ่มผิดตำแหน่ง
  const hs = buf.indexOf('\r\n\r\n');
  if (hs >= 0 && !resolveOpen.done) {
    buf = buf.slice(hs + 4);
    resolveOpen.done = true;
    resolveOpen();
  }
  for (;;) {
    if (buf.length < 2) return;
    const b1 = buf[0], b2 = buf[1];
    const masked = (b2 & 0x80) !== 0;
    let len = b2 & 0x7f, off = 2;
    if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
    else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
    if (masked) off += 4;
    if (buf.length < off + len) return;
    const payload = buf.slice(off, off + len);
    buf = buf.slice(off + len);
    if ((b1 & 0x0f) === 1) {
      const msg = JSON.parse(payload.toString('utf8'));
      if (msg.id && waiters.has(msg.id)) { waiters.get(msg.id)(msg); waiters.delete(msg.id); }
    }
  }
});

await opened;

function send(method, params = {}) {
  const mid = ++id;
  const pl = Buffer.from(JSON.stringify({ id: mid, method, params }), 'utf8');
  const mask = Buffer.alloc(4);
  let header;
  if (pl.length < 126) header = Buffer.from([0x81, 0x80 | pl.length]);
  else if (pl.length < 65536) { header = Buffer.alloc(4); header[0] = 0x81; header[1] = 0x80 | 126; header.writeUInt16BE(pl.length, 2); }
  else { header = Buffer.alloc(10); header[0] = 0x81; header[1] = 0x80 | 127; header.writeBigUInt64BE(BigInt(pl.length), 2); }
  sock.write(Buffer.concat([header, mask, pl]));
  return new Promise((resolve) => waiters.set(mid, resolve));
}

async function evaluate(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
  return r.result?.result?.value;
}

const problems = [];
const check = (name, cond, detail = '') => {
  console.log(`${cond ? '  OK  ' : '  FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!cond) problems.push(name);
};

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

  // ---------- เครื่องมือหาธาตุของตัวเอง ----------
  await send('Page.navigate', { url: BASE + '/' });
  await sleep(1800);

  const finder = JSON.parse(await evaluate(`(() => {
    const out = {};
    const setSel = (id, v) => { const s = document.getElementById(id); s.value = v; s.dispatchEvent(new Event('change')); };
    setSel('birthDay', '31'); setSel('birthMonth', '2'); setSel('birthYear', '1990');
    out.badNote = document.getElementById('birthNote').textContent;
    out.badStem = !!document.querySelector('[data-pick-stem][aria-pressed="true"]');
    setSel('birthDay', '15'); setSel('birthMonth', '5');
    document.querySelector('[data-pick-type="INFP"]').click();
    const r = document.getElementById('finderResult');
    out.shown = r.classList.contains('show');
    out.note = document.getElementById('birthNote').textContent;
    out.stem = (document.querySelector('[data-pick-stem][aria-pressed="true"]')||{}).dataset
      ? document.querySelector('[data-pick-stem][aria-pressed="true"]').dataset.pickStem : null;
    out.god = (document.querySelector('#finderResult .result-sub')||{}).textContent;
    out.score = (document.querySelector('#finderResult .pair-score .num')||{}).textContent;
    out.paras = (document.querySelector('#finderResult .advice-box')||{}).textContent;
    const a = document.querySelector('#finderResult a.btn');
    out.link = a ? a.getAttribute('href') : null;
    document.querySelector('[data-pick-stem="ren"]').click();
    out.afterManual = (document.querySelector('#finderResult .pair-score .num')||{}).textContent;
    out.afterManualGod = (document.querySelector('#finderResult .result-sub')||{}).textContent;
    out.noteAfter = document.getElementById('birthNote').textContent;
    return JSON.stringify(out);
  })()`));

  console.log('เครื่องมือ "หาธาตุของตัวเอง":');
  check('แสดงผลลัพธ์', finder.shown);
  check('วันที่ไม่มีจริง (31 ก.พ.) เตือนและไม่เลือกเสา', /ไม่มีวันที่ 31 กุมภาพันธ์/.test(finder.badNote || '') && !finder.badStem, finder.badNote);
  check('คำนวณเสาจากวันเกิดได้', /ธาตุประจำตัวของคุณคือ/.test(finder.note || ''), finder.note);
  check('ข้อความแสดงวันเกิดเป็น พ.ศ.', /15 พฤษภาคม พ\.ศ\. 2533/.test(finder.note || ''), finder.note);
  check('เลือกเสาให้อัตโนมัติ', !!finder.stem, finder.stem);
  check('แสดงประโยคเปิดของคู่', !!finder.god, finder.god);
  check('แสดงคะแนน', /\d+/.test(finder.score || ''), finder.score);
  check('มีสิ่งให้ลองทำสัปดาห์นี้', /ลองทำสัปดาห์นี้.{20,}/.test(finder.paras || ''), finder.paras);
  check('ลิงก์ไปหน้าคู่', !!finder.link, finder.link);
  check('เลือกเสาเองได้', finder.afterManual !== finder.score, `${finder.score} -> ${finder.afterManual}`);
  check('เปลี่ยนเสาแล้วคำอ่านเปลี่ยนตาม', finder.afterManualGod !== finder.god, `${finder.god} -> ${finder.afterManualGod}`);
  check('บอกผู้ใช้ว่าเลือกเอง', /เลือกเอง/.test(finder.noteAfter || ''), finder.noteAfter);

  // ---------- ตัวกรองตาราง ----------
  await send('Page.navigate', { url: BASE + '/matrix/' });
  await sleep(1500);

  const matrix = JSON.parse(await evaluate(`(() => {
    const out = {};
    const count = () => document.getElementById('matrixCount').textContent;
    out.total = count();
    document.querySelector('[data-filter-group="NF"]').click();
    out.nf = count();
    out.nfRows = Array.from(document.querySelectorAll('.matrix tbody tr')).filter(r => !r.hidden).map(r => r.dataset.group);
    document.querySelector('[data-filter-group="all"]').click();
    document.querySelector('[data-filter-element="water"]').click();
    out.water = count();
    out.waterCols = Array.from(document.querySelectorAll('.matrix thead th')).filter(t => !t.hidden).map(t => t.dataset.element || 'label');
    document.querySelector('[data-filter-element="all"]').click();
    out.reset = count();
    return JSON.stringify(out);
  })()`));

  console.log('\nตัวกรองตาราง:');
  check('แสดงครบ 160 คู่', matrix.total === '160', matrix.total);
  check('กรองกลุ่ม NF ได้ 40 คู่', matrix.nf === '40', matrix.nf);
  check('เหลือแต่แถวของกลุ่ม NF', matrix.nfRows.every((g) => g === 'NF'), matrix.nfRows.join(','));
  check('กรองธาตุน้ำได้ 32 คู่', matrix.water === '32', matrix.water);
  // หัวมุมซ้าย (ป้าย "MBTI \ เสา") ต้องอยู่เสมอ ไม่ใช่ถูกซ่อนไปพร้อมคอลัมน์ธาตุ
  check('หัวมุมซ้ายยังอยู่ + คอลัมน์น้ำ 2 เสา', matrix.waterCols.length === 3
    && matrix.waterCols[0] === 'label' && matrix.waterCols.slice(1).every((e) => e === 'water'),
    matrix.waterCols.join(','));
  check('รีเซ็ตกลับได้ 160', matrix.reset === '160', matrix.reset);

  // ---------- ลิงก์ของผล (แชร์ได้) ----------
  await send('Page.navigate', { url: BASE + '/?type=ENFJ&stem=jia' });
  await sleep(1800);

  const deep = JSON.parse(await evaluate(`(() => {
    const out = {};
    const r = document.getElementById('finderResult');
    out.shown = r.classList.contains('show');
    out.title = (document.querySelector('#finderResult .result-title')||{}).textContent;
    out.score = (document.querySelector('#finderResult .pair-score .num')||{}).textContent;
    out.typePressed = (document.querySelector('[data-pick-type="ENFJ"]')||{}).getAttribute
      ? document.querySelector('[data-pick-type="ENFJ"]').getAttribute('aria-pressed') : null;
    out.stemPressed = document.querySelector('[data-pick-stem="jia"]').getAttribute('aria-pressed');
    out.note = document.getElementById('birthNote').textContent;
    out.hasCopy = !!document.getElementById('copyResult');
    out.url = location.search;
    return JSON.stringify(out);
  })()`));

  console.log('\nลิงก์ของผล (แชร์ได้):');
  check('เปิดจากลิงก์แล้วแสดงผล', deep.shown === true);
  check('ขึ้นคู่ที่ถูกต้อง', /ENFJ/.test(deep.title || '') && /ธาตุไม้ · หยาง/.test(deep.title || ''), deep.title);
  check('คะแนนตรงกับหน้าคู่', !!deep.score, deep.score);
  check('ปุ่ม MBTI ถูกเลือก', deep.typePressed === 'true');
  check('ปุ่มเสาถูกเลือก', deep.stemPressed === 'true');
  check('บอกผู้ใช้ว่าเปิดจากลิงก์', /ลิงก์/.test(deep.note || ''), deep.note);
  check('มีปุ่มคัดลอกลิงก์', deep.hasCopy === true);

  // เลือกเองแล้วลิงก์ต้องเปลี่ยนตาม
  const synced = JSON.parse(await evaluate(`(() => {
    document.querySelector('[data-pick-stem="ren"]').click();
    return JSON.stringify({ search: location.search });
  })()`));
  check('เลือกใหม่แล้วลิงก์อัปเดต', /stem=ren/.test(synced.search || ''), synced.search);

  // ---------- ธาตุวันนี้กับคุณ ----------
  const dailyState = `(() => JSON.stringify({
    stored: localStorage.getItem('myElement'),
    title: (document.querySelector('#daily h3')||{}).textContent || '',
    me: (document.querySelector('.daily-me')||{}).textContent || '',
    date: (document.querySelector('.daily-date')||{}).textContent || '',
    button: !!document.getElementById('saveMine'),
  }))()`;
  console.log('\nธาตุวันนี้กับคุณ:');
  let day = JSON.parse(await evaluate(dailyState));
  check('เลือกหรือเปิดลิงก์เฉย ๆ ไม่จำอะไรไว้', day.stored === null && !day.title && day.button);
  check('บอกวันที่และธาตุของวัน', /วัน.+ที่ \d+ .+ 25\d\d · วันของ ธาตุ/.test(day.date), day.date);
  await evaluate(`document.getElementById('saveMine').click()`);
  day = JSON.parse(await evaluate(dailyState));
  check('กดจำแล้วเก็บแค่ MBTI กับธาตุ', day.stored === '{"t":"ENFJ","s":"ren"}', day.stored);
  check('แสดงข้อคิดของวันนี้', day.title.length > 5 && /ENFJ/.test(day.me), day.title);
  const kept = day.title;
  // ลิงก์ที่เพื่อนแชร์มาต้องไม่ทับข้อมูลที่จำไว้
  await send('Page.navigate', { url: BASE + '/?type=INTJ&stem=jia' });
  await sleep(1800);
  day = JSON.parse(await evaluate(dailyState));
  check('กลับมาใหม่ยังจำได้ และลิงก์ของเพื่อนไม่ทับ', day.title === kept && /ENFJ/.test(day.me), day.me);
  // วันที่ต่างกันต้องได้ข้อคิดต่างกัน และครบรอบ 30 วันไม่ซ้ำ
  const cycle = JSON.parse(await evaluate(`(() => {
    const D = window.__DAILY__, out = [];
    for (let i = 0; i < 30; i++) {
      const d = new Date(Date.UTC(2026, 11, 16 + i));
      const stem = window.__BAZI__(d.toISOString().slice(0, 10)).stemKey;
      out.push(D.gods[D.map.ren[stem]].items[Math.floor(d.getTime() / 864e5 / 10) % 3][0]);
    }
    return JSON.stringify(out);
  })()`));
  check('30 วันติดกันได้ข้อคิดไม่ซ้ำ', new Set(cycle).size === 30, `${new Set(cycle).size} ข้อคิด`);
  await evaluate(`document.getElementById('dailyForget').click()`);
  day = JSON.parse(await evaluate(dailyState));
  check('กดลืมแล้วลบออกจากเครื่อง', day.stored === null && !day.title);
} catch (err) {
  console.error('ล้มเหลว:', err.message);
  problems.push('รันไม่สำเร็จ');
} finally {
  chrome.kill();
  await sleep(200);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}

console.log(problems.length ? `\nพบปัญหา ${problems.length}: ${problems.join(', ')}` : '\nผ่านทั้งหมด');
process.exit(problems.length ? 1 : 0);
