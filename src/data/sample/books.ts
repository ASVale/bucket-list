import type { TrackerSeed } from '@/core/tracker';
import type { Collection } from '@/core/types';

// Sample data. Years are of first publication in the original language. Page
// counts are approximate and vary between editions. Spine colours are
// decorative, not taken from any real cover.

type Shelf = 'Classics' | 'Fiction' | 'Science fiction and fantasy' | 'Non-fiction';
type Row = [id: string, title: string, author: string, shelf: Shelf, year: number, pages: number, spine: string, short: string];

const rows: Row[] = [
  ['middlemarch', 'Middlemarch', 'George Eliot', 'Classics', 1871, 880, '#2F4A3A', 'Middlemarch'],
  ['piranesi', 'Piranesi', 'Susanna Clarke', 'Science fiction and fantasy', 2020, 270, '#B08A4A', 'Piranesi'],
  ['wolf-hall', 'Wolf Hall', 'Hilary Mantel', 'Fiction', 2009, 650, '#6B1E2A', 'Wolf Hall'],
  ['a-room-of-ones-own', "A Room of One's Own", 'Virginia Woolf', 'Non-fiction', 1929, 110, '#7A8F6A', 'A Room'],
  ['pride-and-prejudice', 'Pride and Prejudice', 'Jane Austen', 'Classics', 1813, 430, '#8C5A6B', 'Pride & Prej.'],
  ['jane-eyre', 'Jane Eyre', 'Charlotte Brontë', 'Classics', 1847, 500, '#3B3F5C', 'Jane Eyre'],
  ['wuthering-heights', 'Wuthering Heights', 'Emily Brontë', 'Classics', 1847, 400, '#4A4A48', 'Wuthering'],
  ['frankenstein', 'Frankenstein', 'Mary Shelley', 'Classics', 1818, 280, '#24443F', 'Frankenstein'],
  ['great-expectations', 'Great Expectations', 'Charles Dickens', 'Classics', 1861, 540, '#7B4B2A', 'Expectations'],
  ['moby-dick', 'Moby-Dick', 'Herman Melville', 'Classics', 1851, 650, '#1F4E79', 'Moby-Dick'],
  ['crime-and-punishment', 'Crime and Punishment', 'Fyodor Dostoevsky', 'Classics', 1866, 670, '#7A1F1F', 'Crime & Pun.'],
  ['the-great-gatsby', 'The Great Gatsby', 'F. Scott Fitzgerald', 'Classics', 1925, 180, '#1B3A4B', 'Gatsby'],
  ['rebecca', 'Rebecca', 'Daphne du Maurier', 'Classics', 1938, 450, '#5B2333', 'Rebecca'],
  ['nineteen-eighty-four', 'Nineteen Eighty-Four', 'George Orwell', 'Fiction', 1949, 330, '#C2452D', '1984'],
  ['to-kill-a-mockingbird', 'To Kill a Mockingbird', 'Harper Lee', 'Fiction', 1960, 310, '#C98B2E', 'Mockingbird'],
  ['beloved', 'Beloved', 'Toni Morrison', 'Fiction', 1987, 320, '#8E3B46', 'Beloved'],
  ['the-remains-of-the-day', 'The Remains of the Day', 'Kazuo Ishiguro', 'Fiction', 1989, 260, '#4E5D4A', 'Remains'],
  ['half-of-a-yellow-sun', 'Half of a Yellow Sun', 'Chimamanda Ngozi Adichie', 'Fiction', 2006, 430, '#D9A32B', 'Yellow Sun'],
  ['never-let-me-go', 'Never Let Me Go', 'Kazuo Ishiguro', 'Fiction', 2005, 280, '#5F7F95', 'Never Let Go'],
  ['normal-people', 'Normal People', 'Sally Rooney', 'Fiction', 2018, 270, '#3F7D5C', 'Normal People'],
  ['and-then-there-were-none', 'And Then There Were None', 'Agatha Christie', 'Fiction', 1939, 270, '#2B2B2B', 'None'],
  ['the-hobbit', 'The Hobbit', 'J. R. R. Tolkien', 'Science fiction and fantasy', 1937, 310, '#3C6E47', 'The Hobbit'],
  ['dune-novel', 'Dune', 'Frank Herbert', 'Science fiction and fantasy', 1965, 600, '#B5652B', 'Dune'],
  ['the-left-hand-of-darkness', 'The Left Hand of Darkness', 'Ursula K. Le Guin', 'Science fiction and fantasy', 1969, 300, '#52616B', 'Left Hand'],
  ['the-hitchhikers-guide-to-the-galaxy', "The Hitchhiker's Guide to the Galaxy", 'Douglas Adams', 'Science fiction and fantasy', 1979, 210, '#243B6B', "Hitchhiker's"],
  ['a-brief-history-of-time', 'A Brief History of Time', 'Stephen Hawking', 'Non-fiction', 1988, 210, '#1A1F36', 'Brief History'],
  ['sapiens', 'Sapiens', 'Yuval Noah Harari', 'Non-fiction', 2011, 500, '#D8C7A3', 'Sapiens'],
  ['silent-spring', 'Silent Spring', 'Rachel Carson', 'Non-fiction', 1962, 370, '#6E8B3D', 'Silent Spring'],
  ['the-diary-of-a-young-girl', 'The Diary of a Young Girl', 'Anne Frank', 'Non-fiction', 1947, 350, '#9C5B45', 'Diary'],
  ['h-is-for-hawk', 'H is for Hawk', 'Helen Macdonald', 'Non-fiction', 2014, 300, '#5A4B3C', 'H for Hawk'],
  ['wild-swans', 'Wild Swans', 'Jung Chang', 'Non-fiction', 1991, 650, '#A23E48', 'Wild Swans'],
];

