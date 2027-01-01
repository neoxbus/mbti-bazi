// หน้า /me/ ดวงของฉัน: วันนี้ของคุณ ดวงที่เก็บไว้ และบัญชี
import { STEM_KEYS, chartOf } from '../bazi/engine.js';
import { BRANCH_TH, PILLAR_TH } from '../bazi/text.js';
import { call, signedIn, visible } from './api.js';
import { RELATIONS, calendarBirth, chartInput, fromSaved } from './birth.js';
import { thoughtOf, watchDay } from './daily.js';
import { CARRY, clearCalendar, clearHandoff, otherCalendar, putCalendar, takeSave } from './handoff.js';
import { drawAccount, noDialog, notice, openDialog, signIn } from './member.js';
import { editDialog } from './save.js';
import { nextDay, readingOf, touchOf } from './touch.js';

const D = window.__DAILY__;
const root = document.getElementById('me');
const CALC = '/bazi-calculator/', FULL = '/full-bazi-chart/', CALENDAR = '/calendar/';
const EXPIRED = 'คุณออกจากระบบแล้ว เข้าสู่ระบบอีกครั้งนะ';
const UNSURE = 'คุณออกจากระบบแล้ว และเราไม่รู้ว่าลบบัญชีสำเร็จไหม เข้าสู่ระบบด้วยบัญชีเดิมเพื่อตรวจดูนะ ถ้าดวงที่เคยเก็บไว้ไม่อยู่แล้ว แปลว่าลบสำเร็จ';
const GAP = 5000; // ถามข้อมูลใหม่ห่างกันอย่างน้อยเท่านี้ (มิลลิวินาที)

// ลูกที่เป็นข้อความกลายเป็นข้อความเสมอ ค่าจากผู้ใช้จึงไม่มีทางเป็น HTML
function el(tag, props, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}
const link = (href, text, className = '') => el('a', { href, className }, text);
const button = (text, onclick, className = 'btn') => el('button', { type: 'button', className, onclick }, text);
const heading = (id, ...kids) => el('h2', { id, tabIndex: -1 }, ...kids);
const show = (...kids) => root.replaceChildren(...kids);

let account = null; // คำตอบของ /api/me/ ที่แสดงอยู่ เปลี่ยนโดยสร้างใหม่เสมอ ไม่แก้ในตัว
// ส่งคำขอลบบัญชีไปแล้วไม่รู้ผล ค้างไว้จนได้ 204 หรือโหลดหน้าใหม่ ระหว่างนี้ห้ามบอกว่าลบแล้วหรือยังไม่ได้ลบ
// session ที่หายไปหรือ 200 ไม่ใช่หลักฐาน: อาจออกจากระบบเอง หรือเซิร์ฟเวอร์อาจลบทีหลัง
let unsure = false;
let asking = false;
let askedAt = -GAP;
let timer = 0;
let today = null; // { key, box } ของวันนี้ที่แสดงอยู่
let resume = takeSave(); // แก้ไขค้างไว้ก่อนไปเข้าสู่ระบบใหม่
clearHandoff();

async function ask() {
  asking = true;
  askedAt = performance.now();
  const answer = await call('GET', '/api/me/');
  asking = false;
  return answer;
}

// วาดใหม่โดยให้โฟกัสอยู่ที่ปุ่มหรือลิงก์เดิม
function keepFocus(change) {
  const from = document.activeElement;
  const key = (e) => `${e.closest('[data-person]')?.dataset.person}|${e.id || e.textContent}`;
  const was = root.contains(from) && key(from);
  change();
  if (was) ([...root.querySelectorAll('a, button, [tabindex]')].find((e) => key(e) === was) ?? root).focus({ preventScroll: true });
}

/* ---------- วันนี้ของคุณ ---------- */

