# /// script
# requires-python = ">=3.11,<3.12"
# dependencies = ["mediapipe==0.10.21", "scipy>=1.12", "numpy<2", "opencv-contrib-python==4.11.0.86"]
# ///
"""Retarget the illustrated mayor's performance to each timed speech track.

    uv run scripts/voice/animate.py /tmp/skyway-dialogue [brooklyn stadium ...]

The actor's movement comes from the original moving shot. All lip and jaw
positions are in the same head-relative coordinate system, in source pixels.
Approved performances bypass retargeting. Requires ffmpeg on PATH and
cwebp to export the opening frame of each approved take.
"""
import argparse
import json
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

import cv2
import numpy as np
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import gaussian_filter1d

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'public/mayor-briefing.mp4'
OUTPUT = ROOT / 'public/mayor'
# Finished performances already include the actor's voice and animation.
# Preserve their verified wording so a later script edit fails the media test.
PERFORMANCES = json.loads(Path(__file__).with_name('performances.json').read_text(encoding='utf8'))
FPS = 24
W, H = 834, 1112

# Frame numbers in the original shot, grouped by visible articulation.
# A pair of poses represents the onset and glide of a diphthong.
PHONES = {
    'sil': 0, 'p': 149, 'b': 149, 'm': 149, 'v': 55, 'f': 55,
    'd': 75, 't': 75, 's': 111, 'z': 111, 'n': 28, 'l': 138,
    'θ': 52, 'ð': 52, 'ʃ': 67, 'ʒ': 67, 'dʒ': 67, 'tʃ': 67,
    'ɡ': 45, 'k': 45, 'ŋ': 45, 'ɾ': 45, 'h': 26, 'ɹ': 126, 'j': 75,
    'w': 117, 'u': 117, 'ʊ': 123, 'ɔ': 36, 'ə': 60, 'ɐ': 57,
    'ɜ': 38, 'ʌ': 57, 'ɑ': 43, 'æ': 98, 'ɛ': 96, 'ɪ': 26, 'i': 142,
    'eɪ': (12, 142), 'aɪ': (98, 26), 'aʊ': (43, 117), 'oʊ': (36, 117),
    'ɔɪ': (36, 26),
}
STABLE = [1, 2, 4, 5, 6, 168, 197, 195, 98, 327, 33, 263, 133, 362,
          129, 358, 226, 446, 209, 429, 50, 280, 101, 330, 205, 425, 97, 326]
LIPS = [61, 37, 0, 267, 291, 405, 17, 181, 13, 14]


def track(frames):
    import mediapipe as mp
    with mp.solutions.face_mesh.FaceMesh(
        static_image_mode=True, refine_landmarks=True, min_detection_confidence=.4
    ) as mesh:
        result = []
        for i, frame in enumerate(frames):
            faces = mesh.process(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)).multi_face_landmarks
            if not faces:
                raise ValueError(f'No face on frame {i}')
            result.append([(p.x, p.y, p.z) for p in faces[0].landmark])
        return np.array(result) * [W, H, W]


def head_plane(ref, pose):
    # Fit a rigid 3D head pose and project a plane at lip depth into this frame.
    a, b = ref[STABLE], pose[STABLE]
    x, y = a - a.mean(0), b - b.mean(0)
    u, s, v = np.linalg.svd(x.T @ y)
    rotation = u @ v * s.sum() / (x*x).sum()
    center = ref[[61, 291, 13, 14]].mean(0)
    at = b.mean(0) + (center - a.mean(0)) @ rotation
    basis = rotation[:2, :2]
    return np.column_stack((basis.T, at[:2] - [120, 95] @ basis))


def articulation(phones, t):
    # Adjacent sounds overlap. Give closures priority, even for a 25 ms stop.
    # A small visual lead lets the lips meet before the audible release.
    weights = {}
    for cue in phones:
        phone = cue['phone']
        start, end = cue['start'], cue['end']
        if t < start-.21 or t > end+.21:
            continue
        seal = phone in ('p', 'b', 'm')
        now = t + (.025 if seal else .032)
        width = min(.04, (end - start) * .36)
        distance = max(start+width-now, now-end+width, 0)
        weight = np.exp(-.5*(distance/.041)**2)
        if seal:
            weight *= 6
        if phone in ('ə', 'h', 'k', 'ɡ', 'ɾ', 't', 'd', 'n'):
            weight *= .68
        pose = PHONES[phone]
        if isinstance(pose, tuple):
            glide = np.clip(((now-start)/(end-start)-.33)*2.2, 0, 1)
            weights[pose[1]] = weights.get(pose[1], 0) + weight*glide
            weight *= 1-glide
            pose = pose[0]
        weights[pose] = weights.get(pose, 0) + weight
    if weights.get(149, 0) >= 3.6:
        return [(149, 1.)]
    active = sorted(weights.items(), key=lambda item: -item[1])[:3]
    poses = [(i, w) for i, w in active if w > active[0][1]*.06]
    return [(i, w / sum(v for _, v in poses)) for i, w in poses]


