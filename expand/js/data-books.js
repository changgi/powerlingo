/* data-books.js — 「파워링고 확장판」의 엄선 카탈로그
   · id   : Project Gutenberg 전자책 번호 (원문 https://www.gutenberg.org/ebooks/{id})
   · lv   : LibriVox 오디오북 번호 (없으면 0 — 원문 읽기만)
   · se   : Standard Ebooks 주소 조각 (없으면 '')
   · level: b 초급 · i 중급 · a 고급
   · theme: story 이야기·모험 · heart 사랑·성장 · mind 생각·에세이 · dark 추리·공포 · world 역사·사회
   모두 2026-12-10에 원문 제목·LibriVox 목차·표지 파일을 실제로 받아 확인한 번호다. */

export const LEVELS = [
  { id: 'b', label: { ko: '초급', en: 'Starter' }, desc: { ko: '짧은 문장, 지금 바로 첫 장', en: 'Short sentences, start tonight' } },
  { id: 'i', label: { ko: '중급', en: 'Reader' }, desc: { ko: '이야기가 굴러가는 재미', en: 'Where the story takes over' } },
  { id: 'a', label: { ko: '고급', en: 'Deep' }, desc: { ko: '문장이 길고 어휘가 두텁다', en: 'Long sentences, rich words' } },
];

export const THEMES = [
  { id: 'story', label: { ko: '이야기·모험', en: 'Story & adventure' } },
  { id: 'heart', label: { ko: '사랑·성장', en: 'Love & growing up' } },
  { id: 'mind', label: { ko: '생각·에세이', en: 'Minds & essays' } },
  { id: 'dark', label: { ko: '추리·공포', en: 'Mystery & gothic' } },
  { id: 'world', label: { ko: '역사·사회', en: 'History & society' } },
];

