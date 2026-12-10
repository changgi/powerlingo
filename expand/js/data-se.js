/* data-se.js — Standard Ebooks 판본 정보
   2026-12-11에 각 책의 공개 페이지에서 표지·요약·분량·판 연도를 직접 받아 적었다.
   화면을 열 때 다시 부르지 않는다(서버 함수 호출 0). 표지는 Standard Ebooks(CC0) 파일을 360×540으로 줄여 이 저장소에 두었다. */

export const SE_META = {
  'lewis-carroll/alices-adventures-in-wonderland/john-tenniel': {
    cover: '/expand/img/se/lewis-carroll__alices-adventures-in-wonderland__john-tenniel.jpg',
    abstract: 'A young girl follows a white rabbit into a strange land of poetry, humor, and whimsy.',
    words: 26738, published: '2014-05-25', lang: 'en-GB',
  },
  'lewis-carroll/through-the-looking-glass/john-tenniel': {
    cover: '/expand/img/se/lewis-carroll__through-the-looking-glass__john-tenniel.jpg',
    abstract: 'In a follow-up to her adventures in Wonderland, Alice finds herself in a mirror image of the whimsical land where she becomes a queen in her own right.',
    words: 29778, published: '2017-10-31', lang: 'en-GB',
  },
  'l-m-montgomery/anne-of-green-gables': {
    cover: '/expand/img/se/l-m-montgomery__anne-of-green-gables.jpg',
    abstract: 'A coming-of-age story of a young girl growing up on a farm on Prince Edward Island.',
    words: 102897, published: '2019-10-31', lang: 'en-GB',
  },
  'charles-dickens/a-christmas-carol': {
    cover: '/expand/img/se/charles-dickens__a-christmas-carol.jpg',
    abstract: 'A miserly moneylender is visited by four ghosts who help him see how to honor Christmas in his heart all year round.',
    words: 28626, published: '2018-04-14', lang: 'en-GB',
  },
  'frances-hodgson-burnett/the-secret-garden': {
    cover: '/expand/img/se/frances-hodgson-burnett__the-secret-garden.jpg',
    abstract: 'A young girl is moved to the English countryside where she starts restoring a neglected garden, and uncovers secrets in the process.',
    words: 80949, published: '2016-09-28', lang: 'en-US',
  },
  'arthur-conan-doyle/the-adventures-of-sherlock-holmes': {
    cover: '/expand/img/se/arthur-conan-doyle__the-adventures-of-sherlock-holmes.jpg',
    abstract: 'The world’s first consulting detective investigates a variety of intriguing cases in the first Holmes short story collection.',
    words: 104582, published: '2018-05-08', lang: 'en-GB',
  },
  'jane-austen/pride-and-prejudice': {
    cover: '/expand/img/se/jane-austen__pride-and-prejudice.jpg',
    abstract: 'A Regency-era novel of manners in which five women try to adjust to their new neighbor, an eligible gentleman.',
    words: 121970, published: '2014-05-25', lang: 'en-GB',
  },
  'robert-louis-stevenson/treasure-island': {
    cover: '/expand/img/se/robert-louis-stevenson__treasure-island.jpg',
    abstract: 'A young boy finds adventure on the high seas as he battles bloodthirsty pirates in search of a long-lost treasure.',
    words: 68365, published: '2015-04-15', lang: 'en-US',
  },
  'h-g-wells/the-time-machine': {
    cover: '/expand/img/se/h-g-wells__the-time-machine.jpg',
    abstract: 'A mysterious inventor travels to a land far off in time.',
    words: 32429, published: '2014-05-25', lang: 'en-GB',
  },
  'mary-shelley/frankenstein': {
    cover: '/expand/img/se/mary-shelley__frankenstein.jpg',
    abstract: 'A tragic scientist creates a monster in his laboratory.',
    words: 77898, published: '2015-05-12', lang: 'en-GB',
  },
  'oscar-wilde/the-picture-of-dorian-gray': {
    cover: '/expand/img/se/oscar-wilde__the-picture-of-dorian-gray.jpg',
    abstract: 'A Victorian dandy turns to a life of debauchery after a magical portrait stops him from aging.',
    words: 79057, published: '2014-05-25', lang: 'en-GB',
  },
  'emily-bronte/wuthering-heights': {
    cover: '/expand/img/se/emily-bronte__wuthering-heights.jpg',
    abstract: 'An adopted child ends up tearing apart families in a quest for power and revenge.',
    words: 116443, published: '2018-07-18', lang: 'en-GB',
  },
  'louisa-may-alcott/little-women': {
    cover: '/expand/img/se/louisa-may-alcott__little-women.jpg',
    abstract: 'Four young sisters grow to adulthood in a northeastern town during the American Civil War.',
    words: 186406, published: '2016-05-06', lang: 'en-US',
  },
  'charlotte-bronte/jane-eyre': {
    cover: '/expand/img/se/charlotte-bronte__jane-eyre.jpg',
    abstract: 'A woman is hired by the mysterious master of Thornfield Hall as a governess for his young ward.',
    words: 186957, published: '2019-11-10', lang: 'en-GB',
  },
  'joseph-conrad/short-fiction': {
    cover: '/expand/img/se/joseph-conrad__short-fiction.jpg',
    abstract: 'The complete short fiction of Joseph Conrad.',
    words: 454904, published: '2026-10-27', lang: 'en-US',
  },
  'f-scott-fitzgerald/the-great-gatsby': {
    cover: '/expand/img/se/f-scott-fitzgerald__the-great-gatsby.jpg',
    abstract: 'The decadent and mysterious Jay Gatsby pursues the American Dream in Jazz Age New York.',
    words: 48465, published: '2021-01-01', lang: 'en-GB',
  },
  'herman-melville/moby-dick': {
    cover: '/expand/img/se/herman-melville__moby-dick.jpg',
    abstract: 'Captain Ahab, having lost his leg to the white whale Moby Dick, travels the world on a quest for vengeance.',
    words: 211202, published: '2018-03-27', lang: 'en-US',
  },
  'charles-dickens/great-expectations': {
    cover: '/expand/img/se/charles-dickens__great-expectations.jpg',
    abstract: 'An orphan boy living in Victorian England begins his life in extreme poverty and goes on to experience good fortune, love, rejection, wealth, and social challenges as he grows into adulthood.',
    words: 185414, published: '2019-12-23', lang: 'en-GB',
  },
};

export const seMeta = slug => SE_META[slug] || null;
