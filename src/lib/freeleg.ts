/**
 * Where the free foot is held, relative to the skater's body, on the entry
 * edge and on the exit edge of each one-foot turn: 1 in front of the body,
 * -1 behind it, 0 drawn in beside the skating foot. During the turn itself
 * the free foot is always held in close.
 *
 * These are common teaching positions; coaches vary them. Sources:
 * - Threes: FO3 free foot behind the skating heel, extended back after the
 *   turn to check (Ryabinin Camps; "The art of living and skating" blog);
 *   FI3 free foot behind on entry; BO3 "across in front of the skating foot at
 *   all times" (Amy Brolsma, iCoachSkating); BI3 in front before and after
 *   (Karen Olson, iCoachSkating).
 * - Brackets: FO held behind at the heel and behind on the exit (Ryabinin
 *   Camps; Amy Brolsma); back brackets held close with the free foot slightly
 *   forward.
 * - Rockers: forward rockers exit with the free leg extended to the front,
 *   backward rockers with it extended to the back (Icelandic Skating
 *   Association basic test exercises 14-17); free hip closed/open on entry/exit
 *   FO, open/closed BO, open/closed FI, closed/open BI (Karen Olson).
 * - Counters: FO slightly behind before, in front after (My Skate Coach); FI
 *   forward before and after; BO pulled behind, collected for the turn, further
 *   behind after; BI collected before, pulled behind after (Kate Charbonneau,
 *   iCoachSkating).
 */
export type LegSide = -1 | 0 | 1;
export type OneFootTurn = 'three' | 'bracket' | 'rocker' | 'counter';

const TABLE: Record<OneFootTurn, Record<string, [LegSide, LegSide]>> = {
  three: { FO: [-1, -1], FI: [-1, -1], BO: [1, 1], BI: [1, 1] },
  bracket: { FO: [-1, -1], FI: [-1, -1], BO: [1, 1], BI: [1, 1] },
  rocker: { FO: [-1, 1], FI: [-1, 1], BO: [1, -1], BI: [0, -1] },
  counter: { FO: [-1, 1], FI: [1, 1], BO: [-1, -1], BI: [0, -1] }
};

export function freeLeg(kind: OneFootTurn, dir: 'F' | 'B', edge: 'O' | 'I'): { entry: LegSide; exit: LegSide } {
  const [entry, exit] = TABLE[kind][dir + edge];
  return { entry, exit };
}
