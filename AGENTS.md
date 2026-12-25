# 에이전트 공통 규칙

<!-- agentic-repo-standard:start -->
## 원칙 문서와 verify (먼저 읽을 것)

판단이 갈리면 아래 문서가 기준이다. 새 기능 · 버그 수정 전에 읽는다.

- `docs/PRODUCT.md` — 무엇을 왜 만드는가, 하지 않는 것, 성공 지표
- `DESIGN.md` — 색 · 글꼴 · 간격 · 컴포넌트 · 접근성 규칙 (`design-md` 스킬)
- `docs/SECURITY.md` — 자산 · 행위자 · 신뢰 경계 · 위협(STRIDE) · 비밀 관리
- `.claude/skills/verify/SKILL.md` — 끝내기 전에 `verify.recipe.json` 대로 **실제로 실행**해 확인한다. 건너뜀은 통과가 아니다.
<!-- agentic-repo-standard:end -->

## 이 저장소 (powerlingo · 창기창기의 마이링고)

- 구조: 정적 `index.html`(앱 전체) + `expand/`(파워링고 확장판 SPA) + `api/*.js`(Vercel 서버리스 함수) + `middleware.js`(Edge 사이트 잠금). 빌드 도구 · npm 의존성 0(`package.json` `dependencies` 없음), Node 20+.
- 자주 쓰는 명령:
  - `node --test tests/*.test.mjs` — 사이트 잠금 회귀 시험 4개
  - `python3 scripts/gate_selftest.py` — 게이트 자기시험 4케이스
  - `python3 scripts/verify_doc_sync.py --gate` — 문서–코드 수치 동기화
  - 표준 감사: `repo_standard.py lint --project .` · `repo_standard.py run --project .`
- 배포: `main` 에 push → GitHub Actions `test`(잠금 시험 + gitleaks) 와 `deploy-prebuilt`(gitleaks → gate_selftest → doc_sync → `vercel build` → `vercel deploy --prebuilt` → `https://powerlingo.vercel.app/` 200 확인). Vercel 빌드 머신은 쓰지 않는다.
- 하지 말 것: 키값을 문서 · 코드 · 커밋에 적기(환경변수는 Vercel 에만, 로컬은 `.env.local`) · `SUPABASE_SERVICE_ROLE_KEY` 를 브라우저로 내려보내기 · 문서의 수치(2,735 · 90 · 18)를 실물 확인 없이 고치기(먼저 `scripts/doc_sync_facts.json`).
