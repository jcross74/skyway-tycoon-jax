"""Import the seven posed commuters baked by people.mjs."""
import json
from pathlib import Path


def build(b):
    source = Path(__file__).parent / 'Export' / 'people.json'
    for person in json.loads(source.read_text()):
        name = person['name']
        mat = b.mat('Walker_' + name, 0xFFFFFF, rough=.7, texture='T_' + name + '.png')
        points, uvs = person['points'], person['uvs']
        indices = iter(person['indices'])
        for i, j, k in zip(indices, indices, indices):
            b.face(mat, [points[i], points[j], points[k]], True, [uvs[i], uvs[j], uvs[k]])
