import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';

/** How wide a form stands beside the lists rail when its catalogue entry gives no figure. */
export const STAGE_WIDTH = 520;

/** Room for the view tabs down the side: with their names beside the pictures, and under them. */
const TABS = { wide: 132, narrow: 76 } as const;
/** From this much on each side, the list's name and progress stand on the left of the form. */
const BESIDE = 150;

export interface StagePlace {
  left: number;
  width: number;
  /** Room for the view tabs, right of the form. */
  tabs: number;
  /** Room for the list's name and progress, left of it. 0 when there is not enough. */
  beside: number;
}

/**
 * Where a form stands in the room beside the lists rail. It is as wide as it
 * asked to be, always leaving a column for the view tabs. With plenty to spare it
 * stands in the middle; otherwise it moves over and the tabs take what is left,
 * because two thin strips of wall are no use to anyone.
 */
export function placeOnStage(pane: number, regular: number): StagePlace {
  const width = Math.min(regular, pane - TABS.narrow);
  const spare = pane - width;
  if (spare / 2 >= BESIDE) return { left: spare / 2, width, tabs: spare / 2, beside: spare / 2 };
  const tabs = spare >= TABS.wide ? TABS.wide : spare;
  return { left: spare - tabs, width, tabs, beside: 0 };
}

interface StageRoom {
  width: number;
  height: number;
  /**
   * For a form that is given the whole room and draws it itself: the part of it
   * to keep the list in. The rest lies under the view tabs.
   */
  column?: { left: number; width: number };
}

const Stage = createContext<StageRoom | null>(null);

/** Turns the open form over to its plain side. */
export type TurnOver = () => void;
/** Told how to turn the form over, or null while its plain side, which carries the view tabs itself, is up. */
export const FrontUp = createContext<(turn: { over: TurnOver } | null) => void>(() => {});

export function useTellFrontUp(over: TurnOver | null): void {
  const tell = useContext(FrontUp);
  useEffect(() => tell(over && { over }), [tell, over]);
}

/**
 * The room a form has been given. On a phone that is the window; on an iPad or
 * a wide browser it is the stage beside the lists rail, as wide as the form's
 * catalogue entry asks. A form that lays itself out from a width must use this
 * instead of `useWindowDimensions()`, which it can replace word for word.
 */
export function useStageDimensions(): ReturnType<typeof useWindowDimensions> & Pick<StageRoom, 'column'> {
  const window = useWindowDimensions();
  const stage = useContext(Stage);
  return useMemo(() => (stage ? { ...window, ...stage } : window), [window, stage]);
}

export function StageProvider(props: StageRoom & { children: ReactNode }) {
  const { width, height, column, children } = props;
  const [left, across] = [column?.left, column?.width];
  const size = useMemo(
    () => (left === undefined || across === undefined ? { width, height } : { width, height, column: { left, width: across } }),
    [width, height, left, across],
  );
  return <Stage.Provider value={size}>{children}</Stage.Provider>;
}
