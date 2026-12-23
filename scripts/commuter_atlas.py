"""Pack the purchased NPC Characters textures for the close-up commuter meshes.

Run python3 scripts/commuter_atlas.py "/.../Art/NPC Characters" with ffmpeg,
cwebp and numpy installed. Blender only imports atlas_uv and its layout.
"""
# Coordinates in the PNGs count down from the top. Leave room for mipmap
# filtering on all sides and keep the largest tile for the face and skin.
SIZE = 1280
PAD = 6
SLOTS = {
    'body': (0, 0, 768),
    'top': (768, 0, 512),
    'bottom': (768, 512, 512),
    'hair': (0, 768, 512),
    'shoes': (512, 768, 256),
    'extra': (512, 1024, 256),
    'lashes': (768, 1024, 256),
    'hidden': (1024, 1024, 256),
}


def _part(material):
    # Handle both the Unity names and the original Character Creator FBX
    # names. Some of the FBX materials are named for the source hairstyle.
    key = material.split('.')[0].lower()
    if 'eye_lashes' in key:
        return 'lashes'
    if 'male_brow' in key:
        return 'hidden'  # Kevin's untextured brow cards are disabled in Unity.
    if 'body' in key or '4_meshes' in key:
        return 'body'
    if any(word in key for word in ('shirt', 'top', 'sweater', 'jacket')):
        return 'top'
    if any(word in key for word in ('pant', 'jeans', 'skirt', 'denim_shorts')) or key.endswith('_short'):
        return 'bottom'
    if any(word in key for word in ('shoe', 'boot', 'heel', 'sneaker')):
        return 'shoes'
    if any(word in key for word in ('hair', 'object021', 'wavy_short_bob', 'curtains', 'cap')):
        return 'hair'
    if any(word in key for word in ('glove', 'bun', 'sunglass')):
        return 'extra'
    raise ValueError('Unknown NPC surface: ' + material)


_layout = {}


def atlas_uv(name, meshname, materialname, u, v):
    """Return normalized Y-up UVs for a single Blender face corner."""
    key = (name, meshname, materialname)
    if key not in _layout:
        part = _part(materialname or meshname)
        x, y, size = SLOTS[part]
        scale = (size - 2 * PAD) / SIZE
        _layout[key] = ((x + PAD) / SIZE, 1 - (y + size - PAD) / SIZE, scale)
    x, y, scale = _layout[key]
    return x + u * scale, y + v * scale


def _texture_inputs(folder):
    import re

    # Material GUIDs matter. Katherine's top and Serena's trousers use maps
    # with different names, and Chen's hair map even spells his name "Chan".
    inputs = {}
    for tex in (folder / 'Texture').glob('*.meta'):
        match = re.search(r'^guid: (\w+)', tex.read_text(), re.M)
        if match:
            inputs[match[1]] = tex.with_suffix('')
    groups = {}
    for mat in sorted(folder.glob('Material*/*.mat')):
        part = _part(mat.stem)
        text = mat.read_text()

        def texture(key):
            guid = re.search(r'- _' + key + r':\s*m_Texture: [^\n]*guid: (\w+)', text)
            return inputs.get(guid[1]) if guid else None

        def scalar(key, default=1.0):
            value = re.search(r'- _' + key + r': ([\d.]+)', text)
            return float(value[1]) if value else default

        albedo = texture('BaseMap') or texture('MainTex')
        if not albedo:
            raise ValueError(f'Missing albedo for {mat}')
        ao = texture('OcclusionMap')
        # Nina's maps ship with the pack but are unassigned in the prefab.
        if not ao and part not in ('hair', 'lashes', 'extra'):
            ao = next((p for p in inputs.values()
                       if p.stem.lower() == albedo.stem.lower() + '_ao'), None)
        color = re.search(r'_BaseColor: \{r: ([\d.]+), g: ([\d.]+), b: ([\d.]+)', text)
        tint = tuple(map(float, color.groups())) if color else (1, 1, 1)
        groups[part] = (albedo, ao, tint, scalar('Cutoff', .4), scalar('OcclusionStrength'))
    if not groups.keys() >= {'body', 'top', 'bottom', 'shoes'}:
        raise ValueError(f'Missing wardrobe in {folder}')
    return groups


