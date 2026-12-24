import type { Vec } from './movement';
export interface Frame { o: number[]; q: number[][] }
/** Two ends, then the radius at each. */
export type Capsule = number[];
export interface Solids { waist: Float32Array; hips: Frame; head: Frame; legs: Capsule[]; trunk: Capsule[]; skull: Capsule[] }
export interface Baked { skirt: Float32Array; tail: Float32Array; frames: number; resets: number }
export const TICK: number;
export const SUB: number;
export const KEEP: number;
export const SKIRT: { NA: number; NS: number; L: number; flare: number };
export const TAIL: { K: number; N: number; L: number };
export function outside(f: Frame, p: ArrayLike<number>, i: number, out: number[] | Float32Array, k: number): void;
export function bake(pose: (t: number) => Solids, START: number, END: number, o: { girth: (angle: number, depth: number) => number; tie: Vec; way: Vec; /** Small steps per pose; fewer is quicker and a little rougher. */ sub?: number }): Generator<Baked, Baked>;
export function girthOf(table: Float32Array, rows: number): (angle: number, depth: number) => number;
