"""Fit the Acosta drivers to each cabin in metres."""
from vehicles import _meshes

# Acosta pose, headrest X, steering wheel centre XYZ, crown height in metres.
# The steering rim and headrest sit much closer together in these interiors.
SEATS = {
    'GT': ('Sedan', .043,.508,.39,.882,1.311),
    'Volt': ('Pickup',.13,.675,.43,1.205,1.732),
    'Cross': ('Utility',-.060,.464,.395,1.,1.503),
    'Apex': ('Sedan', -.205, .305, .395, .866, 1.218),
    'Metro': ('Sedan', -.095, .430, .383, .900, 1.346),
    'Summit': ('Utility', .014, .555, .403, 1.135, 1.661),
    'Cove': ('Utility', -.065, .465, .381, 1.031, 1.526),
    'Ridge': ('Pickup', .18, .715, .445, 1.237, 1.779),
    'Trail': ('Pickup', .119, .658, .415, 1.197, 1.719),
}


def _driver(b, name, drivers, palette):
    pose, back, hub, left, height, crown = SEATS[name]
    actor, colors, faces, _ = drivers[pose + 'Driver']
    top = max(y for x, y, z in actor)
    grip_drop = {'Sedan': .306, 'Utility': .399, 'Pickup': .414}[pose]
    reach_x = hub + .036 - (back + .15 + .54)
    reach_z = height + .078 - (crown - grip_drop)
    # Preserve the head and shoulders. Shorten the forward reach below
    # shoulder level, bringing each hand onto the upper half of the rim.
    points = []
    for x, y, z in actor:
        reach = min(1, max(0, (x - .085) / .455)) if top - y > .23 else 0
        u = back + .15 + x + reach_x * reach
        v = crown + y - top + reach_z * reach
        points.append((u, left - z, v))
    # The commuter GLB contains duplicate seam triangles after position welding.
    ids = [tuple(round(v, 6) for v in p) for p in points]
    seen = set()
    b.group('SM_Fleet' + name)
    for face in faces:
        key = tuple(sorted(ids[i] for i in face))
        if key in seen:
            continue
        seen.add(key)
        color = tuple(sum(colors[i][k] for i in face) / 3 for k in range(3))
        nearest = min(palette, key=lambda c: sum((a - v)**2 for a, v in zip(c, color)))
        b.face(palette[nearest], [points[i] for i in face], smooth=True)


def build(b):
    drivers = _meshes('acosta-drivers.glb')
    palette = {
        (4, 3, 3): b.mat('DriverHair', 0x30221C, rough=.83),
        (59, 28, 18): b.mat('DriverWarm', 0x8B5B46, rough=.69),
        (121, 62, 44): b.mat('DriverLight', 0xC88F76, rough=.66),
        (9, 21, 42): b.mat('DriverNavy', 0x314C68, rough=.79),
        (102, 100, 95): b.mat('DriverLinen', 0xC3BFB0, rough=.81),
    }
    for name in SEATS:
        _driver(b, name, drivers, palette)
