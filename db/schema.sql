-- ตารางสมาชิก รันซ้ำได้ (npm run db:apply)
-- การรันซ้ำไม่แก้ตารางที่มีอยู่แล้ว เช่น ถ้าเพิ่มจำนวนคนเกิน 5 ต้องแก้ constraint ของ people.slot ในฐานข้อมูลเอง
-- หนึ่งคำสั่งจบด้วย ; และห้ามมี ; ในข้อความ เพราะ db-apply.mjs ตัดทีละคำสั่ง

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  consented_at timestamptz,
  last_seen_at timestamptz not null default now()
);

create table if not exists identities (
  user_id uuid not null references users on delete cascade,
  provider text not null,
  subject text not null,
  email text,
  primary key (provider, subject)
);
create index if not exists identities_user_id_idx on identities (user_id);

create table if not exists sessions (
  hash text primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null
);
create index if not exists sessions_user_id_idx on sessions (user_id);

-- slot 0 คือตัวเอง 1-5 คือคนอื่น ฐานข้อมูลจึงบังคับจำนวนได้เอง (ตรงกับ MAX_OTHERS ใน server/store.js)
create table if not exists people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  slot smallint not null check (slot between 0 and 5),
  nickname text not null,
  relation text,
  day smallint not null,
  month smallint not null,
  year smallint not null,
  hour smallint,
  minute smallint,
  gender text not null,
  country text not null,
  city text,
  longitude double precision,
  zone double precision,
  solar boolean not null,
  late_zi text not null,
  created_at timestamptz not null default now(),
  unique (user_id, slot)
);

create table if not exists person_tests (
  person_id uuid not null references people on delete cascade,
  kind text not null,
  result text not null,
  primary key (person_id, kind)
);
