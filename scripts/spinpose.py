#!/usr/bin/env python3
"""Reads the body position in spins from local copies of the ISU segment replays, for the 3D skater.

    pip install mediapipe
    python3 scripts/spinpose.py <video files or folders> [--each 6] [--out spinpose-out]
    python3 scripts/spinpose.py --clip <video> <from second> <to second> <name>     one piece you picked yourself

ffmpeg has to be installed (scripts/autotime.ts needs it too). Which spins to read comes from the site's own
library: public/library/videos.json knows when each element is skated and the score sheets know how good it was.
The best-scored spins of each kind are read, one per skater.

Files are matched by the YouTube id in the name ("Title [id].mp4"), by the segment key ("gpjpn2026.0.mp4") or by
the replay's title, and must be the whole replay as published.

Only numbers are kept: 33 body points per frame, in spinpose-out/spins.json.gz. No pictures or footage. Finished
spins are kept, so a stopped run carries on where it was.
"""
import argparse, gzip, json, re, subprocess, sys, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/latest/pose_landmarker_heavy.task'
VIDEO = {'.mp4', '.mkv', '.webm', '.mov', '.m4v', '.ts'}
SPIN = re.compile(r'^(F?)(C?)(Co|S|C|L|U)Sp(B|[1-4])')


def plain(s):
    return re.sub(r'[^a-z0-9]+', ' ', s.lower()).strip()


def match(files, streams):
    """Which file holds which replay: {YouTube id: file}."""
    found = {}
    for f in files:
        for key, videos in streams.items():
            for v in videos:
                name = f.stem
                titled = plain(v['title']) in plain(name) and (len(videos) == 1 or plain(v.get('label', '')) in plain(name))
                if v['id'] in name or (name == key and len(videos) == 1) or titled:
                    found.setdefault(v['id'], f)
    return found


def spins(lib, have, each):
    """The best-scored timed spins in the files at hand, `each` per kind, a different skater every time."""
    db = json.loads((lib / 'videos.json').read_text())
    programs = {}
    for f in lib.glob('20*.json'):
        for p in json.loads(f.read_text())['programs']:
            programs[f"{p['ev']}.{p['sh']}.{p['rank']}"] = p
    kinds = {}
    for key, v in db['videos'].items():
        p = programs.get(key)
        if not p or not v.get('els') or v['id'] not in have or p['name'] != v['name']:
            continue
        for i, (el, at) in enumerate(zip(p['els'], v['els'])):
            m = SPIN.match(el[0])
            if m and at and at[1] - at[0] > 4:
                kinds.setdefault(m[3], []).append({'key': f'{key}.{i}', 'code': el[0], 'kind': m[3], 'fly': bool(m[1]), 'change': bool(m[2]),
                                                   'goe': el[4] / max(el[2], .1), 'who': v['name'], 'id': v['id'], 'from': at[0] - 1.5, 'to': at[1] + 1.5})
    out = []
    for kind, all_ in kinds.items():
        seen = set()
        for s in sorted(all_, key=lambda s: -s['goe']):
            if s['who'] not in seen and len(seen) < each:
                seen.add(s['who'])
                out.append(s)
    return out


def frames(path, a, b):
    """RGB frames between two moments, with their times."""
    import numpy as np
    q = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,avg_frame_rate', '-of', 'json', str(path)],
                                  capture_output=True, check=True).stdout)['streams'][0]
    n, d = map(int, q['avg_frame_rate'].split('/'))
    fps = min(60, n / d)
    h = min(1080, q['height'])
    w = round(q['width'] * h / q['height'] / 2) * 2
    run = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', str(max(0, a)), '-i', str(path), '-t', str(b - a), '-vf', f'scale={w}:{h},fps={fps}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
                           stdout=subprocess.PIPE)
    i = 0
    while len(raw := run.stdout.read(w * h * 3)) == w * h * 3:
        yield max(0, a) + i / fps, np.frombuffer(raw, np.uint8).reshape(h, w, 3)
        i += 1
    run.wait()