function pillarsOf(person) {
  const input = person && chartInput(person.birth);
  return input && chartOf(input).pillars;
}
function stemOf(person) {
  const pillars = pillarsOf(person);
  return pillars && STEM_KEYS[pillars.day.stem];
}
function pillarOfDay(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return chartOf({ year, month, day, knowTime: false, zone: 0, longitude: 0 }).pillars.day;
}
const stemOfDay = (iso) => STEM_KEYS[pillarOfDay(iso).stem];
function stemName(key) {
  const { name, hanzi, color } = D.stems[key];
  const node = el('span', { className: 'daily-stem' }, `${name} `, el('span', { lang: 'zh' }, hanzi));
  node.style.color = color;
  return node;
}
const thought = (meStem) => thoughtOf({ meStem, now: new Date(), data: D, stemOfDay });
const keyOf = (day) => day.dateLabel + day.late;

// เหตุที่วันนี้แตะเสานี้ · ปฏิทินเรียกการปะทะว่า "ชง"
function whyTouch({ at, kind }, day, mine) {
  const pillar = `ใน${PILLAR_TH[at]}ของคุณ`;
  if (kind === 'stem') return ['เพราะราศีบนของวัน ', stemName(STEM_KEYS[day.stem]), ' รวมกับ ', stemName(STEM_KEYS[mine.stem]), ` ${pillar}`];
  const how = { clash: 'ปะทะ (ชง) กับ', six: 'ประสานกับ', same: 'ซ้ำกับ' }[kind];
  return [`เพราะวัน${BRANCH_TH[day.branch][1]}${how}${BRANCH_TH[mine.branch][1]}${pillar}`];
}

// late: กล่องแสดงวันใหม่ไปแล้ว คำว่า "พรุ่งนี้" จะหมายถึงวันที่แสดงอยู่
function tomorrowLine(pillars, day) {
  const next = touchOf(pillars, pillarOfDay(nextDay(day.iso)));
  return el('p', { className: 'daily-next' }, el('b', {}, day.late ? 'วันถัดไป: ' : 'พรุ่งนี้: '),
    next ? `แตะ${D.areas[next.at]}` : 'วันเบา ๆ มีข้อคิดใหม่รออยู่');
}

function drawToday() {
  const meStem = stemOf(account.self);
  const day = thought(meStem);
  const box = el('section', { className: 'daily' }, el('h2', { className: 'daily-title' }, 'วันนี้ของคุณ'));
  const date = el('p', { className: 'daily-date' }, `${day.dateLabel} · วันของ `, stemName(day.dayStem));
  if (day.late) date.append(' ', el('span', { className: 'daily-late' }, '(ปาจื้อนับเป็นวันใหม่ตั้งแต่ 23:00 น.)'));
  if (meStem) {
    const god = D.gods[D.map[meStem][day.dayStem]];
    const pillars = pillarsOf(account.self);
    const touch = touchOf(pillars, pillarOfDay(day.iso));
    const { title, text, tryThis } = touch ? readingOf(touch, day.iso, D.readings) : day;
    box.append(date,
      ...(touch ? [el('p', { className: 'daily-area' }, `วันนี้แตะ${D.areas[touch.at]}`)] : []),
      el('div', { className: 'daily-grid' },
        el('div', {}, el('h3', {}, title), el('p', {}, text),
          ...(touch ? [el('p', { className: 'daily-why daily-touch' }, ...whyTouch(touch, pillarOfDay(day.iso), pillars[touch.at]))] : []),
          el('p', { className: 'daily-why' }, `ธาตุของวันชวนคุณเรื่อง${day.theme} เพราะเป็น `, link('/tengods/', `${god.name} (${god.hanzi})`), ' ของคุณ')),
        el('div', { className: 'daily-try' }, el('b', {}, 'ลองวันนี้'), el('p', {}, tryThis))),
      tomorrowLine(pillars, day),
      el('p', { className: 'daily-me' }, el('span', {}, 'ธาตุประจำตัวของคุณคือ ', stemName(meStem)), link(`/stems/${meStem}/`, 'อ่านเรื่องธาตุนี้')));
  } else {
    box.append(date,
      el('h3', { id: 'meStart', tabIndex: -1 }, 'เริ่มจากดวงของคุณ'),
      el('p', {}, 'ถอดรหัสปาจื้อแล้วกด "เก็บดวงนี้ไว้" ครั้งเดียว จากนั้นกลับมาอ่านข้อคิดใหม่ของคุณที่นี่ได้ทุกวัน'),
      el('p', { className: 'daily-go' }, link(CALC, 'ถอดรหัสปาจื้อของคุณ', 'btn btn-primary')));
  }
  today = { key: keyOf(day), box };
  return box;
}

