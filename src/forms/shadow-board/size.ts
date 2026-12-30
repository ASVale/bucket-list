import { TOOL_H, TOOL_W } from './tools/shapes';

/** The height of a tool drawn `width` points across. */
export const toolHeight = (width: number) => (width * TOOL_H) / TOOL_W;
