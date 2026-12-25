# powerlingo (창기창기의 마이링고) — 제품 원칙 (PRODUCT.md)

> 사람과 AI 가 **무엇을 왜 만드는지** 같은 기준으로 판단하게 하는 문서. 바꾸기 전에 읽는다.
> 최종 갱신: 2026-12-25

## 문제 (Problem)

업무 영어 표현은 회의 · 메일 · 통화에서 바로 나와야 하는데, 모아 둔 표현이 카드 목록에만
남고 "앞뒤로 무슨 말이 오가는지"와 함께 굳지 않는다. 표현을 하나 더 외우는 것보다
(1) 실제 대화 문맥으로, (2) 소리로 듣고 따라 말하고, (3) 읽기 · 복습으로 다시 만나는 일이 필요하다.
기존 단어장 앱은 이 셋을 한 곳에서 이어 주지 못하고, 학습 기록은 기기마다 흩어진다.

## 사용자 (Users)

1. **주 사용자 — 창기님(기록관리 · 연구 업무 실무자)**: 업무에서 만난 영어 표현을 표현 카드로 모으고
   매일 검색 · 필터 · 복습한다. "대화 속에서 써 보기" · "문장 늘리기"로 AI 문장을 만들고, TTS 로 소리를 듣는다.
2. **업무 영어를 익히는 한국 직장인**: 설치 없이 브라우저(또는 PWA 설치)로 열어 표현 카드와 문맥 문장을
   쓰고, 회의 · 이메일 · 통화 상황에서 입에 붙일 표현을 찾는다. KO / EN 두 화면을 쓴다.
3. **원서로 읽기 · 듣기를 함께 하려는 학습자**: 확장판(`/expand/`, 파워링고 확장판 v3.0.0)에서
   Project Gutenberg 원서 · LibriVox 오디오북 · 탭 해설 리더 · SRS 복습 · 받아쓰기를 쓴다.

## 하지 않는 것 (Non-goals)

- **다중 사용자 가입 · 계정 · 권한 관리**: 단일 소유자 개인 앱이다. 필요하면 앱 설정의 "사이트 잠금"
  (비밀번호 문, `middleware.js`)만 선택적으로 켠다. 회원가입 · 소셜 로그인 · 역할(role) 시스템은 두지 않는다.
- **콘텐츠 판매 · 유료 구독 · 광고 · 분석/추적**: 무료로 쓴다. 원서 · 오디오북은 공개 출처에 연결하고,
  Standard Ebooks 표지 18장(CC0)만 저장소에 둔다. 사용 행동을 수집하지 않는다.
- **원서 전문 · 음원 호스팅**: 본문은 Gutenberg, 낭독은 LibriVox(archive.org) 등 공개 자료를
  `/api/ext` 를 거쳐 읽는다. 저장소가 사본을 쌓지 않는다.
- **네이티브 앱스토어 앱 · 일반 영어 커리큘럼 · 시험 대비**: PWA 설치(`manifest.json` + `sw.js`)로 설치 경험을 대신하고,
  업무 표현 단어장 + 확장 읽기 도구에만 집중한다.

## 성공 지표 (Success metrics)

- **verify 레시피 PASS** — `.claude/skills/verify/verify.recipe.json` 의 `build` 3(잠금 회귀 시험 4/4 · 게이트
  자기시험 4/4 · 문서–코드 수치 어긋남 0) → 정적 서버 준비 → `checks` 전부 OK. `agentic-repo-standard run` 이 PASS 로 끝난다.
- **표준 게이트 100 / 100** — `agentic-repo-standard lint` PASS (RS-1 ~ RS-10, 2026-12-25 재측정).
- **CI 초록** — `test`(잠금 회귀 시험 4/4 + gitleaks) 와 `deploy-prebuilt`(gitleaks → `gate_selftest.py` 4/4 →
  `verify_doc_sync.py --gate` → `vercel build` → `vercel deploy --prebuilt` → 라이브 `https://powerlingo.vercel.app/` 200)가
  모두 success 로 끝난다.
- **첫 화면 준비 2,000 ms 이내** — 정적 서버 준비 실측 150 ~ 300 ms(`budgets.ready_ms` 2000).
- **문서–코드 수치 어긋남 0** — 내장 한국어 사전 2,735항목 · 숙어 · 구동사 90종 · Standard Ebooks 표지 18장을
  `scripts/doc_sync_facts.json` 과 저장소 실물로 대조한다.