/* ---------- ดวงที่เก็บไว้ ---------- */

// ฝากวันเกิดแบบเดียวกับ form.js หน้าถัดไปอ่านครั้งเดียวแล้วลบ
function openChart(person, path) {
  try { sessionStorage.setItem(CARRY, JSON.stringify(fromSaved(person.birth))); } catch {
    notice('เบราว์เซอร์นี้ไม่ให้ฝากวันเกิดไว้ระหว่างเปลี่ยนหน้า จึงเปิดดวงจากตรงนี้ไม่ได้ ลองออกจากโหมดไม่ระบุตัวตนหรือใช้เบราว์เซอร์อื่นนะ');
    return;
  }
  window.location.assign(path);
}

// ลิงก์จริงที่เปิดแท็บใหม่ ตัวกันหน้าต่างเด้งจึงไม่บล็อก
function calendarLink(text, className, onclick) {
  const node = link(CALENDAR, text, className);
  node.append(el('span', { className: 'visually-hidden' }, ' (เปิดในแท็บใหม่)'));
  return Object.assign(node, { target: '_blank', rel: 'noopener', onclick });
}

// ออกจากระบบในแท็บอื่นไปแล้ว: ไม่ฝากวันเกิดทิ้งไว้
function leftCalendar(e) {
  if (signedIn()) return false;
  e.preventDefault();
  document.querySelector('dialog[open]')?.close();
  signedOut();
  return true;
}

function sendToCalendar(value) {
  if (!putCalendar(value)) notice('เบราว์เซอร์นี้ไม่ให้ฝากวันเกิดไว้ ต้องกรอกวันเกิดในปฏิทินเองนะ');
}

// ผู้ใช้กรอกวันเกิดอื่นไว้ในปฏิทิน ถามก่อนแทนที่
function askReplace(e, value, other) {
  if (noDialog('ปฏิทินจะใช้วันเกิดที่คุณกรอกไว้เดิม ถ้าอยากใช้ดวงของคุณ กด "ลบ" ในปฏิทินก่อนนะ')) return;
  e.preventDefault();
  const from = e.currentTarget;
  const dialog = openDialog('<h2 id="dcTitle">ในปฏิทินมีวันเกิดอื่นอยู่</h2><p></p><div class="dc-actions"></div>');
  const [year, month, day] = other.split('-').map(Number);
  dialog.querySelector('p').textContent = `ปฏิทินจำวันเกิด ${day}/${month}/${year + 543} ไว้ ถ้าใช้ดวงของคุณ วันเกิดนั้นจะถูกแทนที่`;
  const close = () => setTimeout(() => dialog.close(), 0); // ปิดหลังลิงก์ทำงานแล้ว
  const cancel = button('ยกเลิก', () => dialog.close());
  dialog.querySelector('.dc-actions').append(
    calendarLink('ใช้ดวงของฉัน', 'btn btn-primary', (click) => {
      if (leftCalendar(click)) return;
      sendToCalendar(value);
      close();
    }),
    calendarLink('ใช้วันเกิดเดิม', 'btn', close), cancel);
  cancel.focus();
  dialog.addEventListener('close', () => from.focus());
}

