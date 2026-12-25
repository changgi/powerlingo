---
name: verify
description: "powerlingo 변경이 실제로 동작하는지 E2E로 확인한다. build 3(잠금 회귀 시험·게이트 자기시험·문서 수치) → 정적 서버 실행 → 실제 요청·핸들러 호출 → 수치 목표 비교. 테스트만으로 통과라고 말하지 않는다."
---

# verify — 실제로 돌려서 확인한다

변경을 끝냈다고 말하기 전에 이 스킬을 쓴다. 절차와 수치는 같은 폴더의 `verify.recipe.json` 에 있다.

## 규칙

1. 레시피의 `build` → `launch` → `checks` 순서대로 **실제로 실행**한다. 단위 테스트 · 타입 검사만으로 대신하지 않는다.
2. 한 번에 돌리려면: `python3 <툴킷>/skills/agentic-repo-standard/scripts/repo_standard.py run --project .`
   (`node` 가 PATH 에 있어야 한다 — `doc_sync` 실물 대조와 잠금 회귀 시험이 node 를 쓴다. 로컬: `/workspace/.node/node-v22.23.5-linux-x64/bin`)
3. **건너뜀(skip)은 통과가 아니다.** 서버가 안 떴거나 확인을 못 했으면 FAIL 로 보고한다.
4. `budgets` 의 숫자 목표(예: `ready_ms`)를 넘으면 FAIL 이다. 못 잰 목표는 «못 쟀다» 고 적는다.
5. 실패하면 고치고 `checks` 를 다시 돌린다. 결과는 `verify-report.json` 에 남는다.

## 이 저장소의 레시피 (`verify.recipe.json`, stack `static`)

| 단계 | 무엇을 실행하나 | 통과 기준 |
|---|---|---|
| build 1 | `node --test tests/*.test.mjs` — 사이트 잠금(비밀번호 문) 회귀 시험 | `# pass 4` · `# fail 0` |
| build 2 | `python3 scripts/gate_selftest.py` — 결함을 넣으면 게이트가 멈추는지(4케이스) | `통과 4 · 실패 0` |
| build 3 | `python3 scripts/verify_doc_sync.py --gate` — 문서–코드 수치(2,735 · 90 · 18) 동기화 | `통과` (어긋남 0) |
| launch | `python3 -m http.server 8141 --bind 127.0.0.1 --directory .` → `http://127.0.0.1:8141/index.html` | 준비 30초 이내 |
| checks | `index-200` · `index-title` · `expand-200` · `manifest-name` · `sw-200` — 정적 화면·앱 설치 파일 | HTTP 200 · 제목 `창기창기의 마이링고` · `short_name` `마이링고` |
| checks | `health-handler` · `config-handler` · `db-guard-nokey` · `db-table-guard` — `/api/*.js` 핸들러를 node 로 직접 import 해 실제 실행 | health 200 `reachable:false` · config 200 `dbReady:false` · db 503(키 없음) · db 404(`pg_class` 차단) |

- **한계(정직 표기)**: 로컬 `python3 -m http.server` 는 Vercel 라우팅(`/api/*`)과 Edge 미들웨어를 실행하지 않는다.
  그래서 `/api/*.js` 핸들러는 node 로 직접 import 해 요청 · 응답을 실제로 돌리고, 미들웨어는 잠금 회귀 시험 4개로 확인한다.
  Vercel 라우팅 · 배포의 진짜 E2E 는 `deploy-prebuilt` 워크플로가 배포 뒤 `https://powerlingo.vercel.app/` → HTTP 200 을 확인하는 단계다.
- `budgets.ready_ms = 2000` — 정적 서버 준비 실측 150 ~ 300 ms(2026-12-25)에 여유를 둔 값. 바꾸면 이유를 한 줄 적는다.
- `budgets.ci_p90_minutes = 5` — 로컬에서 못 재는 목표라 `unmeasured_budgets` 로 남는다(통과로 세지 않음).
  실제 CI 시간은 GitHub Actions 실행 기록에서 확인한다.
