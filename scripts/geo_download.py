"""Fetch or resume the Jacksonville OpenFreeMap z14 cache for geo_build.py."""
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from subprocess import check_output
from sys import argv

CORE_X = range(4472, 4479)
CORE_Y = range(6739, 6746)
METRO_X = range(4469, 4484)
METRO_Y = range(6735, 6750)
REGION_X = range(4462, 4490)
REGION_Y = range(6730, 6750)


def tile_coords():
    # Start with the original footprint to preserve its data order for the game.
    for x in CORE_X:
        for y in CORE_Y:
            yield x, y
    for x in METRO_X:
        for y in METRO_Y:
            if x not in CORE_X or y not in CORE_Y:
                yield x, y
    for x in REGION_X:
        for y in REGION_Y:
            if x not in METRO_X or y not in METRO_Y:
                yield x, y


def fetch(url):
    return check_output(['curl', '--fail', '--silent', '--show-error',
                         '--compressed', '--retry', '3', '--max-time', '30',
                         '--user-agent', 'SkywayTycoon-Jacksonville/1.0', url])


def download(cache):
    cache.mkdir(parents=True, exist_ok=True)
    source = cache / 'source.txt'
    # Never combine different snapshots when extending a previous extract.
    if source.exists():
        template = source.read_text().strip()
    else:
        template = json.loads(fetch('https://tiles.openfreemap.org/planet'))['tiles'][0]
        source.write_text(template)
    print(template, flush=True)

    def request(tile):
        x, y = tile
        destination = cache / f'{x}-{y}.pbf'
        if destination.exists() and destination.stat().st_size:
            return 0
        data = fetch(template.format(z=14, x=x, y=y))
        temporary = destination.with_suffix('.part')
        temporary.write_bytes(data)
        temporary.replace(destination)
        return len(data)

    with ThreadPoolExecutor(max_workers=3) as pool:
        total = sum(pool.map(request, tile_coords()))
    print(f'Downloaded {total} bytes (uncompressed).')


if __name__ == '__main__':
    download(Path(argv[1]))