// ปุ่มปฏิทินของดวงตัวเอง · note: เหตุที่ส่งวันเกิดไปไม่ครบ
function calendarOf(person) {
  const sent = calendarBirth(person.birth);
  if (!sent) return { act: calendarLink('เปิดปฏิทิน', 'btn'), note: 'ปฏิทินคำนวณดวงนี้ได้ไม่ตรงกับที่นี่ จึงไม่ส่งวันเกิดไปให้' };
  const act = calendarLink('ดูปฏิทินของฉัน', 'btn', (e) => {
    if (leftCalendar(e)) return;
    const other = otherCalendar(sent.value);
    if (other) askReplace(e, sent.value, other); else sendToCalendar(sent.value);
  });
  return { act, note: sent.timeless && 'ปฏิทินดูจากวันเกิดโดยไม่ใช้เวลาเกิด เพราะคำนวณเวลาต่างจากที่นี่' };
}

function personBox(person) {
  const act = (text, run, className) => {
    const node = button(text, run, className);
    node.setAttribute('aria-label', `${text} ${person.nickname}`);
    return node;
  };
  const stem = person.self && stemOf(person);
  const about = person.self ? ['ดวงของคุณ'] : [RELATIONS.find(([key]) => key === person.relation)?.[1]];
  if (stem) about.push(stemName(stem));
  about.push(person.mbti);
  const canOpen = chartInput(person.birth);
  const calendar = person.self && canOpen && calendarOf(person);
  const views = person.self ? [['คำอ่าน', CALC], ['ผังเต็ม', FULL]] : [['ดูดวง', CALC]];

  const box = el(person.self ? 'section' : 'li', { className: 'me-person' });
  box.dataset.person = person.id;
  const name = el(person.self ? 'h2' : 'h3', { className: 'me-name' }, person.nickname);
  name.dataset.name = '';
  if (stem) box.append(el('img', { src: `/assets/badges/stems/${stem}.svg`, width: 64, height: 64, alt: '' }));
  box.append(
    el('div', { className: 'me-who' }, name,
      el('p', {}, ...about.filter(Boolean).flatMap((part, i) => (i ? [' · ', part] : [part]))),
      ...(canOpen ? [] : [el('p', { className: 'me-lost' }, 'ไม่มีเมืองที่เก็บไว้ในรายการแล้ว จึงเปิดดวงนี้ไม่ได้ ลบดวงนี้แล้วเก็บใหม่อีกครั้งนะ')]),
      ...(calendar?.note ? [el('p', { className: 'me-cal' }, calendar.note)] : [])),
    el('div', { className: 'me-acts' },
      ...(canOpen ? views.map(([text, path], i) => act(text, () => openChart(person, path), person.self && !i ? 'btn btn-primary' : 'btn')) : []),
      ...(calendar ? [calendar.act] : []),
      Object.assign(act('แก้ไข', () => edit(person), 'me-quiet me-edit'), { id: `edit-${person.id}` }),
      act('ลบ', (e) => remove(person, e.currentTarget), 'me-quiet')));
  return box;
}

function drawPeople() {
  const { others, limit } = account;
  return el('section', { className: 'me-people' },
    heading('mePeople', 'คนของฉัน ', el('span', { className: 'me-count' }, `${others.length}/${limit}`)),
    others.length ? el('ul', {}, ...others.map(personBox))
      : el('p', {}, 'เก็บดวงของคนใกล้ตัวไว้เปิดดูได้โดยไม่ต้องกรอกซ้ำ'),
    others.length < limit ? link(CALC, 'เพิ่มคน', 'btn')
      : el('p', {}, `เก็บครบ ${limit} คนแล้ว ถ้าอยากเพิ่มคนใหม่ ลบคนเดิมออกก่อนนะ`));
}

async function edit(person, typed) {
  const saved = await editDialog(person, typed);
  if (!signedIn()) { signedOut(); return; }
  if (saved?.gone) { drop(person); return; }
  if (saved) {
    account = saved.self ? { ...account, self: saved } : { ...account, others: account.others.map((p) => (p.id === saved.id ? saved : p)) };
    draw();
  }
  document.getElementById(`edit-${person.id}`)?.focus();
}

/* ---------- ลบ ---------- */

