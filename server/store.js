// คำสั่ง SQL ทั้งหมดของระบบสมาชิก
// Neon แบบ HTTP ไม่มี transaction ต่อเนื่อง การแก้ไขแต่ละครั้งจึงต้องเป็นคำสั่งเดียว

export const MAX_OTHERS = 5;

const BIRTH = ['day', 'month', 'year', 'hour', 'minute', 'gender', 'country', 'city', 'longitude', 'zone', 'solar', 'lateZi'];
const COLUMNS = BIRTH.map((k) => (k === 'lateZi' ? 'late_zi' : k));
const values = (birth) => BIRTH.map((k) => birth[k]);
const marks = (from) => COLUMNS.map((_, i) => `$${from + i}`).join(', ');

const toPerson = (row, mbti = row.mbti) => ({
  id: row.id,
  self: row.slot === 0,
  nickname: row.nickname,
  relation: row.relation,
  mbti: mbti ?? null,
  birth: Object.fromEntries(BIRTH.map((k, i) => [k, row[COLUMNS[i]]])),
});

// 23505 = ชน unique เพราะมีคำขออื่นแทรกก่อน ลองใหม่ได้
async function retry(times, run) {
  for (let i = 1; ; i++) {
    try { return await run(); } catch (e) { if (e.code !== '23505' || i >= times) throw e; }
  }
}

// ทุกการเก็บดวงนับเป็นการยินยอมครั้งแรก อ้าง saved เพื่อให้แทรกคนก่อนแล้วค่อยล็อกแถวผู้ใช้
const CONSENT = 'consent as (update users set consented_at = now() where id = (select user_id from saved) and consented_at is null)';
// ตั้งหรือลบ MBTI ของคนใน saved
const mbtiSteps = (p) => `
  cleared as (delete from person_tests where kind = 'mbti' and person_id in (select id from saved) and ${p}::text is null),
  typed as (insert into person_tests (person_id, kind, result) select id, 'mbti', ${p}::text from saved where ${p}::text is not null
    on conflict (person_id, kind) do update set result = excluded.result)`;

export function createStore(query) {
  return {
    loginUser({ provider, subject, email }) {
      return retry(2, async () => {
        const [row] = await query(`
          with expired as (delete from sessions where expires_at <= now()),
          old as (update identities set email = $3 where provider = $1 and subject = $2 returning user_id),
          seen as (update users set last_seen_at = now() where id in (select user_id from old)),
          fresh as (insert into users (id) select gen_random_uuid() where not exists (select 1 from old) returning id),
          linked as (insert into identities (user_id, provider, subject, email) select id, $1, $2, $3 from fresh returning user_id)
          select user_id from old union all select user_id from linked`, [provider, subject, email]);
        return row.user_id;
      });
    },

    async addSession({ hash, userId, expires }) {
      await query('insert into sessions (hash, user_id, expires_at) values ($1, $2, to_timestamp($3::float8 / 1000))', [hash, userId, expires]);
    },
    async getSession(hash, now) {
      const [row] = await query(`
        select user_id, round(extract(epoch from expires_at) * 1000)::float8 as expires
        from sessions where hash = $1 and expires_at > to_timestamp($2::float8 / 1000)`, [hash, now]);
      return row ? { userId: row.user_id, expires: row.expires } : null;
    },
    async extendSession(hash, expires) {
      await query('update sessions set expires_at = to_timestamp($2::float8 / 1000) where hash = $1', [hash, expires]);
    },
    async dropSession(hash) {
      await query('delete from sessions where hash = $1', [hash]);
    },

    async getMe(userId) {
      const rows = await query(`
        select u.consented_at is not null as consented,
          (select email from identities where user_id = u.id order by provider limit 1) as email,
          p.*, t.result as mbti
        from users u
        left join people p on p.user_id = u.id
        left join person_tests t on t.person_id = p.id and t.kind = 'mbti'
        where u.id = $1 order by p.slot`, [userId]);
      if (!rows.length) return null;
      const { email, consented } = rows[0];
      return { email, consented, people: rows.filter((r) => r.id).map((r) => toPerson(r)) };
    },

    // ตัวเองลง slot 0 คนอื่นลงช่องว่างเลขน้อยสุด ไม่ได้แถวคืนแปลว่าไม่มีช่อง
    addPerson(userId, { self, nickname, relation, mbti, birth }) {
      return retry(MAX_OTHERS + 1, async () => {
        const [row] = await query(`
          with free as (
            select n from generate_series($4::int, $5::int) as n
            where not exists (select 1 from people where user_id = $1 and slot = n)
            order by n limit 1),
          saved as (
            insert into people (user_id, slot, nickname, relation, ${COLUMNS.join(', ')})
            select $1, n, $2, $3, ${marks(7)} from free returning *),
          typed as (insert into person_tests (person_id, kind, result) select id, 'mbti', $6::text from saved where $6::text is not null),
          ${CONSENT}
          select * from saved`,
        [userId, nickname, relation, self ? 0 : 1, self ? 0 : MAX_OTHERS, mbti, ...values(birth)]);
        return row ? { person: toPerson(row, mbti) } : { error: self ? 'has_self' : 'full' };
      });
    },

    async replaceSelf(userId, { nickname, mbti, birth }) {
      const [row] = await query(`
        with saved as (
          insert into people (user_id, slot, nickname, ${COLUMNS.join(', ')})
          values ($1, 0, $2, ${marks(4)})
          on conflict (user_id, slot) do update set ${['nickname', ...COLUMNS].map((c) => `${c} = excluded.${c}`).join(', ')}
          returning *),
        ${mbtiSteps('$3')},
        ${CONSENT}
        select * from saved`, [userId, nickname, mbti, ...values(birth)]);
      return { person: toPerson(row, mbti) };
    },

    async editPerson(userId, id, { nickname, relation, mbti }) {
      const [row] = await query(`
        with saved as (
          update people set nickname = $3, relation = case when slot = 0 then null else coalesce($4, relation) end
          where user_id = $1 and id = $2 returning *),
        ${mbtiSteps('$5')}
        select * from saved`, [userId, id, nickname, relation, mbti]);
      return row ? toPerson(row, mbti) : null;
    },

    async dropPerson(userId, id) {
      await query('delete from people where user_id = $1 and id = $2', [userId, id]);
    },
    async dropUser(userId) {
      await query('delete from users where id = $1', [userId]);
    },
  };
}
