// ระบบสมาชิกสำหรับเครื่องนักพัฒนาและชุดทดสอบ: Postgres ในหน่วยความจำ และ Google จำลองที่ /fake-google/
// ทุกอย่างอยู่ในโปรเซสเดียว ไม่ออกเน็ต ห้าม import จาก api/ หรือ server/
import { createHash, randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import { createApp } from '../server/app.js';
import { GOOGLE, createGoogle } from '../server/google.js';
import { createStore } from '../server/store.js';
import { applySchema } from './db-apply.mjs';

const CLIENT = { clientId: 'fake-client', clientSecret: 'fake-secret' };

// ชุดทดสอบแก้ identity ได้ตรง ๆ: subject, email คือบัญชีที่จะเข้า ส่วน claims, key, alg ใช้ทำ token เสีย
async function fakeGoogle(redirectUri) {
  const { privateKey, publicKey } = await generateKeyPair('RS256');
  const jwks = { keys: [{ ...await exportJWK(publicKey), kid: 'fake', use: 'sig' }] };
  const normal = () => ({ subject: 'fake-user', email: 'fake@example.test', claims: {}, key: privateKey, alg: 'RS256' });
  const identity = normal();
  const codes = new Map(); // code ใช้ได้ครั้งเดียว

  function authorize(query) {
    if (query.get('client_id') !== CLIENT.clientId || query.get('redirect_uri') !== redirectUri) return new Response('bad client', { status: 400 });
    const code = randomUUID();
    codes.set(code, { nonce: query.get('nonce'), challenge: query.get('code_challenge') });
    return new Response(null, { status: 302, headers: { Location: `${redirectUri}?${new URLSearchParams({ code, state: query.get('state') })}` } });
  }

  async function token(request) {
    const form = new URLSearchParams(await request.text());
    const saved = codes.get(form.get('code'));
    codes.delete(form.get('code'));
    const challenge = createHash('sha256').update(form.get('code_verifier') ?? '').digest('base64url');
    const ok = saved?.challenge === challenge && form.get('grant_type') === 'authorization_code' && form.get('redirect_uri') === redirectUri
      && form.get('client_id') === CLIENT.clientId && form.get('client_secret') === CLIENT.clientSecret;
    if (!ok) return Response.json({ error: 'invalid_grant' }, { status: 400 });
    const now = Math.floor(Date.now() / 1000);
    const claims = {
      iss: GOOGLE.issuer[0], aud: CLIENT.clientId, sub: identity.subject, email: identity.email,
      nonce: saved.nonce, iat: now, exp: now + 3600, ...identity.claims,
    };
    return Response.json({ id_token: await new SignJWT(claims).setProtectedHeader({ alg: identity.alg, kid: 'fake' }).sign(identity.key) });
  }

  return {
    identity,
    reset() { Object.assign(identity, normal()); codes.clear(); },
    async handle(request) {
      const url = new URL(request.url);
      const path = url.pathname.replace(/\/$/, '');
      if (path === '/fake-google/authorize') return authorize(url.searchParams);
      if (path === '/fake-google/token' && request.method === 'POST') return token(request);
      if (path === '/fake-google/certs') return Response.json(jwks);
      return new Response('not found', { status: 404 });
    },
  };
}

export async function startDev({ origin }) {
  const db = new PGlite();
  const query = async (text, params) => (await db.query(text, params)).rows;
  await applySchema(query);
  const store = createStore(query);

  const redirectUri = `${origin}/api/auth/callback/`;
  const fake = await fakeGoogle(redirectUri);
  const googleClient = createGoogle({
    ...CLIENT, redirectUri,
    endpoints: { issuer: GOOGLE.issuer, authorize: `${origin}/fake-google/authorize`, token: `${origin}/fake-google/token`, jwks: `${origin}/fake-google/certs` },
    fetch: (url, init) => fake.handle(new Request(url, init)),
  });
  const app = createApp({ store, google: googleClient, origin, mode: 'on' });

  return {
    handle: async (request) => (new URL(request.url).pathname.startsWith('/fake-google/') ? fake.handle(request) : app(request)),
    async reset() {
      fake.reset();
      await query('truncate users cascade', []);
    },
    // สำหรับชุดทดสอบ
    google: fake.identity, googleClient, store, query,
  };
}
