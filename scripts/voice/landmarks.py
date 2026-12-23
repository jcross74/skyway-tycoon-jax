# /// script
# requires-python = ">=3.11,<3.12"
# dependencies = ["mediapipe==0.10.21", "numpy<2", "opencv-contrib-python==4.11.0.86"]
# ///
"""Measure a depth mesh for each printed portrait. No image data is written.

    uv run scripts/voice/landmarks.py [brooklyn-shifts brooklyn-yard ...]

The game needs only these coordinates and one shared triangle index.
"""
from collections import defaultdict
from pathlib import Path
import json
import sys

import cv2
import mediapipe as mp

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'public/residents'
FACE = mp.solutions.face_mesh


def topology():
    adjacent = defaultdict(set)
    for a, b in FACE.FACEMESH_TESSELATION:
        adjacent[a].add(b)
    faces = {tuple(sorted((a, b, c))) for a, b in FACE.FACEMESH_TESSELATION
             for c in adjacent[b] if a in adjacent[c]}
    # These two loops around the nostrils enclose smaller triangles.
    faces -= {(49, 64, 129), (279, 294, 358)}
    return [i for face in sorted(faces) for i in face]


def measure(mesh, image):
    data = cv2.imread(str(image))
    assert data.shape[:2] == (960, 720), image
    result = mesh.process(cv2.cvtColor(data, cv2.COLOR_BGR2RGB))
    if not result.multi_face_landmarks:
        raise ValueError(f'No face detected in {image}')
    face = result.multi_face_landmarks[0].landmark
    # MediaPipe depth is relative to image width. Store tenths of a pixel
    # with positive Z toward the viewer, in the 720 x 960 artwork space.
    return [round(v) for p in face[:468] for v in (7200*p.x, 9600*p.y, -7200*p.z)]


def write(path, data):
    path.write_text(json.dumps(data, separators=(',', ':')) + '\n', encoding='utf8')


if __name__ == '__main__':
    files = [ART / f'{arg}.webp' for arg in sys.argv[1:]] or sorted(ART.glob('*.webp'))
    with FACE.FaceMesh(static_image_mode=True, refine_landmarks=True,
                       min_detection_confidence=.42) as mesh:
        for image in files:
            coords = measure(mesh, image)
            write(image.with_suffix('.face.json'), coords)
    write(ROOT / 'src/resident-triangles.json', topology())
    print(f'Measured {len(files)} portraits.')
