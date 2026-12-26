#!/bin/sh
# Build the gallery from the 3200 x 1800 Unreal stills.
set -eu
cd "$(dirname "$0")/../Previews"
mkdir -p thumbs
for frame in *.png; do
    sips -s format jpeg -s formatOptions 85 -Z 300 "$frame" --out "thumbs/${frame%.png}.jpg" >/dev/null
done

# Keep identical framing, with a four-pixel gutter between cameras.
for model in Apex Sedan Metro Summit Crossover Cove Trail Pickup Ridge; do
    printf "file '../Previews/%s.png'\n" "$model"
done > ../Saved/fleet-list.txt
ffmpeg -v error -y -f concat -safe 0 -i ../Saved/fleet-list.txt \
    -vf 'scale=960:540:flags=lanczos,tile=3x3:padding=4:color=0x0a1b22' \
    -frames:v 1 -q:v 2 Fleet.jpg
sips -Z 300 Fleet.jpg --out thumbs/Fleet.jpg >/dev/null
