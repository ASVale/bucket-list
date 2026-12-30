import type { ViewInstance } from 'react-native';

/**
 * Remembers where things stand on the shelves, so that one of them can be kept
 * at the same height on screen while the shelves around it are laid out afresh.
 */
export class Places {
  private nodes = new Map<string, ViewInstance>();
  /** The last one tapped, and how far down the screen it was. */
  private place: string | null = null;
  private held: number | null = null;

  stands = (place: string, node: ViewInstance | null) => {
    if (node) this.nodes.set(place, node);
    else this.nodes.delete(place);
  };

  /** Note how far down it is, then do what moves it. Without a place, the last one. */
  hold = (place: string | undefined, then: () => void) => {
    if (place) this.place = place;
    const node = this.place ? this.nodes.get(this.place) : undefined;
    if (!node) return then();
    node.measureInWindow((_x, y) => {
      this.held = y;
      then();
    });
  };

  /** After the shelves have moved: where to scroll to. `top` is where the contents begin. */
  settle = (frame: ViewInstance | null, top: ViewInstance | null, scrollTo: (offset: number) => void) => {
    const held = this.held;
    this.held = null;
    if (held === null || !frame || !top) return;
    // The next frame, when the scroller knows how long its contents are now.
    requestAnimationFrame(() => {
      const node = this.place ? this.nodes.get(this.place) : undefined;
      // The offset is measured, not remembered: a browser moves it by itself
      // when what is above grows or shrinks.
      node?.measureInWindow((_x, y) =>
        frame.measureInWindow((_fx, frameY) =>
          top.measureInWindow((_tx, topY) => scrollTo(Math.max(0, frameY - topY + y - held))),
        ),
      );
    });
  };
}
