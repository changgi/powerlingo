// tests/middleware.test.mjs — 사이트 잠금(비밀번호 문) 회귀 시험 (node --test)
import test from "node:test";
import assert from "node:assert/strict";

// 모듈은 import 시점에 env·캐시를 읽는다 — 아래 환경을 먼저 세팅한 뒤 동적 import
process.env.GATE_CACHE_MS = "0";
process.env.SUPABASE_URL = "https://example.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
process.env.APP_PASSWORD = "correct-horse-battery";

const realFetch = globalThis.fetch;
globalThis.fetch = async () =>
  new Response(JSON.stringify([{ value: { mode: "env" } }]), {
    status: 200,
    headers: { "content-type": "application/json" },
  });

const mod = await import("../middleware.js");
const middleware = mod.default;
const { loginBlockMs, noteLoginFail, clearLoginFails } = mod;

function loginReq(password, ip = "203.0.113.9") {
  return new Request("https://mylingo.example/login", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "x-forwarded-for": ip, accept: "application/json" },
    body: new URLSearchParams({ password }).toString(),
  });
}

test("잠금이 켜져 있으면 비밀번호 없이는 페이지·API 모두 막힌다", async () => {
  const page = await middleware(new Request("https://mylingo.example/", { headers: { "x-forwarded-for": "198.51.100.1" } }));
  assert.ok(page, "로그인 화면 응답이어야 한다");
  assert.equal(page.status, 200);
  assert.match(await page.text(), /비밀번호/);

  const api = await middleware(new Request("https://mylingo.example/api/db?t=entries", { headers: { "x-forwarded-for": "198.51.100.1" } }));
  assert.equal(api.status, 401);
});

test("맞는 비밀번호는 쿠키를 주고, 그 쿠키로 통과한다", async () => {
  const res = await middleware(loginReq("correct-horse-battery", "198.51.100.2"));
  assert.equal(res.status, 200);
  const setCookie = res.headers.get("set-cookie") || "";
  assert.match(setCookie, /mylingo_auth=/);
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /Secure/);
  const cookie = setCookie.split(";")[0];
  const pass = await middleware(new Request("https://mylingo.example/", { headers: { cookie, "x-forwarded-for": "198.51.100.2" } }));
  assert.equal(pass, undefined, "인증된 요청은 그대로 통과");
});

test("비밀번호를 10번 틀리면 같은 IP 는 429 로 막히고, 성공하면 풀린다", async () => {
  const ip = "198.51.100.3";
  clearLoginFails(ip);
  for (let i = 0; i < 10; i++) {
    const r = await middleware(loginReq("wrong", ip));
    assert.equal(r.status, 401, `${i + 1}번째 실패는 401`);
  }
  const blocked = await middleware(loginReq("wrong", ip));
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get("retry-after")) > 0);
  // 다른 IP 는 영향 없다
  const other = await middleware(loginReq("wrong", "198.51.100.4"));
  assert.equal(other.status, 401);
  clearLoginFails(ip);
  const ok = await middleware(loginReq("correct-horse-battery", ip));
  assert.equal(ok.status, 200);
});

test("loginBlockMs — 창(5분)이 지나면 저절로 풀린다", () => {
  const ip = "198.51.100.5";
  clearLoginFails(ip);
  const t0 = 1_000_000;
  for (let i = 0; i < 10; i++) noteLoginFail(ip, t0 + i);
  assert.equal(loginBlockMs(ip, t0 + 100), 5 * 60 * 1000 - 100);
  assert.equal(loginBlockMs(ip, t0 + 5 * 60 * 1000 + 1), 0);
  clearLoginFails(ip);
});

test.after(() => { globalThis.fetch = realFetch; });
