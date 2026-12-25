# 주간 유지보수 (WEEKLY_MAINTENANCE.md) — powerlingo

> 매주 한 번, 사람이 아니라 **에이전트가 돌려도 되는** 점검 목록. 결과는 숫자로 적는다(예: "index.html 302 KB → 300 KB").
> 규칙: 읽고 재는 것만 자동으로 한다. **커밋 · 푸시 · 배포 · 삭제는 사람의 승인 뒤에** 한다.
> 최종 갱신: 2026-12-25 · 기준값은 2026-12-25 실측

## 체크리스트

- [ ] **죽은 코드(dead code)** — 아무도 부르지 않는 함수 · 파일 · 내보내기. `api/` 8개 파일(`_lib` · `health` · `config` · `db` · `tts` · `voices` · `usage` · `context` · `ext`)의 `export` 를 `index.html` · `expand/js/*` 에서 grep 해 0건 확인
- [ ] **안 쓰는 의존성** — `package.json` 에 `dependencies` 0개(런타임 의존 없음) 유지 확인. 새 패키지가 들어오면 `node_modules` · `package-lock.json` 유무와 함께 보고
- [ ] **불안정 테스트(flaky)** — `node --test tests/*.test.mjs` 를 3번 돌려 3번 모두 `# pass 4` · `# fail 0` 인지 확인(2026-12-25: 0.84 s · 3/3 예정)
- [ ] **CI 시간** — `test`(잠금 회귀 시험 + gitleaks) 와 `deploy-prebuilt`(gitleaks → gate_selftest → doc_sync → vercel build/deploy → 라이브 200)의 최근 실행 초와 지난주 대비 증감
- [ ] **번들 · 저장소 용량** — `index.html` 302,163 B · `expand/css/expand.css` 47,342 B · `expand/js/data-gloss.js` 크기 · 저장소 6.7 MB · 큰 파일 TOP 5
- [ ] **문서 최신화** — `python3 scripts/verify_doc_sync.py --gate` 어긋남 0 확인. README · PRODUCT.md · DESIGN.md · SECURITY.md 의 수치(2,735 · 90 · 18)와 명령이 코드와 맞나
- [ ] **의존성 · 보안** — `npm audit` 해당 없음(의존성 0) · gitleaks 최근 실행 success · 환경변수 키 목록이 `.env.example` 과 같나(`SUPABASE_SERVICE_ROLE_KEY` 필수) · `/api/config` 가 키를 돌려주지 않나
- [ ] **남겨 둔 표시** — 저장소 전체 `TODO` · `FIXME` · `임시` 주석 개수(`grep -rn "TODO\|FIXME" --include=*.js --include=*.html .`)와 늘어난 것
- [ ] **크래시 · 오류 로그** — Vercel 함수 오류(502 · 503)와 라이브 `/api/health` 의 `reachable` 값. `reachable:false` 가 이어지면 Supabase 프로젝트 · `SUPABASE_URL` · `SUPABASE_SERVICE_ROLE_KEY` 확인
- [ ] **표준 게이트** — `python3 <툴킷>/skills/agentic-repo-standard/scripts/repo_standard.py lint --project .` PASS 100.0 · `run --project .` PASS(준비 2,000 ms 이하 · 확인 전부 OK)

## 보고 형식

| 항목 | 지난주 | 이번 주 | 조치(했나 / 사람이 정할 것) |
|---|---|---|---|
| 예: index.html KB | 302 | 300 | 정리함 |
| 예: CI `deploy-prebuilt` 초 | 78 | 74 | — |
