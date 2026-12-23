"""Turn the Jacksonville vector tile cache into local, metre-scale game geometry."""
import json
from collections import defaultdict
from functools import lru_cache
from math import atan, degrees, hypot, pi, sinh
from pathlib import Path
from sys import argv

from geo_download import CORE_X, CORE_Y, tile_coords

import mapbox_vector_tile
from shapely import get_parts, line_merge, set_precision, union_all
from shapely.geometry import MultiLineString, Polygon, box, shape

CACHE = Path(argv[1])
OUTPUT = Path(__file__).resolve().parents[1] / 'public' / 'geo.json'
WORLD = 4096 * 2**14
METRO = box(-12000, -15600, 17400, 14400)
TERRAIN = box(-28200, -24600, 28800, 15600)
FRONTIER = TERRAIN.difference(METRO)
ROAD_CLASSES = {'minor', 'tertiary', 'secondary', 'primary', 'trunk', 'motorway', 'rail'}
# The inner tiles already cover JU, Kent, FSCJ Downtown and LaVilla.
# Retain small buildings at these outer campus and shopping destinations too.
DETAIL_CENTERS = [
    (-5414, -11418),  # FSCJ North
    (14847, 3700),  # FSCJ South
    (10068, 11557),  # Deerwood
    (14445, 6229),  # UNF
    (10339, 351),  # Regency
    (12563, 7258),  # St. Johns Town Center
    (-2670, -18830),  # Jacksonville International Airport
    (-22160, 8220),  # FSCJ Cecil Center
    (25450, 3860),  # Jacksonville Beach Pier
    (25370, 60),  # Beaches Town Center
]


@lru_cache(None)
def east(x):
    return (x / WORLD * 360 - 180 + 81.66) * 96150


@lru_cache(None)
def south(y):
    return (30.325 - degrees(atan(sinh(pi * (1 - 2 * y / WORLD))))) * 110900


def metrise(coords, tx, ty):
    if isinstance(coords[0], (float, int)):
        return east(tx * 4096 + coords[0]), south(ty * 4096 + coords[1])
    return [metrise(part, tx, ty) for part in coords]


def points(line):
    return [(int(x), int(z)) for x, z in line.coords]


def regions(features, tolerance):
    # Dissolve overlapping buffers, then simplify the combined geometry so
    # tile edges cannot create straight cuts or seams through the river.
    merged = union_all(features, grid_size=1).intersection(TERRAIN)
    result = []
    for poly in get_parts(merged):
        if poly.geom_type != 'Polygon' or poly.area < 500:
            continue
        poly = poly.simplify(tolerance)
        rings = [points(poly.exterior)[:-1]] + [
            points(ring)[:-1] for ring in poly.interiors if Polygon(ring).area > 250]
        # At the clipped outer edge truncating to meters can collapse a
        # narrow spur. Repair it only after converting to integer points.
        rounded = Polygon(rings[0], rings[1:])
        if rounded.is_valid:
            result.append(rings)
        else:
            for part in get_parts(rounded.buffer(0)):
                if part.area >= 500:
                    result.append([points(part.exterior)[:-1]] +
                                  [points(ring)[:-1] for ring in part.interiors])
    return sorted(result, key=lambda region: -len(region[0]))


def lines_by_type(groups, tolerance=1.8):
    for key, lines in groups.items():
        # Cutting at tile boundaries rather than at junctions leaves most
        # long roads intact. Merge once more to join consecutive fragments.
        collection = set_precision(MultiLineString(lines), 1)
        for line in get_parts(line_merge(collection)):
            if line.length > 2:
                yield [*key, points(line.simplify(tolerance))]


def footprints(whole, center=False, outer=False):
    for height in sorted(whole, reverse=True):
        for poly in whole[height]:
            if poly.geom_type != 'Polygon' or poly.area < 75:
                continue
            x, z = poly.centroid.coords[0]
            # Retain smaller structures near the center where the camera
            # spends more time. Exclude sheds and minor outbuildings.
            min_area = min(225, max(75, hypot(x, z) / 20))
            if not center:
                min_area = 240 if 4400 < x < 12600 and -4500 < z < 2500 else 370
                if outer:
                    # Keep suburban centers dense, with fewer small houses
                    # and outbuildings along the longer approaches.
                    min_area = 275 if x > 24000 and -4800 < z < 7800 else 510
                if any(hypot(x - u, z - v) < 750 for u, v in DETAIL_CENTERS):
                    min_area = 120
            if height <= 5 and poly.area < min_area:
                continue
            tolerance = 1.5 if center or min_area < 240 else 2.7
            reduced = set_precision(poly.simplify(tolerance), 1)
            for part in get_parts(reduced):
                if part.area > 50:
                    yield [height, points(part.exterior)[:-1]]


