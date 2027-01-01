// เปิดเว็บที่ build แล้วใน Chrome แบบไม่มีหน้าต่าง สำหรับสคริปต์ทดสอบ (ต้องใช้ Node 22+ เพราะใช้ WebSocket ในตัว)
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME || 'C:/Users/somsak/AppData/Local/hermes/tools/chromium-1208/chrome-win64/chrome.exe';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function until(fn, what, ms = 20000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try { const v = await fn(); if (v) return v; } catch { /* ยังไม่พร้อม */ }
    await sleep(80);
  }
  throw new Error(`รอนานเกินไป: ${what}`);
}

// ขอพอร์ตว่างจากระบบ ไม่สุ่มเอง ไม่งั้นสองสคริปต์ที่รันพร้อมกันอาจได้ Chrome ตัวเดียวกัน
const freePort = () => new Promise((ok, no) => {
  const s = createServer().once('error', no).listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); });
});

// env: ตัวแปรเพิ่มให้ serve.mjs เช่น { MEMBER_FAKE: '1' }
export async function openBrowser({ env = {} } = {}) {
  const port = await freePort();
  const web = await freePort();
  // โหมดสมาชิกจำลองใช้ origin เป็น localhost หน้าเว็บต้องเปิดด้วยชื่อเดียวกัน ไม่งั้น cookie และ Origin ไม่ตรง
  const base = `http://${env.MEMBER_FAKE === '1' ? 'localhost' : '127.0.0.1'}:${web}`;
  const server = spawn(process.execPath, [join(HERE, 'serve.mjs')], { env: { ...process.env, ...env, PORT: String(web), HOST: '127.0.0.1' }, stdio: 'ignore' });
  const profile = mkdtempSync(join(tmpdir(), 'fullchart-'));
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', '--disable-extensions'], { stdio: 'ignore' });
  const close = async () => {
    chrome.kill();
    server.kill();
    await sleep(300);
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* Windows อาจยังล็อกไฟล์อยู่ */ }
  };
  try {
    await until(async () => (await fetch(base)).ok, 'เซิร์ฟเวอร์');
    const url = await until(async () => (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl, 'Chrome');
    const ws = new WebSocket(url);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    const waiting = new Map();
    const errors = [];
    const urls = [];
    let id = 0;
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id) { waiting.get(d.id)?.(d); waiting.delete(d.id); }
      if (d.method === 'Network.requestWillBeSent') urls.push(d.params.request.url);
      if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
      if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map((a) => a.value ?? a.description).join(' '));
    };
    // Chrome หายไปกลางทาง: จบด้วย error ไม่รอค้าง
    let gone = false;
    ws.onclose = () => { gone = true; for (const w of waiting.values()) w({ error: 'closed' }); };
    const send = (method, params = {}) => new Promise((done, no) => { const ok = (d) => (d.error === 'closed' ? no(new Error('Chrome ปิดไปก่อนตรวจเสร็จ')) : done(d)); if (gone) return ok({ error: 'closed' }); waiting.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); });
    await send('Page.enable');
    await send('Runtime.enable');
    // รันโค้ดในหน้าเว็บ คืนค่าเป็น JSON
    const run = async (code) => {
      const r = await send('Runtime.evaluate', { expression: `(async () => { ${code} })()`, returnByValue: true, awaitPromise: true });
      if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
      return r.result.result.value;
    };
    return {
      base, errors, run, close,
      // เริ่มจด URL ทุกคำขอ รวมที่ถูกพาไปต่อ คืนรายการที่เพิ่มขึ้นเรื่อย ๆ
      async watchUrls() { await send('Network.enable'); return urls; },
      // รันโค้ดก่อนสคริปต์ของหน้าในทุกหน้าที่เปิดต่อจากนี้ คืนฟังก์ชันยกเลิก
      async early(code) {
        const { result } = await send('Page.addScriptToEvaluateOnNewDocument', { source: code });
        return () => send('Page.removeScriptToEvaluateOnNewDocument', { identifier: result.identifier });
      },
      async open(path, width = 1280, { theme = 'dark', height = 900 } = {}) {
        await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 700 });
        await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
        await send('Page.navigate', { url: 'about:blank' });
        await until(() => run('return location.href === "about:blank"'), 'หน้าว่าง');
        await send('Page.navigate', { url: base + path });
        await until(() => run(`return location.pathname === ${JSON.stringify(path)} && document.readyState === 'complete'`), path);
        await run('await document.fonts.ready');
      },
      async shot(file, full = false) {
        const h = full ? await run('return document.documentElement.scrollHeight') : 0;
        const w = await run('return innerWidth');
        const r = await send('Page.captureScreenshot', { format: 'png', ...(full ? { captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: h, scale: 1 } } : {}) });
        writeFileSync(file, Buffer.from(r.result.data, 'base64'));
      },
      key: async (key, code, vk) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: vk, text: type === 'keyDown' && key === 'Enter' ? '\r' : undefined }); },
    };
  } catch (e) { await close(); throw e; }
}

// กรอกฟอร์มวันเกิด (id ชุดเดียวกันทั้งสองหน้า) แล้วกดส่ง
export const fillForm = (b) => `
  const set = (id, v) => { const e = document.getElementById(id); if (e.type === 'checkbox') e.checked = v; else e.value = String(v); e.dispatchEvent(new Event('change', { bubbles: true })); };
  ${b.noTime ? "set('bzNoTime', true);" : `set('bzHour', ${b.hour}); set('bzMinute', ${b.minute});`}
  set('bzDay', ${b.day}); set('bzMonth', ${b.month}); set('bzYear', ${b.year});
  document.querySelector('input[name="bzGender"][value="${b.gender}"]').click();
  document.getElementById('bzForm').requestSubmit();`;
