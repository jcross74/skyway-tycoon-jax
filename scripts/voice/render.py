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
"""Record Mayor Brooks from src/mayor.js with Node and uv. First use needs curl.

    uv run scripts/voice/render.py /tmp/skyway-dialogue
    uv run --offline scripts/voice/render.py /tmp/skyway-dialogue brooklyn stadium

The first run caches Kokoro-82M v1.0 (Apache 2.0) and its US English voices
under ~/.cache/skyway-voice. Use --models to point to an existing local copy.
https://huggingface.co/hexgrad/Kokoro-82M
No text or recordings leave this machine. Each WAV has a matching JSON array
of {phone, start, end} in seconds. "sil" marks a pause.
"""

import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile

import numpy as np
import soundfile as sf
import torch
from kokoro import KModel
from misaki import en

ROOT = Path(__file__).resolve().parents[2]
REPO = "hexgrad/Kokoro-82M"
MODELS = {
    "config.json": "5abb01e2403b072bf03d04fde160443e209d7a0dad49a423be15196b9b43c17f",
    "kokoro-v1_0.pth": "496dba118d1a58f5f3db2efc88dbdc216e0483fc89fe6e47ee1f2c53f18ad1e4",
    "voices/af_heart.pt": "0ab5709b8ffab19bfd849cd11d98f75b60af7733253ad0d67b12382a102cb4ff",
    "voices/af_sarah.pt": "49bd364ea3be9eb3e9685e8f9a15448c4883112a7c0ff7ab139fa4088b08cef9",
}

RATE = 24000
FRAME = 600  # samples per duration unit in Kokoro
FPS = RATE // FRAME

# Misaki accepts an IPA override in the form [word](/phones/).
LOCAL = {
    "Northside": "nˈɔɹθsˌId", "Southside": "sˈWθsˌId", "Westside": "wˈɛstsˌId",
    "Cecil": "sˈisᵊl", "LaVilla": "ləvˈɪlə", "Skyway": "skˈIwˌA",
    "EverBank": "ˈɛvəɹbˌæŋk", "FSCJ": "ˌɛf ˌɛs sˌi ʤˈA", "UNF": "jˌu ˌɛn ˈɛf",
    "Intracoastal": "ˌɪntɹəkˈOstᵊl", "Deerwood": "dˈɪɹwˌʊd", "Southbank": "sˈWθbˌæŋk",
}
READ_AS = {word: f"[{word}](/{phones}/)" for word, phones in LOCAL.items()}
READ_AS.update({"103rd": "one oh third", "St. Johns": "Saint Johns", "JAX": "Jacks"})
IPA = {
    "A": "eɪ", "I": "aɪ", "W": "aʊ", "Y": "ɔɪ", "O": "oʊ", "T": "ɾ",
    "ʤ": "dʒ", "ʧ": "tʃ", "ᵊ": "ə", "ᵻ": "ɪ",
}


def load_voice(folder):
    folder.mkdir(parents=True, exist_ok=True)
    for name, expected in MODELS.items():
        path = folder / Path(name).name
        with tempfile.TemporaryDirectory(dir=folder) as tmp:
            source = path if path.exists() else Path(tmp) / path.name
            if source != path:
                subprocess.run([
                    "curl", "-fsSL", "--retry", "2", "-o", source,
                    f"https://huggingface.co/{REPO}/resolve/main/{name}",
                ], check=True)
            with source.open("rb") as f:
                if hashlib.file_digest(f, "sha256").hexdigest() != expected:
                    raise ValueError(f"Checksum mismatch for {name}")
            if source != path:
                source.replace(path)

    model = KModel(repo_id=REPO, config=str(folder / "config.json"),
                   model=str(folder / "kokoro-v1_0.pth")).eval()
    heart = torch.load(folder / "af_heart.pt", map_location="cpu", weights_only=True)
    sarah = torch.load(folder / "af_sarah.pt", map_location="cpu", weights_only=True)
    return model, heart * .47 + sarah * .53


def align(phonemes, samples, durations):
    if len(durations) != len(phonemes) + 2 or sum(durations) * FRAME != len(samples):
        raise ValueError("Kokoro's duration clock does not match the recording")
    rms = np.sqrt((samples.reshape(-1, FRAME) ** 2).mean(axis=1))
    # KPipeline.join_timestamps subtracts three frames from the opening token.
    cursor = max(0, int(durations[0]) - 3)
    phones = []
    stress = 0
    for phone, frames in zip(phonemes, durations[1:-1]):
        if phone in "ˈˌ":
            stress += int(frames)
            continue
        end = cursor + int(frames) + stress
        stress = 0
        if phone not in " ,.?!":
            # A final phone often includes a long pause. Rest the mouth as
            # soon as speech falls below -58 dB, keeping at least two frames.
            stop = end
            while stop > cursor + 2 and rms[stop - 1] < .0013:
                stop -= 1
            phones.append([IPA.get(phone, phone), cursor, stop])
        cursor = end

    # Keep 200 ms to settle before speaking and 400 ms after the last word.
    lo = max(0, phones[0][1] - 8)
    hi = min(len(rms), phones[-1][2] + 16)
    samples = samples[lo * FRAME:hi * FRAME]
    # Give each neighbour half of a short gap between words.
    for a, b in zip(phones, phones[1:]):
        if b[1] - a[2] <= 4:
            a[2] = b[1] = (a[2] + b[1]) / 2

    cues = []

    def add(phone, start, end):
        if end > start:
            cues.append(dict(phone=phone, start=(start - lo) / FPS, end=(end - lo) / FPS))

    cursor = lo
    for phone, start, end in phones:
        add("sil", cursor, start)
        add(phone, start, end)
        cursor = end
    add("sil", cursor, hi)
    samples = samples * min(.91 / np.max(np.abs(samples)), .094 / np.sqrt(np.mean(samples**2)))
    return samples, cues


def main():
    read = "import {briefings} from './src/mayor.js'; console.log(JSON.stringify(briefings))"
    lines = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", read], cwd=ROOT))
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("output", type=Path)
    parser.add_argument("keys", nargs="*", help="Briefing keys. Defaults to all.")
    parser.add_argument("--models", type=Path, default=Path.home() / ".cache/skyway-voice")
    args = parser.parse_args()
    if missing := set(args.keys) - lines.keys():
        parser.error(f"Unknown briefings: {sorted(missing)}")
    args.output.mkdir(parents=True, exist_ok=True)
    torch.set_num_threads(4)
    model, voice = load_voice(args.models)
    pronounce = en.G2P(trf=False, british=False)
    for key in args.keys or lines:
        text = lines[key]
        for word, spoken in READ_AS.items():
            text = re.sub(rf"\b{re.escape(word)}\b", spoken, text)
        phonemes, _ = pronounce(text)
        if set(phonemes) - model.vocab.keys():
            raise ValueError(f"{key} needs a pronunciation override: {phonemes}")
        torch.manual_seed(2027)
        take = model(phonemes, voice[len(phonemes) - 1], speed=.985, return_output=True)
        samples, cues = align(phonemes, take.audio.numpy(), take.pred_dur.numpy())
        sf.write(args.output / f"{key}.wav", samples, RATE, subtype="PCM_16")
        (args.output / f"{key}.txt").write_text(lines[key], encoding="utf8")
        (args.output / f"{key}.json").write_text(json.dumps(cues, ensure_ascii=False), encoding="utf8")
        print(f"{key}: {len(samples) / RATE:.3f}s, {len(cues)} cues", flush=True)


if __name__ == "__main__":
    main()