// เอาคนที่ไม่มีแล้วออกจากหน้า
function drop(person) {
  account = person.self ? { ...account, self: null } : { ...account, others: account.others.filter((p) => p.id !== person.id) };
  draw();
  document.getElementById(person.self ? 'meStart' : 'mePeople').focus();
}

// ผลที่ยังให้กดใหม่ได้ ผลอื่นปิดกล่อง
const RETRY = {
  unknown: 'ยังไม่รู้ว่าลบสำเร็จไหม ลองกดอีกครั้งนะ',
  failed: 'ตอนนี้ยังลบไม่ได้ ลองใหม่อีกครั้งนะ',
};
const lost = (status) => status === 0 || status >= 500; // ไม่รู้ว่าเซิร์ฟเวอร์ทำไปแล้วหรือยัง

// send: ส่งคำขอลบ คืน gone = ลบแล้ว · out = ต้องเข้าสู่ระบบใหม่ · changed · unknown · failed
// คืนผลล่าสุดของ send หรือ null ถ้ายกเลิกโดยไม่ได้ส่ง
function askDelete({ title, text, action, send }) {
  if (noDialog()) return Promise.resolve(null);
  return new Promise((resolve) => {
    const dialog = openDialog(`<h2 id="dcTitle"></h2><p data-text></p><p class="dc-error" role="alert"></p>
      <div class="dc-actions"><button type="button" class="btn dc-danger" data-yes></button><button type="button" class="btn" data-no>ยกเลิก</button></div>`);
    const [yes, no] = dialog.querySelectorAll('button');
    const error = dialog.querySelector('[role="alert"]');
    let busy = false;
    let result = null;
    const draw = (on) => {
      busy = on;
      yes.textContent = on ? 'กำลังลบ…' : action;
      for (const b of [yes, no]) b.setAttribute('aria-disabled', String(on));
    };
    dialog.querySelector('h2').textContent = title;
    dialog.querySelector('[data-text]').textContent = text;
    draw(false);
    no.focus();
    no.addEventListener('click', () => { if (!busy) dialog.close(); });
    yes.addEventListener('click', async () => {
      if (busy) return;
      draw(true);
      error.textContent = '';
      result = await send();
      draw(false);
      const again = RETRY[result];
      if (!dialog.open) {
        if (again) notice(again);
        resolve(result);
      } else if (again) error.textContent = again;
      else dialog.close();
    });
    dialog.addEventListener('cancel', (e) => { if (busy) e.preventDefault(); });
    // บางเบราว์เซอร์ยอมให้ Esc ปิดกล่องระหว่างรอ กรณีนั้นปุ่มลบเป็นคนคืนผล
    dialog.addEventListener('close', () => { if (!busy) resolve(result); });
  });
}

// from: ปุ่มที่กด (Safari ไม่ย้ายโฟกัสมาที่ปุ่มเมื่อคลิก จึงใช้ activeElement ไม่ได้)
async function remove(person, from) {
  let sent = false; // เคยส่งไปแล้วไม่รู้ผล
  const result = await askDelete({
    title: `ลบดวงของ ${person.nickname} ไหม`, action: 'ลบ',
    text: 'ลบแล้วกู้คืนไม่ได้ ถ้าอยากเก็บอีกครั้งต้องกรอกวันเกิดใหม่',
    send: async () => {
      const { status } = await call('DELETE', '/api/people/', { id: person.id });
      if (status === 204) return 'gone';
      if (status === 401) return 'out';
      sent = sent || lost(status);
      return sent ? 'unknown' : 'failed';
    },
  });
  if (result === 'gone') drop(person);
  else if (result === 'out') signedOut(sent ? '' : 'ยังไม่ได้ลบ ');
  else {
    from.focus();
    if (result === 'unknown') refresh();
  }
}

// อีกแท็บอาจเข้าสู่ระบบด้วยบัญชีอื่นไปแล้ว · API ไม่ส่งรหัสบัญชี จึงเทียบอีเมลกับรหัสของดวงที่เก็บ
const sameAccount = (a, b) => {
  const ids = ({ self, others }) => [self, ...others].filter(Boolean).map((p) => p.id).sort().join();
  return a.email === b.email && ids(a) === ids(b);
};

