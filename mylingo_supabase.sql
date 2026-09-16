-- ═══════════════════════════════════════════════════════════════════════
--  창기창기의 마이링고 · Supabase 테이블 만들기
--  사용법: Supabase 대시보드 → SQL Editor → New query → 이 파일 전체를 붙여넣고 Run
--  · 처음 실행해도, 이미 entries 테이블이 있어도(이전 시도) 그대로 실행됩니다.
--  · 기존에 저장된 행은 지우지 않습니다. 여러 번 실행해도 안전합니다.
--  · 로그인 없이 쓰는 개인용 앱이므로 anon 키로 읽고 쓸 수 있게 열어 둡니다.
-- ═══════════════════════════════════════════════════════════════════════

-- ───────────────────────────────────────────────────────────────────────
-- 1) entries — 표현 1개 = 행 1개 (앱의 카드 하나가 여기 한 줄)
-- ───────────────────────────────────────────────────────────────────────
create table if not exists public.entries (
  id               uuid        primary key default gen_random_uuid(), -- 앱이 만든 UUID를 그대로 저장
  english          text        not null,                  -- 영어 표현. '/'로 의미단위를 나눈 원문 그대로
  meaning          text        not null default '',       -- 뜻 (첫 줄)
  memo             text        not null default '',       -- 메모 (둘째 줄부터)
  currency         text        not null default 'neutral',-- 사용 빈도: common(자주 씀) · neutral(보통) · dated(옛 표현)
  created_at       timestamptz not null default now(),    -- 입력일 (카드의 "N일 전 추가")
  updated_at       timestamptz not null default now(),    -- 마지막 수정 시각
  review_count     integer     not null default 0,        -- 복습 횟수 (카드를 펼친 횟수)
  practice_count   integer     not null default 0,        -- 연습 횟수 (딕테이션·스피킹)
  play_count       integer     not null default 0,        -- 재생 횟수 (듣기)
  last_reviewed_at timestamptz,                           -- 마지막 복습 시각 ("오래 안 본 표현" 필터 기준)
  pronunciation    jsonb,                                 -- 자동 생성 발음 정보 { v, dict:{단어:{syl,pron}}, fetchedAt }
  context          jsonb                                  -- AI가 만든 앞뒤 문장 { v, source:'ai', provider, model, fetchedAt, before:[{en,ko}], after:[{en,ko}] }
);

-- 이전에 만든 entries 테이블에 빠진 열이 있으면 채워 넣습니다 (이미 있으면 아무 일도 안 함)
alter table public.entries
  add column if not exists english          text        not null default '',
  add column if not exists meaning          text        not null default '',
  add column if not exists memo             text        not null default '',
  add column if not exists currency         text        not null default 'neutral',
  add column if not exists created_at       timestamptz not null default now(),
  add column if not exists updated_at       timestamptz not null default now(),
  add column if not exists review_count     integer     not null default 0,
  add column if not exists practice_count   integer     not null default 0,
  add column if not exists play_count       integer     not null default 0,
  add column if not exists last_reviewed_at timestamptz,
  add column if not exists pronunciation    jsonb,
  add column if not exists context          jsonb;

-- 빈 값 정리 후 기본값·not null 보장 (기존 테이블에도 같은 규칙을 적용)
delete from public.entries where english is null or length(btrim(english)) = 0; -- 영어가 비어 있어 앱에 보이지도 않는 행 정리
update public.entries set meaning = ''              where meaning is null;
update public.entries set memo = ''                 where memo is null;
update public.entries set currency = 'neutral'      where currency is null or currency not in ('common', 'neutral', 'dated');
update public.entries set created_at = now()        where created_at is null;
update public.entries set updated_at = created_at   where updated_at is null;
update public.entries set review_count = 0          where review_count is null or review_count < 0;
update public.entries set practice_count = 0        where practice_count is null or practice_count < 0;
update public.entries set play_count = 0            where play_count is null or play_count < 0;

