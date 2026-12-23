# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = [
#   "kokoro==0.9.4",
#   "misaki[en]==0.9.4",
#   "spacy==3.8.21",
#   "en-core-web-sm @ https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl",
#   "numpy==2.3.5",
#   "soundfile==0.13.1",
#   "torch==2.8.0",
#   "transformers==4.57.6",
#   "huggingface-hub==0.36.2",
# ]
# ///
"""Generate the game's on-board PA recordings using the local Kokoro voice studio.

    uv run scripts/voice/intercom.py
    uv run scripts/voice/intercom.py square exit-square
    uv run scripts/voice/intercom.py --output /tmp/skyway-alt duuuval duuuval-fans
    uv run scripts/voice/intercom.py --synthetic-lead --output /tmp/skyway-alt duuuval
    uv run scripts/voice/intercom.py --synthetic-fans --output /tmp/skyway-alt duuuval-fans

Only the final MP3s are used by the game. See render.py for the model cache.

The EverBank lead and fan response are recordings in public/intercom. Rebuilds
keep both in place or copy them to --output. Use --synthetic-lead and
--synthetic-fans independently or together to replace them in the output folder.

Travis Hunter leads the chant in the NFL on Prime reel, about 0:09 to 0:11.2.
    https://www.instagram.com/reel/DI2sVRJNryW/
The crowd comes from the Jaguars' First DUUUVAL video, about 0:04 to 0:07.7.
    https://www.youtube.com/watch?v=GIALjBWTpXE&t=4s

Additional listening reference for the synthetic crowd
    https://www.youtube.com/watch?v=UzctjDW34ws&t=7s (response from the stands)
"""
import argparse
import json
from pathlib import Path
import re
import shutil
import subprocess

import numpy as np
import torch
from misaki import en

from render import RATE, ROOT, load_voice
from residents import LEXICON, cast

# Misaki's US English vocabulary omits a number of street and family names.
NAMES = {
    "Jefferson": "ʤˈɛfəɹsən", "Weldon": "wˈɛldən", "Riverplace": "ɹˈɪvəɹplˌAs",
    "Klutho": "klˈuθO", "Durkeeville": "dˈɜɹkivˌɪl", "Mathews": "mˈæθjuz",
    "Cesery": "sˈɛsɹi", "Rowe": "ɹˈO", "Riverview": "ɹˈɪvəɹvjˌu",
    "Shirley": "ʃˈɜɹli", "Dunn": "dˈʌn", "Biscayne": "bɪskˈAn",
    "Duval": "duvˈɔl", "Middleburg": "mˈɪdəlbˌɜɹɡ", "Connie": "kˈɑni",
    "Eastside": "ˈistsˌId", "UF": "jˌu ˈɛf", "MLK": "ˌɛm ˌɛl kˈA",
    "Randolph": "ɹˈændɔlf", "Augustine": "ˈɔɡəstˌin",
    "Osborn": "ˈɑzbɔɹn", "Northbank": "nˈɔɹθbˌæŋk", "Riverwalk": "ɹˈɪvəɹwˌɔk",
    "Winston": "wˈɪnstən", "Cummer": "kˈʌməɹ", "Decca": "dˈɛkə",
    "VyStar": "vˈIstˌɑɹ", "Coxwell": "kˈɑkswˌɛl", "Seawalk": "sˈiwˌɔk",
    "Wolfson": "wˈʊlfsən", "Orleck": "ˈɔɹlɛk", "Jarboe": "ʤˈɑɹbO",
    "Apna": "ˈʌpnə", "Bazar": "bəzˈɑɹ", "Armsdale": "ˈɑɹmzdˌAl",
    "Redwire": "ɹˈɛdwˌIəɹ", "McNair": "məknˈɛɹ", "Douglas": "dˈʌɡləs",
    "cafés": "kæfˈAz", "Walmart": "wˈɔlmˌɑɹt",
}
PRONUNCIATIONS = {**LEXICON, **{word: f"[{word}](/{ipa}/)" for word, ipa in NAMES.items()}}


