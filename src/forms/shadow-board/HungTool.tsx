import { memo, type ReactNode } from 'react';
import { View } from 'react-native';

import { Drawn } from './Drawn';
import { castSheet, pegSheet, toolSheet } from './draw/tools';
import { ACCENTS } from './palette';
import { hashOf, leanOf } from './seed';
import { TOOL_W, TOOLS, pivotOf, type ToolId } from './tools/shapes';

export const accentOf = (id: string): string => ACCENTS[(hashOf(id) >>> 4) % ACCENTS.length];
/** No tool hangs perfectly straight, and each keeps its own lean. */
export const hangOf = (id: string): number => leanOf(id, 3.2);

/** `transformOrigin` for a tool drawn `width` across: its hooks. */
export function swingOrigin(tool: ToolId, width: number): string {
  const { x, y } = pivotOf(tool);
  const k = width / TOOL_W;
  return `${x * k}px ${y * k}px`;
}

/** The tool on its hooks, with its shadow just behind it. */
export const HungTool = memo(function HungTool({ tool, id, width }: { tool: ToolId; id: string; width: number }) {
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, top: 0, transformOrigin: swingOrigin(tool, width), transform: [{ rotate: `${hangOf(id)}deg` }] }}>
      <Drawn sheet={castSheet(tool, width, 2)} x={3} y={4.5} opacity={0.62} />
      <Drawn sheet={toolSheet(tool, accentOf(id), width)} />
    </View>
  );
});

/** The steel hooks a tool rests on. Drawn over it. */
export const Pegs = memo(function Pegs({ tool, width, children }: { tool: ToolId; width: number; children?: ReactNode }) {
  const k = width / TOOL_W;
  const size = Math.max(4.6, width * 0.062);
  const sheet = pegSheet(size);
  return (
    <>
      {TOOLS[tool].pegs.map(([x, y]) => (
        <Drawn key={x} sheet={sheet} x={x * k - sheet.w / 2} y={y * k - sheet.h * 0.45} />
      ))}
      {children}
    </>
  );
});
