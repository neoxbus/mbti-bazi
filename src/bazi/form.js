// ฟอร์มวันเกิด ใช้ร่วมกันระหว่างหน้าถอดรหัสปาจื้อและหน้าผังฉบับเต็ม
import { chartOf, BRANCHES } from './engine.js';
import { PLACES, OTHER } from './places.js';
import { BRANCH_TH } from './text.js';
import { LOGIN } from '../member/api.js';
import { CARRY, markRefill } from '../member/handoff.js';

const $ = (id) => document.getElementById(id);
const icon = window.uaIcon || (() => '');
const pad = (n) => String(n).padStart(2, '0');
const HOUR = 3600000;
const zh = (t) => `<span class="bz-zh" lang="zh">${t}</span>`;
const be = (y) => y + 543;
export const hm = (ms) => { const d = new Date(ms); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
export const signed = (n) => `${n < 0 ? '−' : '+'}${Math.abs(n).toFixed(1)} นาที`;

// ค่าจากฟอร์มในรูปที่ตัวคำนวณใช้
export const toBirth = (f) => ({ ...f, zone: f.place.zone, longitude: f.place.longitude });

function place() {
  if ($('bzCountry').value === OTHER) {
    if ($('bzLon').value === '' || $('bzZone').value === '') return null;
    const lon = Number($('bzLon').value);
    const zone = Number($('bzZone').value);
    if (!(Math.abs(lon) <= 180) || !(zone >= -12 && zone <= 14)) return null;
    return { name: 'ที่เกิดที่ระบุเอง', longitude: lon, zone: zone * 60 };
  }
  return PLACES[$('bzCountry').value][Number($('bzCity').value)] || null;
}

function readForm() {
  const num = (id) => ($(id).value === '' ? null : Number($(id).value));
  const knowTime = !$('bzNoTime').checked;
  const gender = document.querySelector('input[name="bzGender"]:checked');
  return {
    day: num('bzDay'), month: num('bzMonth'), year: num('bzYear'),
    hour: knowTime ? num('bzHour') : 12, minute: knowTime ? num('bzMinute') : 0,
    knowTime, gender: gender && gender.value, place: place(),
    solar: $('bzSolar').checked, lateZi: $('bzLate').checked ? 'next' : 'same',
  };
}

// คืน [ข้อความ, id ของช่องที่ต้องแก้] หรือ null ถ้าครบ
function problem(f, months) {
  if (!f.day || !f.month || !f.year) return ['เลือกวัน เดือน และปีเกิดให้ครบก่อนนะ', !f.day ? 'bzDay' : !f.month ? 'bzMonth' : 'bzYear'];
  const d = new Date(Date.UTC(f.year, f.month - 1, f.day));
  if (d.getUTCMonth() !== f.month - 1) return [`เดือน${months[f.month - 1]} พ.ศ. ${be(f.year)} ไม่มีวันที่ ${f.day} ลองเลือกวันใหม่`, 'bzDay'];
  if (f.hour === null || f.minute === null) return ['เลือกเวลาเกิด หรือติ๊ก "ไม่รู้เวลาเกิด"', f.hour === null ? 'bzHour' : 'bzMinute'];
  if (!f.gender) return ['เลือกเพศกำเนิด เพื่อนับทิศทางของวัยจร', null];
  if (!f.place) return ['ใส่ลองจิจูดและเขตเวลาของที่เกิดให้ครบ', 'bzLon'];
  if (d.getTime() > Date.now() + 24 * HOUR) return ['วันที่นี้ยังมาไม่ถึง ลองตรวจปีเกิดอีกครั้ง', 'bzYear'];
  return null;
}

function previewSolar() {
  const f = readForm();
  const box = $('bzSolarBox');
  const ready = f.day && f.month && f.year && f.knowTime && f.hour !== null && f.minute !== null && f.place;
  let c = null;
  try { c = ready ? chartOf({ ...toBirth(f), gender: f.gender || 'male' }) : null; } catch (e) { c = null; }
  $('bzLateBox').hidden = !(c && c.late);
  box.hidden = !(c && f.solar);
  if (box.hidden) return;
  const t = c.time;
  const clock = Math.floor(((new Date(t.local).getUTCHours() + 1) % 24) / 2);
  const sun = c.pillars.hour.branch;
  const utc = Math.round((t.offset / 60) * 100) / 100;
  box.innerHTML = `<div class="bz-solar-main">${icon('clock')}<span>เวลานาฬิกา <b>${hm(t.local)}</b></span>${icon('arrowRight')}<span>เวลาสุริยะ <b>${hm(t.solar)}</b></span></div>
    <p>${f.place.name} ลองจิจูด ${Math.abs(f.place.longitude).toFixed(2)}° ${f.place.longitude < 0 ? 'ตะวันตก' : 'ตะวันออก'} · UTC${utc < 0 ? '−' : '+'}${Math.abs(utc)}</p>
    <p>ปรับตามที่ตั้ง ${signed(t.longitudeFix)} · ปรับตามวันของปี ${signed(t.eot)} · รวม <b>${signed(t.total)}</b></p>
    <p>ยาม${BRANCH_TH[sun][1]} ${zh(BRANCHES[sun])} ${BRANCH_TH[sun][3]}</p>
    ${clock !== sun ? `<p class="bz-shift">เปลี่ยนจากยาม${BRANCH_TH[clock][1]} เสาเวลาจึงต่างจากการดูตามนาฬิกา</p>` : ''}`;
}

function fillCities() {
  const country = $('bzCountry').value;
  const other = country === OTHER;
  $('bzCityBox').hidden = other;
  $('bzLonBox').hidden = !other;
  $('bzZoneBox').hidden = !other;
  if (!other) $('bzCity').innerHTML = PLACES[country].map((c, i) => `<option value="${i}">${c.name}</option>`).join('');
}

/* ---------- สลับระหว่างคำอ่านกับผังเต็มโดยไม่ต้องกรอกซ้ำ ---------- */

const VIEWS = [['/bazi-calculator/', 'คำอ่าน', 'อธิบายทีละเรื่อง'], ['/full-bazi-chart/', 'ผังเต็ม', 'ทุกเสาในหน้าเดียว']];
const FIELDS = ['bzCountry', 'bzCity', 'bzLon', 'bzZone', 'bzDay', 'bzMonth', 'bzYear', 'bzHour', 'bzMinute', 'bzNoTime', 'bzSolar', 'bzLate'];

// แถบสลับใต้ชื่อผลดวง here = ที่อยู่ของหน้านี้
export const viewSwitch = (here) => `<nav class="bz-switch" aria-label="วิธีดูดวงนี้">${VIEWS.map(([href, name, hint]) => {
  const text = `<b>${name}</b><small>${hint}</small>`;
  return href === here ? `<span aria-current="page">${text}</span>` : `<a href="${href}">${text}</a>`;
}).join('')}</nav>`;

function snapshot() {
  const values = Object.fromEntries(FIELDS.map((id) => [id, $(id).type === 'checkbox' ? $(id).checked : $(id).value]));
  return { ...values, gender: document.querySelector('input[name="bzGender"]:checked').value };
}

// วันเกิดเป็นข้อมูลส่วนตัว: ฝากไว้เฉพาะแท็บนี้ อ่านครั้งเดียวแล้วลบทันที ไม่ใส่ในลิงก์
function takeCarried() {
  try {
    const raw = sessionStorage.getItem(CARRY);
    sessionStorage.removeItem(CARRY);
    return JSON.parse(raw);
  } catch (e) { return null; }
}

const lockTime = () => { for (const id of ['bzHour', 'bzMinute']) $(id).disabled = $('bzNoTime').checked; };

export function initBirthForm({ months, onSubmit, onReset }) {
  const form = $('bzForm');
  let shown = null; // ค่าฟอร์มของดวงที่แสดงอยู่
  const views = VIEWS.map((v) => v[0]);
  const carry = () => {
    if (!shown) return false;
    try { sessionStorage.setItem(CARRY, JSON.stringify(shown)); return true; } catch (err) { return false; } // ที่เก็บถูกปิด: หน้าถัดไปได้ฟอร์มว่าง
  };
  document.addEventListener('click', (e) => {
    const href = e.target.closest('a[href]')?.getAttribute('href');
    // เปิดแท็บใหม่ไม่ได้รับข้อมูลที่ฝาก จึงไม่ฝาก
    if (!href || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    // เข้าสู่ระบบแล้วกลับมาหน้านี้ ผลดวงต้องยังอยู่
    if (href.startsWith(LOGIN)) { if (shown && !carry()) markRefill(); }
    else if (views.includes(href) && href !== window.location.pathname) carry();
  });
  form.addEventListener('change', (e) => {
    if (e.target.id === 'bzCountry') fillCities();
    lockTime();
    $('bzError').textContent = '';
    previewSolar();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = readForm();
    const bad = problem(f, months);
    if (bad) {
      $('bzError').textContent = bad[0];
      (bad[1] ? $(bad[1]) : document.querySelector('input[name="bzGender"]')).focus();
      return;
    }
    shown = snapshot();
    onSubmit(f);
  });
  return {
    current: () => shown,
    carry,
    // เบราว์เซอร์อาจจำค่าฟอร์มไว้ตอนโหลดซ้ำ ให้เริ่มใหม่เสมอเพราะวันเกิดเป็นข้อมูลส่วนตัว
    reset() {
      form.reset();
      fillCities();
      lockTime();
      previewSolar();
      shown = null;
      onReset();
    },
    // มาจากอีกหน้าพร้อมวันเกิด: เติมฟอร์มแล้วแสดงผลเลย
    receive() {
      const c = takeCarried();
      if (!c) return;
      for (const id of FIELDS) {
        if ($(id).type === 'checkbox') $(id).checked = Boolean(c[id]); else $(id).value = c[id];
        if (id === 'bzCountry') fillCities();
      }
      const gender = [...document.querySelectorAll('input[name="bzGender"]')].find((x) => x.value === c.gender);
      if (gender) gender.checked = true;
      lockTime();
      previewSolar();
      // เหมือนสลับแท็บ: ไปที่ผลทันที ไม่เลื่อนผ่านฟอร์มให้เห็น
      const root = document.documentElement;
      root.style.scrollBehavior = 'auto';
      form.requestSubmit();
      root.style.scrollBehavior = '';
    },
  };
}