def build():
    roads, extra_roads, outer_roads = (defaultdict(list) for _ in range(3))
    buildings, extra_buildings, outer_buildings = (defaultdict(list) for _ in range(3))
    air_routes = defaultdict(list)
    edges, outer_edges = defaultdict(list), defaultdict(list)
    center = box(east(CORE_X.start * 4096), south(CORE_Y.start * 4096),
                 east(CORE_X.stop * 4096), south(CORE_Y.stop * 4096))
    water, parks, sand, aprons = [], [], [], []
    for tx, ty in tile_coords():
        raw = (CACHE / f'{tx}-{ty}.pbf').read_bytes()
        tile = mapbox_vector_tile.decode(raw, default_options={'y_coord_down': True})
        bounds = box(east(tx * 4096), south(ty * 4096),
                     east((tx + 1) * 4096), south((ty + 1) * 4096))
        core = center.covers(bounds)
        # Keep each earlier map's feature order so seeded traffic and
        # buildings are stable. A border tile contributes to both sides.
        sectors = []
        if core:
            sectors.append((bounds, roads, buildings, edges, None))
        elif METRO.covers(bounds):
            sectors.append((bounds, extra_roads, extra_buildings, edges, None))
        else:
            if bounds.intersects(METRO):
                sectors.append((bounds.intersection(METRO), extra_roads, extra_buildings, edges, METRO))
            cutoff = None if FRONTIER.covers(bounds) else FRONTIER
            zone = bounds if cutoff is None else bounds.intersection(cutoff)
            sectors.append((zone, outer_roads, outer_buildings, outer_edges, cutoff))
        road_zones = [(zone, lines) for zone, lines, _, _, _ in sectors]
        strips = [(bounds.intersection(TERRAIN), air_routes)]
        for layer in ('water', 'landuse', 'landcover', 'park', 'transportation', 'building', 'aeroway'):
            for f in tile.get(layer, {}).get('features', []):
                props = f['properties']
                kind = props.get('class')
                if layer == 'water' and kind == 'swimming_pool':
                    continue
                if layer == 'landcover' and kind not in {'grass', 'wood', 'wetland', 'sand'}:
                    continue
                if layer == 'landuse' and kind not in {'pitch', 'playground', 'cemetery'}:
                    continue
                if layer == 'transportation' and kind not in ROAD_CLASSES:
                    continue
                if layer == 'building' and props.get('hide_3d'):
                    continue
                if layer == 'aeroway' and kind not in {'apron', 'runway', 'taxiway'}:
                    continue
                geom = f['geometry']
                geom['coordinates'] = metrise(geom['coordinates'], tx, ty)
                feature = shape(geom)
                if layer == 'transportation' or (layer == 'aeroway' and kind != 'apron'):
                    ground = layer == 'transportation'
                    key = (kind, props.get('brunnel') == 'bridge') if ground else (kind,)
                    for zone, lines in (road_zones if ground else strips):
                        for line in get_parts(feature.intersection(zone)):
                            if line.geom_type == 'LineString' and not line.is_empty:
                                lines[key].append(line)
                elif layer == 'building':
                    height = props.get('render_height', 5)
                    for part in get_parts(feature):
                        if not part.is_valid:
                            part = part.buffer(0)
                        for zone, _, whole, fragments, cutoff in sectors:
                            poly = part
                            if cutoff is not None and not cutoff.contains(poly):
                                poly = poly.intersection(cutoff)
                                if poly.is_empty:
                                    continue
                            group = whole if zone.contains(poly) else fragments
                            group[height].append(poly)
                else:
                    if layer == 'water':
                        target = water
                    elif layer == 'aeroway':
                        target = aprons
                    elif layer == 'landcover' and kind == 'sand':
                        target = sand
                    else:
                        target = parks
                    target.append(feature if feature.is_valid else feature.buffer(0))

    # Stitch building fragments at tile seams within each extract.
    for height, clipped in edges.items():
        for poly in get_parts(union_all(clipped, grid_size=1)):
            group = buildings if center.covers(poly.centroid) else extra_buildings
            group[height].append(poly)
    for height, clipped in outer_edges.items():
        outer_buildings[height].extend(get_parts(union_all(clipped, grid_size=1)))
    return {'water': regions(water, 2.5), 'parks': regions(parks, 3),
            'sand': regions(sand, 2.5), 'airfield': regions(aprons, 1.2),
            'runways': list(lines_by_type(air_routes, 1.2)),
            'roads': [*lines_by_type(roads), *lines_by_type(extra_roads, 3),
                      *lines_by_type(outer_roads, 4)],
            'buildings': [*footprints(buildings, center=True), *footprints(extra_buildings),
                          *footprints(outer_buildings, outer=True)]}


if __name__ == '__main__':
    data = build()
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_text(json.dumps(data, separators=(',', ':')) + '\n')
    print({key: len(value) for key, value in data.items()})
    print('Bytes:', OUTPUT.stat().st_size)