alter table public.entries
  alter column english        set not null,
  alter column meaning        set default '',        alter column meaning        set not null,
  alter column memo           set default '',        alter column memo           set not null,
  alter column currency       set default 'neutral', alter column currency       set not null,
  alter column created_at     set default now(),     alter column created_at     set not null,
  alter column updated_at     set default now(),     alter column updated_at     set not null,
  alter column review_count   set default 0,         alter column review_count   set not null,
  alter column practice_count set default 0,         alter column practice_count set not null,
  alter column play_count     set default 0,         alter column play_count     set not null;

-- 값 규칙 (다시 실행해도 되게 drop → add)
alter table public.entries drop constraint if exists entries_english_check;
alter table public.entries add  constraint entries_english_check  check (length(btrim(english)) > 0);
alter table public.entries drop constraint if exists entries_currency_check;
alter table public.entries add  constraint entries_currency_check check (currency in ('common', 'neutral', 'dated'));
alter table public.entries drop constraint if exists entries_counts_check;
alter table public.entries add  constraint entries_counts_check   check (review_count >= 0 and practice_count >= 0 and play_count >= 0);

-- 목록은 최신순으로 불러오므로 created_at 인덱스, 필터용 인덱스
create index if not exists entries_created_at_idx       on public.entries (created_at desc);
create index if not exists entries_currency_idx         on public.entries (currency);
create index if not exists entries_last_reviewed_at_idx on public.entries (last_reviewed_at);

comment on table  public.entries                  is '창기창기의 마이링고 — 저장한 영어 표현 (앱의 카드 1개 = 행 1개)';
comment on column public.entries.english          is '영어 표현. / 로 의미단위를 나눈 원문';
comment on column public.entries.currency         is 'common=자주 씀, neutral=보통, dated=옛 표현';
comment on column public.entries.review_count     is '복습 횟수 (카드 펼침)';
comment on column public.entries.practice_count   is '연습 횟수 (딕테이션·스피킹)';
comment on column public.entries.play_count       is '재생 횟수 (듣기)';
comment on column public.entries.last_reviewed_at is '마지막 복습·연습·재생 시각. 7일 넘으면 "오래 안 본 표현"';
comment on column public.entries.pronunciation    is '자동 생성 발음 정보 JSON (음절 수·ARPAbet)';
comment on column public.entries.context          is '(예전 방식) 앞뒤 문장 JSON — 지금은 context_sentences 테이블을 씀. 아래 5)에서 한 번 옮긴 뒤 더 쓰지 않음';

-- ───────────────────────────────────────────────────────────────────────
-- 2) settings — 앱 설정 1개 = 행 1개 (key · value)
--    예) rate(속도) · chunkPause(끊어 듣기) · elevenLabsVoiceId · autoNext · autoContext
--        · aiProvider · aiModel_anthropic/openai/gemini · elevenVoices/aiModels(불러온 목록)
--    API 키와 브라우저 음성(voiceURI)은 기기마다 다르므로 앱이 여기에 올리지 않습니다.
-- ───────────────────────────────────────────────────────────────────────
create table if not exists public.settings (
  key        text        primary key,
  value      jsonb,
  updated_at timestamptz not null default now()
);
comment on table public.settings is '창기창기의 마이링고 — 앱 설정 (key · value JSON). API 키는 저장하지 않음';

-- ───────────────────────────────────────────────────────────────────────
-- 3) updated_at 자동 갱신 — 대시보드에서 직접 고칠 때도 수정 시각이 맞도록
--    (앱이 updated_at을 직접 보내면 그 값을 존중하고, 안 보내면 now()로 채움)
-- ───────────────────────────────────────────────────────────────────────
create or replace function public.mylingo_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  if new.updated_at is not distinct from old.updated_at then
    new.updated_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists entries_touch_updated_at on public.entries;
create trigger entries_touch_updated_at
  before update on public.entries
  for each row execute function public.mylingo_touch_updated_at();

