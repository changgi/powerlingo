# 창기창기의 마이링고 — Vercel 배포

업무 영어 표현 단어장. 정적 `index.html` 하나에 `/api` 서버리스 함수 몇 개를 붙인 구조라 Vercel 무료(Hobby) 플랜으로 충분합니다.

```
mylingo/
├── index.html        앱 전체 (서버 함수 /api/db 를 거쳐 저장 — 파일로 열면 읽기 전용)
├── api/
│   ├── _lib.js       공통 도우미 (밑줄 파일은 API 경로가 되지 않음)
│   ├── health.js     GET  /api/health  Supabase에 닿는지 서버에서 먼저 확인 (닿지 않으면 앱이 요청을 보내지 않고 사본을 보여 줌)
│   ├── config.js     GET  /api/config  서버 준비 상태만 (passwordProtected·dbReady) — 키는 내려보내지 않음
│   ├── db.js         GET/POST/PATCH/DELETE /api/db?t=entries  데이터 읽기·쓰기 (service_role, 테이블·메서드 제한)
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
    ├── app.js          주소(#/hub #/find #/audio #/wiki #/words #/review #/read), 언어 전환, ?lang= 지원
    ├── i18n.js         KO/EN 문구 사전 (t())
    ├── views.js        서재·원서 찾기(Standard Ebooks 판본)·오디오북·쉬운 위키·단어장
    ├── review.js       단어 복습 — 플래시카드·4지선다(뜻/빈칸)·받아쓰기, 범위(전체/오늘/새 낱말/익힘)
    ├── reader.js       탭 해설 리더 (문단 렌더·단어 패널·문장 해설·이어 읽기·문단 책갈피·키보드 낱말 이동)
    ├── player.js       LibriVox 낭독 독 (0.75×·1×·1.25×·1.5×, A–B 구간 반복, 장 이동, 15초 이동, 이어 듣기)
    ├── lexicon.js      내장 사전·문법 해설·구문 패턴·숙어 찾기·문장 규칙 분석
    ├── api.js          /api/ext 호출 + Simple Wikipedia 직접 호출
    ├── store.js        localStorage (설정·단어장·진도·읽던 자리·문단 책갈피·청취 시간·연속일·복습 기록(SRS)·오디오 자리·단어 해설 기억)
    ├── data-books.js   레벨별 37권 카탈로그 (Gutenberg·LibriVox·Standard Ebooks 번호를 실제로 확인)
    ├── data-se.js      Standard Ebooks 판본 18종의 표지·요약·분량·판 연도 (2026-12-11 확인)
    ├── data-gloss.js   내장 한국어 사전(2,735항목)·기능어 해설 125항목·구문 23종·숙어·구동사 90종
    ├── data-en.js      영어 화면용 짧은 영어 뜻 1,263항목 (영어 화면 4지선다의 보기 언어 통일)
    └── img/se/         Standard Ebooks 표지(CC0) 360×540 사본 18장 — 바깥 사이트를 부르지 않는다
```

### 다섯 자료원
| 화면 | 자료 | 연결 방식 |
|---|---|---|
| 원서 찾기 | Project Gutenberg | `GET /api/ext?r=search&q=…` (Gutendex → 실패하면 Gutenberg 검색 HTML 파싱) · 원문 `?r=text&id=…` |
| 판본 | Standard Ebooks | 카탈로그의 검증된 slug 18종. 표지·요약·분량은 `data-se.js`에 미리 받아 두어 화면에서 바깥 호출 0 |
| 오디오북 | LibriVox | `?r=librivox&id=…` 목차의 `listen_url`(archive.org mp3)을 `<audio>`로 재생 |
| 쉬운 위키 | Simple Wikipedia | 브라우저가 직접(`origin=*`) — `action=query&prop=extracts` |
| 카탈로그 | 직접 엄선한 37권 | 초급/중급/고급 · 이야기/사랑/생각/추리/역사 |