class Reader:
    """Finds the skater and follows her or him with a close crop, because the pose model misses small people."""

    def __init__(self, model):
        import mediapipe as mp
        from mediapipe.tasks import python as tasks
        from mediapipe.tasks.python import vision
        self.mp = mp
        self.find = vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(
            base_options=tasks.BaseOptions(model_asset_path=str(model)), min_pose_detection_confidence=.4))

    def look(self, img, box):
        """Points in one crop, in pixels of the whole picture, or None."""
        import numpy as np
        H, W = img.shape[:2]
        x, y, s = box
        x0, y0, x1, y1 = (int(v) for v in (max(0, x - s / 2), max(0, y - s / 2), min(W, x + s / 2), min(H, y + s / 2)))
        if x1 - x0 < 40 or y1 - y0 < 40:
            return None
        crop = np.ascontiguousarray(img[y0:y1, x0:x1])
        r = self.find.detect(self.mp.Image(image_format=self.mp.ImageFormat.SRGB, data=crop))
        if not r.pose_landmarks:
            return None
        flat = [(x0 + p.x * (x1 - x0), y0 + p.y * (y1 - y0), p.visibility) for p in r.pose_landmarks[0]]
        body = [v for *_, v in flat[11:29]]
        return (flat, r.pose_world_landmarks[0], sum(body) / len(body)) if sum(body) / len(body) > .45 else None

    def search(self, img):
        H, W = img.shape[:2]
        best = None
        for s in (H, H * .6):
            step = s * .5
            for j in range(max(1, round((H - s) / step) + 1)):
                for i in range(max(1, round((W - s) / step) + 1)):
                    r = self.look(img, (s / 2 + i * step, s / 2 + j * step, s))
                    if r:
                        ys = [p[1] for p in r[0]]
                        score = r[2] * (max(ys) - min(ys)) / H          # the skater is the biggest clear person
                        if not best or score > best[0]:
                            best = (score, r)
        return best and best[1]

    def read(self, path, a, b):
        """[time, 33 x (x, y, z in metres around the hips, how visible), hip x, hip y and body height in the picture]"""
        out, box, lost, shape = [], None, 0, None
        for t, img in frames(path, a, b):
            shape = img.shape
            r = self.look(img, box) if box else None
            if not r and (box is None or lost > 4) and lost % 5 == 0:
                r = self.search(img)
            if not r:
                lost += 1
                continue
            lost = 0
            flat, world, _ = r
            xs, ys = [p[0] for p in flat], [p[1] for p in flat]
            size = max(max(xs) - min(xs), max(ys) - min(ys))
            box = ((max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2, max(80, size * 1.6))
            out.append([round(t, 4), [[round(p.x, 3), round(p.y, 3), round(p.z, 3), round(f[2], 2)] for p, f in zip(world, flat)],
                        [[round(f[0], 1), round(f[1], 1)] for f in flat]])
        return {'size': shape and [shape[1], shape[0]], 'frames': out}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('videos', nargs='*', type=Path)
    ap.add_argument('--each', type=int, default=6, help='spins to read per kind (6)')
    ap.add_argument('--clip', nargs=4, metavar=('VIDEO', 'FROM', 'TO', 'NAME'))
    ap.add_argument('--out', type=Path, default=ROOT / 'spinpose-out')
    ap.add_argument('--lib', type=Path, default=ROOT / 'public/library')
    ap.add_argument('--model', type=Path)
    o = ap.parse_args()
    if o.clip:
        jobs = [({'key': o.clip[3], 'kind': o.clip[3], 'code': '', 'from': float(o.clip[1]), 'to': float(o.clip[2])}, Path(o.clip[0]))]
    else:
        files = [f for v in o.videos for f in (sorted(v.rglob('*')) if v.is_dir() else [v]) if f.suffix.lower() in VIDEO]
        if not files:
            sys.exit('No videos found. Give a folder or files, or see --help.')
        have = match(files, json.loads((o.lib / 'videos.json').read_text())['streams'])
        jobs = [(s, have[s['id']]) for s in spins(o.lib, have, o.each)]
        print(f'{len(files)} videos, {len(have)} known replays, {len(jobs)} spins to read')
        if not jobs:
            sys.exit('None of these files is a replay with timed elements. Put the YouTube id in the file name.')
    o.out.mkdir(parents=True, exist_ok=True)
    model = o.model or o.out / 'pose_landmarker_heavy.task'
    if not model.exists():
        print('Getting the pose model (30 MB)...')
        part = model.with_suffix('.part')
        urllib.request.urlretrieve(MODEL, part)
        part.rename(model)
    done = o.out / 'spins.json.gz'
    kept = json.loads(gzip.decompress(done.read_bytes())) if done.exists() else {}
    reader = Reader(model)
    for i, (s, f) in enumerate(jobs, 1):
        if s['key'] in kept:
            continue
        got = reader.read(f, s['from'], s['to'])
        n = len(got['frames'])
        print(f"{i}/{len(jobs)} {s['key']} {s['code']}: {n} frames with a body", flush=True)
        if n:
            kept[s['key']] = {k: v for k, v in s.items() if k not in ('who',)} | got
            tmp = done.with_suffix('.part')
            tmp.write_bytes(gzip.compress(json.dumps(kept, separators=(',', ':')).encode()))
            tmp.rename(done)
    reader.find.close()
    print(f'{len(kept)} spins in {done} ({done.stat().st_size // 1024} KB)' if done.exists() else 'Nothing could be read.')


if __name__ == '__main__':
    main()
