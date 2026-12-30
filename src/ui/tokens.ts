/**
 * The neutral layer, "the back of the card": everything that is not a dressed
 * form. Values come from .ai/design-system.md; change them there first.
 */

export const colors = {
  /** Background: warm index-card white. */
  paper: '#F5F3EE',
  /** Raised surfaces, sheets. */
  card: '#FFFDF8',
  /** Text, icons, primary buttons. */
  ink: '#1B1B1B',
  /** Secondary text. */
  pencil: '#6F6A60',
  /** Placeholder and disabled. Too light for text that must be read. */
  faint: '#A8A294',
  /** Ruled lines, dividers. */
  rule: '#E2DED4',
  /** The red margin line; destructive actions. */
  margin: '#E5484D',
  /** The one accent: "do next", selection, focus. */
  highlighter: '#FFE14D',
  /** Done marks. */
  tickGreen: '#2F7D5B',
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  chip: 6,
  /** Buttons and inputs. */
  button: 12,
  card: 20,
  sheet: 28,
} as const;

/** Font sizes. Families come from `@/theme/fonts`. */
export const type = {
  title: 28,
  heading: 20,
  body: 16,
  label: 13,
  small: 11,
} as const;

/** Minimum touch target, in points. */
export const minTouch = 44;
