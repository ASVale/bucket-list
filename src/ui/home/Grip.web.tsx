import { useEffect, useRef, type ReactNode } from 'react';
import { View, type ViewInstance } from 'react-native';

import { HOLD_MS, STILL, type GripProps } from './grips';
import type { Spot } from './menu';

/** A mouse that has gone this far with its button down is moving the list, and not pressing it. */
const MOUSE = 4;

/**
 * What a list is picked up by, in a browser. A mouse has it as soon as it moves; a finger
 * has to rest on it first, or nobody could scroll. Written out by hand because only the
 * page itself can tell the browser, in the middle of a touch, that it is not a scroll.
 */
export function Grip({ children, ...props }: GripProps & { children: ReactNode }) {
  const box = useRef<ViewInstance>(null);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  useEffect(() => listen(box.current as unknown as HTMLElement, () => latest.current), []);
  return <View ref={box}>{children}</View>;
}

const far = (a: Spot, b: Spot) => Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
const spotOf = ({ clientX, clientY }: { clientX: number; clientY: number }): Spot => ({ pageX: clientX, pageY: clientY });

function listen(node: HTMLElement, now: () => GripProps): () => void {
  /** Pressed; then in the hand; then, if it was put back with the button still down, over. */
  let stage: 'none' | 'pressed' | 'held' | 'over' = 'none';
  let from: Spot = { pageX: 0, pageY: 0 };
  let at = from;
  let been = false;
  let byTouch = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let undo: (() => void)[] = [];

  const on = <K extends keyof WindowEventMap>(name: K, does: (event: WindowEventMap[K]) => void, options?: AddEventListenerOptions) => {
    window.addEventListener(name, does, options);
    undo.push(() => window.removeEventListener(name, does, options));
  };
  const finish = () => {
    clearTimeout(timer);
    stage = 'none';
    undo.forEach((one) => one());
    undo = [];
  };
  const lift = () => {
    stage = 'held';
    // To the press that began with it this is a drag like any other, and it lets go.
    node.dispatchEvent(new Event('dragstart', { bubbles: true, cancelable: true }));
    window.getSelection()?.removeAllRanges();
    undo.push(grabbing());
    now().carry.lift(now().id, from);
  };
  const putBack = () => {
    if (stage === 'held') now().carry.putBack();
    if (stage !== 'none') stage = 'over';
  };
  /** From here until it is let go of, whatever started it. */
  const begin = (spot: Spot) => {
    [stage, from, at, been] = ['pressed', spot, spot, false];
    on('keydown', (event) => {
      if (event.key !== 'Escape' || stage !== 'held') return;
      event.preventDefault();
      event.stopPropagation();
      putBack();
    }, { capture: true });
    on('blur', putBack);
  };

  // ---- a mouse ----

  const onMouseDown = (event: MouseEvent) => {
    if (event.button !== 0 || event.ctrlKey || stage !== 'none') return;
    byTouch = false;
    begin(spotOf(event));
    on('mousemove', (moved) => {
      // Let go of somewhere that did not say so.
      if (!(moved.buttons & 1)) return letGo();
      at = spotOf(moved);
      if (stage === 'pressed' && far(from, at) >= MOUSE) lift();
      if (stage === 'held') now().carry.finger.set(at);
    });
    on('mouseup', (up) => {
      if (up.button !== 0) return;
      at = spotOf(up);
      letGo();
    });
  };
  const letGo = () => {
    if (stage === 'held') now().carry.drop(at);
    if (stage === 'held' || stage === 'over') swallowClick();
    finish();
  };

  // ---- a finger ----

  const onTouchStart = (event: TouchEvent) => {
    if (event.touches.length > 1) return putBack();
    finish();
    byTouch = true;
    begin(spotOf(event.touches[0]));
    timer = setTimeout(lift, HOLD_MS);
  };
  const onTouchMove = (event: TouchEvent) => {
    if (stage === 'none') return;
    at = spotOf(event.touches[0]);
    if (far(from, at) > STILL) {
      been = true;
      // It is scrolling the page, or swiping to the other tab.
      if (stage === 'pressed') return finish();
    }
    // Not before it is in the hand: the first one refused is the end of scrolling for that touch.
    if (stage !== 'pressed' && event.cancelable) event.preventDefault();
    if (stage === 'held') now().carry.finger.set(at);
  };
  const onTouchEnd = (event: TouchEvent) => {
    const { carry, onHeld } = now();
    // Otherwise the browser makes a click of it, which would open the list.
    if ((stage === 'held' || stage === 'over') && event.cancelable) event.preventDefault();
    if (stage === 'held' && been) carry.drop(at);
    else if (stage === 'held') {
      carry.putBack();
      onHeld(at);
    }
    finish();
  };
  const onTouchCancel = () => {
    putBack();
    finish();
  };

  /** Some browsers ask for a menu while a finger rests; it has one coming when it is let go of. Nor is there one in the middle of a drag. */
  const onMenu = (event: Event) => {
    if (stage === 'none' || (stage === 'pressed' && !byTouch)) return;
    event.preventDefault();
    event.stopPropagation();
  };
  /** The browser's own way of dragging a picture about. */
  const onDragStart = (event: Event) => event.preventDefault();

  node.style.userSelect = 'none';
  node.style.setProperty('-webkit-user-select', 'none');
  node.style.setProperty('-webkit-touch-callout', 'none');
  node.addEventListener('mousedown', onMouseDown);
  node.addEventListener('touchstart', onTouchStart, { passive: true });
  // Here from the start, and not passive: added in the middle of a touch, Safari takes no notice of it.
  node.addEventListener('touchmove', onTouchMove, { passive: false });
  node.addEventListener('touchend', onTouchEnd);
  node.addEventListener('touchcancel', onTouchCancel);
  node.addEventListener('contextmenu', onMenu);
  node.addEventListener('dragstart', onDragStart);
  return () => {
    putBack();
    finish();
    node.removeEventListener('mousedown', onMouseDown);
    node.removeEventListener('touchstart', onTouchStart);
    node.removeEventListener('touchmove', onTouchMove);
    node.removeEventListener('touchend', onTouchEnd);
    node.removeEventListener('touchcancel', onTouchCancel);
    node.removeEventListener('contextmenu', onMenu);
    node.removeEventListener('dragstart', onDragStart);
  };
}

/** The click that a mouse makes as it lets go is the end of the drag, and opens nothing. */
function swallowClick() {
  const stop = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };
  window.addEventListener('click', stop, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0);
}

/** The closed hand, over everything, until it is called. */
function grabbing(): () => void {
  const sheet = document.createElement('style');
  sheet.textContent = '* { cursor: grabbing !important; }';
  document.head.appendChild(sheet);
  return () => sheet.remove();
}
