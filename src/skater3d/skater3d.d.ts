export type CameraName = 'side' | 'judge' | 'face' | 'above' | 'blade';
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
export interface Jump3DView {
  set(o: Jump3DOptions): Promise<Jump3DTiming | null>;
  show(at: number): number;
  look(camera: CameraName): void;
  onDrag(f: () => void): void;
  destroy(): void;
}
export function createView(host: HTMLElement, o?: { onLost?: () => void }): Promise<Jump3DView>;
