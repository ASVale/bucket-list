import { collection } from '@/data/sample/diy';

import { toolFor } from '../tools/match';
import { TOOL_IDS, TOOLS, type ToolId } from '../tools/shapes';

describe('toolFor', () => {
  test('a job that says nothing of itself takes after its list', () => {
    expect(TOOL_IDS).toContain(toolFor('Meet the neighbours', undefined, 'Starting an allotment'));
    expect(toolFor('Meet the neighbours', undefined, 'Starting an allotment')).not.toBe(toolFor('Meet the neighbours'));
  });

  test.each<[string, ToolId]>([
    ['Paint the skirting', 'brush'],
    ['Paint the spare room', 'roller'],
    ['Repaint the ceiling', 'roller'],
    ['Paint the radiator', 'brush'],
    ['Hang the painting', 'level'],
    ['Hang the big mirror', 'level'],
    ['Hang the wallpaper', 'brush'],
    ['Put up a shelf', 'drill'],
    ['More shelves for the shed', 'drill'],
    ['Fix the dripping tap', 'wrench'],
    ['Fix the leak under the sink', 'wrench'],
    ['Bleed the radiators', 'spanner'],
    ['Fix the leaking gutter', 'trowel'],
    ['Trim the hedge', 'shears'],
    ['Cut the grass', 'shears'],
    ['Trim the bottom of the worktop', 'saw'],
    ['Cut the skirting to length', 'saw'],
    ['Measure up for curtains', 'tape'],
    ['Change the bulb on the landing', 'tester'],
    ['Replace the kitchen socket', 'tester'],
    ['Re-seal the shower', 'gun'],
    ['Regrout the shower', 'scraper'],
    ['Build the IKEA wardrobe', 'allen'],
    ['Build the wardrobe', 'allen'],
    ['Fix the washing machine', 'spanner'],
    ['Wash the windows', 'lance'],
    ['Assemble the cot', 'screwdriver'],
    ['Fix the cupboard hinge', 'screwdriver'],
    ['Fix it', 'screwdriver'],
    ['Tidy the garden', 'shears'],
    ['Lay the carpet', 'knife'],
    ['Untangle the cables', 'pliers'],
    ['Something else entirely', 'hammer'],
    ['', 'hammer'],
  ])('%s → %s', (title, tool) => expect(toolFor(title)).toBe(tool));

  test('matches whole words: a staple is not a tap, nor a tape one', () => {
    expect(toolFor('Staple the thing')).toBe('hammer');
    expect(toolFor('Taped box')).toBe('hammer');
  });

  test('ignores case and copes with anything typed', () => {
    expect(toolFor('PAINT THE DOOR')).toBe('brush');
    expect(toolFor('🔨 ??? (((')).toBe('hammer');
  });

  test('asks the tags when the title only says "fix"', () => {
    expect(toolFor('Fix the thing in the hall', ['plumbing'])).toBe('wrench');
    expect(toolFor('The big one', ['two-person', 'drilling'])).toBe('drill');
    expect(toolFor('Paint the door', ['plumbing'])).toBe('brush');
  });

  test('the sample list uses a good spread of tools', () => {
    const table = Object.fromEntries(collection.items.map((item) => [item.id, toolFor(item.title, item.tags)]));
    expect(table).toMatchSnapshot();
    expect(new Set(Object.values(table)).size).toBeGreaterThanOrEqual(12);
  });
});

test('every tool is drawn, named and has somewhere to hang', () => {
  expect(TOOL_IDS.length).toBeGreaterThanOrEqual(12);
  for (const id of TOOL_IDS) {
    expect(TOOLS[id].parts.length).toBeGreaterThan(1);
    expect(TOOLS[id].pegs.length).toBeGreaterThan(0);
    expect(TOOLS[id].name).toBeTruthy();
  }
});
