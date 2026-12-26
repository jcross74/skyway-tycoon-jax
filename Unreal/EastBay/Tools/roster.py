"""East Bay traffic. Distances are in metres and speeds are in metres per second."""
from typing import NamedTuple


class Fit(NamedTuple):
    paint_slot: str
    front: float
    rear: float
    track_half: float
    radius: float


models = {
    'GT':     Fit('M_Garnet',     1.486, -1.390, .830, .353),
    'Apex':   Fit('M_ApexPaint',  1.455, -1.275, .814, .353),
    'Metro':  Fit('M_MetroPaint', 1.463, -1.367, .794, .353),
    'Cross':  Fit('M_CrossPearl', 1.500, -1.390, .825, .372),
    'Summit': Fit('M_SummitPaint',1.595, -1.485, .842, .405),
    'Cove':   Fit('M_CovePaint',  1.385, -1.315, .794, .372),
    'Volt':   Fit('M_Volt_Lagoon',1.770, -1.690, .870, .405),
    'Ridge':  Fit('M_RidgePaint', 1.890, -1.820, .887, .405),
    'Trail':  Fit('M_TrailPaint', 1.662, -1.585, .854, .405),
}

# sRGB, roughness, metallic. Shared paint finishes leave trim and glass intact.
palette = {
    'Garnet':    (0xD51B25, .205, .46),
    'Silver':    (0xCDD2D5, .235, .42),
    'Lagoon':    (0x0868BC, .213, .64),
    'Glacier':   (0xF0F1EA, .238, .20),
    'Ink':       (0x171C25, .183, .26),
    'Graphite':  (0x555D65, .237, .57),
    'Cement':    (0x929DA7, .221, .18),
    'Sand':      (0xBBA17F, .261, .25),
    'Spruce':    (0x21574A, .205, .45),
    'Midnight':  (0x182D54, .203, .39),
    'Burgundy':  (0x841E39, .200, .49),
    'Copper':    (0xC55E37, .236, .54),
    'Marigold':  (0xFFBA13, .219, .16),
    'Solar':     (0xF66720, .221, .23),
    'Atlantic':  (0x09767E, .196, .43),
    'Mist':      (0x73B8CE, .241, .26),
    'Sage':      (0x879579, .255, .23),
    'Amethyst':  (0x564476, .208, .48),
}

# Each lane has one speed, so spacing and wheel phasing stay deterministic.
# A model/finish combination appears just once during the whole sequence.
lanes = [
    (-7.72, -8.9, [
        (-101,'Metro','Glacier'), (-66,'Ridge','Graphite'), (-21,'Summit','Spruce'),
        (4,'Apex','Marigold'), (28,'GT','Garnet'), (52,'Cross','Silver'),
        (92,'Trail','Sand'), (128,'Metro','Burgundy'), (165,'Cove','Glacier'),
        (198,'Volt','Ink')]),
    (-10.96, -10.6, [
        (-54,'Cross','Garnet'), (-17,'Volt','Cement'), (64,'Metro','Atlantic'),
        (92,'Summit','Glacier'), (116,'Apex','Amethyst'), (169,'Ridge','Midnight'),
        (215,'GT','Silver')]),
    (-14.43, 10.25, [
        (-140,'Cove','Copper'), (-101,'Apex','Lagoon'), (-72,'Summit','Burgundy'),
        (-33,'GT','Ink'), (14,'Trail','Solar'), (48,'Cove','Mist'),
        (84,'Metro','Midnight'), (132,'Ridge','Sand')]),
    (-17.85, 8.6, [
        (-143,'Trail','Sage'), (-106,'Cross','Atlantic'), (-62,'Metro','Silver'),
        (-19,'Cove','Graphite'), (1,'Summit','Midnight'), (40,'Volt','Lagoon'),
        (68,'Ridge','Glacier'), (108,'GT','Copper')]),
]


def cars():
    for lane, (y, speed, row) in enumerate(lanes, 1):
        for i, (x, model, paint) in enumerate(row, 1):
            yield f'{lane}_{i:02}_{model}', model, paint, x, y, speed


def validate():
    roster = list(cars())
    pairs = {(model, paint) for _, model, paint, *_ in roster}
    assert len(pairs) == len(roster) == 33
    assert {model for model, _ in pairs} == models.keys()
    assert {paint for _, paint in pairs} == palette.keys()
    for _, _, row in lanes:
        for a, b in zip(row, row[1:]):
            assert b[0] - a[0] >= 9 and a[1] != b[1], (a, b)


def validate_meshes(meshes):
    expected = {prefix+model+tag for model in models for prefix, tag in
                [('SM_Fleet', ''), ('SM_Fleet', '_Glass'), ('SM_Rim', '')]}
    actual = {name for name in meshes if name.startswith(('SM_Fleet','SM_Rim'))}
    assert actual == expected, actual ^ expected
    widths = {}
    for model, fit in models.items():
        rim = meshes['SM_Rim'+model]
        assert abs(max(v[2] for v in rim['bounds'])-fit.radius) < .001, model
        body = meshes['SM_Fleet'+model]
        assert fit.paint_slot in body['slots'], model
        # Includes wing mirrors. Cars in adjacent lanes can pass at any time.
        widths[model] = max(abs(v[1]) for v in body['bounds'])
    envelopes = [(y, max(widths[name] for _, name, _ in row)) for y, _, row in lanes]
    for (y, half), (other, adjacent) in zip(envelopes, envelopes[1:]):
        assert abs(y-other) > half+adjacent, (y, other)


if __name__ == '__main__':
    validate()
    import json
    from pathlib import Path
    manifest = Path(__file__).resolve().parents[1]/'Art'/'Export'/'scene.json'
    if manifest.exists():
        validate_meshes(json.loads(manifest.read_text())['meshes'])
    print(f'{len(list(cars()))} unique configurations, {len(models)} models, {len(palette)} finishes')
