# powerlingo (창기창기의 마이링고) — 위협 모델 (SECURITY.md)

> 위험을 재는 기준. 기능을 더할 때 **신뢰 경계**를 먼저 본다. 상세 감사는 `agent-guardrail-gate` 스킬을 쓴다.
> 최종 갱신: 2026-12-25 · 근거: `api/*.js` · `middleware.js` · `mylingo_supabase.sql` · `.github/workflows/*.yml` · README 「4. 보안 메모」

## 자산 (Assets)

- **학습 데이터(Supabase)**: `entries`(표현 카드) · `context_sentences`(대화 문장) · `expansion_steps`(문장 늘리기 단계) ·
  `settings`(사이트 잠금 `appGate` — 모드와 SHA-256 해시). 개인 어휘 · 학습 기록이라 공개되면 안 된다.
- **서버 비밀 키**: `SUPABASE_SERVICE_ROLE_KEY`(PostgREST 전체 권한) · `ELEVENLABS_API_KEY` · `ANTHROPIC_API_KEY` ·
  `OPENAI_API_KEY` · `GEMINI_API_KEY` · `APP_PASSWORD`. Vercel 환경변수에만 있고 브라우저 · 로그 · 응답으로 나가지 않는다.
- **잠금 쿠키 `mylingo_auth`** — 30일(HttpOnly · Secure · SameSite=Lax). 값은 `sha256(해시 + "|cookie")` 로 비밀번호에서
  유도한다(해시 = `app` 모드는 저장된 해시, `env` 모드는 `sha256(APP_PASSWORD + "|mylingo-gate")`).
- **브라우저 학습 기록(localStorage)**: 확장판 단어장 · 진도 · 읽던 자리 · 책갈피 · SRS · 청취 시간 — 기기에만 남는다.
- **서비스 가용성 · 무료 함수 할당량**: ElevenLabs · AI 키 사용 한도(비용), Vercel 함수 호출 시간(60초 상한).

## 행위자 (Actors)

- **소유자(창기님)** — 앱 설정 · 잠금 · 데이터를 관리하는 유일한 정당 사용자.
- **익명 방문자 / 공격자** — 공개 주소(`https://powerlingo.vercel.app`)를 아는 누구나. 비밀번호 추측, `/api/*` 직접 호출,
  `/api/ext` 를 프록시처럼 쓰기, 본문 · 쿼리로 테이블 · RPC · DDL 탐색을 시도할 수 있다.
- **외부 서비스** — Supabase PostgREST · ElevenLabs · Anthropic / OpenAI / Gemini · Gutendex · Gutenberg · LibriVox ·
  dictionaryapi.dev · 한국어 위키낱말사전 · MyMemory · Simple Wikipedia. 응답 본문은 믿지 않는 입력이다.
- **Vercel 플랫폼** — Edge 미들웨어와 서버리스 함수를 실행하고 환경변수를 주입한다.
- **AI 에이전트(코딩 어시스턴트)** — 저장소를 고치는 행위자. 이 문서와 `.claude/skills/verify` 가 경계다.

## 신뢰 경계 (Trust boundaries)

1. **브라우저 ↔ Vercel 미들웨어(`middleware.js`, Edge)** — 페이지 · `/api/*` 는 잠금이 켜져 있으면 `mylingo_auth` 쿠키를
   요구한다. 페이지 요청엔 로그인 화면, `/api/*` 엔 요청엔 401 JSON. 아이콘 · `manifest.json` · `sw.js` · `robots.txt` 는
   비밀 없이 내려준다. `POST /login` 은 IP 마다 5분 10회 실패까지 → 그 뒤 429 + `Retry-After`(성공하면 해제).
   앱 설정 변경은 최대 30초(`GATE_CACHE_MS`) 안에 반영된다.
2. **브라우저 ↔ `/api/db`** — 2026-12-12 부터 브라우저는 Supabase 에 직접 붙지 않는다(`index.html` 에 Supabase 키 없음,
   anon 권한 회수). `/api/db` 만 `SUPABASE_SERVICE_ROLE_KEY` 로 PostgREST 를 부른다. 여기서 다시 좁힌다:
   테이블 4개(`entries` · `context_sentences` · `expansion_steps` · `settings`), 메서드 4개(GET · POST · PATCH · DELETE),
   쿼리 이름 `^(select|order|limit|offset|[a-z][a-z0-9_]*)$`, `Prefer` 허용 값 9종, 본문 4MB 상한, 20초 타임아웃.
   같은 쿠키를 한 번 더 검증하고(잠금 켜짐 + 쿠키 없음 401), 잠금 설정을 못 읽으면 **503 으로 막는다**(열지 않음).
3. **서버 ↔ Supabase PostgREST** — `mylingo_supabase.sql` 4 · 5 · 6절: 네 테이블 모두 RLS 켜고 `anon` · `authenticated`
   의 정책과 테이블 권한을 회수했다(`revoke all … from anon, authenticated`). service_role 만 접근한다.
   키 종류: 이 프로젝트의 PostgREST 는 legacy service_role JWT 만 받는다(README 4절, 2026-12-12 실측).
4. **서버 ↔ ElevenLabs · AI 회사** — 키는 서버 함수 안에서만 쓰고 `xi-api-key` / 헤더로 나간다. 응답 · 오류 메시지에
   키를 넣지 않는다. `/api/config` 는 `passwordProtected` · `dbReady` · `supabaseProjectId` 세 값만 돌려준다.