# This grid covers the lower face, leaving the nose, eyes, ears and neck fixed.
Y, X = np.mgrid[-32:288:320j, -40:280:320j].astype('f')
GRID = np.dstack((X, Y))
SAMPLES = GRID[3::8, 3::8] + .5
FIXED = np.array([[20, 50], [65, 50], [119, 58], [170, 50], [216, 60],
                  [-35, 134], [245, 152], [-18, 215], [245, 224],
                  [45, 270], [150, 276], [220, 270]])


def smooth(a, b, x):
    u = np.clip((x-a)/(b-a), 0, 1)
    return u*u*(3-2*u)


# Thin-plate splines extrapolate outside their control points. Constrain the
# field to the jaw so it cannot move the eyes, hair or earrings at the edges.
JAW = (smooth(27, 80, Y) * smooth(257, 212, Y) *
       smooth(-8, 47, X) * smooth(218, 190, X))[:, :, None]
TILE = (smooth(-32, -8, Y) * smooth(287, 263, Y) *
        smooth(-40, -16, X) * smooth(279, 255, X))[:, :, None]


def displacement(target, original, anchors, smoothing):
    field = RBFInterpolator(np.vstack((target, anchors)),
                            np.vstack((original-target, np.zeros_like(anchors))),
                            smoothing=smoothing)
    coarse = field(SAMPLES.reshape(-1, 2)).reshape(*SAMPLES.shape)
    return cv2.resize(coarse.astype('f'), (320, 320), interpolation=cv2.INTER_CUBIC)


def read_shot():
    # The input is untagged HD. Match the BT.709 interpretation in the browser.
    raw = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-i', str(SOURCE),
        '-vf', 'scale=in_color_matrix=bt709,format=bgr24', '-f', 'rawvideo', '-'])
    return np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)


class Performance:
    def __init__(self, work):
        self.frames = read_shot()
        # During the final breath return to exactly the same pose as the first
        # frame. In particular the two-part victory speech can then cut cleanly.
        last, first = self.frames[-1], self.frames[0]
        flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
        self.rest = flow.calc(cv2.cvtColor(last, cv2.COLOR_BGR2GRAY),
                              cv2.cvtColor(first, cv2.COLOR_BGR2GRAY), None)
        self.canvas = np.dstack(np.meshgrid(np.arange(W), np.arange(H))).astype('f')
        cache = work / 'track.npy'
        if not cache.exists() or cache.stat().st_mtime < SOURCE.stat().st_mtime:
            np.save(cache, track(self.frames))
        points = np.load(cache)
        assert len(points) == len(self.frames) == 241
        self.planes = gaussian_filter1d(
            np.array([head_plane(points[0], p) for p in points]), .85, axis=0)
        self.local = np.array([(p[:, :2]-m[:, 2]) @ np.linalg.inv(m[:, :2].T)
                               for p, m in zip(points, self.planes)])
        self.chin = gaussian_filter1d(self.local[:, 152, 1], .8)
        self.patches = {}
        for pose in PHONES.values():
            for i in pose if isinstance(pose, tuple) else (pose,):
                coords = cv2.transform(GRID, self.planes[i])
                self.patches[i] = cv2.remap(self.frames[i], coords, None, cv2.INTER_LINEAR)

    def frame(self, t, duration, weights):
        # Keep the nod and blinks continuous, and settle at the end of the line.
        moment = np.clip(t / duration * (len(self.frames)-1), 0, len(self.frames)-1)
        i = int(moment)
        mix = moment - i
        frame = cv2.addWeighted(self.frames[i], 1-mix,
                                self.frames[min(i+1, len(self.frames)-1)], mix, 0)
        strength = 1.
        if weights == [(0, 1.)]:
            if duration - t < .31:
                settle = smooth(.31, .06, duration - t)
                a = cv2.remap(frame, self.canvas - settle*self.rest, None, cv2.INTER_LINEAR,
                              borderMode=cv2.BORDER_REPLICATE)
                b = cv2.remap(self.frames[0], self.canvas + (1-settle)*self.rest, None,
                              cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
                return cv2.addWeighted(a, 1-settle, b, settle, 0)
            strength = smooth(0, 6, moment)*smooth(238, 228, moment)
            if not strength:
                return frame
        plane = self.planes[i] + (self.planes[min(i+1, 240)]-self.planes[i])*mix
        pose = self.local[i] + (self.local[min(i+1, 240)]-self.local[i])*mix
        target = sum(w*self.local[k, LIPS] for k, w in weights)
        # Drive chin and lower cheeks with the new articulation. Suppress
        # residual jaw movement from the source, including during pauses.
        jaw = np.array([[62, 179], [134, 205], [193, 177]])
        shift = np.clip(self.chin[i] - sum(w*self.chin[k] for k, w in weights), -26, 26)
        offset = np.array([[-.07, .6], [.06, 1], [.11, .6]]) * shift
        skin = displacement(np.vstack((target[:8], jaw)),
                            np.vstack((pose[LIPS[:8]], jaw+offset)), FIXED, 320)
        # Re-project the original movie and the new expression using the same
        # inverse head plane. Only blend lip textures after matching contours.
        x, y = np.round(plane @ [120, 122, 1]).astype(int) - 160
        inv = cv2.invertAffineTransform(plane)
        pixels = GRID + np.array([x+40, y+32], 'f')
        coords = cv2.transform(pixels, inv)
        lookup = coords + np.array([40, 32], 'f')
        skin = cv2.remap(skin * JAW, lookup, None, cv2.INTER_LINEAR) * TILE
        original = frame[y:y+320, x:x+320]
        base = cv2.remap(frame, pixels + cv2.transform(skin, plane[:, :2]) * strength,
                         None, cv2.INTER_LINEAR)
        active = weights[:2]
        expression = np.zeros_like(base, 'f')
        for k, w in active:
            delta = displacement(target, self.local[k, LIPS], FIXED, 16)
            sample = lookup + cv2.remap(delta, lookup, None, cv2.INTER_LINEAR)
            texture = cv2.remap(self.patches[k], sample, None, cv2.INTER_LINEAR)
            expression += texture * np.float32(w**2.2 / sum(v**2.2 for _, v in active))
        # Feather along the contours between the nose and upper lip, and
        # around the laugh lines. Keep the rest of the original performance.
        u, v = coords[:, :, 0], coords[:, :, 1]
        line = v + .135*(u-120)
        mask = (smooth(60, 77, line) * smooth(181, 153, line) *
                smooth(8, 38, u) * smooth(211, 188, u))[:, :, None]
        original[:] = np.clip(base + strength*mask*(expression-base), 0, 255).astype('uint8')
        return frame


def import_performance(key, output):
    take = PERFORMANCES[key]
    filename, text = take['file'], take['text']
    source = ROOT / 'previews/voice' / filename
    print(f'Importing {key} from {filename}', flush=True)
    first = take.get('firstVisibleFrame', 0)
    video = ['-c:v', 'copy']
    if first:
        # Some takes open on a black frame. Hold the first visible frame for
        # those ticks and leave the original audio and video timeline intact.
        video = ['-vf', f'trim=start_frame={first},setpts=PTS-STARTPTS,tpad=start={first}:start_mode=clone',
                 '-c:v', 'libx264', '-crf', '15', '-preset', 'fast', '-threads', '4']
    movie = output / f'{key}.mp4'
    subprocess.run([
        'ffmpeg', '-y', '-v', 'error', '-i', str(source),
        '-map', '0:v:0', '-map', '0:a:0', *video, '-c:a', 'copy', '-metadata', f'comment={text}',
        '-movflags', '+faststart', str(movie)
    ], check=True)
    # Match the browser's decoding of the untagged HD source while loading.
    first_frame = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-i', str(movie), '-frames:v', '1',
        '-vf', 'scale=in_color_matrix=bt709,format=rgb24', '-f', 'image2pipe', '-c:v', 'png', '-'
    ])
    subprocess.run(['cwebp', '-quiet', '-q', '95', '-m', '6', '-o', str(output / f'{key}.webp'),
                    '--', '-'], input=first_frame, check=True)