async function removeAccount(e) {
  const from = e.currentTarget;
  const shown = account;
  let current;
  const result = await askDelete({
    title: 'ลบบัญชีและข้อมูลทั้งหมดไหม', action: 'ลบบัญชี',
    text: `บัญชี ${shown.email ?? 'Google'} เราจะลบอีเมล ดวงของคุณ และดวงของคนอื่นที่คุณเก็บไว้ทั้งหมด ลบแล้วกู้คืนไม่ได้`,
    send: async () => {
      const now = await ask();
      if (now.status === 401) return 'out';
      if (now.status !== 200 || !now.data) return unsure ? 'unknown' : 'failed';
      current = now.data;
      if (!sameAccount(shown, current)) return 'changed';
      const before = unsure;
      unsure = true; // ระหว่างรอก็ยังไม่รู้ผล
      const { status } = await call('DELETE', '/api/me/', { confirm: true });
      unsure = status !== 204 && (before || lost(status));
      if (status === 204) return 'gone';
      if (status === 401) return 'out';
      return unsure ? 'unknown' : 'failed';
    },
  });
  if (result === 'gone') { clearCalendar(); window.location.replace('/'); }
  else if (result === 'out') signedOut('ยังไม่ได้ลบบัญชี ');
  else if (result === 'changed') {
    account = current;
    draw();
    root.focus();
    notice(`บัญชีหรือดวงที่เก็บไว้เปลี่ยนไปจากที่แสดงอยู่ ${unsure ? '' : 'จึงยังไม่ได้ลบอะไร '}ตรวจดูแล้วลองอีกครั้งนะ`);
  } else {
    from.focus();
    if (result === 'unknown') refresh();
  }
}

/* ---------- บัญชี ---------- */

async function logOut(e) {
  const from = e.currentTarget;
  if (from.getAttribute('aria-disabled') === 'true') return;
  from.setAttribute('aria-disabled', 'true');
  const { status } = await call('POST', '/api/auth/logout/');
  if (status === 204) { clearCalendar(); window.location.replace('/'); return; }
  from.removeAttribute('aria-disabled');
  notice('ตอนนี้ยังออกจากระบบไม่ได้ ลองใหม่อีกครั้งนะ');
}

const drawFoot = () => el('section', { className: 'me-foot' },
  el('p', {}, `บัญชี: ${account.email ?? 'Google'}`),
  el('p', {}, button('ออกจากระบบ', logOut, 'me-quiet'), button('ลบบัญชีและข้อมูลทั้งหมด', removeAccount, 'me-quiet'), link('/privacy/', 'ความเป็นส่วนตัว', 'me-quiet')));

/* ---------- ทั้งหน้า ---------- */

function draw() {
  const { self } = account;
  today = null;
  clearCalendar(self ? calendarBirth(self.birth)?.value : undefined); // ดวงของบัญชีก่อนหรือดวงที่ลบไปแล้วต้องไม่ค้างในปฏิทิน
  // มีดวงแต่หาเมืองไม่พบ: คิดธาตุไม่ได้ กล่องของดวงนั้นบอกเองว่าต้องทำอะไร
  show(...(self && !stemOf(self) ? [] : [drawToday()]), ...(self ? [personBox(self)] : []), drawPeople(), drawFoot());
}

function closed() {
  document.getElementById('meTitle').textContent = 'หน้านี้ยังไม่เปิดให้ใช้';
  show(el('p', { className: 'me-go' }, link('/', 'กลับหน้าแรก', 'btn')));
}

