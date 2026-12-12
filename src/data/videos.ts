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
  'mohawk-F-I': { id: 'XLt_wKhZvS0', title: 'How to Do a Forward Inside Mohawk (C-Step) In Figure Skating' },
  'choctaw-F-O': { id: 'g22TnfG8qOM', title: 'How To Do Forward Outside Choctaws (S-Step Tutorial)' },
  'choctaw-F-I': { id: 'ST9-dNTC28s', title: "Learn Forward Inside Choctaw 'S- Steps' in Figure Skates!" },
  'choctaw-B-O': { id: 'kVBhb2U-q7Y', title: 'How To Do Backward Outside Choctaws - ( Step Tutorials)' }
};
