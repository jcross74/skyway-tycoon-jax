# Close-up rendering in Skyway Tycoon

Open `#traffic` to follow a car, `#perspective` to follow a Skyway train, or `#boat` to ride along the river. The camera bar switches between **Overhead** and **Perspective**. Use `#river` for the crossing and `#night/river` to preview the lights. The regular **Follow train** view starts overhead. Zooming or panning returns to the survey camera for construction.

The game loads the close-up modules on demand. A direct link waits on the first load. Once the city is open, the map stays usable while that first load runs. The extra layers enter at 1.8 CSS pixels per map unit and leave below 1.55. River view can enter at a lower scale. The EverBank replay loads the passengers before playback and keeps the detailed models through the chant. Reduced graphics uses the same cast on smaller meshes. The 2D compatibility map uses frames rendered from these characters.

In reduced graphics, the overhead camera picks up the full sun cycle and textured surfaces at 2.6 CSS pixels per map unit. They stay on until you zoom out below 2.1. Roads, turf and platforms share a mipmapped grain tile. At 5 pixels per unit, cars cast contact shadows and headlights light the road.

Reduced close-ups use the same building footprints, window heights and curved glass normals as full graphics. The office interiors load once on approach. From 5 pixels per unit, up to five nearby street sections draw signs, awnings and shop windows from a single 1024 × 1024 texture. Upper floors use the window shader for trim. A shop follows the cutaway of its parent building.

The nearest cars keep the Blender bodies, seats, drivers and turning wheels. Reduced graphics draws the outward-facing glass once. At middle distances, each model uses a single instanced mesh with a separate mask for window reflections. The mesh changes in place when switching graphics settings, preserving the position, paint and brake state of each car. The WebGL overview uses nine small silhouettes derived from the same dimensions. The 2D compatibility map retains its original sprites.

Nearby sabal palms and live oaks use two instanced batches. The compact palm uses the same fan pattern as the close-up model, painted into the existing 768 × 768 tree atlas. The overhead camera sees 24 fronds on each palm. The palm and oak stay at 128 and 170 triangles respectively.

At 5 pixels per unit the camera picks up benches, grates, hydrants, planting beds, lamps and traffic signals at the same curb locations as full graphics. One draw covers up to 48 fixtures within 135 metres, capped at 5,200 triangles. A second draw adds contact shading and, after dark, the glow at each lamp and a pool of light on the pavement. Both draws disappear when the camera returns to the planning map.

At 4 pixels per unit and on the Acosta crossing, up to two trains use `skyway-compact.glb`. Each coach takes two draws, one for the body and interior and one for glass and cab markings. Passengers render separately. The windows and the St. Johns reflect the same Jacksonville panorama. A 256 × 256 wave texture distorts the river reflection. This skips the extra camera pass, so passing boats and cars don’t appear in the reflection.

Daytime close-ups reuse a cached 1024 × 1024 shadow map. The game measures moving frames both day and night. If at least 36 of 72 consecutive moving frames take longer than 21 ms, it drops the shadow pass and smaller sidewalk details for the rest of the close-up. Trees and nearby lamps and signals remain. Returning to the map resets the performance check.

## Asset sources

Ready-to-use assets are included in the project. Rebuilding them is optional.

To regenerate the lightweight coach, run `blender --background --factory-startup --python-exit-code 1 --python scripts/showcase-train.py -- --compact` from the project root.