### 단어 복습 (`#/review`) — 2026-12-11 3차 강화
- **범위(SRS)**: 전체 / 오늘 복습 / 새 낱말 / 익힘. 상자(box)마다 다음 복습까지 0·1·3·7·16일을 두고, 네 번 연속 맞히거나 손으로 외웠다고 표시한 단어는 **익힘**으로 본다. 복습 화면과 단어장이 같은 규칙을 쓴다.
- **플래시카드**: 앞면 낱말(+품사·발음) → 뒤집어 뜻·예문·출처. **외웠어요 / 다시 볼게요**로 암기 체크, `←`/`→`로도 고를 수 있다.
- **4지선다 퀴즈**: 뜻 맞추기 · 문맥 빈칸. 보기는 같은 품사를 먼저 채운다. **영어 화면(`?lang=en`)에서는 영어 뜻(`data-en.js`)으로만 보기를 만들어** 한국어 보기가 섞이지 않는다. 저장된 단어에 영어 뜻이 없으면 한국어 보기를 쓰되 문제에 `Korean gloss` 표시를 붙인다(섞인 보기는 만들지 않는다).
- **받아쓰기**: 예문을 듣고 그대로 적는다. 낱말 단위 최장 공통 부분 수열로 채점해 80% 이상이면 정답, 틀린 낱말은 정답 줄에서 표시된다. `천천히`(0.7×)와 `다시 듣기`, `정답 보기`가 있다.
- **오답 재복습 큐**: 틀린 문제는 큐 끝으로 돌아와 다시 나온다(최대 2회). 연속 정답·최고 기록은 `localStorage`에 남는다.
- **내보내기**: TXT · Markdown · JSON · **TSV(Anki)** · **CSV**. TSV는 한 줄이 한 장(앞면\t뒷면, 예문은 `<br>`)이라 Anki에 그대로 가져온다.

### 이어 읽기 · 문단 책갈피 (`#/read`, `#/hub`, `#/words`) — 2026-12-11 3차 강화
- 읽는 동안 책·장·문단·퍼센트를 `plx:v1:readpos`에 적는다. 리더로 돌아오면 그 자리로 옮기고 **“지난번에 3장 · 13문단에서 멈췄어요”** 알림을 띄우며(9초), 서재의 **이어 읽기** 카드도 `3장 · 13문단부터`와 `#/read?id=..&para=12` 링크를 쓴다.
- 리더 위쪽 **책갈피 단추**로 지금 문단을 표시하고 메모를 남긴다(최대 500자). 표시한 문단은 본문에서 종이색으로 남고, 단어장(`#/words`, `#/vocab`)의 **문단 표시**에서 모아 보며 메모를 고치거나 지우고 그 자리로 돌아간다.

### 오디오 속도 · A–B 구간 반복 (`#/audio`) — 2026-12-11 3차 강화
- 속도는 **0.75× · 1× · 1.25× · 1.5×** 네 단계이며 고른 속도는 기기에 남는다.
- **A–B 구간 반복**: 재생 중 `A`와 `B`를 누르면 그 구간만 되감아 반복한다. 한 문장을 계속 돌려 들으며 따라 말하는 섀도잉에 쓴다. `✕`로 해제하고, 장을 바꾸면 자동으로 풀린다.

### 오디오 ↔ 원문 교차 연결 — 2026-12-11 추가
- 장을 바꾸거나 4초마다 재생 위치(장·초)를 `plx:v1:audio`에 저장 → 오디오북 화면과 리더의 단추가 **이어 듣기(3장 0:37부터)**로 바뀐다.
- 독의 **원문** 단추로 지금 듣는 장의 Gutenberg 본문(`#/read?id=…&ch=…`)으로 바로 간다.
- 리더의 **오디오 따라가기**를 켜면 장이 바뀔 때 본문이 그 장으로 따라간다.

### 키보드 — 2026-12-11 추가
- 리더 본문에서 `←`/`→`로 이전·다음 낱말(문단을 넘어감), `Enter`로 해설 열기, `Esc`로 패널 닫기.
- 낱말을 버튼으로 만들면 44px 터치 규칙과 스크린리더 낭독이 깨지므로 **roving tabindex**(한 번에 한 낱말만 Tab, 나머지는 -1)로 처리한다.

### 핵심 어구 — 2026-12-11 추가
- 숙어·구동사 90종(`PHRASE_RAW`)을 본문에서 점선 밑줄로 표시하고, 문장 탭의 **핵심 어구**에 뜻과 해설을 붙인다.

### 탭 해설이 채워지는 순서
1. **내장 사전**(오프라인, 즉시) — 어휘 2,735항목 + 기능어·대명사 해설 125항목
2. **한국어 위키낱말사전**(`?r=ko&…`) — 영어 표제어의 `== 영어 ==` 절
3. **영어 사전**(`?r=dict&…`) — 품사·영어 정의·예문·발음기호
4. **기계 번역**(`?r=tr&…`) — 위 셋이 모두 비었을 때만, 화면에 "기계 번역"으로 표시
5. 한 번 찾은 단어는 `localStorage`에 기억해 두고 다시 묻지 않습니다.

문법 해설은 **규칙 기반**입니다(시제·태·문장 종류·연결어·구문 패턴). 화면에도 그렇게 밝힙니다.

