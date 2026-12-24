// Works out the skirt and hair of a program beside the page, so playing it stays smooth. The page sends the poses for a
// few seconds, one per tick; the cloth comes back in portions.
import { bake, girthOf, TICK } from './cloth.js';

self.onmessage = ({ data: { id, poses, START, END, table, rows, tie, way, sub } }) => {
  const at = t => poses[Math.max(0, Math.min(poses.length - 1, Math.round((t - START) * TICK)))], job = bake(at, START, END, { girth: girthOf(table, rows), tie, way, sub });
  let sent = 0;
  for (;;) {
    const { value: c, done } = job.next();
    if (done || c.frames >= sent + 45) {
      const n = c.skirt.length / (Math.ceil((END - START) * 60) + 2), m = c.tail.length / (c.skirt.length / n), skirt = c.skirt.slice(sent * n, c.frames * n), tail = c.tail.slice(sent * m, c.frames * m);
      self.postMessage({ id, from: sent, frames: c.frames, skirt, tail, done }, [skirt.buffer, tail.buffer]); sent = c.frames;
    }
    if (done) return;
  }
};
