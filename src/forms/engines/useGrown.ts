import { grown, PAINTED } from '@/ui/a11y/textScale';
import { useStageDimensions } from '@/ui/shell/stage';

/** How much bigger than usual the words on a painted front are: what they are written on is as much bigger. */
export const useGrown = (): number => grown(useStageDimensions().fontScale, PAINTED);