### 보안
- `/api/ext`는 **허용한 주소만** 부릅니다. `q`(120자)·`id`(숫자)·`slug`(a-z0-9-) 형식을 검사해 조립하므로 열린 프록시가 아닙니다.
- 키·비밀값을 쓰지 않습니다. Supabase·ElevenLabs·AI 키와 무관하고, 확장판은 Supabase를 전혀 호출하지 않습니다.
- 학습 기록(단어장·진도·청취 시간)은 브라우저에만 남습니다.

### 검증 (2026-12-11)
- `design_17_audit.py` — 서재·원서 찾기·오디오북·쉬운 위키·단어장·복습·리더 × KO/EN = **14/14 100.0 A+**, P0 게이트 4/4 OK, 콘솔·페이지 오류 0, 가로 넘침 0(1920·390), 390px 상호작용 요소 44px 미달 0.
- `verify_ui_craft.py --strict` — **14/14 CORE 6/6 · EXT 9/9 · craft_score 100.0 A+**, 발행 게이트 3/3 PASS.
- 기능 확인(Playwright): 이어 읽기 `3장 · 13문단` 복원, 문단 책갈피 저장·표시·단어장 반영, 받아쓰기 100% 채점, 영어 화면 퀴즈 5문제 전부 영어 보기(한국어 뜻 단어는 표시와 함께), 빈칸 퀴즈 보기 4개, 오디오 속도 4단계·A–B 단추 동작.

## 1-1. 본 화면(단어장) — 2026-12-11 정비

- **이모지 제거**: 빈도 칩·연습 칩(🔥 📜 🎲 🎤 🔁)을 글자와 선 아이콘(`ico()`)으로 바꿨습니다. 같은 아이콘을 카드·버튼이 이미 쓰고 있어 화면 전체가 한 벌로 보입니다.
- **KO/EN은 꼬리말에서**: 화면 왼쪽 아래를 덮던 떠 있는 알약 대신, 꼬리말 오른쪽의 작은 단추로 옮겼습니다(`i18n.js` `data-slot=".site-foot"`). 모바일에서 단어 목록을 가리지 않습니다.
- **꼬리말 연결**: `원서 서재 · 확장판 v3.0.0`(이 배포의 `/expand/`), GitHub · README · 문의, `전시장 218점`(changgi.archives.ai.kr/hub/), `구조도 3장`.
- **명도 대비**: 보조 글자색을 `--muted #5A6472` · `--faint #6B7280`(종이 테마 `#5B5245` · `#6E675C`)으로 올려 본문 대비 4.5:1을 넘겼습니다. 종이 결(노이즈)은 `body` 배경에서 화면 위 `.grain` 레이어로 옮겨 글자 대비를 흐리지 않게 했습니다.
- **공유 카드**: `og.png`를 앱의 종이 테마(명조 제목·노란 형광·남색 액센트)로 다시 그렸습니다(1200×630).
- **검증(라이브, 2026-12-11)**: `design_17_audit.py` 본 화면 **100.0 A+** · P0 게이트 4/4 · 콘솔 오류 0 · 넘침 0(1920·390) · 390px 44px 충족률 100%. `audit_ui_craft.py --gate --live` CORE 6/6 · EXT 9/9 · 100.0 A+. `/expand/`는 손대지 않았고 v3.0.0 그대로입니다.
- 데이터는 읽기 경로만 확인했습니다(11개 표현·검색·필터·펼침). 저장·삭제 같은 쓰기는 시험하지 않았습니다.

## 2. 환경변수

| 이름 | 필수 | 설명 |
|---|---|---|
| `APP_PASSWORD` | 선택 | 사이트 비밀번호(환경변수 방식). **기본은 잠그지 않음**이고, 앱 설정 → "사이트 잠금"에서 "환경변수 APP_PASSWORD"를 골랐을 때만 이 값으로 잠깁니다(또는 "앱에서 정한 비밀번호"). 이 변수가 있어도 앱에서 고르기 전에는 비밀번호를 묻지 않습니다. |
| `SUPABASE_URL` | 선택 | `https://<프로젝트ID>.supabase.co`. 비우면 `index.html` 안에 적힌 프로젝트(yezoroyjphtubfmslmgt) 이름만 표시에 씁니다. |
| `SUPABASE_SERVICE_ROLE_KEY` | **필수** | 서버 함수 `/api/db`·`middleware.js`가 Supabase를 읽고 쓰는 키. 브라우저로 내려가지 않습니다. 이 키가 없으면 데이터 불러오기·저장이 503으로 실패합니다. |
| `SUPABASE_ANON_KEY` | 사용 안 함 | 2026-12-12 anon 권한을 회수해 더 이상 쓰지 않습니다. |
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