export const BOOKS = [
  { id: 11, title: "Alice's Adventures in Wonderland", ko: '이상한 나라의 앨리스', author: 'Lewis Carroll', level: 'b', theme: 'story', lv: 200, se: 'lewis-carroll/alices-adventures-in-wonderland/john-tenniel',
    note: { ko: '말장난과 시가 가득한 첫 원서. 한 장이 짧아 오늘 밤에 시작하기 좋다.', en: 'Nonsense, poems and very short chapters — the easiest first book.' } },
  { id: 12, title: 'Through the Looking-Glass', ko: '거울 나라의 앨리스', author: 'Lewis Carroll', level: 'b', theme: 'story', lv: 443, se: 'lewis-carroll/through-the-looking-glass/john-tenniel',
    note: { ko: '거꾸로 된 세계에서 문장도 뒤집힌다. 시제와 부정 표현이 몸에 붙는다.', en: 'A backwards world that quietly drills tense and negation.' } },
  { id: 16, title: 'Peter Pan', ko: '피터 팬', author: 'J. M. Barrie', level: 'b', theme: 'story', lv: 816, se: '',
    note: { ko: '구어체 대사가 많다. “Would you like…?” 같은 청유·가정 표현을 익히기 좋다.', en: 'Lots of spoken dialogue: requests, invitations, make-believe.' } },
  { id: 45, title: 'Anne of Green Gables', ko: '초록 지붕 집의 앤', author: 'L. M. Montgomery', level: 'b', theme: 'heart', lv: 146, se: 'l-m-montgomery/anne-of-green-gables',
    note: { ko: '감정을 길게 말하는 소녀의 문장. 형용사와 감정 어휘가 살아난다.', en: 'A talkative girl who teaches you adjectives for feelings.' } },
  { id: 46, title: 'A Christmas Carol', ko: '크리스마스 캐럴', author: 'Charles Dickens', level: 'b', theme: 'heart', lv: 140, se: 'charles-dickens/a-christmas-carol',
    note: { ko: '다섯 장짜리 겨울 이야기. 디킨스의 리듬을 짧게 맛본다.', en: 'Five staves of Dickens — his rhythm in one short winter night.' } },
  { id: 113, title: 'The Secret Garden', ko: '비밀의 화원', author: 'Frances Hodgson Burnett', level: 'b', theme: 'heart', lv: 56, se: 'frances-hodgson-burnett/the-secret-garden',
    note: { ko: '요크셔 사투리가 조금 섞이지만 장면 묘사가 쉽다. 자연 어휘가 넓어진다.', en: 'Simple scene-painting with a little Yorkshire dialect.' } },
  { id: 2591, title: "Grimms' Fairy Tales", ko: '그림 동화', author: 'Brothers Grimm', level: 'b', theme: 'story', lv: 375, se: '',
    note: { ko: '한 편이 두세 쪽. 옛말투 동사 과거형을 부담 없이 반복 학습한다.', en: 'One tale per sitting — old past tenses by repetition.' } },

  { id: 1661, title: 'The Adventures of Sherlock Holmes', ko: '셜록 홈즈의 모험', author: 'Arthur Conan Doyle', level: 'i', theme: 'dark', lv: 314, se: 'arthur-conan-doyle/the-adventures-of-sherlock-holmes',
    note: { ko: '추리의 문장은 짧고 논리적이다. 사실을 서술하는 영어의 기본형.', en: 'Detection prose: short, factual, a model of explanation.' } },
  { id: 1342, title: 'Pride and Prejudice', ko: '오만과 편견', author: 'Jane Austen', level: 'i', theme: 'heart', lv: 253, se: 'jane-austen/pride-and-prejudice',
    note: { ko: '정중한 대화 속에 뜻이 뒤집힌다. 아이러니와 완곡어법의 교과서.', en: 'Politeness with a blade inside — irony and understatement.' } },
  { id: 120, title: 'Treasure Island', ko: '보물섬', author: 'Robert Louis Stevenson', level: 'i', theme: 'story', lv: 449, se: 'robert-louis-stevenson/treasure-island',
    note: { ko: '모험 서사의 표준. 방향·거리·항해 어휘가 반복된다.', en: 'The template for adventure: directions, distances, ships.' } },
  { id: 35, title: 'The Time Machine', ko: '타임머신', author: 'H. G. Wells', level: 'i', theme: 'mind', lv: 817, se: 'h-g-wells/the-time-machine',
    note: { ko: '가정법과 미래 시제가 끊임없이 나온다. 짧고 사색적이다.', en: 'Conditionals and futures, short and speculative.' } },
  { id: 36, title: 'The War of the Worlds', ko: '우주전쟁', author: 'H. G. Wells', level: 'i', theme: 'story', lv: 436, se: '',
    note: { ko: '군사·재난 어휘와 수동태가 많다. 긴장을 만드는 문장 훈련.', en: 'Disaster and military vocabulary; passive voice under pressure.' } },
  { id: 43, title: 'Strange Case of Dr Jekyll and Mr Hyde', ko: '지킬 박사와 하이드', author: 'Robert Louis Stevenson', level: 'i', theme: 'dark', lv: 417, se: '',
    note: { ko: '세 문장이면 끝나는 장면이 많다. 공포를 만드는 동사의 힘.', en: 'Terror built out of verbs in very short scenes.' } },
  { id: 84, title: 'Frankenstein', ko: '프랑켄슈타인', author: 'Mary Shelley', level: 'i', theme: 'dark', lv: 381, se: 'mary-shelley/frankenstein',
    note: { ko: '편지 형식의 긴 문장. 감정과 책임을 말하는 어휘가 두텁다.', en: 'Epistolary sentences about ambition, guilt and duty.' } },
  { id: 174, title: 'The Picture of Dorian Gray', ko: '도리언 그레이의 초상', author: 'Oscar Wilde', level: 'i', theme: 'dark', lv: 365, se: 'oscar-wilde/the-picture-of-dorian-gray',
    note: { ko: '경구(epigram)의 보고. 한 문장이 인용이 되는 문체를 배운다.', en: 'Every other line is a quotable epigram.' } },
  { id: 768, title: 'Wuthering Heights', ko: '폭풍의 언덕', author: 'Emily Brontë', level: 'i', theme: 'heart', lv: 911, se: 'emily-bronte/wuthering-heights',
    note: { ko: '거친 날씨와 감정의 어휘. 서술이 중첩되는 구조가 도전이다.', en: 'Weather and feeling in one vocabulary; nested narration.' } },
  { id: 514, title: 'Little Women', ko: '작은 아씨들', author: 'Louisa May Alcott', level: 'i', theme: 'heart', lv: 628, se: 'louisa-may-alcott/little-women',
    note: { ko: '가족 대화의 교과서. 일상 동사구가 가장 자연스럽게 나온다.', en: 'Family talk — the most natural everyday phrasal verbs.' } },
  { id: 1260, title: 'Jane Eyre', ko: '제인 에어', author: 'Charlotte Brontë', level: 'i', theme: 'heart', lv: 133, se: 'charlotte-bronte/jane-eyre',
    note: { ko: '1인칭 서술로 자존을 말한다. 관계·감정·의지의 어휘.', en: 'First-person dignity: relationship, feeling, will.' } },
  { id: 219, title: 'Heart of Darkness', ko: '어둠의 심연', author: 'Joseph Conrad', level: 'i', theme: 'mind', lv: 64, se: 'joseph-conrad/short-fiction',
    note: { ko: '문장이 길고 형용사가 겹친다. 끈질긴 독해 훈련용.', en: 'Long, layered sentences — a workout for close reading.' } },
  { id: 64317, title: 'The Great Gatsby', ko: '위대한 개츠비', author: 'F. Scott Fitzgerald', level: 'i', theme: 'heart', lv: 16113, se: 'f-scott-fitzgerald/the-great-gatsby',
    note: { ko: '짧지만 문장이 화려하다. 은유와 색채 어휘를 모으기 좋다.', en: 'Short, but every sentence glitters with metaphor.' } },
  { id: 1952, title: 'The Yellow Wallpaper', ko: '노란 벽지', author: 'Charlotte Perkins Gilman', level: 'i', theme: 'dark', lv: 0, se: '',
    note: { ko: '이십 쪽 남짓의 일기체. 서술자의 시선이 흔들리는 걸 느낀다.', en: 'A short diary whose narrator slowly comes apart.' } },
  { id: 2680, title: 'Meditations', ko: '명상록', author: 'Marcus Aurelius', level: 'i', theme: 'mind', lv: 1095, se: '',
    note: { ko: '한 단락이 한 생각. 자기에게 말하는 명령형 문장을 익힌다.', en: 'One paragraph, one thought; imperatives aimed at oneself.' } },
  { id: 23, title: 'Narrative of the Life of Frederick Douglass', ko: '프레더릭 더글러스의 생애', author: 'Frederick Douglass', level: 'i', theme: 'world', lv: 1123, se: '',
    note: { ko: '명료한 증언의 문장. 사실을 단호하게 쓰는 법을 배운다.', en: 'Clear testimony — how to state facts without flinching.' } },
  { id: 205, title: 'Walden', ko: '월든', author: 'Henry David Thoreau', level: 'i', theme: 'mind', lv: 549, se: '',
    note: { ko: '자연을 관찰하는 문장의 밀도. 추상명사가 많아 중급의 관문.', en: 'Dense observation of nature; abstract nouns everywhere.' } },

  { id: 2701, title: 'Moby Dick; Or, The Whale', ko: '모비 딕', author: 'Herman Melville', level: 'a', theme: 'story', lv: 753, se: 'herman-melville/moby-dick',
    note: { ko: '설교·백과·서사가 뒤섞인 바다. 문장의 최대치를 경험한다.', en: 'Sermon, encyclopedia and epic in one ocean.' } },
  { id: 98, title: 'A Tale of Two Cities', ko: '두 도시 이야기', author: 'Charles Dickens', level: 'a', theme: 'world', lv: 510, se: '',
    note: { ko: '혁명기의 정치·법률 어휘. 대구와 반복의 수사법.', en: 'Revolutionary politics and law, told in balanced clauses.' } },
  { id: 1400, title: 'Great Expectations', ko: '위대한 유산', author: 'Charles Dickens', level: 'a', theme: 'heart', lv: 2591, se: 'charles-dickens/great-expectations',
    note: { ko: '성장과 계급. 긴 문장 안에서 시점이 미묘하게 움직인다.', en: 'Class and becoming: long sentences that shift point of view.' } },
  { id: 1399, title: 'Anna Karenina', ko: '안나 카레니나', author: 'Leo Tolstoy', level: 'a', theme: 'heart', lv: 4461, se: '',
    note: { ko: '인물의 내면을 따라가는 자유간접화법. 관계 어휘의 총합.', en: 'Free indirect style; the whole vocabulary of intimacy.' } },
  { id: 1184, title: 'The Count of Monte Cristo', ko: '몬테크리스토 백작', author: 'Alexandre Dumas', level: 'a', theme: 'story', lv: 47, se: '',
    note: { ko: '분량은 길지만 사건이 빠르다. 복수와 계획의 동사가 반복된다.', en: 'Long but fast: the verbs of plotting and revenge.' } },
  { id: 2554, title: 'Crime and Punishment', ko: '죄와 벌', author: 'Fyodor Dostoevsky', level: 'a', theme: 'dark', lv: 755, se: '',
    note: { ko: '내면 독백이 길다. 심리·도덕 어휘를 깊게 판다.', en: 'Long interior monologue — the vocabulary of conscience.' } },
  { id: 28054, title: 'The Brothers Karamazov', ko: '카라마조프가의 형제들', author: 'Fyodor Dostoevsky', level: 'a', theme: 'mind', lv: 743, se: '',
    note: { ko: '신과 자유를 두고 벌이는 대화. 논증하는 영어의 표본.', en: 'Arguments about God and freedom — reasoning in English.' } },
  { id: 1727, title: 'The Odyssey', ko: '오디세이아', author: 'Homer', level: 'a', theme: 'story', lv: 65, se: '',
    note: { ko: '번역문의 장중한 리듬. 신화·항해 어휘와 수사법.', en: 'The stately rhythm of translation; myth and seafaring.' } },
  { id: 6130, title: 'The Iliad', ko: '일리아스', author: 'Homer', level: 'a', theme: 'story', lv: 690, se: '',
    note: { ko: '전투 장면의 반복 구조. 같은 사건을 다르게 말하는 법.', en: 'Battle scenes retold with variation — formulaic style.' } },
  { id: 1232, title: 'The Prince', ko: '군주론', author: 'Niccolò Machiavelli', level: 'a', theme: 'world', lv: 368, se: '',
    note: { ko: '짧은 장에 원칙 하나. 주장-근거-사례의 문장 구조.', en: 'One principle per short chapter: claim, reason, example.' } },
  { id: 1497, title: 'The Republic', ko: '국가', author: 'Plato', level: 'a', theme: 'mind', lv: 0, se: '',
    note: { ko: '대화로 논리를 세우는 법. “Would you say…?”로 시작하는 반박.', en: 'Logic built by dialogue, one refutation at a time.' } },
  { id: 1228, title: 'On the Origin of Species', ko: '종의 기원', author: 'Charles Darwin', level: 'a', theme: 'world', lv: 0, se: '',
    note: { ko: '관찰을 쌓아 결론에 이르는 과학 문장의 원형.', en: 'The original scientific argument from observation.' } },
  { id: 2600, title: 'War and Peace', ko: '전쟁과 평화', author: 'Leo Tolstoy', level: 'a', theme: 'world', lv: 722, se: '',
    note: { ko: '역사와 개인을 함께 놓는 서술. LibriVox는 권별로 나뉘어 있다.', en: 'History and individuals side by side (LibriVox is per volume).' } },
];

/* 표지 — Project Gutenberg 이 제공하는 중간 크기 표지(2026-12-10 전수 200 확인) */
export const coverOf = id => `https://www.gutenberg.org/cache/epub/${id}/pg${id}.cover.medium.jpg`;
export const gutUrl = id => `https://www.gutenberg.org/ebooks/${id}`;
export const seUrl = slug => `https://standardebooks.org/ebooks/${slug}`;
export const lvUrl = id => `https://librivox.org/`;
export const byId = id => BOOKS.find(b => Number(b.id) === Number(id)) || null;

export const minutesOf = b => (b.lv ? 0 : 0);

/* LibriVox 총 재생시간 문자열("2:58:51") → 분 */
export const parseClock = s => {
  const m = String(s || '').trim().match(/^(?:(\d+):)?(\d+):(\d+)$/);
  if (!m) return 0;
  return (Number(m[1] || 0) * 60) + Number(m[2]) + Math.round(Number(m[3]) / 60);
};
