"""Load the posed driver meshes from the Acosta export."""

import json
from pathlib import Path
import struct


PUBLIC = Path(__file__).resolve().parents[3] / 'public'


def _meshes(filename):
    """Read the uncompressed, indexed meshes produced by our two traffic exporters."""
    raw = (PUBLIC / filename).read_bytes()
    size = struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:20 + size])
    start = 28 + size

    def read(index):
        attr = doc['accessors'][index]
        view = doc['bufferViews'][attr['bufferView']]
        offset = start + view.get('byteOffset', 0) + attr.get('byteOffset', 0)
        count = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[attr['type']]
        component = {5121: 'B', 5123: 'H', 5125: 'I', 5126: 'f'}[attr['componentType']]
        item = struct.Struct(f'<{count}{component}')
        stride = view.get('byteStride', item.size)
        return [item.unpack_from(raw, offset + i * stride) for i in range(attr['count'])]

    result = {}
    for node in doc['nodes']:
        primitive, = doc['meshes'][node['mesh']]['primitives']
        attrs = primitive['attributes']
        indices = [i for i, in read(primitive['indices'])]
        triangles = list(zip(indices[::3], indices[1::3], indices[2::3]))
        result[node['name']] = (read(attrs['POSITION']), read(attrs['COLOR_0']),
                                triangles, node.get('extras'))
    return result