export const collection: Collection = {
  id: 'books',
  title: 'Books to read',
  kind: 'queue',
  formId: 'bedside-books',
  ranked: true,
  wording: { done: 'read', todo: 'to read', noun: 'book' },
  items: rows.map(([id, title, author, group, year, pages, spine, short]) => ({
    id,
    title,
    subtitle: author,
    group,
    facts: { year, pages, spine, short },
  })),
};

export const seed: TrackerSeed = {
  done: [
    { itemId: 'rebecca', doneAt: '2024-10-29T22:10:00.000Z', sentiment: 'loved', note: 'Stayed up far too late for the last hundred pages.' },
    { itemId: 'the-remains-of-the-day', doneAt: '2025-03-16T17:00:00.000Z', sentiment: 'loved' },
    { itemId: 'beloved', doneAt: '2026-05-02T21:30:00.000Z', sentiment: 'loved' },
    { itemId: 'the-hobbit', doneAt: '2024-01-21T20:00:00.000Z', sentiment: 'loved', note: 'Better than I remembered.' },
    { itemId: 'nineteen-eighty-four', doneAt: '2024-04-11T19:45:00.000Z', sentiment: 'liked' },
    { itemId: 'h-is-for-hawk', doneAt: '2025-08-07T14:20:00.000Z', sentiment: 'liked', note: 'Read on the train to Norfolk.' },
    { itemId: 'normal-people', doneAt: '2024-08-24T16:00:00.000Z', sentiment: 'liked' },
    { itemId: 'frankenstein', doneAt: '2025-10-30T21:00:00.000Z', sentiment: 'liked' },
    { itemId: 'sapiens', doneAt: '2026-02-08T18:30:00.000Z', sentiment: 'meh', note: 'Big claims, quickly made.' },
    { itemId: 'the-great-gatsby', doneAt: '2026-07-19T15:00:00.000Z' },
    { itemId: 'and-then-there-were-none', doneAt: '2026-11-13T23:00:00.000Z' },
  ],
  queueFirst: ['middlemarch', 'piranesi', 'wolf-hall'],
};
