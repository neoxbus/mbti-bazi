// ปุ่ม "เก็บดวงนี้ไว้" และกล่องที่ใช้ทั้งตอนเก็บและตอนแก้ไข
import { call, signedIn, visible } from './api.js';
import { NICK_MAX, RELATIONS, toSaved } from './birth.js';
import { keepSave, markRefill, takeSave } from './handoff.js';
import { LOGIN_FAILED, drawAccount, loginFailed, noDialog, notice, openDialog, signIn } from './member.js';

const MBTI = ['INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP', 'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP'];
const DOWN = 'ตอนนี้ยังเก็บไม่ได้ ลองใหม่อีกครั้งนะ';
const FIELD_ERROR = {
  nickname: `ชื่อเล่นนี้ใช้ไม่ได้ ลองพิมพ์ใหม่ ไม่เกิน ${NICK_MAX} ตัวอักษร`,
  birth: 'วันเกิดนี้ยังเก็บไม่ได้ ลองกรอกวันเกิดใหม่',
};

/* ---------- กล่อง ---------- */

const options = (list) => list.map(([value, text]) => `<option value="${value}">${text}</option>`).join('');
const FORM = `<form novalidate>
  <h2 id="dcTitle"></h2>
  <p data-wait role="status">กำลังเปิด…</p>
  <p data-known>ดวงนี้เก็บไว้แล้วในชื่อ <b></b> <a href="/me/">ดูที่ดวงของฉัน</a></p>
  <div data-body>
    <fieldset data-owner><legend>ดวงนี้เป็นของ</legend><div class="bz-seg">
      <label><input type="radio" name="owner" value="self"><span>ฉัน</span></label>
      <label><input type="radio" name="owner" value="other"><span>คนอื่น</span></label></div></fieldset>
    <p data-full><span></span> <a href="/me/">ไปลบคนเดิมที่ดวงของฉัน</a></p>
    <div data-fields>
      <label class="birth-field"><span>ชื่อเล่น</span><input type="text" name="nickname" maxlength="200" autocomplete="off"></label>
      <label class="birth-field" data-relation><span>ความสัมพันธ์</span><select name="relation">${options(RELATIONS)}</select></label>
      <label class="birth-field"><span>MBTI (ไม่บังคับ)</span><select name="mbti"><option value="">ไม่ระบุ</option>${options(MBTI.map((m) => [m, m]))}</select></label>
      <p data-tell>เก็บวันเกิดของคนอื่น ควรบอกเจ้าตัวก่อนนะ</p>
      <p data-consent>เราเก็บชื่อเล่น ความสัมพันธ์ MBTI (ถ้าใส่) วันเวลาเกิด เพศกำเนิด และที่เกิด เพื่อให้คุณกลับมาดูดวงได้ ลบได้ทุกเมื่อ <a href="/privacy/" target="_blank" rel="noopener">อ่านเรื่องความเป็นส่วนตัว<span class="visually-hidden"> (เปิดในแท็บใหม่)</span></a></p>
    </div>
  </div>
  <p data-ask>คุณเก็บดวงของตัวเองไว้แล้ว ถ้าแทนที่ ดวงเดิมจะหายไป</p>
  <p class="dc-error" role="alert"></p>
  <div class="dc-actions"><button type="submit" class="btn btn-primary"></button><button type="button" class="btn" data-cancel></button></div>
</form>`;

const edit = (id, { nickname, relation, mbti }) => call('PATCH', '/api/people/', { id, nickname, relation, mbti });

const sameBirth = (a, b) => Object.keys(a).every((k) => a[k] === b[k]);

// เก็บดวงใหม่โดยไม่ให้ซ้ำเมื่อคำตอบหาย: เซิร์ฟเวอร์อาจเก็บไปแล้วทั้งที่เราไม่รู้
// ก่อนส่งซ้ำจึงถามบัญชีว่ามีดวงที่เพิ่งส่งไปโผล่ขึ้นมาไหม · account: บัญชีก่อนส่งครั้งแรก
function createSaver(birth, account) {
  let known = account;
  const lost = []; // ค่าที่ส่งไปแล้วไม่รู้ผล
  const wasSent = (p) => lost.some((v) => v.self === p.self && v.nickname === p.nickname)
    && sameBirth(birth, p.birth);

  const send = async (values, request) => {
    const answer = await request;
    if (answer.status === 0 || answer.status >= 500) lost.push(values);
    return answer;
  };

  return async (values) => {
    if (lost.length) {
      const now = await call('GET', '/api/me/');
      if (now.status !== 200 || !now.data) return now;
      // ดวงตัวเองมีได้ดวงเดียวและแทนที่แล้วรหัสเดิม จึงดูแค่ว่าตรงกับที่ส่ง ส่วนคนอื่นต้องเป็นคนที่ยังไม่มีก่อนส่ง
      const before = new Set(known.others.map((p) => p.id));
      const fresh = values.self ? [now.data.self].filter(Boolean) : now.data.others.filter((p) => !before.has(p.id));
      const found = fresh.find(wasSent);
      if (found) return send(values, edit(found.id, values)); // อาจแก้ชื่อเล่นหรือ MBTI ก่อนกดอีกครั้ง
      known = now.data;
    }
    return send(values, call('POST', '/api/people/', { ...values, birth }));
  };
}

