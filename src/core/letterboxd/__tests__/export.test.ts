import { runNow } from '../../import/slices';
import { csv, bytes, exportZip, HEADS, type MadeExport } from '../__fixtures__/makeExport';
import { exportProblem, filmsOf, MOST_FILMS, readExport } from '../export';
import { FILM_LIMITS, readFilmLink, readReview, readStars, SHORTENED, titleKey } from '../film';

const TODAY = '2026-12-29';
const open = (made: MadeExport) => runNow(readExport([{ name: 'letterboxd-madeup-2026-12-29.zip', bytes: exportZip(made) }]));
const read = (made: MadeExport) => runNow(filmsOf(open(made), TODAY));
const one = (made: MadeExport) => read(made).films[0];
const PAGE = 'https://boxd.it/abc';

it('puts the five files together, one film once', () => {
  const { films, lines } = read({
    watched: [['2024-01-01', 'Heat', 1995, PAGE], ['2024-01-01', 'Alien', 1979, 'https://boxd.it/al']],
    diary: [
      ['2025-03-02', 'Heat', 1995, 'https://boxd.it/mine1', 4, '', 'crime', '2025-03-01'],
      ['2023-05-02', 'Heat', 1995, 'https://boxd.it/mine2', 3, 'Yes', 'crime, "big screen"', '2023-05-01'],
    ],
    ratings: [['2025-03-02', 'Heat', 1995, PAGE, 4.5]],
    reviews: [['2025-03-02', 'Heat', 1995, 'https://boxd.it/mine1', 4, '', 'Coffee.\n\nThen <i>guns</i> &amp; more.', 'crime', '2025-03-01']],
    watchlist: [['2026-01-01', 'Stalker', 1979, 'https://boxd.it/st']],
  });
  expect(films).toEqual([
    {
      title: 'Heat', year: 1995, link: PAGE, seen: true, days: ['2023-05-01', '2025-03-01'], stars: 4.5,
      review: 'Coffee.\n\nThen guns & more.', tags: ['crime', '"big screen"'],
    },
    { title: 'Alien', year: 1979, link: 'https://boxd.it/al', seen: true, days: [] },
    { title: 'Stalker', year: 1979, link: 'https://boxd.it/st', seen: false, days: [] },
  ]);
  expect(lines).toEqual({ watched: 2, diary: 2, ratings: 1, reviews: 1, watchlist: 1 });
});

it('leaves alone what has the same name in another folder, and finds everything one folder down', () => {
  const heat = ['2024-01-01', 'Heat', 1995, PAGE];
  const extra = { 'deleted/diary.csv': csv([HEADS.diary, ['2024-01-01', 'Gone', 2000, PAGE, 1, '', '', '2024-01-01']]), 'profile.csv': 'Date Joined\r\n2020-01-01\r\n' };
  expect(read({ watched: [heat], extra }).films.map(({ title }) => title)).toEqual(['Heat']);
  expect(read({ watched: [heat], extra, folder: 'letterboxd-madeup/' }).films.map(({ title }) => title)).toEqual(['Heat']);
});

it('knows files on their own by their headings, whatever they are called, in any order of columns', () => {
  const file = (name: string, text: string) => runNow(readExport([{ name, bytes: bytes(text) }]))[0].part;
  expect(file('diary (1).csv', csv([HEADS.diary]))).toBe('diary');
  expect(file('x.csv', csv([HEADS.reviews]))).toBe('reviews');
  expect(file('x.csv', csv([['Rating', 'Extra', 'Name', 'Letterboxd URI']]))).toBe('ratings');
  expect(file('Watchlist-2.csv', csv([HEADS.watchlist]))).toBe('watchlist');
  expect(file('watched.csv', csv([HEADS.watched]))).toBe('watched');
  expect(file('films.csv', csv([HEADS.watched]))).toBeNull();
});

