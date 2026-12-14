// Reading the live TES number from this tab while the replay plays in it. The page cannot read the
// pixels of the YouTube frame directly; Chrome can share a tab with the page itself, which it only
// does after the user picks the tab in its own dialog. Nothing is recorded or sent anywhere.

import { otsu, parseTes } from './autotime';

export interface Box { x: number; y: number; w: number; h: number }

/** Ask to share this tab. Resolves to a playing <video> of it. */
export async function captureThisTab(): Promise<{ video: HTMLVideoElement; stop: () => void }> {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { displaySurface: 'browser', frameRate: 8 },
    audio: false,
    // Chrome: offer this tab first, and allow choosing it.
    preferCurrentTab: true,
    selfBrowserSurface: 'include'
  } as DisplayMediaStreamOptions);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  await video.play();
  return { video, stop: () => stream.getTracks().forEach((t) => t.stop()) };
}

/** The whole captured frame, drawn into `canvas`. */
export function snapshot(video: HTMLVideoElement, canvas: HTMLCanvasElement) {
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d')!.drawImage(video, 0, 0);
}

const SCALE = 3, PAD = 12;

/**
 * The box from the captured frame as gray values (to notice changes) and as a clean black-on-white
 * picture, three times larger, for OCR.
 */
export function crop(video: HTMLVideoElement, box: Box, out: HTMLCanvasElement): Uint8ClampedArray {
  const w = Math.max(1, Math.round(box.w * SCALE)), h = Math.max(1, Math.round(box.h * SCALE));
  out.width = w + 2 * PAD;
  out.height = h + 2 * PAD;
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(video, box.x, box.y, box.w, box.h, PAD, PAD, w, h);
  const img = ctx.getImageData(PAD, PAD, w, h);
  const gray = new Uint8ClampedArray(w * h);
  for (let i = 0; i < gray.length; i++) gray[i] = (img.data[4 * i] * 299 + img.data[4 * i + 1] * 587 + img.data[4 * i + 2] * 114) / 1000;
  const cut = otsu(gray);
  let light = 0;
  for (const g of gray) if (g > cut) light++;
  // Dark text on light, whichever way round the broadcast draws it.
  const invert = light < gray.length / 2;
  for (let i = 0; i < gray.length; i++) {
    const on = gray[i] > cut !== invert ? 255 : 0;
    img.data[4 * i] = img.data[4 * i + 1] = img.data[4 * i + 2] = on;
    img.data[4 * i + 3] = 255;
  }
  ctx.putImageData(img, PAD, PAD);
  return gray;
}

/** Mean difference of two gray crops of the same size: how much the box changed. */
export function changed(a: Uint8ClampedArray | null, b: Uint8ClampedArray): number {
  if (!a || a.length !== b.length) return 255;
  let d = 0;
  for (let i = 0; i < a.length; i += 4) d += Math.abs(a[i] - b[i]);
  return d / (a.length / 4);
}

export interface NumberReader { read(c: HTMLCanvasElement): Promise<number | null>; done(): Promise<void> }

/** Tesseract, loaded only when timing starts. Digits only; a second try in another mode reads "0.00". */
export async function numberReader(paths?: { workerPath?: string; corePath?: string; langPath?: string }): Promise<NumberReader> {
  const { createWorker } = await import('tesseract.js');
  const w = await createWorker('eng', 1, paths);
  const set = (psm: string) => w.setParameters({ tessedit_char_whitelist: '0123456789.,', tessedit_pageseg_mode: psm as never });
  await set('7');
  return {
    async read(c) {
      const first = parseTes((await w.recognize(c)).data.text);
      if (first !== null) return first;
      await set('13');
      const text = (await w.recognize(c)).data.text.replace(/\s+/g, '');
      await set('7');
      // This mode can drop the point: "2341" is 23.41.
      return parseTes(text) ?? (/^\d{3,5}$/.test(text) ? Number(text) / 100 : null);
    },
    done: async () => { await w.terminate(); }
  };
}
