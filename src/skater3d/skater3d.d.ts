export type Jump3DCode = 'T' | 'S' | 'Lo' | 'F' | 'Lz' | 'A';
export interface Jump3DOptions {
  jump: Jump3DCode;
  /** Named turns: 3 for a triple. An Axel adds its half turn by itself. */
  turns: number;
  /** Turns missing at touchdown. */
  short: number;
  /** 0 for the right edge, 1 for a clearly wrong one. */
  wrongEdge: number;
  cw: boolean;
}
/** Seconds from take-off; `pre` is how long before it the body starts to turn. */
export interface Jump3DTiming { start: number; end: number; air: number; pre: number }
export interface Program3DItem { id: string; code: string; free?: boolean; t: number; dur: number; /** Metres from the middle of the ice; z towards the judges. */ x: number; z: number }
export interface Program3DOptions { items: Program3DItem[]; length: number; bpm?: number; beat0?: number; cw: boolean }
/** `late`: elements that could not be done at their planned time, and by how many seconds. */
export interface Program3DTiming { end: number; late: { id: string; by: number }[]; placed: { id: string; at: number; a: number; b: number }[]; where(at: number): { x: number; z: number; speed: number } }
export interface Jump3DView {
  setProgram(o: Program3DOptions): Promise<Program3DTiming | null>;
  set(o: Jump3DOptions): Promise<Jump3DTiming | null>;
  show(at: number): number;
  destroy(): void;
}
export function createView(host: HTMLElement, o?: { onLost?: () => void; first?: { jump: Jump3DCode; turns: number }; /** The whole rink, for a program. */ rink?: boolean }): Promise<Jump3DView>;
