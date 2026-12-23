# Hearing portraits

[The cast sheet](../previews/Residents.png) pairs the two speakers at each of Jacksonville’s 30 public hearings. All 60 are fictional adults. [Mayor Brooks’s painting](../public/mayor.webp) set the visual direction for the series. The golden sun, teal sky and textured shadows carry through the portraits. The setting changes with the neighborhood, from the hangars at Cecil to the fishing pier at Jacksonville Beach.

## Brooklyn’s opening statements

Higgsfield’s Seedance 2.6 Flash generated [Marisol Vega](../previews/Brooklyn-Marisol-Flash.mp4) and [Warren Tillman](../previews/Brooklyn-Warren-Flash.mp4) speaking at the hearing. Each performance used the same painting for its first and last frames and the resident’s synthesized reading as a voice reference.

In `src/residents.js`, `residentMedia` selects the `-hearing.mp4` file for these two opening statements. The matching M4A carries the same soundtrack for **Reduce motion** or when video playback fails. If the dialogue changes, update both files, their artist and transcript metadata, and the word starts and speech end time in `-hearing.json`. Measure the timing against the finished video. Rerecording the original `-quote` voice reference won’t change the video.

## Updating a painted portrait

Look up the speaker in `src/residents.js`. For example, the key `riverside/market` belongs to Nadia Brooks. Save her painting as `public/residents/riverside-market.webp` at 720 × 960 pixels. Leave a little sky above the hair, keep both eyes visible and start with the lips gently closed.

From the project root, run the following command to fit the face to the new painting.

```sh
uv run scripts/voice/landmarks.py riverside-market
```

MediaPipe measures 468 points on the face. The script writes `riverside-market.face.json` beside the painting and updates the shared mesh in `src/resident-triangles.json`. Omit the speaker ID to measure the full cast.

## Voices and movement

The other 58 opening statements and all council responses use the Three.js rig in `src/resident-rig.js`. Speech sounds guide the lips and jaw. Pauses and stressed vowels help time blinks, nods and brow movements. The recording also sets the pace for the word underline. Without WebGL the still portrait, audio and transcript remain available.

To rerecord Nadia’s statement after editing her line, run the following command with Node, uv, curl and ffmpeg installed.

```sh
uv run scripts/voice/residents.py riverside-market-quote
```

The first run downloads Kokoro-82M and its voices. The script reads the dialogue from the game and uses the speaker’s voice blend and speed from `CAST`. It generates the M4A and matching JSON timing file locally. Keep the pair together in `public/residents/`.

Run `npm test` after editing dialogue or portraits. With the preview server running, `node tests/residents.mjs` checks playback in Chrome.
