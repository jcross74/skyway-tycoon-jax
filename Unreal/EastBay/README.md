# Skyway Tycoon · East Bay Street

Open `EastBay.uproject` in Unreal Engine 5.8. The map is `/Game/EastBay/EastBay`. Press **Play** to fly through the study as the traffic starts. Use the mouse and WASD. **Escape** exits Play. In the editing viewport, hold the right mouse button to fly with WASD, and use Q/E to descend or rise. Press G to hide editor icons. The **Views** folder in the Outliner has eighteen cameras. Right-click a camera and choose Pilot to see its framing.

Open [the local lineup](Previews/index.html#fleet) and choose a vehicle for its 3200 × 1800 close-up. **Play this shot** jumps to the matching drive. **All models** returns to the lineup. Use the arrow keys to change views or Escape to resume the film.

The silent 33-second movie has twelve separate camera takes from Unreal's Metal viewport. The camera follows the same vehicle trajectories as the level. Some takes begin before the start of the 16-second sequence to bring distant traffic into view.

## What the map represents

This study covers the north side of East Bay, starting at Ocean Street. The player can see the arched windows at Cowford, the five adjoining storefronts in the Holmes Building and the awning at the sports grill. These are the same buildings and dimensions used for this stretch of the browser game. The south side has a surface parking lot behind the trees.

| Address | What to look for | Reference |
| --- | --- | --- |
| 101 E Bay | Cowford Chophouse, with its restored bank façade, metal cornice and rooftop terrace | [Architect's project photos](https://www.dcoop.com/commercial/cowford-chophouse) and [Downtown Jacksonville](https://dtjax.com/elbow/) |
| 105–113 E Bay | Holmes Building, with paired brick piers and three upstairs windows per bay | [Petra Management leasing photos](https://www.petrajax.com/wp-content/uploads/2019/03/105-113-East-Bay-Street-Flyer.pdf) |
| 113 E Bay | The Albatross music venue at the east end of the Holmes Building | [Venue](https://thealbatrossjax.com/) |
| 119 E Bay | Bay Street Sports Grill, with two umbrellas outside | [Restaurant](https://baystreetsportsgrill.com/menu) |
| 112 E Bay | Bay and Ocean Lot, with thirteen stationary cars | [Downtown Jacksonville parking directory](https://dtjax.com/poi/bay-and-ocean-lot/) |

The four other Holmes storefronts carry street numbers. No current storefront brands were confirmed for those bays. Bold City [left 109 E Bay in June 2026](https://www.bizjournals.com/jacksonville/news/2026/06/15/bold-city-downtown.html). The architecture, sign treatments, lighting, furnishings and parking layout are approximations. Streets and distant buildings outside this block are illustrative.

The elevated line is a proposed extension. The paired guideways run east and west at 7.75 m. The three two-car trains use the game's blue 102 wrap. All traffic uses the same nine original vehicle designs, including cars at the far ends of the block. Their badges are fictional.

| Cars | SUVs | Pickups |
| --- | --- | --- |
| Apex coupe | Summit three-row | Trail off-road |
| GT electric fastback | Cross crossover | Volt electric |
| Metro sedan | Cove compact | Ridge crew cab |

`Tools/roster.py` assigns models and finishes to four lanes. All 33 drivers have distinct combinations drawn from 18 paints. Separate meshes let each wheel spin about its axle. The trim, glass, lights and badges keep their own finishes as body colors change. Run `python3 Tools/roster.py` to check spacing, paint assignments and adjacent repeats. After editing the roster, match the six tracking entries in `Tools/movie.py` by model and finish.

The 16-second Sequencer track `LS_EastBay` moves the vehicles, wheels and trains, then resets. The reset is visible. This isolated map has posed pedestrians and drivers, a free camera and no gameplay systems. It does not read the browser game's saves. The Unity traffic controller and its C# scripts are not used.

## Local source material

The working map and its assets are in `Content/EastBay`. Keep the purchased models and texture files local. The export uses ZID’s Modular City Street Pack and Modern City Street Pack from the Unity Asset Store cache, the existing commuter models and Acosta drivers, ambientCG Asphalt 032 and both concrete downloads. The generated Blender file contains mesh groups at their local origins. Unreal handles the material graphs, traffic placement, animation and lighting.

## Rebuilding on this Mac

These commands regenerate the study from the Skyway Tycoon workspace. Save any level edits in a separate map before rebuilding. Run from this directory with the editor closed. The original source packs, Node dependencies, Playwright Chromium and FFmpeg are needed for a fresh export.

```sh
blender="/Applications/Blender.app/Contents/MacOS/Blender"
editor="/Users/Shared/Epic Games/UE_5.8/Engine/Binaries/Mac/UnrealEditor-Cmd"
node Art/people.mjs
"$blender" --background --factory-startup --python-exit-code 1 --python Art/surfaces.py
"$blender" --background --factory-startup --python-exit-code 1 --python Art/export.py
"$editor" "$PWD/EastBay.uproject" /Engine/Maps/Entry -nullrhi -unattended -nosound -NoSplash -NoP4 -ExecutePythonScript="$PWD/Tools/build.py"
```

The remaining scripts use Unreal Editor with Metal. The play check verifies all 33 paint assignments for moving vehicles, 78 stationary car parts, the meshes and 204 animation bindings. It checks the displacement of every part and the rotation of all 132 wheels in Play In Editor. The film uses 66 frames per shot at 24 fps.

```sh
for script in playcheck render movie
do
  "$editor" "$PWD/EastBay.uproject" -ExecutePythonScript="$PWD/Tools/$script.py" -RenderOffscreen -NoScreenMessages -notexturestreaming -unattended -nosound -NoSplash -NoP4 -windowed -ResX=1600 -ResY=900
done
ffmpeg -y -framerate 24 -i Saved/Drive/drive-%04d.png -c:v libx264 -crf 15 -pix_fmt yuv420p -movflags +faststart -an Previews/EastBay-Drive.mp4
sh Tools/gallery.sh
node Tools/check-gallery.mjs
```

To serve the gallery locally with video seeking, run this command from the EastBay directory.

```sh
../../node_modules/.bin/vite preview --outDir Previews --host 127.0.0.1 --port 5238 --strictPort
```