| Asset | In-game use |
| --- | --- |
| [Asphalt 032, ambientCG](https://ambientcg.com/view?id=Asphalt032) · CC0 | The 2K color, OpenGL normal and roughness maps are packed into one 1K road texture. Lane markings and wear use the existing street geometry. |
| [Small Harbour Sunset, Poly Haven](https://polyhaven.com/a/small_harbour_sunset) · CC0 | The upper sky of the 4K EXR colors dawn and dusk. The photographed harbor is cropped out. |
| [Kloppenheim 06 Pure Sky, Poly Haven](https://polyhaven.com/a/kloppenheim_06_puresky) · CC0 | The city reuses the Acosta showcase sky. Sun and moon placement follow the simulation clock and are illustrative. |
| KayKit Forest Nature Pack 1.0 by [Kay Lousberg](https://kaylousberg.com/) · CC0 | Grass_1_B_Singlesided_Color4 and Rock_3_A_Color4 are merged into the planting beds. |
| Downtown City MegaKit, Quaternius, Source edition | Three interior projections give office and shop windows depth as the camera moves. The exterior geometry stays specific to Jacksonville. |
| PBR Material Library Vol. 1, Renovex, Part 1 | The formwork and smooth concrete tiles carry relief, surface color variation and roughness for the guideway, supports and station foundations. |
| Realistic Fan Palm Tree, ZFR Digital Arts | The nearest fan palms use the trunk texture with locally generated fronds. |
| Realistic Modern Character Pack, Chandan kumar singh | Eleven rigged characters for nearby pedestrians, station passengers and people riding the train. |
| East Bay vehicles, Showcase-102 and River-Fleet | Original Blender models. City vehicles and boats are scaled to the simulated streets, platforms and river. |

The local build uses six purchased Synty POLYGON models. The Shopping Plaza shelter faces a surveyed street at eligible stops. Shops supplies the East Bay tables and chairs. Palm City supplies the Northbank floating deck and railings. Pro Racer supplies the three ticket booths. These are decorative placements for the game and do not add bus or ferry service. Shelter sites refresh when the network changes and skip stops without a clear curb.

The street furniture script reads just those models from the four Unity packages into a temporary directory, recolors the models and packs the geometry for the on-demand city module. Keep the original packages out of the project. The generated furniture data is part of the game, separate from the CC0 assets above.

The scripts read the downloaded library from a path supplied at build time. They do not change the originals. The texture script uses FFmpeg and cwebp. The local game has no dependency on the Downloads folder.

```sh
python3 scripts/pack-streets.py "/path/to/Game Assets"
node scripts/pack-hd-materials.mjs "/path/to/Game Assets"
node scripts/hd-verge.mjs "/path/to/Game Assets/KayKit_Forest_Nature_Pack_1.0_SOURCE"
node scripts/pack-windows.mjs "/path/to/Downtown City MegaKit[Source].zip"
node scripts/pack-concrete.mjs "/path/to/PBR_Material_Library_Vol1_Part1_Brick_Concrete_Stone_Wood.zip"
node scripts/pack-palm.mjs "/path/to/zfr_palm_tree.zip"
blender --background --factory-startup --python-exit-code 1 --python scripts/hd-boats.py
```

## East Bay vehicles

The browser and [Unreal study](Unreal/EastBay/README.md) share the nine original Blender body designs. The browser loads only a compressed mesh file and four seated drivers at street scale. It instances one wheel design at the appropriate radius for each model. Paint, brake lights and wheel rotation vary by vehicle. Full and Reduced keep at most eight and four detailed cars in a perspective view, respectively. The overhead camera allows sixteen and eight. Other visible vehicles use the lighter designs in `src/showcase-lod.js`.

To rebuild the browser fleet from the East Bay Blender export and its matching scene manifest, run these commands from the repository root after installing the project dependencies.

```sh
blender --background Unreal/EastBay/Art/Export/EastBay.blend --python-exit-code 1 --python scripts/fleet-source.py
node scripts/pack-fleet.mjs
node --test tests/showcase-lod.test.js tests/city-traffic-models.test.js tests/scenic-commuters.test.js
```

The packer writes `public/acosta-cars.glb` and `src/fleet-data.js` together. The previous four-model Blender study stays in `models/`. Its generator writes only there.

See [Bay Street addresses and references](BAY-STREET.md) for the storefronts and lot shown in the drive.

## Commuters

To rebuild the characters, import the purchased package in Unity. Pass the path to its `Art/NPC Characters` folder to both scripts. The first script uses Python with NumPy, FFmpeg and cwebp. The second runs inside Blender. Keep the original Unity package, FBX files and source textures outside the game directory.

```sh
python3 scripts/commuter_atlas.py "/path/to/Art/NPC Characters"
blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/pack-commuters.py -- "/path/to/Art/NPC Characters"
```

Rebuild the smaller crowd meshes after packing the original characters. The driver export needs `dwebp` on the path. The last two commands render the stadium crowd and the 2D map passengers with Chrome. Start Vite first and set `GAME_URL` if the server runs on a port other than 5173.

```sh
npm install --prefix /private/tmp/skyway-commuter-lods --ignore-scripts meshoptimizer@1.3.0
node scripts/pack-commuter-lods.mjs /private/tmp/skyway-commuter-lods
node scripts/pack-drivers.mjs /private/tmp/skyway-commuter-lods
node scripts/pack-stands.mjs
node scripts/pack-platform.mjs
```

At high detail, the camera gives the nearest 24 station passengers the full mesh, or up to 36 during an EverBank crowd. The rest use compact meshes of about 2,950 triangles each with the same skeleton and texture. Reduced graphics loads only the compact meshes, even at the nearest zoom. Both trains can carry supporters as they pass. The stadium renders the same six outfits in three poses in a single draw call.

The intercom drives the hands on the train and the delayed response on each platform. The numbers and fabric colors come from `fanJerseys` in `src/riders.js`. The teal matches the `#006778` in the stadium logo. Rebuild the seating and platform textures after changing any jersey.

The game calculates each foot placement from the live route. Each flight has 42 steps, with 15 on the lower flight at stations with a raised concourse. Changes to the stair mesh should preserve the landing paths in `passengers.js`. Run `node --test tests/commuters.test.js tests/passenger*.test.js` to check shoe clearance, queue spacing and door timing.

## Checking the result

Run `npm test`, then start the game with `npm run dev`. The browser tests use Chrome with an isolated save.

```sh
node tests/hd-views.mjs
node tests/hd-fans.mjs
node tests/passengers.mjs
node tests/river-view.mjs
node tests/traffic-rush.mjs
node scripts/city-bench.mjs
```

The benchmark measures synchronized render time including readback. Actual display cadence depends on the device and the game's per-view frame caps.

The sky, road highlights and river follow the same simulated sun. The close-up renderer reuses scene depth for contact shading and distance haze, then softens highlights at reduced resolution. A separate 1024 × 1024 shadow map tracks nearby coaches and pedestrians in daylight so the city shadow map can stay cached. At night, a limited set of nearby lamps lights the street and storefronts.

Only the river and boat cameras render live planar water reflections. Buildings and vehicles use a shared city panorama, so passing traffic won't appear in shop glass. Most storefronts are representative, with fictional shop names. Check `#night/traffic` on a fresh page as well as after sunset to catch shadow textures that depend on a previous daytime frame.