// person: คนที่กำลังแก้ ถ้าไม่มีคือเก็บ birth เป็นคนใหม่ · draft: ค่าที่พิมพ์ค้างไว้ก่อนไปเข้าสู่ระบบ
// relogin(atOpen, draft): เมื่อ session หมด atOpen = รู้ตั้งแต่เปิดกล่อง
// คืนคนที่เก็บหรือแก้แล้ว หรือ null ถ้ายกเลิก · คนที่กำลังแก้ถูกลบไปแล้วจะมี gone: true
function personDialog({ title, action, person = null, birth, draft, relogin }) {
  if (noDialog()) return Promise.resolve(null);
  return new Promise((resolve) => {
    const dialog = openDialog(FORM);
    const part = (selector) => dialog.querySelector(selector);
    const form = part('form');
    const { owner, nickname, relation, mbti } = form.elements;
    const submit = part('[type="submit"]');
    const cancel = part('[data-cancel]');
    let step = 'form'; // wait = กำลังถามบัญชี · known = เก็บดวงนี้ไว้แล้ว · form · ask = ถามก่อนแทนที่ · down = ถามบัญชีไม่ได้
    let account = { self: null, others: [], limit: Infinity, consented: true };
    let send = (values) => edit(person.id, values);
    let unsure = false; // เคยส่งไปแล้วไม่รู้ผล
    let busy = false;
    let saved = null;

    const isSelf = () => (person ? person.self : owner.value === 'self');
    const isFull = () => !person && !isSelf() && account.others.length >= account.limit;

    function draw(error = '') {
      const show = (selector, on) => { part(selector).hidden = !on; };
      show('[data-wait]', step === 'wait');
      show('[data-known]', step === 'known');
      show('[data-body]', step === 'form');
      show('[data-ask]', step === 'ask');
      show('[data-owner]', !person);
      show('[data-full]', isFull());
      show('[data-fields]', !isFull());
      show('[data-relation]', !isSelf());
      show('[data-tell]', !person && !isSelf());
      show('[data-consent]', !account.consented);
      part('[data-full] span').textContent = `เก็บดวงคนอื่นครบ ${account.limit} คนแล้ว`;
      part('[role="alert"]').textContent = error;
      submit.hidden = step === 'wait' || (step === 'form' && isFull());
      submit.textContent = busy ? 'กำลังเก็บ…' : { ask: 'แทนที่ดวงเดิม', down: 'ลองใหม่', known: 'เก็บอีกชุด' }[step] ?? action;
      cancel.textContent = step === 'ask' ? 'ย้อนกลับ' : 'ยกเลิก';
      // ไม่ใช้ disabled เพราะโฟกัสจะหลุดจากปุ่ม
      for (const button of [submit, cancel]) button.setAttribute('aria-disabled', String(busy));
    }

    const applyDraft = () => { for (const [name, value] of Object.entries(draft ?? {})) form.elements[name].value = value; };

    function signInAgain(atOpen) {
      const typed = atOpen ? draft : { owner: owner.value, nickname: nickname.value, relation: relation.value, mbti: mbti.value };
      dialog.close();
      drawAccount();
      relogin(atOpen, typed);
    }

    async function load() {
      step = 'wait';
      draw();
      cancel.focus();
      const { status, data } = await call('GET', '/api/me/');
      if (!dialog.open) return;
      if (status === 401) { signInAgain(true); return; }
      if (status !== 200 || !data) {
        step = 'down';
        draw(DOWN);
        return;
      }
      account = data;
      send = createSaver(birth, data);
      owner.value = account.self ? 'other' : 'self';
      applyDraft();
      // ฝาแฝดหรือคนที่เกิดพร้อมกันมีจริง จึงบอกก่อนแล้วให้เลือกเอง
      const same = [data.self, ...data.others].filter((p) => p && sameBirth(birth, p.birth));
      if (!same.length) { openForm(); return; }
      part('[data-known] b').textContent = same.map((p) => p.nickname).join(', ');
      step = 'known';
      draw();
      cancel.focus();
    }

    function openForm() {
      step = 'form';
      draw();
      part('[name="owner"]:checked').focus();
    }

    function ask() {
      step = 'ask';
      draw();
      cancel.focus();
    }

    async function save() {
      const name = nickname.value.trim();
      if (!name) {
        draw('ใส่ชื่อเล่นก่อนนะ');
        nickname.focus();
        return;
      }
      // ไม่รู้ผลครั้งก่อน: ดวงตัวเองที่มีอยู่อาจเป็นดวงที่เพิ่งส่ง ให้ send ตรวจก่อน ถ้าไม่ใช่เซิร์ฟเวอร์จะตอบ has_self
      if (!person && isSelf() && account.self && step !== 'ask' && !unsure) { ask(); return; }
      busy = true;
      draw();
      const { status, data } = await send({
        self: isSelf(), nickname: name, relation: isSelf() ? null : relation.value, mbti: mbti.value || null,
        ...(step === 'ask' && { replace: true }),
      });
      busy = false;
      unsure = unsure || status === 0 || status >= 500;
      if (data?.person) {
        saved = data.person;
        if (dialog.open) dialog.close(); else resolve(saved);
      } else if (!dialog.open) resolve(null);
      else if (status === 401) signInAgain(false);
      else if (data?.error === 'has_self') ask();
      else if (data?.error === 'full') {
        // อีกแท็บเก็บจนเต็มไปก่อน
        account = { ...account, others: Array(account.limit) };
        draw();
        cancel.focus();
      } else if (status === 400) {
        step = 'form';
        draw(FIELD_ERROR[data?.field] ?? DOWN);
        if (data?.field === 'nickname') nickname.focus();
      } else {
        if (person && status === 404) saved = { ...person, gone: true };
        draw(status === 404 ? 'ไม่พบดวงนี้แล้ว อาจถูกลบไปจากอีกแท็บ' : DOWN);
      }
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (busy || submit.hidden) return;
      if (step === 'down') load(); else if (step === 'known') openForm(); else save();
    });
    form.addEventListener('change', (e) => { if (e.target.name === 'owner') draw(); });
    cancel.addEventListener('click', () => {
      if (busy) return;
      if (step !== 'ask') { dialog.close(); return; }
      step = 'form';
      draw();
      nickname.focus();
    });
    dialog.addEventListener('cancel', (e) => { if (busy) e.preventDefault(); });
    // บางเบราว์เซอร์ยอมให้ Esc ปิดกล่องระหว่างรอ กรณีนั้น save() เป็นคนคืนผล
    dialog.addEventListener('close', () => { if (!busy) resolve(saved); });

    part('h2').textContent = title;
    if (!person) { load(); return; }
    nickname.value = person.nickname;
    if (person.relation) relation.value = person.relation;
    mbti.value = person.mbti ?? '';
    applyDraft();
    draw();
    nickname.focus();
  });
}

