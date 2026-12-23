# Mayor Brooks

Each entry in [briefings](../src/mayor.js) has a spoken MP4 in `public/mayor` and a matching audio-only M4A for reduced motion. The game can play two lines in sequence when a victory coincides with a ridership milestone. The transport controls share the media clock, so a pause or replay affects the voice and face together.

[Word timings](../src/briefing-times.json) give the start of each word in milliseconds from the beginning of its own recording, including any opening silence. Each whitespace-separated word in the script gets one cue. Punctuation stays with the word. The cues were estimated with Whisper and adjusted against the final audio. When replacing a take, check its pauses and place names against the new soundtrack and update its timings even if the script stays the same.

## Camera timing in the game

| Element | Role | Starts | Duration | Motion | Relationship |
| --- | --- | --- | --- | --- | --- |
| Mayor | Lead | Playback | Full recording | Speaks to the player | Sets the clock |
| City | Support | Start of the location recording | About 2–4 seconds | Pull back, pan and settle on the site | Overlaps the opening sentence |
| Transcript | Support | First word | 80 ms per word | Ink fades in | Follows the voice through each pause |
| Place name | Support | Final approach | Until dismissal | Appears over the site | Stays with the map |
| Extension | Support | Camera settles | 3.2 seconds locally or 3.8 across several stops | Gold dots trace the surveyed track from the open station | Follows playback and stays visible until dismissal |

The portrait frame and route controls stay put so the player can read or act during the move. Service time stays paused so a trip across town never costs a day of service.

Check the approach to Brooklyn around the word “downtown.” The movement should be slowing down there. By the pause after “riverfront,” the player should be able to look from the marker to the river without the ground shifting. Check a two-part victory speech for a second cue when the mayor turns to the next neighborhood.

## Published briefings