// why: เหตุที่ต้องเข้าสู่ระบบใหม่ (ถ้ามี)
function invite(why) {
  account = null;
  clearCalendar();
  drawAccount();
  show(el('section', { className: 'daily' },
    ...(why ? [el('p', { className: 'me-why', role: 'alert' }, why)] : []),
    el('h2', { className: 'me-invite' }, 'เก็บดวงไว้ครั้งเดียว กลับมาอ่านวันนี้ของคุณได้ทุกวัน'),
    el('p', {}, 'ข้อคิดใหม่ทุกวันจากสี่เสาในดวงของคุณ และเปิดดวงของคุณกับคนใกล้ตัวได้จากทุกเครื่องโดยไม่ต้องกรอกซ้ำ'),
    el('p', { className: 'daily-go' }, button('เข้าสู่ระบบด้วย Google', () => signIn(), 'btn btn-primary')),
    el('p', { className: 'me-small' }, 'เราเก็บอีเมลของคุณ และเก็บดวงเมื่อคุณกดเก็บเองเท่านั้น ', link('/privacy/', 'อ่านเรื่องความเป็นส่วนตัว'))));
}

// session หายไป · note: ข้อความนำ
function signedOut(note = '') {
  invite(unsure ? UNSURE : note + EXPIRED);
  window.scrollTo({ top: 0, behavior: 'instant' }); // หน้าสั้นลง ถ้าเลื่อนอยู่ข้างล่างจะเห็นแต่ท้ายเว็บ
}

async function load() {
  account = null;
  const open = visible() || (signedIn() && document.documentElement.dataset.member !== 'off');
  if (!open) { closed(); return; }
  if (!signedIn()) { if (unsure) signedOut(); else invite(); return; }
  show(el('p', { className: 'me-wait', role: 'status' }, 'กำลังเปิด…'));
  const { status, data } = await ask();
  if (status === 401) { signedOut(); return; }
  if (status !== 200 || !data) {
    show(el('section', { className: 'note me-down' },
      el('p', { role: 'alert' }, 'ตอนนี้ยังเปิดไม่ได้ ลองใหม่อีกครั้งนะ ส่วนหน้าถอดรหัสปาจื้อยังใช้ได้ตามปกติ'),
      button('ลองใหม่', () => { root.focus(); load(); })));
    return;
  }
  account = data;
  draw();
  const { draft } = resume;
  resume = {};
  const person = draft && [data.self, ...data.others].find((p) => p?.id === draft.id);
  if (person) edit(person, draft.typed);
}

/* ---------- หน้าที่เปิดค้างไว้ ---------- */

// มีกล่องเปิดอยู่ห้ามวาดหน้าใหม่ รอปิดก่อนแล้วค่อยถาม
function waitForDialog() {
  const dialog = document.querySelector('dialog[open]');
  dialog?.addEventListener('close', refreshSoon, { once: true });
  return Boolean(dialog);
}

// ถามข้อมูลใหม่เงียบ ๆ ถ้าถามไม่ได้ให้หน้าเดิมอยู่ต่อ
async function refresh() {
  if (asking || document.hidden || !account || waitForDialog()) return;
  if (!signedIn()) { keepFocus(signedOut); return; }
  const shown = account;
  const { status, data } = await ask();
  // ระหว่างรอมีการแก้หรือลบในหน้านี้ คำตอบอาจเก่ากว่า
  if (account !== shown) { refreshSoon(); return; }
  if (waitForDialog()) return;
  if (status === 401) keepFocus(signedOut);
  else if (status === 200 && data && JSON.stringify(data) !== JSON.stringify(shown)) {
    account = data;
    keepFocus(draw);
  }
}

// สลับแท็บรัว ๆ รวมเป็นคำขอเดียว
function refreshSoon() {
  clearTimeout(timer);
  timer = setTimeout(refresh, Math.max(0, askedAt + GAP - performance.now()));
}

function checkDay() {
  if (!account || !today || document.querySelector('dialog[open]')) return;
  if (keyOf(thought()) !== today.key) keepFocus(() => today.box.replaceWith(drawToday()));
}

function wake() {
  if (document.hidden || !account) return;
  checkDay();
  if (signedIn()) refreshSoon(); else refresh();
}

document.addEventListener('visibilitychange', wake);
window.addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  if (account) wake(); else load();
});
watchDay(checkDay);
load();
