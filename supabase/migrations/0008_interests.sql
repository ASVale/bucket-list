-- 0008 The interests people can choose. Generated from src/core/social/interests.ts;
-- a test fails if the two differ. Never rename an id: add a new migration instead.

insert into public.interests (id, label, sort_order) values
  ('films', 'Films', 1),
  ('tv', 'TV series', 2),
  ('books', 'Books', 3),
  ('music', 'Albums and music', 4),
  ('gigs', 'Gigs and festivals', 5),
  ('theatre', 'Theatre', 6),
  ('games', 'Games', 7),
  ('art', 'Art and museums', 8),
  ('history', 'History', 9),
  ('restaurants', 'Eating out', 10),
  ('cooking', 'Cooking and baking', 11),
  ('pubs', 'Pubs and bars', 12),
  ('travel', 'Travel', 13),
  ('cities', 'City breaks', 14),
  ('walking', 'Walking and hills', 15),
  ('swimming', 'Wild swimming', 16),
  ('cycling', 'Cycling', 17),
  ('football', 'Football', 18),
  ('sport', 'Other sport', 19),
  ('nature', 'Nature and wildlife', 20),
  ('theme-parks', 'Theme parks', 21),
  ('diy', 'DIY and home', 22),
  ('gardening', 'Gardening', 23),
  ('crafts', 'Making things', 24)
on conflict (id) do update set label = excluded.label, sort_order = excluded.sort_order;
