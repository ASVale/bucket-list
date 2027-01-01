import type { ToolId } from './shapes';

/**
 * Which tool a job needs, from the words it was written in.
 *
 * Rules are tried in order and the first hit wins, so narrow ones come before
 * broad ones: a leaking gutter is a job for the trowel, not the wrench, and
 * painting a radiator needs a brush. Every pattern matches from the start of a
 * word: "tap" finds "tap" and "taps" but not "tape" or "staple".
 */
type Rule = readonly [tool: ToolId, pattern: RegExp];

const words = (list: string) =>
  new RegExp(`(?:^|[^a-z])(?:${list.trim().split(/\s*,\s*/).join('|')})(?![a-z])`);

/** Words that say what sort of job it is. */
const PARTICULAR: readonly Rule[] = [
  // A painting is hung; it is not a coat of paint.
  ['level', words('(?:re)?hang(?:ing)? .*(?:paintings?|pictures?|mirrors?|prints?|frames?|posters?|photos?|art)')],
  ['tape', words('draw(?:ing)? .*(?:plot|plan|bed), measur(?:e|es|ing|ements?), sizes?, dimensions?')],

  // Decorating.
  ['scraper', words('(?:re)?grout(?:ing)?, fill(?:er|ing)?, polyfill(?:a)?, (?:re)?plaster(?:ing)?, scrap(?:e|ing), strip(?:ping)?, sand(?:ing)?, skim, cracks?, holes?')],
  ['roller', words('(?:re)?paint(?:ing)? .*(?:rooms?|bedrooms?|bathroom|kitchen|hall|hallway|landing|lounge|loft|walls?|ceilings?|house|flat|garage|shed), emulsion, undercoat')],
  ['brush', words('(?:re)?paint(?:ing|s|ed)?, (?:re)?varnish(?:ing)?, stain(?:ing)?, gloss(?:ing)?, oil(?:ing)?, wax(?:ing)?, treat(?:ing)?, creosote, primer?, decorat(?:e|ing), (?:wall)?paper(?:ing)?, wallpaper(?:ing)?, touch up')],
  ['gun', words('(?:re)?seal(?:ant|ing|s)?, re-seal(?:ing)?, silicone?, caulk(?:ing)?, draughts?, draught-?proof(?:ing)?, glue, gaps?')],

  // Electrics and torches.
  ['tester', words('lights?, lamps?, bulbs?, sockets?, switch(?:es)?, dimmers?, fuses?, fuse ?box, plugs?, wir(?:e|ing), rewir(?:e|ing), electrics?, electrical, alarms?, doorbell, thermostat, extractor')],
  ['pliers', words('cables?, wires?, leads?, chains?, fairy lights, aerial, router')],

  // Outside.
  ['lance', words('jet-?wash(?:ing)?, jet wash, pressure-?wash(?:ing)?, hose(?:pipe)?, wash(?:ing)? the (?:car|van|windows?|bins?|patio|decking), patio, driveway, water butt')],
  ['trowel', words('gutters?, guttering, downpipe, plant(?:s|ing)?, pots?, bulbs, weed(?:s|ing)?, dig(?:ging)?, compost, turf, seeds?, sow(?:ing)?, potato(?:es)?, manure, allotment, cement, concrete, mortar, (?:re)?point(?:ing)?, bricks?, slabs?, paving')],
  ['shears', words('hedges?, prun(?:e|ing), bush(?:es)?, ivy, brambles?, branch(?:es)?, trees?, grass, lawn, mow(?:ing)?, shrubs?, trim(?:ming)? .*(?:garden|hedge)')],

  // Pipes.
  ['spanner', words('radiators?, bleed(?:ing)?, boiler, nuts?, bolts?, bikes?, bicycle, washing machine, dishwasher')],
  ['wrench', words('taps?, leak(?:s|y|ing)?, drip(?:s|ping)?, pipes?, pipework, plumb(?:ing|er)?, toilet, loo, cistern, sinks?, showers?, basin, drains?, blocked, unblock(?:ing)?, u-?bend, stopcock, washers?')],

  // Wood, walls and flat packs.
  ['knife', words('insulat(?:e|ion|ing), carpets?, lino, vinyl, underlay, cardboard, felt')],
  ['saw', words('cut(?:ting)?, trim(?:ming)?, saw(?:ing)?, skirting, decking, raised beds?, planks?, timber, floorboards?, laminate, worktops?')],
  ['allen', words('flat-?pack, flat pack, ikea, allen')],
  ['screwdriver', words('hinges?, doors?, handles?, knobs?, locks?, latch(?:es)?, screws?, assembl(?:e|ing|y), cupboards?, drawers?, blinds?, letterbox')],
  ['allen', words('wardrobes?, bed frame, cot, desk')],
  ['level', words('mirrors?, pictures?, frames?, posters?, level(?:ling)?, straighten, wonky, tiles?, (?:re)?til(?:e|ing)')],
  ['drill', words('shel(?:f|ves|ving), drill(?:ing)?, brackets?, curtains?, curtain rail, rails?, hooks?, hang(?:ing)?, mount(?:ing)?, put up, tv, telly')],
  ['torch', words('lofts?, attic, cellar, basement, crawl ?space, sort(?: out)?, clear(?: out)?, find, inspect, mice, mouse')],
  ['hammer', words('nails?, stairs?, squeak(?:s|y|ing)?, creak(?:s|y|ing)?, fences?, gates?, sheds?, knock, demolish')],
];

/** Words that only say that something wants doing. */
const GENERAL: readonly Rule[] = [
  ['screwdriver', words('fix(?:ing|ed)?, re-?fix, repair(?:s|ing)?, fit(?:ting)?, install(?:ing)?, replac(?:e|ing), tighten, loose')],
  ['saw', words('build(?:ing)?, make, making')],
  ['shears', words('gardens?, gardening, outdoors?')],
];

const find = (rules: readonly Rule[], text: string): ToolId | null =>
  rules.find(([, pattern]) => pattern.test(text))?.[0] ?? null;

/**
 * The tool for a job. The title is asked first, then its tags, then the title
 * again for a general "fix" or "build", and then the name of the list it is on;
 * when nothing says, it is the hammer.
 */
export function toolFor(title: string, tags: readonly string[] = [], list = ''): ToolId {
  const text = title.toLowerCase().replace(/[’`]/g, "'");
  const tagged = tags.join(' , ').toLowerCase();
  return (
    find(PARTICULAR, text) ??
    find(PARTICULAR, tagged) ??
    find(GENERAL, text) ??
    find(GENERAL, tagged) ??
    find(PARTICULAR, list.toLowerCase()) ??
    find(GENERAL, list.toLowerCase()) ??
    'hammer'
  );
}
