export type Vec = [number, number, number];
type Sides = Record<'L' | 'R', Vec>;
export interface Movement {
  T: number; START: number; END: number; PRE: number; short: number; airTurns: number; high: number;
  state(t: number): { x: number; z: number; done: number; pose: { an: Sides; kn: Sides; ha: Sides; el: Sides; boot: Record<'L' | 'R', [Vec, Vec, Vec]>; palm: Record<'L' | 'R', [Vec, Vec, Vec]>; spine: { p: Vec; q: [Vec, Vec, Vec] }[] } };
}
export function build(clip: unknown, o: { turns: number; height: number; short?: number; wrongEdge?: number }): Movement;
