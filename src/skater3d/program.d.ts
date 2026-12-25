import type { Movement, Vec } from './movement';
export interface SkatedItem { id: string; code: string; free?: boolean; t: number; dur: number; x: number; z: number }
export interface Skated {
  END: number;
  state: Movement['state'];
  late: { id: string; by: number }[];
  placed: { id: string; at: number; a: number; b: number }[];
  takeoffs: number[]; landings: number[];
  steps: { t0: number; t1: number; foot: 'L' | 'R'; twizzle?: number; hold?: string; back?: number }[];
  path(t: number): { x: number; z: number; h: number; v: number; lean: number };
  touch(t: number, foot: 'L' | 'R'): [number, number] | null;
}
export function reads(code: string, free?: boolean): { kind: 'jump' | 'spin' | 'steps' | 'spiral' | 'eagle' | 'bauer' | 'glide'; jumps?: unknown[]; spin?: string; level?: number };
export function buildProgram(o: { items: SkatedItem[]; length: number; high: number[]; clip: (id: string) => Promise<unknown>; bpm?: number; beat0?: number; cw?: boolean; cache?: Map<string, unknown> }, rest?: () => Promise<void>): Promise<Skated>;
export type { Vec };
