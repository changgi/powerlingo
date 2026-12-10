# 창기창기의 마이링고 — Vercel 배포

업무 영어 표현 단어장. 정적 `index.html` 하나에 `/api` 서버리스 함수 몇 개를 붙인 구조라 Vercel 무료(Hobby) 플랜으로 충분합니다.

```
mylingo/
├── index.html        앱 전체 (더블클릭해서 열어도 그대로 동작)
├── api/
│   ├── _lib.js       공통 도우미 (밑줄 파일은 API 경로가 되지 않음)
│   ├── health.js     GET  /api/health  Supabase에 닿는지 서버에서 먼저 확인 (닿지 않으면 앱이 요청을 보내지 않고 사본을 보여 줌)
│   ├── config.js     GET  /api/config   Supabase 주소·anon 키 (환경변수) → 앱이 시작할 때 읽음
│   ├── tts.js        GET  /api/tts      서버에 ElevenLabs 키가 있나  ·  POST 음성 만들기
│   ├── voices.js     GET  /api/voices   ElevenLabs 음성 목록
│   ├── usage.js      GET  /api/usage    ElevenLabs 이번 달 사용량
│   ├── context.js    GET  /api/context  AI 키 상태·모델 목록  ·  POST AI 문장 만들기 ('대화 속에서 써 보기' · '문장 늘리기')
│   └── ext.js        GET  /api/ext      확장판용 공개 자료 연결 (Gutenberg 원문·LibriVox 목차·Standard Ebooks·사전·위키낱말사전)
├── expand/           「파워링고 확장판」 — 무료 원서·오디오북·탭 해설 스튜디오 (주소 /expand/)
├── middleware.js     비밀번호 문 (앱 설정의 '사이트 잠금' — 기본은 잠그지 않음)
├── manifest.json     앱 설치용 (이름·아이콘·독립 실행) — index.html이 연결
├── sw.js             서비스 워커 (앱 설치 조건 + 오프라인에 마지막 화면)
├── android-chrome-192x192.png · android-chrome-512x512.png · apple-touch-icon.png · favicon.ico · favicon-16x16.png · favicon-32x32.png
├── vercel.json       캐시 헤더
├── package.json
├── .env.example      환경변수 목록 (설명 포함)
└── mylingo_supabase.sql   Supabase 테이블 (entries · context_sentences · expansion_steps · settings) — 새 테이블이 추가되면 다시 실행
```

## 1. 배포 (둘 중 하나)

**A. GitHub → Vercel (권장, 이후 수정은 push만 하면 자동 배포)**