drop trigger if exists settings_touch_updated_at on public.settings;
create trigger settings_touch_updated_at
  before update on public.settings
  for each row execute function public.mylingo_touch_updated_at();

-- ───────────────────────────────────────────────────────────────────────
-- 4) 접근 권한 — 로그인 없이 anon public key로 읽기·쓰기 (개인용)
--    RLS를 켜 두고 anon·authenticated 역할에 전체 허용 정책을 붙입니다.
-- ───────────────────────────────────────────────────────────────────────
alter table public.entries  enable row level security;
alter table public.settings enable row level security;

drop policy if exists "entries_anon_all" on public.entries;
create policy "entries_anon_all" on public.entries
  for all to anon, authenticated
  using (true) with check (true);

drop policy if exists "settings_anon_all" on public.settings;
create policy "settings_anon_all" on public.settings
  for all to anon, authenticated
  using (true) with check (true);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.entries  to anon, authenticated;
grant select, insert, update, delete on public.settings to anon, authenticated;

-- ───────────────────────────────────────────────────────────────────────
-- 5) context_sentences — '대화 속에서 써 보기' 문장 1개 = 행 1개
--    side = before(내 표현 앞에 상대가 하는 말) · after(내 표현 뒤에 상대가 이어가는 말)
--    author = ai(AI가 만든 문장) · user(내가 넣거나 고친 문장)
--    표현(entries)이 지워지면 그 문장들도 함께 지워진다 (on delete cascade)
-- ───────────────────────────────────────────────────────────────────────
create table if not exists public.context_sentences (
  id         uuid        primary key default gen_random_uuid(),
  entry_id   uuid        not null references public.entries(id) on delete cascade,
  side       text        not null,                 -- 'before' | 'after'
  en         text        not null,                 -- 영어 문장
  ko         text        not null default '',      -- 뜻
  author     text        not null default 'user',  -- 'ai' | 'user'
  provider   text        not null default '',      -- AI 문장이면 회사 (anthropic · openai · gemini)
  model      text        not null default '',      -- AI 문장이면 모델
  sort_order integer     not null default 0,       -- 같은 side 안에서의 순서
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.context_sentences drop constraint if exists context_sentences_side_check;
alter table public.context_sentences add  constraint context_sentences_side_check   check (side in ('before', 'after'));
alter table public.context_sentences drop constraint if exists context_sentences_author_check;
alter table public.context_sentences add  constraint context_sentences_author_check check (author in ('ai', 'user'));
alter table public.context_sentences drop constraint if exists context_sentences_en_check;
alter table public.context_sentences add  constraint context_sentences_en_check     check (length(btrim(en)) > 0);
create index if not exists context_sentences_entry_idx on public.context_sentences (entry_id, side, sort_order);

comment on table  public.context_sentences        is '창기창기의 마이링고 — 대화 속에서 써 보기 문장 (표현 1개에 여러 행)';
comment on column public.context_sentences.side   is 'before=내 표현 앞에 상대가 하는 말, after=내 표현 뒤에 상대가 이어가는 말';
comment on column public.context_sentences.author is 'ai=AI가 만든 문장, user=내가 넣거나 고친 문장';

drop trigger if exists context_sentences_touch_updated_at on public.context_sentences;
create trigger context_sentences_touch_updated_at
  before update on public.context_sentences
  for each row execute function public.mylingo_touch_updated_at();

alter table public.context_sentences enable row level security;
drop policy if exists "context_sentences_anon_all" on public.context_sentences;
create policy "context_sentences_anon_all" on public.context_sentences
  for all to anon, authenticated
  using (true) with check (true);
grant select, insert, update, delete on public.context_sentences to anon, authenticated;

-- 예전 방식(entries.context JSON 열)에 들어 있던 문장을 한 번 옮긴다 — 이미 옮긴 문장은 건너뛴다
insert into public.context_sentences (entry_id, side, en, ko, author, provider, model, sort_order, created_at)
select e.id, s.side, btrim(x.value->>'en'), coalesce(x.value->>'ko', ''),
       case when x.value->>'by' = 'user' then 'user' else 'ai' end,
       case when x.value->>'by' = 'user' then '' else coalesce(e.context->>'provider', '') end,
       case when x.value->>'by' = 'user' then '' else coalesce(e.context->>'model', '') end,
       (x.ordinality - 1)::integer,
       coalesce(nullif(e.context->>'fetchedAt', '')::timestamptz, e.updated_at)
from public.entries e
cross join lateral (values ('before'), ('after')) as s(side)
cross join lateral jsonb_array_elements(case when jsonb_typeof(e.context->s.side) = 'array' then e.context->s.side else '[]'::jsonb end) with ordinality as x(value, ordinality)
where e.context is not null
  and coalesce(btrim(x.value->>'en'), '') <> ''
  and not exists (
    select 1 from public.context_sentences c
    where c.entry_id = e.id and c.side = s.side and lower(btrim(c.en)) = lower(btrim(x.value->>'en')));

-- ───────────────────────────────────────────────────────────────────────
-- 6) expansion_steps — '문장 늘리기' 단계 1개 = 행 1개
--    step_no 순서대로 한 문장을 조금씩 늘려 간다. added = 이번 단계에서 새로 붙은 부분(형광펜),
--    tag = 문법 꼬리표(예: "because + 절"), note = 설명(예: "이유 추가 (~하기 때문에)"), ko = 전체 문장 뜻
-- ───────────────────────────────────────────────────────────────────────
create table if not exists public.expansion_steps (
  id         uuid        primary key default gen_random_uuid(),
  entry_id   uuid        not null references public.entries(id) on delete cascade,
  step_no    integer     not null default 1,
  en         text        not null,
  added      text        not null default '',
  tag        text        not null default '',
  note       text        not null default '',
  ko         text        not null default '',
  author     text        not null default 'user',  -- 'ai' | 'user'
  provider   text        not null default '',
  model      text        not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.expansion_steps drop constraint if exists expansion_steps_author_check;
alter table public.expansion_steps add  constraint expansion_steps_author_check check (author in ('ai', 'user'));
alter table public.expansion_steps drop constraint if exists expansion_steps_en_check;
alter table public.expansion_steps add  constraint expansion_steps_en_check     check (length(btrim(en)) > 0);
create index if not exists expansion_steps_entry_idx on public.expansion_steps (entry_id, step_no);
comment on table public.expansion_steps is '창기창기의 마이링고 — 문장 늘리기 단계 (표현 1개에 여러 행, step_no 순)';

drop trigger if exists expansion_steps_touch_updated_at on public.expansion_steps;
create trigger expansion_steps_touch_updated_at
  before update on public.expansion_steps
  for each row execute function public.mylingo_touch_updated_at();

alter table public.expansion_steps enable row level security;
drop policy if exists "expansion_steps_anon_all" on public.expansion_steps;
create policy "expansion_steps_anon_all" on public.expansion_steps
  for all to anon, authenticated
  using (true) with check (true);
grant select, insert, update, delete on public.expansion_steps to anon, authenticated;

-- ───────────────────────────────────────────────────────────────────────
-- 7) API(PostgREST) 스키마 캐시 새로고침 — 실행 직후 앱에서 "테이블이 없어요"가 뜨지 않도록
-- ───────────────────────────────────────────────────────────────────────
notify pgrst, 'reload schema';

-- 확인: 실행 결과 창에 네 테이블의 행 수가 나오면 성공
select 'entries'           as table_name, count(*) as rows from public.entries
union all
select 'context_sentences' as table_name, count(*) as rows from public.context_sentences
union all
select 'expansion_steps'   as table_name, count(*) as rows from public.expansion_steps
union all
select 'settings'          as table_name, count(*) as rows from public.settings;
