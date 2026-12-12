import type { Video } from './elements';

/**
 * Videos for one specific variant of a turn or step, keyed "kind-dir-edge" (e.g. "three-F-O").
 * Only videos made for that exact variant belong here. If unsure, leave it out.
 * Video titles were confirmed from search results; YouTube itself was not reachable while building.
 */
export const VARIANT_VIDEOS: Record<string, Video> = {
  'three-F-O': { id: 'njqJC85X8U0', title: 'How To Do A Forward Outside Three-Turn In Figure Skates' },
  'three-F-I': { id: 'lw07ZD2STJw', title: 'How To Do A Forward Inside Three-Turn In Figure Skates' },
  'three-B-O': {
    id: 'gstfxAQXv_I',
    title: 'How To Do Backward Three-Turns on Ice!! - Figure Skating Tutorial',
    note: { en: 'covers both backward three turns', nl: 'behandelt beide achterwaartse drieën' }
  },
  'three-B-I': {
    id: 'gstfxAQXv_I',
    title: 'How To Do Backward Three-Turns on Ice!! - Figure Skating Tutorial',
    note: { en: 'covers both backward three turns', nl: 'behandelt beide achterwaartse drieën' }
  },
  'bracket-B-O': { id: '_5leQ8gs0aA', title: 'Master the Backward Outside Bracket - Skating Exercises, Technique & Common Errors' },
  'bracket-B-I': {
    id: 'znJ1JJMOvXI',
    title: 'Learn To Do Backward Brackets - Figure Skating Tutorial',
    note: { en: 'covers backward brackets', nl: 'behandelt achterwaartse brackets' }
  },
  'rocker-F-O': { id: 'qy8uL8KuReA', title: 'Learn Forward Outside Rocker Turns - On Ice!' },
  'rocker-F-I': { id: 't4gMnvNNdN0', title: 'Learn Forward Inside Rocker Turns - On Ice!' },
  'counter-F-O': {
    id: 'MgHNtRr2O80',
    title: 'Learn To Do Forward Counter Turns - In Figure Skates!',
    note: { en: 'covers both forward counters', nl: 'behandelt beide voorwaartse counters' }
  },
  'counter-F-I': {
    id: 'MgHNtRr2O80',
    title: 'Learn To Do Forward Counter Turns - In Figure Skates!',
    note: { en: 'covers both forward counters', nl: 'behandelt beide voorwaartse counters' }
  },
  'counter-B-O': {
    id: 'b-t7iOyjGHM',
    title: 'Learn To Do Backward Counter Turns - In Figure Skates!',
    note: { en: 'covers both backward counters', nl: 'behandelt beide achterwaartse counters' }
  },
  'counter-B-I': {
    id: 'b-t7iOyjGHM',
    title: 'Learn To Do Backward Counter Turns - In Figure Skates!',
    note: { en: 'covers both backward counters', nl: 'behandelt beide achterwaartse counters' }
  },
  'mohawk-F-O': { id: 'fJZcOS_dbHk', title: 'How to do Forward Outside Mohawk - Figure Skating Technique' },
  'mohawk-B-I': {
    id: 'weGCbhbGU-U',
    title: 'How To: Backwards Inside Open and Closed Mohawks',
    note: { en: 'open and closed versions', nl: 'open en gesloten versie' }
  },
  'mohawk-F-I': { id: 'XLt_wKhZvS0', title: 'How to Do a Forward Inside Mohawk (C-Step) In Figure Skating' },
  'choctaw-F-O': { id: 'g22TnfG8qOM', title: 'How To Do Forward Outside Choctaws (S-Step Tutorial)' },
  'choctaw-F-I': { id: 'ST9-dNTC28s', title: "Learn Forward Inside Choctaw 'S- Steps' in Figure Skates!" },
  'choctaw-B-O': { id: 'kVBhb2U-q7Y', title: 'How To Do Backward Outside Choctaws - ( Step Tutorials)' }
};
