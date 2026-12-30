/**
 * What the demo people have written in the visitors' books of the community
 * lists. Invented, like the people. Each list has lines of its own, written for
 * what is on it, so none can turn up under the wrong list or under two. A list
 * with none here has an empty book, which is better than a line that fits anything.
 */

/** Who, how many days before the demo data was made, and what. */
export type Line = [username: string, daysAgo: number, body: string];

export interface VisitorsBook {
  /** What the lines are about, by id in `INTERESTS`. Always one of the list's own topics. */
  about: string;
  lines: Line[];
}

export const visitorsBooks: Record<string, VisitorsBook> = {
  // Films and series
  films: { about: 'films', lines: [
    ['mina_k', 3, 'Did Perfect Days and Aftersun in one weekend. Would not recommend back to back, both wonderful.'],
    ['callum_gigs', 9, 'Hot Fuzz should be on every list there is.'],
    ['zadie_stage', 16, 'Saw In the Mood for Love on a proper big screen last month. Go if you ever get the chance.'],
    ['theo_plays', 24, 'Finally watched Alien. Slept with the landing light on.'],
    ['nell_reads', 41, 'Casablanca with a hot chocolate. That is the review.'],
  ] },
  'best-picture-winners': { about: 'films', lines: [
    ['mina_k', 7, 'Starting with the silent one and going forwards. The thirties are taking a while.'],
    ['esme_h', 29, 'I have seen far more of the recent ones than the old ones, so I am working backwards.'],
  ] },
  'palme-dor-winners': { about: 'films', lines: [
    ['zadie_stage', 12, 'More subtitles than I have read in years and I am better for it.'],
  ] },
  'studio-ghibli-films': { about: 'films', lines: [
    ['bea_and_beans', 4, 'My Neighbour Totoro when it is raining outside. There is no better match.'],
    ['mina_k', 18, 'Do not start with Grave of the Fireflies. Do not finish with it either.'],
    ['marcus_eats', 33, 'I come for the story and stay for the breakfasts.'],
  ] },
  'james-bond-films': { about: 'films', lines: [
    ['dexter_lines', 11, 'Watching them in order. The gadgets get better and then they get sillier.'],
    ['callum_gigs', 27, 'I am mostly here for the title songs.'],
  ] },
  'pixar-films': { about: 'films', lines: [
    ['ola_bakes', 6, 'The first ten minutes of Up. Every time.'],
    ['theo_plays', 21, 'Ratatouille made me cook something. Not well, but I cooked it.'],
  ] },
  tv: { about: 'tv', lines: [
    ['esme_h', 5, 'One episode a night, we said. It was four.'],
    ['theo_plays', 22, 'I like a list of series that knows when to stop. So few series do.'],
  ] },

  // Books and plays
  books: { about: 'books', lines: [
    ['nell_reads', 4, 'Read two of these in the bath and only dropped one.'],
    ['imogen_paints', 20, 'I started with the thinnest. No shame in it.'],
  ] },
  'booker-prize-winners': { about: 'books', lines: [
    ['nell_reads', 8, 'Wolf Hall is long and I wanted it to be longer.'],
    ['imogen_paints', 25, 'Finding the early ones second-hand is half the fun.'],
  ] },
  'pulitzer-fiction-winners': { about: 'books', lines: [
    ['nell_reads', 14, 'Beloved, slowly, with a good lamp and nothing planned afterwards.'],
  ] },
  'hugo-best-novels': { about: 'books', lines: [
    ['theo_plays', 10, 'Began with Dune, which is like learning to swim in the sea.'],
    ['ravi_tunes', 31, 'The paperback covers from the seventies deserve a list of their own.'],
  ] },
  'discworld-novels': { about: 'books', lines: [
    ['fergus_fix', 5, 'Guards! Guards! is a good way in. After that, follow the Watch.'],
    ['nell_reads', 17, 'I am saving the last one. I may always be saving the last one.'],
    ['esme_h', 38, 'Laughed at a footnote on the bus and had to explain it to a stranger.'],
  ] },
  'poirot-novels': { about: 'books', lines: [
    ['nell_reads', 9, 'I have not guessed one right yet. Thirty-odd chances to go.'],
    ['zadie_stage', 26, 'The Murder of Roger Ackroyd, and do not let anybody tell you a thing about it first.'],
  ] },
  'shakespeare-plays': { about: 'theatre', lines: [
    ['zadie_stage', 6, 'Twelfth Night outdoors in a drizzle. Nobody left.'],
    ['callum_gigs', 23, 'The histories are much better seen than read. Take a cushion.'],
  ] },

  // Food and drink
  recipes: { about: 'cooking', lines: [
    ['ola_bakes', 2, 'The rhubarb crumble wants a bit of ginger in the topping. Trust me.'],
    ['marcus_eats', 8, 'Dal makhani on a Sunday, leftovers on Monday. Best decision of the week.'],
    ['bea_and_beans', 13, 'Swapped the aubergine for courgettes. I have a lot of courgettes.'],
    ['priya_outdoors', 30, 'Shakshuka after a cold swim is hard to beat.'],
  ] },
  pubs: { about: 'pubs', lines: [
    ['joss_and_dog', 2, 'Dog report: The Dove, excellent. Very good floor.'],
    ['marcus_eats', 7, 'Did four along the river in one afternoon. Three would have been wiser.'],
    ['lottie_walks', 18, 'The Spaniards after a walk over the Heath is a perfect Sunday.'],
    ['callum_gigs', 26, 'Get to The Harp early or stand in the street. Standing in the street is also fine.'],
  ] },
  'demo-list-picnic': { about: 'walking', lines: [
    ['marcus_eats', 6, 'The cover for the knife is the best thing on here. Ask my old rucksack.'],
    ['hal_on_foot', 14, 'A jumper each, even in July. Especially in July.'],
  ] },

  // Places in the world
  countries: { about: 'travel', lines: [
    ['yuki_wanders', 5, 'Do you all count somewhere if you only changed planes? I have decided I do not.'],
    ['dexter_lines', 6, 'My rule is one meal and one night. Airports are nowhere.'],
    ['gwen_tides', 19, 'Slovenia was the surprise for me. Take a towel.'],
  ] },
  'un-member-states': { about: 'travel', lines: [
    ['yuki_wanders', 13, 'Looked up how many I could reach by train. More than I thought.'],
  ] },
  'capitals-of-europe': { about: 'cities', lines: [
    ['dexter_lines', 4, 'Vienna to Bratislava takes about an hour by train. Two in a day without rushing.'],
    ['ola_bakes', 16, 'Lisbon for the custard tarts, then everything else.'],
  ] },
  'us-states': { about: 'travel', lines: [
    ['sanj_cycles', 21, 'Four of them meet at one point, so that is one hand or foot in each. I am counting it.'],
  ] },
  'world-heritage-uk': { about: 'history', lines: [
    ['hal_on_foot', 9, 'Hadrian’s Wall in a sideways wind. I felt for the Romans.'],
    ['imogen_paints', 24, 'Saltaire is a lovely day out and there is a station right by it.'],
  ] },
  'world-heritage-italy': { about: 'history', lines: [
    ['marcus_eats', 11, 'Matera at dusk, when the lamps come on. Then dinner.'],
    ['imogen_paints', 32, 'Ravenna for the mosaics. My neck has forgiven me.'],
  ] },
  'world-heritage-france': { about: 'history', lines: [
    ['dexter_lines', 15, 'Pont du Gard is even bigger than you think it will be.'],
  ] },
  'world-heritage-spain': { about: 'history', lines: [
    ['imogen_paints', 8, 'Book the Alhambra well ahead. I did not, and saw a very nice wall.'],
    ['yuki_wanders', 28, 'Stood under the aqueduct in Segovia and could not work out what is holding it up. Nothing, it turns out. No mortar.'],
  ] },
  'world-heritage-japan': { about: 'history', lines: [
    ['yuki_wanders', 10, 'Yakushima was wet through and I would go back tomorrow.'],
  ] },
  'world-heritage-greece': { about: 'history', lines: [
    ['amara_coasts', 12, 'Delphi first thing, before the coaches. Take water and a hat.'],
    ['theo_plays', 30, 'Clapped once in the theatre at Epidaurus and frightened myself.'],
  ] },
  'seven-ancient-wonders': { about: 'history', lines: [
    ['dexter_lines', 7, 'Only one of them is still standing, so this is a short trip or a very long one.'],
    ['esme_h', 22, 'I am counting the pieces in the British Museum. Do not argue with me.'],
  ] },
  'tube-stations': { about: 'cities', lines: [
    ['dexter_lines', 2, 'Getting off, going up to the street and coming back down. Otherwise it is only sitting.'],
    ['joss_and_dog', 17, 'The dog has opinions about escalators, so we are doing the ones with stairs.'],
  ] },
  'cathedrals-of-england': { about: 'history', lines: [
    ['hal_on_foot', 5, 'Wells for the scissor arches, and then the swans next door.'],
    ['fergus_fix', 27, 'Ely from across the fens looks like a ship. Go on a misty morning.'],
  ] },
  'counties-of-ireland': { about: 'travel', lines: [
    ['ravi_tunes', 18, 'Clare for the music. I meant to stay one night.'],
    ['amara_coasts', 36, 'Donegal in four kinds of weather, all before lunch.'],
  ] },
  'olympic-host-cities': { about: 'sport', lines: [
    ['sanj_cycles', 20, 'Ran up the steps of the old marble stadium in Athens. Slowly.'],
  ] },
  'demo-list-days-out': { about: 'cities', lines: [
    ['ola_bakes', 9, 'The queue of locals has never let me down. It is usually bread.'],
    ['dexter_lines', 25, 'Last stop on the tram in Lisbon was a cemetery. Beautiful, though.'],
  ] },

  // Out of doors
  munros: { about: 'walking', lines: [
    ['lottie_walks', 6, 'Two done, two hundred and eighty to go. I have bought better socks.'],
    ['hal_on_foot', 21, 'Ben Lomond for a first one. Start early and take the map as well as the phone.'],
    ['sanj_cycles', 39, 'I saw nothing at all from the top. Ten out of ten.'],
  ] },
  'uk-national-parks': { about: 'walking', lines: [
    ['lottie_walks', 8, 'Northumberland is so quiet that I started whispering.'],
    ['gwen_tides', 26, 'Pembrokeshire is the one that is mostly coast. Guess which was my first.'],
  ] },
  'us-national-parks': { about: 'nature', lines: [
    ['yuki_wanders', 13, 'The Grand Canyon does not fit in a photograph. I have forty that prove it.'],
  ] },
  parks: { about: 'walking', lines: [
    ['hal_on_foot', 11, 'The Broads are flat, and I will not hear a word against them.'],
    ['priya_outdoors', 29, 'Rain in the Lakes, sun in the Lakes, rain in the Lakes. That was one walk.'],
  ] },
  fells: { about: 'walking', lines: [
    ['lottie_walks', 4, 'Castle Crag is the smallest of the lot and it still made me sit down.'],
    ['priya_outdoors', 12, 'Haystacks, then straight into Buttermere. The second part is optional, I am told.'],
    ['sanj_cycles', 25, 'Skiddaw by the tourist path. No shame in it, and there was tea at the bottom.'],
    ['joss_and_dog', 37, 'Dog report: Loughrigg, excellent. Several sheep, all ignored, after a word.'],
  ] },
  'seven-summits': { about: 'walking', lines: [
    ['lottie_walks', 16, 'I am only here to read the names. My knees have asked me to say so.'],
  ] },
  'eight-thousanders': { about: 'nature', lines: [
    ['yuki_wanders', 19, 'Seen, not climbed, is just the right wording. Annapurna at sunrise will do me.'],
  ] },
  'national-trails': { about: 'walking', lines: [
    ['hal_on_foot', 3, 'The South Downs Way in stages, home by train each time. Very civilised.'],
    ['lottie_walks', 15, 'Blisters on day two of the Cotswold Way, cake on day three. It evens out.'],
  ] },
  swims: { about: 'swimming', lines: [
    ['gwen_tides', 3, 'All done, and now I have to start again in winter.'],
    ['priya_outdoors', 10, 'Take more layers than you think for afterwards. Check locally before you get in, too.'],
    ['lottie_walks', 28, 'Windermere at sunrise with a flask. I still think about it.'],
  ] },
  'demo-list-allotment': { about: 'gardening', lines: [
    ['fergus_fix', 5, 'Clearing one bed and not all of them is the best advice here. I did not take it.'],
    ['ola_bakes', 12, 'Will swap jam for courgettes. Actually, only jam. No more courgettes.'],
  ] },

  // Sky and science
  'chemical-elements': { about: 'nature', lines: [
    ['fergus_fix', 14, 'Eleven of these were in my shed already. The neon is in the window of the chip shop.'],
    ['theo_plays', 33, 'I will be admiring some of the later ones from a long way off.'],
  ] },
  'messier-objects': { about: 'nature', lines: [
    ['imogen_paints', 10, 'The Pleiades first. You do not even need the binoculars, but take them.'],
  ] },
  constellations: { about: 'nature', lines: [
    ['imogen_paints', 4, 'Found Cassiopeia from the back step in my slippers.'],
    ['amara_coasts', 23, 'Some of these need the other half of the world. A good excuse.'],
  ] },

  // Sport
  grounds: { about: 'football', lines: [
    ['kofi_92', 1, 'Two more this month. The end is nearly in sight and I am not ready.'],
    ['tomasz_goes', 4, 'Best pie so far was in the rain on a Tuesday. Funny how that goes.'],
    ['fergus_fix', 22, 'Taking my nephew round these one a season. We will be done when he is forty.'],
  ] },
  'f1-circuits-2026': { about: 'sport', lines: [
    ['kofi_92', 17, 'Silverstone with a folding chair and ear defenders. I heard it all the way home anyway.'],
  ] },
  'marathon-majors': { about: 'sport', lines: [
    ['sanj_cycles', 8, 'I have cheered at London twice. That is how it starts, apparently.'],
    ['lottie_walks', 34, 'Is there a list like this for people who walk them?'],
  ] },

  // At home
  'demo-list-rainy-sunday': { about: 'diy', lines: [
    ['marcus_eats', 2, 'Sharpened the knives, then cut up everything in the fridge to celebrate.'],
    ['bea_and_beans', 4, 'The drawer of cables had a charger in it for a phone I had in 2009.'],
    ['esme_h', 5, 'Ten minutes on the squeaky hinge after three years of listening to it.'],
  ] },
};
