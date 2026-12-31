import { AccessibilityInfo, Platform } from 'react-native';

import { announce } from '../announce';
import { announce as onWeb } from '../announce.web';

const queued = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {});
const said = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});

beforeEach(() => jest.clearAllMocks());
afterEach(() => jest.restoreAllMocks());

it('waits its turn on an iPhone, says it plainly on Android, and says nothing when there is nothing to say', () => {
  announce(' Osteria Nonesuch, been ');
  expect(queued).toHaveBeenCalledWith('Osteria Nonesuch, been', { queue: true });
  expect(said).not.toHaveBeenCalled();

  jest.replaceProperty(Platform, 'OS', 'android');
  announce('Osteria Nonesuch, been');
  expect(said).toHaveBeenCalledWith('Osteria Nonesuch, been');
  announce('  ');
  expect(said).toHaveBeenCalledTimes(1);
  expect(queued).toHaveBeenCalledTimes(1);
});

it('in a browser, puts each thing said in one polite region, and clears it away', () => {
  jest.useFakeTimers();
  // As much of a page as it needs.
  interface Node { attributes: Record<string, string>; style: object; textContent: string; children: Node[]; isConnected: boolean; setAttribute(name: string, value: string): void; appendChild(node: Node): void; remove(): void }
  const make = (): Node => {
    const node: Node = {
      attributes: {}, style: {}, textContent: '', children: [], isConnected: false,
      setAttribute: (name, value) => void (node.attributes[name] = value),
      appendChild: (child) => {
        child.isConnected = true;
        child.remove = () => void node.children.splice(node.children.indexOf(child), 1);
        node.children.push(child);
      },
      remove: () => {},
    };
    return node;
  };
  const body = make();
  Object.assign(globalThis, { document: { createElement: make, body } });

  onWeb('Severance, watched');
  onWeb('Severance, watched');
  expect(body.children).toHaveLength(1);
  const [region] = body.children;
  expect(region.attributes['aria-live']).toBe('polite');
  // Made first, spoken after, or it is not being listened to yet.
  expect(region.children).toHaveLength(0);
  jest.advanceTimersByTime(100);
  expect(region.children.map(({ textContent }) => textContent)).toEqual(['Severance, watched', 'Severance, watched']);
  jest.advanceTimersByTime(5000);
  expect(region.children).toHaveLength(0);
  Reflect.deleteProperty(globalThis, 'document');
  jest.useRealTimers();
});