1. 이 폴더를 GitHub 저장소에 올립니다 (`.gitignore`에 `.env*`가 있어 키 파일은 올라가지 않음).
2. [vercel.com/new](https://vercel.com/new) → 저장소 Import → Framework Preset은 **Other** (빌드 명령·출력 폴더 모두 비움) → Deploy.
3. 프로젝트 → **Settings → Environment Variables** 에서 아래 표의 변수를 넣고, **Deployments → 최신 배포 → Redeploy** (환경변수는 다시 배포해야 반영됩니다).

**B. Vercel CLI**

```bash
npm i -g vercel
cd mylingo
vercel            # 처음 한 번: 로그인·프로젝트 연결 (질문은 기본값 Enter)
vercel env add APP_PASSWORD        # 변수마다 반복 (production 선택)
vercel --prod
```

## 확장판 — 무료 원서 · 오디오북 · 탭 해설 (`/expand/`)

같은 저장소에서 **손대지 않은 채로** 옆에 붙인 정적 SPA 입니다. 기존 앱(`index.html`)의 로그인·Supabase 데이터·설정에는 아무것도 쓰지 않습니다.

```
expand/
├── index.html          화면 뼈대 (KO/EN 메타·OG·파비콘·푸터)
├── css/expand.css      디자인 토큰·리더·패널·오디오 독
└── js/
    ├── app.js          주소(#/hub #/find #/audio #/wiki #/words #/read), 언어 전환, ?lang= 지원
    ├── i18n.js         KO/EN 문구 사전 (t())
    ├── views.js        서재·원서 찾기·오디오북·쉬운 위키·단어장
    ├── reader.js       탭 해설 리더 (문단 덩어리 렌더·단어 패널·문장 해설·진도 저장)
    ├── player.js       LibriVox 낭독 독 (0.75×~1.5×, 장 이동, 15초 이동)
    ├── lexicon.js      내장 사전·문법 해설·구문 패턴·문장 규칙 분석
    ├── api.js          /api/ext 호출 + Simple Wikipedia 직접 호출
    ├── store.js        localStorage (설정·단어장·진도·청취 시간·연속일·단어 해설 기억)
    ├── data-books.js   레벨별 37권 카탈로그 (Gutenberg·LibriVox·Standard Ebooks 번호를 실제로 확인)
    └── data-gloss.js   내장 한국어 어휘 사전(1,570항목)·기능어·대명사 해설 125항목·구문 23종
```

### 다섯 자료원
| 화면 | 자료 | 연결 방식 |
|---|---|---|
| 원서 찾기 | Project Gutenberg | `GET /api/ext?r=search&q=…` (Gutendex → 실패하면 Gutenberg 검색 HTML 파싱) · 원문 `?r=text&id=…` |
| 판본 | Standard Ebooks | 목록은 카탈로그의 검증된 slug, 표지·요약은 `?r=se&slug=…` |
| 오디오북 | LibriVox | `?r=librivox&id=…` 목차의 `listen_url`(archive.org mp3)을 `<audio>`로 재생 |
| 쉬운 위키 | Simple Wikipedia | 브라우저가 직접(`origin=*`) — `action=query&prop=extracts` |
| 카탈로그 | 직접 엄선한 37권 | 초급/중급/고급 · 이야기/사랑/생각/추리/역사 |

### 탭 해설이 채워지는 순서
1. **내장 사전**(오프라인, 즉시) — 어휘 1,570항목 + 기능어·대명사 해설 125항목
2. **한국어 위키낱말사전**(`?r=ko&…`) — 영어 표제어의 `== 영어 ==` 절
3. **영어 사전**(`?r=dict&…`) — 품사·영어 정의·예문·발음기호
4. **기계 번역**(`?r=tr&…`) — 위 셋이 모두 비었을 때만, 화면에 "기계 번역"으로 표시
5. 한 번 찾은 단어는 `localStorage`에 기억해 두고 다시 묻지 않습니다.

문법 해설은 **규칙 기반**입니다(시제·태·문장 종류·연결어·구문 패턴). 화면에도 그렇게 밝힙니다.

### 보안
- `/api/ext`는 **허용한 주소만** 부릅니다. `q`(120자)·`id`(숫자)·`slug`(a-z0-9-) 형식을 검사해 조립하므로 열린 프록시가 아닙니다.
- 키·비밀값을 쓰지 않습니다. Supabase·ElevenLabs·AI 키와 무관하고, 확장판은 Supabase를 전혀 호출하지 않습니다.
- 학습 기록(단어장·진도·청취 시간)은 브라우저에만 남습니다.

### 검증 (2026-12-10)
- `design_17_audit.py` — 서재·원서 찾기·오디오북·쉬운 위키·단어장·리더 × KO/EN = **12/12 100.0 A+**, P0 게이트 4/4 OK, 콘솔 오류 0, 가로 넘침 0(1920·390).
- `verify_ui_craft.py --strict` — **12/12 CORE 6/6 · EXT 9/9 · craft_score 100.0 A+**.

## 2. 환경변수

| 이름 | 필수 | 설명 |
|---|---|---|
| `APP_PASSWORD` | 선택 | 사이트 비밀번호(환경변수 방식). **기본은 잠그지 않음**이고, 앱 설정 → "사이트 잠금"에서 "환경변수 APP_PASSWORD"를 골랐을 때만 이 값으로 잠깁니다(또는 "앱에서 정한 비밀번호"). 이 변수가 있어도 앱에서 고르기 전에는 비밀번호를 묻지 않습니다. |
| `SUPABASE_URL` | 선택 | `https://<프로젝트ID>.supabase.co`. 비우면 `index.html` 안에 적힌 프로젝트(yezoroyjphtubfmslmgt)를 씁니다. |
| `SUPABASE_ANON_KEY` | 선택 | anon public key. `SUPABASE_URL`과 함께 넣어야 적용됩니다. |
| `ELEVENLABS_API_KEY` | 선택 | 넣으면 브라우저에 키를 저장하지 않아도 ElevenLabs 재생·음성 목록·사용량이 됩니다. |
| `ELEVENLABS_VOICE_ID` | 선택 | 기본 음성 ID (비우면 Sarah). 앱 설정에서 고른 음성이 우선. |
| `ELEVENLABS_MODEL` | 선택 | 기본 모델 (비우면 `eleven_multilingual_v2`). 앱 설정이 우선. |
| `ANTHROPIC_API_KEY` | 선택 | 셋 중 하나만 있어도 AI 문장 생성이 됩니다 (브라우저에 키가 없을 때 서버가 대신 호출). |
| `OPENAI_API_KEY` | 선택 | |
| `GEMINI_API_KEY` | 선택 | |
| `AI_PROVIDER` | 선택 | 여러 키가 있을 때 기본 회사: `anthropic` \| `openai` \| `gemini` (앱 설정의 "AI 회사"가 우선) |
| `AI_MODEL_ANTHROPIC` / `AI_MODEL_OPENAI` / `AI_MODEL_GEMINI` | 선택 | 서버 기본 모델. 비우면 `claude-sonnet-5` / `gpt-5.6-terra` / `gemini-3.8-flash`. |

우선순위: 앱 설정 화면에 넣은 브라우저 키가 있으면 그것을 먼저 쓰고, 없으면 서버 환경변수를 씁니다. 서버 키를 쓸 때는 설정 화면의 키 칸을 **비워** 두세요 (설정 화면 "지금 연결"에 `Vercel 환경변수 … (서버)`로 표시되면 정상).

## 3. 배포 후 확인

1. 사이트 주소를 열면 (비밀번호가 있으면 입력 뒤) 헤더 아래에 **"Supabase 연결됨 · 표현 N개"**가 보여야 합니다.
2. 설정(오른쪽 위) → "저장 위치"에 프로젝트 ID, ElevenLabs·AI 항목에 `(서버)`가 보이는지 확인합니다.
3. 카드의 파형 버튼으로 ElevenLabs 재생, 카드를 펼쳐 "대화 속에서 써 보기"가 AI 문장으로 채워지는지 봅니다.

## 3-1. 휴대폰에 앱으로 설치

- **안드로이드(Chrome)**: 사이트를 열고 메뉴(⋮) → **앱 설치** (또는 주소창의 설치 아이콘). `manifest.json`·`sw.js`·아이콘이 루트에 있어 "바로가기"가 아니라 앱으로 설치되고, 인터넷이 없어도 마지막 화면이 열립니다.
- **아이폰(Safari)**: 공유(□↑) → **홈 화면에 추가**. `apple-touch-icon.png`가 아이콘으로 쓰이고 전체 화면(독립 실행)으로 열립니다.
- 아이콘을 바꾸려면 같은 이름의 파일로 교체하고 다시 배포하세요. 설치된 앱의 아이콘은 재설치해야 바뀝니다.

## 4. 보안 메모

- Supabase anon 키는 원래 공개용이고, 이 앱은 로그인 없이 쓰도록 테이블을 열어 두었습니다(RLS 정책 `using (true)`). 기본은 잠그지 않음이므로 공개 주소라면 앱 설정 → "사이트 잠금"에서 비밀번호를 켜 두는 것을 권합니다. 앱 설정의 비밀번호 문은 미들웨어가 Supabase의 `settings.appGate`를 읽어야 하므로 `SUPABASE_URL`·`SUPABASE_ANON_KEY` 환경변수가 있어야 동작합니다. Pro 플랜이면 Vercel 자체의 Deployment Protection을 대신 써도 됩니다.
- 비밀번호를 잊었을 때: Supabase Table Editor → `settings` → `appGate` 행을 지우면 문이 풀립니다(그 뒤 앱에서 다시 설정).
- ElevenLabs·AI 키는 서버 함수 안에서만 쓰이고 브라우저로 내려가지 않습니다. `/api/config`는 Supabase 주소와 anon 키만 돌려줍니다.
- 비밀번호를 바꾸면 기존 쿠키는 모두 무효가 됩니다.

## 5. 로컬에서 돌리기

- 그냥 `index.html`을 더블클릭하면 됩니다 (서버 함수 없이 브라우저 키 방식).
- 서버 함수까지 같이 보려면: `cp .env.example .env.local` 로 채운 뒤 `vercel dev` → http://localhost:3000

## 6. 문제 해결

| 증상 | 확인할 것 |
|---|---|
| "테이블이 아직 없어요" | `mylingo_supabase.sql`을 Supabase SQL Editor에서 실행 |
| 설정에 `(서버)`가 안 뜸 | 환경변수 이름 오타, 넣은 뒤 **Redeploy** 했는지 |
| `/api/...` 가 404 | 폴더 이름이 `api`인지, 파일이 저장소 루트 기준 `api/*.js`인지 |
| `/api/...` 가 401 | 비밀번호 화면에서 로그인하지 않았거나 쿠키 만료(30일) |
| AI 문장이 "응답 형식을 읽지 못했어요" | 모델 이름 확인(설정 → 내 계정 모델 불러오기) |
| Hobby 플랜에서 함수 시간 초과 | `api/context.js`·`api/tts.js`의 `maxDuration`(60초)은 Hobby 상한 이내이지만, 더 짧게 잡힌 프로젝트 설정이 있으면 Settings → Functions 확인 |