[Watch all 24 briefings](http://127.0.0.1:5173/previews/Mayor-Briefings.html) while Vite is running. Select a line to see its transcript and hear the performance. This page runs independently of the game and leaves the saved city alone.

Higgsfield Seedance 2.6 generated the [original Brooklyn briefing](../previews/Mayor-Brooklyn-Higgsfield.mp4). Seedance 2.6 Flash generated the other 23. The original portrait anchors both ends of each shot. Each line used its own recording from the same synthetic female voice as the Brooklyn reference. The picture and voice play from one file.

The [performance list](voice/performances.json) identifies the finished masters in `previews/voice` and the verified text for each. The Beaches and network-completion masters include short dialogue edits to remove repeated syllables. For Five Points the packaging script replaces one black frame with a hold on the first visible frame. All three edits preserve the duration of the original shot.

## Rebuilding the game files

Run the following commands from the project root with Node, uv, FFmpeg and cwebp available. Use a fresh work directory to rebuild all published takes. Append individual keys such as `avondale stadium` to the first command for a smaller rebuild. Packaging existing takes uses no generation credits.

```sh
uv run scripts/voice/animate.py /tmp/skyway-dialogue
npm test
```

The script embeds each transcript, extracts a matching M4A and saves a WebP opening frame. The media tests flag outdated dialogue. A new quote needs a matching master and transcript. Keep changing numbers, player-supplied names and route instructions outside the quote.

## Voice references and local drafts

To make a fresh voice reference, edit the quote in `src/mayor.js` and run `uv run scripts/voice/render.py /tmp/skyway-dialogue avondale` with curl available. Replace the key as needed. Check the pronunciation and wording before requesting a new performance. The current master stays in use until the entry in `performances.json` changes.

The first run downloads Python dependencies and the [Kokoro-82M model](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0). Speech is synthesized locally using 53% af_sarah and 47% af_heart. Pronunciation overrides in `render.py` cover Jacksonville names and university abbreviations. Each WAV has a text transcript and a JSON list of timed speech sounds and pauses. The encoder embeds the transcript in both files so the tests can flag outdated dialogue. No speech service or Python installation is needed to play the game.

For draft keys without a finished performance, `animate.py` tracks the original head motion with MediaPipe. It reuses the actor’s own mouth shapes, blends adjacent sounds, moves the chin and returns to a resting smile during pauses. The original performance supplies the blinks, nods and upper-face expressions for these drafts. Inspect the result at normal speed, especially consonant closures, names and sentence breaks. When replacing the source shot, recalibrate the frame numbers and tracking geometry before encoding.

## Source performance

`public/mayor-briefing.mp4` is the silent 3:4 source performance generated with Higgsfield Seedance 2.6. Both keyframes use the same `public/mayor.webp` illustration exported as a PNG.

The briefing uses a still exported from frame zero to match the video’s framing. The current HD clip has no color matrix tag. BT.709 matches Chrome’s decoding. Regenerate the still when replacing the performance.

```sh
ffmpeg -loglevel error -i public/mayor-briefing.mp4 -vf 'scale=in_color_matrix=bt709,format=rgb24' -frames:v 1 -f image2pipe -vcodec png - | cwebp -quiet -q 95 -m 6 -o public/mayor-briefing.webp -- -
```

## Performance prompt

A locked-off animated illustration of this fictional city mayor addressing the player. Preserve the exact hand-painted 1940s Florida travel-poster style, paper texture, face, clothing and framing. Opening on this same friendly smile, she speaks conversationally for two short sentences to camera, giving a warm, thoughtful civic briefing about a new rail line. Her whole face is alive. Gentle eyebrows lift in emphasis, warm eyes maintain eye contact and blink naturally twice, cheeks and jaw move naturally with small, clear, varied mouth shapes. Subtle head turn, slight nod on a point, then an attentive pause and a return to the exact relaxed closed-mouth smile. Soft breath in the shoulders. Her hair and gold earrings respond subtly to her movement. Tasteful, restrained natural character animation in the SAME painted style, leave a half second of still smile at the end. Background absolutely static. No camera move, no zoom, no other people, no text, no captions, no cuts. Silent.

## Archived sprite study

The previous mouth poses are retained here for reference. They are no longer part of the runtime.

These are the original prompts for the built-in Imagegen edits of the illustrated game portrait in `public/mayor.webp`. One input portrait and one prompt per pose.

## soft

Use case: identity-preserve. Asset type: one registered speech pose for a game animation of fictional Mayor Evelyn Brooks. Input is the original 720×960 portrait. Keep exactly the same 3:4 canvas, framing, size, identity, eye position and gaze, jaw, head angle, nose, cheek creases, hair, expression, shoulders, wardrobe, landscape, lighting, shadows, screen printed illustration style, colors and grain. Preserve every pixel outside the lips and immediate inner mouth. No text, no extra objects, no new pose. Only edit the lips, retaining the original smile angle, warm red lip color and corners. Part her lips just slightly as she pronounces a quiet 'ee' with a narrow sliver of upper teeth, a friendly speaking expression.

## round

Use case: identity-preserve. Asset type: one registered speech pose for a game animation of fictional Mayor Evelyn Brooks. Input is the original 720×960 portrait. Keep exactly the same 3:4 canvas, framing, size, identity, eye position and gaze, jaw, head angle, nose, cheek creases, hair, expression, shoulders, wardrobe, landscape, lighting, shadows, screen printed illustration style, colors and grain. Preserve every pixel outside the lips and immediate inner mouth. No text, no extra objects, no new pose. Only edit the lips, retaining the original smile angle, warm red lip color and corners. Make her lips form a distinct conversational rounded ‘oh’ vowel, with a visible small round opening and slightly pursed lips. Natural, relaxed, no surprise.

## open

Use case: identity-preserve. Asset type: one registered speech pose for a game animation of fictional Mayor Evelyn Brooks. Input is the original 720×960 portrait. Keep exactly the same 3:4 canvas, framing, size, identity, eye position and gaze, jaw, head angle, nose, cheek creases, hair, expression, shoulders, wardrobe, landscape, lighting, shadows, screen printed illustration style, colors and grain. Preserve every pixel outside the lips and immediate inner mouth. No text, no extra objects, no new pose. Only edit the lips, retaining the original smile angle, warm red lip color and corners. Have her pronounce a clear mid-open ‘ah’ vowel in friendly conversation, upper teeth partly visible and a dark opening below them. Keep the width of the mouth. No grin.

Scale each 3:4 output to the portrait’s 720 × 960 resolution. Export the same 176 × 96 area at (300, 344) as `scripts/mayor-poses/mouth-{pose}.png`. Keep the original WebP for the closed mouth.