// typed: ค่าที่พิมพ์ค้างไว้ก่อนไปเข้าสู่ระบบใหม่ ฝากไว้เป็น draft { id, typed } ให้หน้าที่เปิดกล่องรับด้วย takeSave()
export const editDialog = (person, typed) => personDialog({
  title: 'แก้ไข', action: 'บันทึก', person, draft: typed,
  relogin: (atOpen, now) => signIn(() => {
    try { keepSave({ id: person.id, typed: now }); } catch { /* ที่เก็บถูกปิด: ต้องพิมพ์ใหม่ */ }
  }),
});

/* ---------- ปุ่มในผลดวง ---------- */

export const saveButton = () => (visible()
  ? '<button type="button" class="btn" data-save>เก็บดวงนี้ไว้</button><p class="dc-saved" data-saved role="status"></p>' : '');

// root: กล่องผลดวง · current, carry: จาก initBirthForm · เรียกหลัง receive() เพื่อให้ผลดวงขึ้นก่อน
export function initSave({ root, current, carry }) {
  const login = (draft) => signIn(() => {
    try {
      if (!carry()) throw new Error('carry');
      keepSave(draft);
    } catch { markRefill(); }
  });

  // returned: เพิ่งกลับจาก Google ถ้ายังไม่มี session อีก ห้ามพาไปซ้ำ จะวนไม่รู้จบ
  async function open(returned, draft) {
    const button = root.querySelector('[data-save]');
    const said = root.querySelector('[data-saved]');
    said.textContent = '';
    let birth;
    try { birth = toSaved(current()); } catch {
      said.textContent = 'ดวงนี้ยังเก็บไม่ได้ ลองกรอกวันเกิดใหม่อีกครั้ง';
      return;
    }
    // กล่องเปิดไม่ได้ก็อย่าเพิ่งพาไปเข้าสู่ระบบ
    if (noDialog()) return;
    if (!signedIn()) { login(); return; }
    const person = await personDialog({
      title: 'เก็บดวงนี้ไว้', action: 'เก็บไว้', birth, draft,
      relogin: (atOpen, typed) => { if (returned && atOpen) notice(LOGIN_FAILED); else login(typed); },
    });
    button.focus();
    if (!person) return;
    const link = document.createElement('a');
    link.href = '/me/';
    link.textContent = 'ดูที่ดวงของฉัน';
    said.append(`เก็บดวงของ ${person.nickname} ไว้แล้ว `, link);
  }

  root.addEventListener('click', (e) => { if (e.target.closest('[data-save]')) open(false); });

  const back = takeSave();
  if (!visible() || loginFailed) return;
  const shown = root.querySelector('[data-save]');
  if (back.refill || (back.save && !shown)) notice('เบราว์เซอร์นี้ฝากวันเกิดไว้ระหว่างเข้าสู่ระบบไม่ได้ กรอกวันเกิดใหม่อีกครั้งนะ');
  else if (back.save && signedIn()) open(true, back.draft);
}