def duval(model, voice, rng, holds, peak, vowel, *, crowd):
    """Perform a single shout with separate holds on 'oo', 'ah' and the final L."""
    phones = f"dˈ{vowel}vˈɑl!"

    def chant(_, inputs):
        speech, pitch, energy, style = inputs
        # Each voice reaches the three sounds at different times. Hold the
        # stressed vowels and the transition into the dark L, in 25 ms frames.
        starts = np.flatnonzero(np.diff(speech[0, 0].cpu().numpy())) + 1
        oo, ah, ell = starts[[1, 4, 5]]
        repeats = torch.ones(speech.shape[-1], dtype=torch.long, device=speech.device)
        for frame, count in zip((oo, ah, ell), holds):
            repeats[frame] += count
        speech = speech.repeat_interleave(repeats, dim=-1)
        repeats = repeats.repeat_interleave(2)
        pitch = pitch.repeat_interleave(repeats, dim=-1)
        energy = energy.repeat_interleave(repeats, dim=-1)

        # The leader and crowd hold one high note, step down through the V,
        # then stay on the lower note nearly to the end of the shout.
        u_hold, a_hold, l_hold = holds
        ah += u_hold
        ell += u_hold + a_hold
        frames = np.arange(pitch.shape[-1]) / 2
        beats = [oo - 5, oo + 2, oo + 9, oo + u_hold * .78, ah - 6,
                 ah, ah + 6, ah + a_hold * .83, ell, ell + l_hold, ell + l_hold + 6]
        low = rng.uniform(.78, .87) if crowd else .795
        notes = [.72, 1, 1.015, .985, .976, low + .025, low, low * .985, low, low * .95, low * .83]
        contour = np.interp(frames, beats, notes) * peak
        if crowd:
            # Each fan drifts slightly from the two notes, especially at the end.
            drift = np.interp(frames, beats, [.91, .99, 1, 1.02, 1.01, 1, .99, 1.01, 1.02, 1, .96])
            contour *= 1 + (drift - 1) * (1 if peak > 385 else -1)
        contour *= rng.normal(1, .027 if crowd else .008, len(frames))
        pitch = torch.where(pitch > 50, pitch.new_tensor(contour) * .98 + pitch * .02, pitch)
        # Keep the held L voiced instead of stretching the fade into silence.
        energy = energy + (.7 if crowd else .45) * torch.clamp((energy - 4) / 3, 0, 1)
        if not crowd:
            # Maintain voicing through the V between the two sustained notes.
            bridge = slice(2 * (ah - 8), 2 * (ah + 1))
            energy[0, bridge] = torch.maximum(energy[0, bridge], energy[0, 2 * oo] - .8)
        tail = slice(2 * (ell - 2), 2 * (ell + l_hold + 2))
        energy[0, tail] = torch.maximum(energy[0, tail], energy[0, 2 * oo] - .25)
        return speech, pitch, energy, style

    with model.decoder.register_forward_pre_hook(chant):
        samples = model(phones, voice[len(phones) - 1], speed=.9).numpy().flatten()
    active = np.flatnonzero(abs(samples) > .004)
    samples = samples[max(0, active[0] - 500):active[-1] + 900]
    # Add a little bite to the held U and taper the release.
    samples /= np.sqrt(np.mean(samples ** 2))
    t = np.linspace(0, 1, len(samples))
    edge = np.interp(t, [0, .1, .33, .48, .85, 1], [0, 1, 1, .16, .14, 0])
    samples += (.23 if crowd else .87) * edge * (abs(samples) - np.mean(abs(samples)))
    samples *= np.interp(t, [0, .04, .08, .90, .97, 1], [.15, .62, 1, 1, .70, 0])
    return samples / np.sqrt(np.mean(samples ** 2))


def project_shout(samples, *, crowd):
    beats = [0, .10, .32, .405, .48, .78, .93, 1]
    gain = np.interp(np.linspace(0, 1, len(samples)), beats, [.75, 1.1, 1, .85, 1, 1.1, 1, .68])
    shout = samples * (gain[:, None] if crowd else gain)
    return shout * np.sqrt(np.mean(samples ** 2) / np.mean(shout ** 2))


def fan_response(model, voices):
    torch.manual_seed(2027)
    delivery = np.random.default_rng(2027)
    seats = np.random.default_rng(42)
    signals = []
    for name, voice in voices.items():
        high = name.startswith("af_")
        holds = tuple(map(int, delivery.integers([43, 46, 3], [51, 60, 7])))
        peak = delivery.uniform(392, 452) if high else delivery.uniform(350, 415)
        vowel = "u" if delivery.random() > .41 else "ʊ"
        samples = duval(model, voice, delivery, holds, peak, vowel, crowd=True)
        samples = np.tanh(samples * .5)
        samples *= np.interp(np.arange(len(samples)) / RATE, [0, .18, .30, len(samples)/RATE-.25, len(samples)/RATE], [.02, .5, 1, 1, 0])
        start = int(seats.triangular(0, .08, .23) * RATE)
        pan = seats.uniform(-.94, .94)
        gain = seats.uniform(.35, .72) if high else seats.uniform(.72, 1.25)
        # Two nearby fans lead from opposite sides of the aisle.
        if name == "am_eric":
            start, gain, pan = 0, 1.05, -.56
        elif name == "am_liam":
            start, gain, pan = int(.142 * RATE), 1.1, .7
        stereo = samples[:, None] * np.sqrt([1 - pan, 1 + pan]) * gain
        signals.append(np.pad(stereo, ((start, 0), (0, 0))))

    room = np.zeros((max(map(len, signals)) + int(.24 * RATE), 2))
    for signal in signals:
        room[:len(signal)] += signal
    # Short reflections off glass and metal inside the car.
    time = np.arange(int(.35 * RATE)) / RATE
    for side in range(2):
        impulse = seats.normal(size=len(time)) * np.exp(-time * 14)
        impulse[time < .009] = 0
        impulse *= .63 / np.linalg.norm(impulse)
        room[:, side] += np.convolve(room[:, side], impulse)[:len(room)]
    room = .87 * np.tanh(room * (.207 / np.sqrt(np.mean(room ** 2))))
    # Trim the inaudible room tail so the approach timer counts only the shout.
    return project_shout(room, crowd=True)[:-int(.18 * RATE)]