it('refuses what is not from Letterboxd', () => {
  const problem = (name: string, data: Uint8Array) => {
    try {
      runNow(readExport([{ name, bytes: data }]));
    } catch (error) {
      return (error as { problem: string }).problem;
    }
  };
  expect(problem('a.zip', exportZip({ extra: { 'readme.txt': 'hello' } }))).toBe('not-letterboxd');
  expect(problem('a.csv', bytes('Film,Stars\nHeat,5\n'))).toBe('not-letterboxd');
  expect(problem('a.png', new Uint8Array([137, 80, 78, 71, 0, 0]))).toBe('not-letterboxd');
  expect(problem('a.zip', new Uint8Array([0x50, 0x4b, 3, 4, 0, 0]))).toBe('damaged');
  expect(problem('a.zip', new Uint8Array(6 * 1024 * 1024))).toBe('too-big');
  // 30 MB of nothing, folded up small.
  expect(problem('a.zip', exportZip({ extra: { 'watched.csv': 'a'.repeat(30 * 1024 * 1024) } }))).toBe('unpacks-too-big');
  for (const kind of ['not-letterboxd', 'too-big', 'empty', 'unsafe', 'unpacks-too-big'] as const) {
    expect(exportProblem(kind).advice).not.toMatch(/Excel|cells/);
  }
});

it('counts what makes no sense and carries on', () => {
  const library = read({
    diary: [
      ['x', 'Heat', 1995, '', 7, '', '', '2031-01-01'], ['x', '', 1995, '', 4, '', '', '2025-01-01'],
      ['x', 'Alien', 'soon', 'javascript:alert(1)', '', '', '', '2025-02-30'],
    ],
  });
  expect(library.films).toEqual([
    { title: 'Heat', year: 1995, seen: true, days: [] }, { title: 'Alien', seen: true, days: [] },
  ]);
  expect(library).toMatchObject({ nameless: 1, unread: 3 });
});

it('takes the latest review and says how many were older, and cuts a long one', () => {
  const review = (on: string, words: string) => ['2025-01-01', 'Heat', 1995, '', '', '', words, '', on];
  const library = read({ reviews: [review('2025-02-01', 'New'), review('2024-02-01', 'Old')] });
  expect(library.films[0]).toMatchObject({ review: 'New', days: ['2024-02-01', '2025-02-01'] });
  expect(library.olderReviews).toBe(1);
  const long = read({ reviews: [review('2025-02-01', 'é'.repeat(5000))] });
  expect(long.shortened).toBe(1);
  expect([...long.films[0].review!]).toHaveLength(FILM_LIMITS.note);
  expect(long.films[0].review!.endsWith(SHORTENED)).toBe(true);
});

it('goes by the film page for the rating, and by the latest diary line where there is none', () => {
  const diary = [['x', 'Heat', 1995, '', 2, '', '', '2024-01-01'], ['x', 'Heat', 1995, '', 5, '', '', '2025-01-01']];
  expect(one({ diary }).stars).toBe(5);
  expect(one({ diary, ratings: [['x', 'Heat', 1995, PAGE, 0.5]] }).stars).toBe(0.5);
});

it('reads ten thousand and counts the rest', () => {
  const lines = Array.from({ length: MOST_FILMS + 25 }, (_, at) => ['2024-01-01', `Film ${at}`, 2000, PAGE]);
  const library = read({ watched: lines });
  expect(library.films).toHaveLength(MOST_FILMS);
  expect(library.over).toBe(25);
});

it('has one key for the spellings of a title', () => {
  const same = [['The Godfather', 'godfather'], ['Amélie', 'AMELIE'], ['Mad Max: Fury Road', 'Mad Max – Fury Road'],
    ['Withnail & I', 'Withnail and I'], ["Schindler's List", 'Schindler’s List'], ['An Education', 'Education']];
  for (const [a, b] of same) expect(titleKey(a)).toBe(titleKey(b));
  expect(titleKey('La La Land')).toBe('la la land');
  expect(titleKey('A')).toBe('a');
  expect(titleKey('…')).not.toBe(titleKey('!!!'));
  expect(titleKey('千と千尋の神隠し')).toBeTruthy();
});

it('keeps no address but a film’s own', () => {
  expect(readFilmLink('http://www.letterboxd.com/film/Heat-1995')).toBe('https://letterboxd.com/film/heat-1995/');
  for (const bad of ['https://letterboxd.com/dave/film/heat/', 'https://boxd.it.evil.com/a', 'javascript:1', 'https://boxd.it/a?b']) {
    expect(readFilmLink(bad)).toBeUndefined();
  }
});

it('reads only real ratings, and leaves arithmetic in a review alone', () => {
  expect(['0.5', '5', '3.5', '0', '5.5', '3.3', 'x'].map(readStars)).toEqual([0.5, 5, 3.5, undefined, undefined, undefined, undefined]);
  expect(readReview('1 < 2 and 3 > 2 <script>x</script>').text).toBe('1 < 2 and 3 > 2 <script>x</script>');
});