def render(actor, work, key, output):
    cues = json.loads((work / f'{key}.json').read_text())
    text = (work / f'{key}.txt').read_text(encoding='utf8')
    duration = cues[-1]['end']
    print(f'Rendering {key} ({duration:g}s)', flush=True)
    movie = output / f'{key}.mp4'
    with subprocess.Popen([
        'ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24',
        '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', str(work / f'{key}.wav'),
        '-vf', 'scale=600:800:out_color_matrix=bt709:flags=lanczos,format=yuv420p',
        '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
        '-c:v', 'libx264', '-crf', '19', '-preset', 'fast', '-threads', '5',
        '-c:a', 'aac', '-b:a', '80k', '-metadata', f'comment={text}',
        '-movflags', '+faststart', str(movie)
    ], stdin=subprocess.PIPE) as encoder:
        for n in range(int(np.ceil(duration*FPS))):
            t = n / FPS
            encoder.stdin.write(actor.frame(t, duration, articulation(cues, t)))
        encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError(f'Encoding {key} failed')


def export_audio(key, output):
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(output / f'{key}.mp4'), '-vn', '-c:a', 'copy',
                    '-movflags', '+faststart', str(output / f'{key}.m4a')], check=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('work', type=Path)
    parser.add_argument('keys', nargs='*')
    parser.add_argument('--output', type=Path, default=OUTPUT)
    args = parser.parse_args()
    cv2.setNumThreads(1)
    args.output.mkdir(parents=True, exist_ok=True)
    shot = None
    keys = args.keys or sorted({path.stem for path in args.work.glob('*.wav')} | PERFORMANCES.keys())
    # Keep the existing files intact if any step of a take fails.
    for key in keys:
        with TemporaryDirectory(dir=args.output) as work:
            staging = Path(work)
            if key in PERFORMANCES:
                import_performance(key, staging)
            else:
                if shot is None:
                    shot = Performance(args.work)
                render(shot, args.work, key, staging)
            export_audio(key, staging)
            for asset in staging.iterdir():
                asset.replace(args.output / asset.name)