- **2026-12-12 잠금** — 브라우저는 Supabase에 직접 닿지 않습니다. 앱의 모든 읽기·쓰기는 서버 함수 `/api/db` 를 거치고, 그 함수만 `SUPABASE_SERVICE_ROLE_KEY` 로 PostgREST를 호출합니다. `index.html` 에는 Supabase 키가 없습니다(anon 키 회수).
- DB 쪽에서도 anon·authenticated 의 테이블 권한(GRANT)과 정책을 모두 회수했습니다(RLS 켜 둠). 그래서 구 anon 키로는 `entries`·`context_sentences`·`expansion_steps`·`settings` 를 읽을 수 없습니다(`mylingo_supabase.sql` 4·5·6절).
- 사이트 잠금(앱 설정 → "사이트 잠금")은 `settings.appGate` 를 미들웨어가 **서버 키로** 읽어 동작합니다. `/api/db` 도 같은 쿠키를 한 번 더 검증합니다(잠금이 켜져 있는데 쿠키가 없으면 401, 설정을 읽지 못하면 503).
- Vercel 환경변수 `SUPABASE_SERVICE_ROLE_KEY` 가 빠지면: 미들웨어가 잠금 설정을 못 읽어 **잠금이 풀리고**(문이 열림), `/api/db` 는 503으로 막힙니다. 키를 지우거나 바꿀 때는 `/api/config` 의 `dbReady` 와 잠금 화면을 함께 확인하세요.
- 비밀번호를 잊었을 때: Supabase SQL Editor 에서 `delete from public.settings where key = 'appGate';` (또는 Table Editor 에서 행 삭제) → 문이 풀립니다(그 뒤 앱에서 다시 설정).
- ElevenLabs·AI 키는 서버 함수 안에서만 쓰이고 브라우저로 내려가지 않습니다. `/api/config`는 준비 상태(`passwordProtected`·`dbReady`)와 프로젝트 이름만 돌려줍니다.
- 비밀번호를 바꾸면 기존 쿠키는 모두 무효가 됩니다.
- **키 종류 주의(2026-12-12 실측)** — 이 Supabase 프로젝트의 PostgREST는 **JWT 형식 키**만 받습니다. 대시보드의 새 secret key(`sb_secret_…`)를 `apikey`로 보내면 `Invalid API key`, `Authorization`으로만 보내면 `Expected 3 parts in JWT`로 거절됩니다. 그래서 Vercel `SUPABASE_SERVICE_ROLE_KEY`에는 **legacy service_role JWT**를 넣었고, 같은 값이 볼트 `SUPABASE_SERVICE_ROLE_JWT`에 있습니다. legacy 키 지원이 끝나면 새 키 형식을 받는 PostgREST(프로젝트 생성 시점 차이)로 옮기거나 키를 다시 발급해야 하며, 그 전에 `/api/config`의 `dbReady`와 잠금 화면을 확인하면 됩니다.

## 5. 로컬에서 돌리기

- 이제 데이터는 서버 함수를 거칩니다. `index.html` 을 더블클릭하면 서버가 없어 **읽기 전용(브라우저 사본)** 으로만 열립니다.
- 서버까지 같이 보려면: `cp .env.example .env.local` 로 채운 뒤(`SUPABASE_URL`·`SUPABASE_SERVICE_ROLE_KEY`) `vercel dev` → http://localhost:3000

## 5-1. 게이트 (자기시험 · 문서 수치)

```bash
python3 scripts/gate_selftest.py            # 게이트 자기시험 — 결함을 넣어 실제로 멈추는지(4케이스)
python3 scripts/verify_doc_sync.py --gate   # 문서–코드 수치 동기화 — 지난 값이 현재 주장으로 남으면 실패
```

## 6. 문제 해결

| 증상 | 확인할 것 |
|---|---|
| "테이블이 아직 없어요" | `mylingo_supabase.sql`을 Supabase SQL Editor에서 실행 |
| 설정에 `(서버)`가 안 뜸 | 환경변수 이름 오타, 넣은 뒤 **Redeploy** 했는지 |
| `/api/...` 가 404 | 폴더 이름이 `api`인지, 파일이 저장소 루트 기준 `api/*.js`인지 |
| `/api/...` 가 401 | 비밀번호 화면에서 로그인하지 않았거나 쿠키 만료(30일) |
| `/api/db` 가 503 | Vercel 환경변수 `SUPABASE_URL`·`SUPABASE_SERVICE_ROLE_KEY` 누락, 또는 잠금 설정을 읽지 못함 |
| AI 문장이 "응답 형식을 읽지 못했어요" | 모델 이름 확인(설정 → 내 계정 모델 불러오기) |
| Hobby 플랜에서 함수 시간 초과 | `api/context.js`·`api/tts.js`의 `maxDuration`(60초)은 Hobby 상한 이내이지만, 더 짧게 잡힌 프로젝트 설정이 있으면 Settings → Functions 확인 |