def encode(samples, text, path, effects=None):
    channels = 1 if samples.ndim == 1 else samples.shape[1]
    subprocess.run([
        "ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", str(channels), "-i", "pipe:0",
        *(["-af", effects] if effects else []),
        "-c:a", "libmp3lame", "-b:a", f"{64 * channels}k", "-metadata", "title=" + text, str(path),
    ], input=samples.astype("<f4").tobytes(), check=True)
    print(f"{path.stem} {len(samples) / RATE:.2f}s {text}", flush=True)


def record(model, voice, g2p, text, path):
    torch.manual_seed(2027)
    if path.stem == "duuuval":
        take = duval(model, voice, np.random.default_rng(2027), (33, 36, 5), 257, "u", crowd=False)
        samples = project_shout(.51 * np.tanh(take * .315), crowd=False)
        # Soften the close-mic hiss on the V before the PA boosts the midrange.
        blend = np.interp(np.linspace(0, 1, len(samples)), [.32, .40, .47, .53], [0, 1, 1, 0])
        samples += blend * (np.convolve(samples, np.ones(15) / 15, mode="same") - samples)
    else:
        line = text.replace("’", "'").replace(" & ", " and ").replace("Expy", "Expressway").replace("St.", "Saint")
        for word, reading in PRONUNCIATIONS.items():
            line = re.sub(rf"\b{re.escape(word)}\b", reading, line)
        phones = g2p(line)[0]
        if not phones or set(phones) - model.vocab.keys():
            raise ValueError(f"Missing pronunciation for {text}: {phones}")
        samples = model(phones, voice[len(phones) - 1], speed=.95).numpy().flatten()
        # Trim long pauses so a district and its platform number play as one phrase.
        nonquiet = np.flatnonzero(abs(samples) > .003)
        samples = samples[max(0, nonquiet[0] - 1200):nonquiet[-1] + 1900]
        samples *= min(.88 / np.max(abs(samples)), .091 / np.sqrt(np.mean(samples ** 2)))
    # Small ceiling speaker, a little midrange presence and a short reflection.
    effects = ("highpass=f=215,lowpass=f=4750,equalizer=f=1750:t=q:w=1.15:g=3,"
               "acompressor=threshold=0.095:ratio=2.6:attack=4:release=85:makeup=1.55,"
               "aecho=0.9:0.88:29|54:0.14|0.06")
    if path.stem == "duuuval":
        effects = "highpass=f=280,equalizer=f=850:t=q:w=1.6:g=6," + effects
    encode(samples, text, path, effects)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--models", type=Path, default=Path.home() / ".cache/skyway-voice")
    parser.add_argument("--voices", type=Path)
    parser.add_argument("--output", type=Path, default=ROOT / "public/intercom")
    parser.add_argument("--synthetic-lead", action="store_true",
                        help="Replace the recorded EverBank lead with a generated voice in the output directory")
    parser.add_argument("--synthetic-fans", action="store_true",
                        help="Replace the recorded EverBank response with generated voices in the output directory")
    parser.add_argument("stems", nargs="*")
    args = parser.parse_args()
    fetch = "import {intercomScript} from './src/intercom.js'; console.log(JSON.stringify([...intercomScript()]))"
    lines = dict(json.loads(subprocess.check_output(["node", "--input-type=module", "-e", fetch], cwd=ROOT)))
    if missing := set(args.stems) - lines.keys():
        parser.error(f"Unknown recordings {missing}")
    args.output.mkdir(exist_ok=True, parents=True)
    stems = list(args.stems or lines)
    for stem, synthesize, flag in (
        ("duuuval", args.synthetic_lead, "--synthetic-lead"),
        ("duuuval-fans", args.synthetic_fans, "--synthetic-fans"),
    ):
        if stem not in stems or synthesize:
            continue
        recording = ROOT / "public/intercom" / f"{stem}.mp3"
        target = args.output / recording.name
        if not recording.is_file():
            parser.error(f"Missing {recording.name}. Restore it or use {flag}.")
        if target.resolve() != recording.resolve():
            shutil.copyfile(recording, target)
        stems = [key for key in stems if key != stem]
    if not stems:
        return
    torch.set_num_threads(4)
    model, _ = load_voice(args.models)
    voices = cast(args.models, args.voices or args.models)
    speaker = .7 * voices["am_michael"] + .3 * voices["am_onyx"]
    g2p = en.G2P(trf=False, british=False)
    with torch.inference_mode():
        for key in stems:
            path = args.output / f"{key}.mp3"
            if key == "duuuval-fans":
                effects = ("highpass=f=280,highpass=f=285,equalizer=f=1600:t=q:w=0.9:g=5,"
                           "lowpass=f=4000,volume=-0.8dB")
                encode(fan_response(model, voices), lines[key], path, effects)
            else:
                record(model, speaker, g2p, lines[key], path)


if __name__ == "__main__":
    main()
