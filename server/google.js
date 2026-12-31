// คุยกับ Google: ลิงก์ขอเข้าสู่ระบบ แลก code และตรวจ ID token
import { createRemoteJWKSet, customFetch, jwtVerify } from 'jose';

export const GOOGLE = {
  issuer: ['https://accounts.google.com', 'accounts.google.com'],
  authorize: 'https://accounts.google.com/o/oauth2/v2/auth',
  token: 'https://oauth2.googleapis.com/token',
  jwks: 'https://www.googleapis.com/oauth2/v3/certs',
};
const TIMEOUT = 8000;

// error ของเรามีแค่ code ไม่มีเนื้อหาจาก Google
export const googleError = (code) => Object.assign(new Error(code), { code });

// fetch เปลี่ยนได้เพื่อให้ตัวจำลองใน scripts/ ทำงานโดยไม่ต้องเปิดเซิร์ฟเวอร์
export function createGoogle({ clientId, clientSecret, redirectUri, endpoints = GOOGLE, fetch = globalThis.fetch }) {
  const keys = createRemoteJWKSet(new URL(endpoints.jwks), { timeoutDuration: TIMEOUT, [customFetch]: fetch });

  return {
    authUrl({ state, nonce, challenge }) {
      return `${endpoints.authorize}?${new URLSearchParams({
        client_id: clientId, redirect_uri: redirectUri, response_type: 'code', scope: 'openid email',
        state, nonce, code_challenge: challenge, code_challenge_method: 'S256',
        prompt: 'select_account', // เครื่องที่ใช้ร่วมกันต้องเลือกบัญชีได้
      })}`;
    },

    async exchange({ code, verifier, nonce }) {
      const res = await fetch(endpoints.token, {
        method: 'POST',
        body: new URLSearchParams({
          grant_type: 'authorization_code', code, code_verifier: verifier,
          client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri,
        }),
        redirect: 'error', // ไม่พา client secret ไปที่อื่น
        signal: AbortSignal.timeout(TIMEOUT),
      });
      if (!res.ok) throw googleError(`google_token_${res.status}`);
      const { id_token: token } = await res.json();
      if (!token) throw googleError('google_no_token');
      // jose ตรวจ exp เฉพาะเมื่อมี จึงต้องบังคับให้มี
      const { payload } = await jwtVerify(token, keys, {
        algorithms: ['RS256'], issuer: endpoints.issuer, audience: clientId, requiredClaims: ['exp', 'sub'],
      });
      if (payload.nonce !== nonce) throw googleError('google_nonce');
      // jose ตรวจแค่ว่ามี sub ไม่ตรวจชนิด
      if (typeof payload.sub !== 'string' || !payload.sub) throw googleError('google_sub');
      return { subject: payload.sub, email: typeof payload.email === 'string' ? payload.email : null };
    },
  };
}
