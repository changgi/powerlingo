# powerlingo (창기창기의 마이링고) — 디자인 규칙 (DESIGN.md)

> 화면의 색 · 글꼴 · 간격 · 컴포넌트를 이 문서의 토큰만으로 정한다. 상세 점검은 `design-md` 스킬을 쓴다.
> 최종 갱신: 2026-12-25 · 토큰 출처: `index.html` `:root` · `expand/css/expand.css` `:root` · `middleware.js` 로그인 화면

## 색 (Color)

- **본 화면 (`index.html` `:root`)**: 배경 `--bg #FFFFFF` · 글자 `--text #111827` · 보조 `--muted #5A6472` ·
  흐린 글자 `--faint #6B7280` · 선 `--line #E5E7EB` · 면 `--soft #F3F4F6` · 패널 `--panel #FAFAFA` ·
  모서리 `--r 10px`.
- **강조 5색**: `--c1 #1D4ED8`(파랑, 기본) · `--c2 #047857`(초록) · `--c3 #B45309`(호박) · `--c4 #7C3AED`(보라) ·
  `--c5 #0F766E`(청록). **상태**: `--ok #047857` / `--ok-bg #ECFDF5` · `--bad #B91C1C` / `--bad-bg #FEF2F2` ·
  `--warn #B45309` / `--warn-bg #FFFBEB` · 형광 `--hl #FEF3C7`.
- **노트 테마 (`body.note`)**: 배경 `#FBF8F1` · `--muted #5B5245` · `--faint #6E675C`. 종이 결 `.grain` 은 글자
  뒤가 아니라 화면 위 레이어(z-index 0, pointer-events none)에 얹어 글자 대비를 흐리지 않는다.
- **확장판 (`expand/css/expand.css` `:root`)**: `--paper #FBF8F1` · `--card #FFFFFF` · `--soft #F4F0E7` ·
  `--ink #1B1B1F` · `--ink-2 #3F3F46` · `--muted #5D5D66` · `--line #E2DCCF` · `--line-2 #EFEAE0` ·
  `--accent #1D4ED8` · `--accent-ink #16379B` · `--accent-soft #EAF0FF` · `--ok #04624A` · `--ok-soft #E7F5EE` ·
  `--warn #8A3E06` · `--warn-soft #FDF0E4` · `--rose #9F1239` · `--rose-soft #FBE9EE` · `--hl #F1E6C4` ·
  `--hl-2 #FCE8A6` · 모서리 `--r 16px` · `--r-sm 12px` · `--shadow 0 1px 2px rgba(27,27,31,.05), 0 10px 26px -16px rgba(27,27,31,.25)`.
- **비밀번호 화면 (`middleware.js` loginPage)**: 독립 HTML — 배경 `#F7F7F5` · 글자 `#1F2937` · 선 `#E5E7EB` ·
  보조 `#6B7280` · 버튼 `#111827`/흰 글자 · 오류 `#B91C1C`.
- 새 색은 토큰 표에 먼저 넣는다. 화면 코드에 색값을 직접 쓰지 않는다.

## 글꼴 (Font)

- **본 화면**: 제목은 손글씨 `Gaegu`(400 · 700, h1 29px), 영문 표현 `.en` 19px/700, 본문은 시스템 산세리프
  (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`)
  16px · 줄높이 1.5, 인용 · 설명에 `Nanum Myeongjo`(400 · 700, 세리프).
- **자체 호스팅**: `fonts/fonts.css` — woff2 4개(Nanum Myeongjo 400 · 700, Gaegu 400 · 700), `font-display: swap`.
  외부 CDN 요청 0.
- **확장판**: `--serif "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, "Times New Roman", serif` ·
  `--sans` 시스템 산세리프 + `Noto Sans KR`.
- 크기 단계: 16px 본문 · 19px 영어 표현 · 29px 손글씨 제목 · 12 ~ 14px 보조(`.site-foot`, 칩 · 배지 11px).

## 간격 (Spacing)

- **4px 배수**를 기본으로 쓴다(카드 간격 12 ~ 16px, 패딩 14 ~ 16px, 모서리 10px · 확장판 16/12px).
- **한 줄 폭**: `.app{max-width:640px; margin:0 auto; padding:0 16px 96px}` — 하단 96px 는 고정 오디오 독 ·
  안전 영역 여유. 확장판 하단 독은 `--dock-h` 로 높이를 잡는다.
- **반응형**: `@media (min-width:600px)` · `(min-width:641px)` · `(min-width:680px)` 에서 2단으로 펼치고,
  640px 이하는 한 단으로 접는다. 시트 `.sheet` 는 `max-height:92dvh` + `env(safe-area-inset-bottom)`.
- 터치 영역: 주요 버튼 · 검색칸 · 꼬리말 링크 최소 높이 44px.

## 컴포넌트 (Component)

- **표현 카드**: 영어 표현 `.en` 19px/700 → 품사 · 뜻 · 예문 · 빈도 배지. 카드 동작은 `.card-actions .icon-btn`
  (40×40 + 바깥 여백), 기본 44×44 `.icon-btn`(선 아이콘 `svg.i` 20px · stroke 1.8).
- **검색 · 필터 칸**: `height:44px`, `border:1px solid var(--line)`, `border-radius:var(--r)`, 포커스 시 강조 테두리.
- **칩 · 배지**: 빈도 · 연습 칩(글자와 선 아이콘 — 이모지 없음), `.badge.common` `#FFF1E6/#C2410C` · `.badge.dated` `#EEF2F7/#475569`.
- **시트 · 토스트**: `.sheet`(상단 모서리 16px, 흰 바탕) · `.toast`(상단 고정, `--text` 바탕/흰 글자, 모서리 10px).
- **확장판**: 리더 · 낱말 패널 · 문장 해설 · 오디오 독(`--dock-h`, 0.75× ~ 1.5×, A–B 반복) · 플래시카드 ·
  4지선다 카드 · 받아쓰기 칸 — 모두 `--card` + `--line` + `--r-sm/--r`.
- **상태**: 기본 → `:hover`(강조색 · 밑줄) → `:focus-visible` → 오류(서버 JSON `{error}` · `detail.message` 를 그대로 화면에 표시).

## 접근성 (Accessibility)

- **WCAG AA 대비 실측(2026-12-25)** — `--text`/`--bg` 17.74:1 · `--muted`/`--bg` 6.00:1 · `--faint`/`--bg` 4.83:1 ·
  `--c1`/`--bg` 6.70:1 · `--bad`/`--bad-bg` 5.91:1 · 노트 테마 `#111827`/`#FBF8F1` 16.73:1 · muted 7.23:1 · faint 5.27:1 ·
  확장판 ink/paper 16.19:1 · muted 6.14:1 · accent 6.32:1 · rose/rose-soft 6.87:1. 본문 글자는 4.5:1 을 넘긴다.
- **키보드**: `:focus-visible{outline:2px solid var(--c1); outline-offset:2px}` · 리더 낱말 이동은 roving tabindex
  (한 번에 한 낱말만 Tab, 나머지 -1) · `←`/`→` 낱말 이동 · `Enter` 해설 · `Esc` 닫기.
- **모션**: `prefers-reduced-motion: reduce` 에서 전환 · 애니메이션을 끈다.
- **터치**: 아이콘 버튼 · 검색칸 · 꼬리말 링크 44px. 390px 화면에서 44px 미달 0(README 2026-12-11 검증).
- **언어 · 대체 텍스트**: KO / EN 전환(`?lang=ko|en`, `i18n.js`), 아이콘 · 표지에 `alt`, `lang` 속성 유지.