5. **`/api/ext` ↔ 공개 자료원** — 허용 호스트만 부른다(gutendex.com · gutenberg.org · librivox.org · standardebooks.org ·
   api.dictionaryapi.dev · ko.wiktionary.org · api.mymemory.translated.net). 사용자 입력을 URL 에 그대로 넣지 않고
   `q`(120자) · `id`(숫자) · `slug`(a-z0-9-) 형식을 검사해 조립한다 — 열린 프록시가 아니다. 15초 타임아웃, 키 없음.
6. **브라우저 ↔ 외부 공개 API** — Simple Wikipedia 는 브라우저가 직접(`origin=*`) 부르고, LibriVox 낭독은
   metadata 의 archive.org mp3 URL 을 `<audio>` 로 재생한다. 비밀 정보는 없다.
7. **사용자 브라우저 키 ↔ AI 회사(선택)** — 앱 설정에 넣은 브라우저 키는 그 브라우저에서만 쓰고, 없으면 서버 키로
   넘어간다. 서버 키를 쓸 때는 설정 화면 키 칸을 비워 둔다.

## 위협 (Threats · STRIDE)

| STRIDE | 위협 | 지금의 막음 |
|---|---|---|
| Spoofing | 비밀번호 무차별 대입으로 잠금을 뚫는다 | IP 당 5분 10회 실패 → 429(`Retry-After`), 성공 시 초기화. 쿠키는 해시에서 유도 · 비밀번호 변경 시 기존 쿠키 무효 |
| Spoofing | 위조 쿠키 | `mylingo_auth` = `sha256(해시 + "\|cookie")`, HttpOnly · Secure · SameSite=Lax |
| Tampering | `/api/db` 로 허용 밖 테이블 · RPC · DDL 을 부른다 | 테이블 4개 · 메서드 4개 허용 목록, 쿼리 이름 정규식, `Prefer` 허용 목록 — 허용 밖은 400/404 |
| Tampering | 쿼리 조작 · 큰 본문으로 남의 데이터를 덮는다 | `req.query` 만 `URLSearchParams` 에 다시 넣음, 본문 4MB 상한, `t` 는 서버가 고른 경로 |
| Information disclosure | 응답 · 오류 · 문서에 키가 섞인다 | 키는 환경변수에만. `/api/config` · `/api/health` 는 키를 돌려주지 않음. gitleaks 가 push 마다 스캔. RS-10 게이트 |
| Information disclosure | anon 키로 DB 를 직접 읽는다 | anon · authenticated 권한 회수 + RLS, 브라우저에 키 없음 |
| Denial of service | `/api/context` · `/api/tts` · `/api/ext` 로 비용 · 시간을 태운다 | 입력 상한(english 300자 · meaning 500자 · text 2000자 · q 120자), 4초/15초/20초 타임아웃, `maxDuration` 60초 |
| Elevation of privilege | 잠금 설정을 못 읽을 때 문이 열린다 | `/api/db` 는 설정을 못 읽으면 503(닫힘). 미들웨어는 마지막으로 알던 `appGate` 를 유지, 읽기 실패가 곧 열림이 되지 않게 함 |
| Repudiation | 누가 무엇을 바꿨는지 모른다 | 단일 소유자 앱이라 감사 로그는 두지 않는다(비목표). 변경 이력은 git · Vercel 배포 기록으로 본다 |

## 비밀 관리 (Secrets)

- 비밀은 **Vercel 프로젝트 환경변수**에만 둔다: `SUPABASE_URL` · `SUPABASE_SERVICE_ROLE_KEY`(필수) ·
  `ELEVENLABS_API_KEY` · `ANTHROPIC_API_KEY` · `OPENAI_API_KEY` · `GEMINI_API_KEY` · `APP_PASSWORD`.
- 로컬은 `.env.local`(gitignore 대상 — `.gitignore` 의 `.env*`)에만 둔다. `.env.example` 은 이름과 설명만, 값은 비운다.
- **하지 않는 것**: 저장소 · 문서 · 커밋 메시지 · 이슈 · 로그 · 응답 본문에 키값을 적지 않는다. `NEXT_PUBLIC` ·
  `VITE_` 처럼 브라우저로 내려가는 이름을 만들지 않는다. 키가 섞였는지 **gitleaks**(`test.yml` · `deploy-prebuilt.yml`)와
  `agentic-repo-standard` RS-10 이 매 push 마다 검사한다.
- 시크릿이 필요하면 볼트(사용자의 저장 금고)에서 꺼내 환경변수에 넣는다 — 에이전트가 값을 읽거나 문서에 옮기지 않는다.
- 키를 바꾸면 Vercel 에서 Redeploy 해야 반영된다. `SUPABASE_SERVICE_ROLE_KEY` 가 빠지면 잠금 설정을 못 읽어
  잠금이 해제되고 `/api/db` 는 503 이 된다 — `/api/config` 의 `dbReady` 와 잠금 화면을 함께 확인한다.

## 취약점 신고 (Reporting)

- **경로**: 공개 저장소 [changgi/powerlingo](https://github.com/changgi/powerlingo) → **Security → Report a vulnerability**
  (GitHub 비공개 취약점 신고). 공개 이슈에 비밀 · 개인 데이터를 적지 않는다.
- **대응**: 접수 후 72시간 안에 확인 답을, 확인된 문제는 7일 안에 고치고 배포한다. 고칠 수 없으면 완화 방법을 적는다.
- **복구(운영자용)**: 비밀번호 분실 → Supabase SQL Editor 에서 `delete from public.settings where key = 'appGate';`
  → 문이 풀린 뒤 앱 설정에서 다시 건다.
