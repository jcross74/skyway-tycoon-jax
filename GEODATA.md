# Jacksonville map data

[OpenFreeMap](https://openfreemap.org/) · [© OpenMapTiles](https://openmaptiles.org/) · [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)

The game includes a modified, simplified geographic database in [public/geo.json](public/geo.json). This database is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). It uses OpenStreetMap data served by OpenFreeMap in the OpenMapTiles schema. The [OpenMapTiles schema](https://github.com/openmaptiles/openmaptiles) is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The extract uses OpenFreeMap snapshot `20261214_190122_pt`, zoom 14, tiles 4462–4489 by 6730–6749. The game uses a 57 km by 40.2 km rectangle from these 560 tiles. It covers Downtown, the airport, the Beaches, FSCJ Cecil Center and the neighborhoods between them. All map data is local, so playing requires no map service or API key.

## Geometry

Every point is a pair of integer meters. East is `x = (longitude + 81.66) * 96150` and south is `z = (30.325 - latitude) * 110900`. The extract spans `x = -28200…28800` and `z = -24600…15600`. The local projection and simplification are for gameplay. They are unsuitable for surveying or navigation.

* `water`, `parks`, `sand` and `airfield` contain polygons. Each polygon starts with its outer ring and may include inner rings for islands or other holes. Water includes the Atlantic Ocean. Green space includes woods, wetlands, grass, playing fields, playgrounds, nature reserves and cemeteries. Sand includes the coastal beaches. Airfield polygons represent aircraft parking aprons.
* `runways` contains `[class, line]` records for runway and taxiway centerlines. The game estimates their widths and keeps these lines separate from street traffic.
* `roads` contains records of the form `[class, isBridge, line]`. Classes include motorway, trunk, primary, secondary, tertiary, minor and rail. Service roads, trails and construction are omitted. The 28,619 streets in the previous 225-tile map come first to preserve their order in the traffic simulation. Roads in the surrounding tiles keep both endpoints and use a coarser simplification of bends.
* `buildings` contains `[height, outerRing]` records. Heights are the source tile's render heights in meters. Most buildings have a default height of 5 m. The extract keeps smaller footprints near Downtown, along the Arlington–Regency corridor, on the coast and within 750 m of the destinations listed in [geo_build.py](scripts/geo_build.py). Coverage varies by neighborhood.

Rings omit the closing duplicate. Lines keep both endpoints. The build script joins features across tile boundaries and simplifies their outlines.

## Guideways and the stadium approach

[JTA’s description of the Skyway](https://health.jtafla.com/media/qvjdkxzt/08-inspection-of-bridge-structures-2019.pdf#page=6) describes two parallel elevated guideways. The game offsets the two running paths from each saved route. Their spacing, turnouts and spans are scaled for play. Pier placement uses the footprint of each base, mapped road widths and nearby buildings. Crossbeams can span the traffic lanes. The Acosta crossing uses the bridge median.

[Jacksonville ordinance 2022-0839-E](https://jaxcityc.legistar.com/LegislationDetail.aspx?GUID=CCAA590B-9C5A-4A98-936B-9A8BA080FBE6&ID=5924901&Options=&Search=) extended the East Bay Street name along the former Gator Bowl Boulevard from A. Philip Randolph Boulevard to the base of the Hart Bridge. The [city’s Shipyards site review](https://dia.jacksonville.gov/cms/getattachment/9940d340-eb78-4c67-a906-a063843760c2/20230511_DDRB-AGENDA-PACKET#page=169) places the hotel and offices south of Bay Street. The game follows the mapped divided road past the Shipyards, then turns toward the southwest side of EverBank Stadium. The rail alignment, plaza and station near Gate 1 are fictional.

## Refresh the extract

These commands require Python 3.9 or newer and curl. Run them from the project root. The fetch script downloads the Jacksonville tiles from [OpenFreeMap](https://openfreemap.org/) to a temporary directory. A new snapshot can change the result.

```sh
workdir=$(mktemp -d)
python3 -m venv "$workdir/venv"
"$workdir/venv/bin/python" -m pip install mapbox-vector-tile==2.2.0 shapely==2.0.7
"$workdir/venv/bin/python" scripts/geo_download.py "$workdir/tiles"
"$workdir/venv/bin/python" scripts/geo_build.py "$workdir/tiles"
cat "$workdir/tiles/source.txt"
```

Rerunning the download with the same directory fetches only missing tiles from the snapshot recorded in `source.txt`. Use a new directory to refresh to a newer snapshot. Update the snapshot identifier above when replacing the database. Keep the attribution links in the game.