def _sample(path, width):
    import numpy as np
    from subprocess import check_output

    # The TIFFs label the fourth channel as unspecified. Ask ffmpeg for
    # RGBA explicitly so the authored hair-card coverage survives decoding.
    pixels = check_output([
        'ffmpeg', '-v', 'error', '-threads', '1', '-filter_threads', '1',
        '-i', str(path), '-frames:v', '1', '-vf', f'scale={width}:{width}:flags=lanczos',
        '-pix_fmt', 'rgba', '-f', 'rawvideo', '-'
    ])
    return np.frombuffer(pixels, dtype=np.uint8).reshape(width, width, 4)


def _tile(part, size, albedo, ao, tint, cutoff, strength):
    import numpy as np

    width = size - 2 * PAD
    source = _sample(albedo, width)
    rgb = source[:, :, :3].astype(np.float32)
    rgb *= np.array(tint, dtype=np.float32)
    if ao:
        # The Unity shader reads occlusion from G. Apply a partial ambient
        # term in linear light, leaving the rest for Three's live shadows.
        occlusion = _sample(ao, width)[:, :, 1].astype(np.float32) / 255
        rgb *= (1 - strength * .73 * (1 - occlusion[:, :, None])) ** (1 / 2.2)
    tile = np.full((width, width, 4), 255, np.uint8)
    tile[:, :, :3] = np.clip(rgb + .5, 0, 255)
    # Opaque clothing and skin can store gloss in alpha, particularly Max.
    # Remap each cutout's threshold onto the single 0.4 alpha test shared
    # by the merged mesh. Leave soft edges for filtered mipmaps.
    if part == 'lashes' or albedo.stem.lower().endswith(('_hair', '_bun')):
        a = source[:, :, 3].astype(np.float32) / 255
        if a.min() > .95 or a.max() < .2:
            raise ValueError(f'Invalid cutout map: {albedo}')
        shoulder = min(1., cutoff + .32)
        coverage = np.interp(a, [0., cutoff, shoulder], [0., .4, 1.])
        tile[:, :, 3] = (coverage * 255 + .5).astype(np.uint8)
    return np.pad(tile, ((PAD, PAD), (PAD, PAD), (0, 0)), mode='edge')


def _pack(model, output):
    import numpy as np
    from subprocess import check_output

    inputs = _texture_inputs(model.parent)
    atlas = np.zeros((SIZE, SIZE, 4), dtype=np.uint8)
    for part, material in inputs.items():
        x, y, size = SLOTS[part]
        atlas[y:y+size, x:x+size] = _tile(part, size, *material)
    header = f'P7\nWIDTH {SIZE}\nHEIGHT {SIZE}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n'
    data = header.encode() + atlas.tobytes()
    for quality in (88, 84, 80, 76):
        webp = check_output([
            'cwebp', '-quiet', '-m', '5', '-q', str(quality), '-alpha_q', '53',
            '-sharp_yuv', '-o', '-', '--', '-'
        ], input=data)
        if len(webp) <= 200 * 1024:
            break
    target = output / (model.stem.lower() + '.webp')
    target.write_bytes(webp)
    print(f'{target.name:17s} {len(webp)/1024:6.1f} KiB, q{quality}', flush=True)


if __name__ == '__main__':
    from argparse import ArgumentParser
    from pathlib import Path

    parser = ArgumentParser(description=__doc__)
    parser.add_argument('root', type=Path, help='Root directory of the imported NPC Characters pack')
    root = parser.parse_args().root
    models = sorted(root.glob('*_*/*.[fF][bB][xX]'))
    if len(models) != 11:
        parser.error('Expected the 11 Female_1–5 and Male_1–6 FBX models in the supplied folder')
    dest = Path(__file__).resolve().parents[1] / 'public' / 'commuters'
    dest.mkdir(parents=True, exist_ok=True)
    for model in models:
        _pack(model, dest)
