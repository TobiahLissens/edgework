import type { Element } from '../data/elements';
import { baseValue, spinCode } from './sov';

/** The lowest base value an element can earn, for its card. Undefined for turns and steps. */
export function lowestValue(e: Element): number | undefined {
  if (e.jump) return baseValue(e.code === 'Eu' ? 'Eu' : '1' + e.jump.jump);
  if (e.spin) return baseValue(spinCode(e.spin.position, {}, 'B'));
  if (e.sequence) return baseValue(e.sequence.levels ? e.sequence.base + 'B' : e.sequence.base + '1');
  return undefined;
}
