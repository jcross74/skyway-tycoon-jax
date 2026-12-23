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
"""Record the public hearing cast with Kokoro-82M and ffmpeg.

    uv run scripts/voice/residents.py
    uv run scripts/voice/residents.py brooklyn-shifts-quote

The first run downloads the Apache 2.0 model and voice files with curl.
Pass --models and --voices to reuse a local copy. All rendering is local.
Only the AAC files and their matching cue sheets ship with the game.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile

import numpy as np
import torch
from misaki import en

from render import RATE, REPO, ROOT, READ_AS, MODELS, align, load_voice

# https://huggingface.co/hexgrad/Kokoro-82M/tree/main/voices
SPEAKERS = {
    "af_alloy": "6d877149dd8b348fbad12e5845b7e43d975390e9f3b68a811d1d86168bef5aa3",
    "af_aoede": "c03bd1a4c3716c2d8eaa3d50022f62d5c31cfbd6e15933a00b17fefe13841cc4",
    "af_bella": "8cb64e02fcc8de0327a8e13817e49c76c945ecf0052ceac97d3081480e8e48d6",
    "af_jessica": "cdfdccb8cc975aa34ee6b89642963b0064237675de0e41a30ae64cc958dd4e87",
    "af_kore": "8bfbc512321c3db49dff984ac675fa5ac7eaed5a96cc31104d3a9080e179d69d",
    "af_nova": "e0233676ddc21908c37a1f102f6b88a59e4e5c1bd764983616eb9eda629dbcd2",
    "af_river": "e149459bd9c084416b74756b9bd3418256a8b839088abb07d463730c369dab8f",
    "af_sky": "c799548aed06e0cb0d655a85a01b48e7f10484d71663f9a3045a5b9362e8512c",
    "am_echo": "8bcfdc852bc985fb45c396c561e571ffb9183930071f962f1b50df5c97b161e8",
    "am_eric": "ada66f0eefff34ec921b1d7474d7ac8bec00cd863c170f1c534916e9b8212aae",
    "am_fenrir": "98e507eca1db08230ae3b6232d59c10aec9630022d19accac4f5d12fcec3c37a",
    "am_liam": "c82550757ddb31308b97f30040dda8c2d609a9e2de6135848d0a948368138518",
    "am_michael": "9a443b79a4b22489a5b0ab7c651a0bcd1a30bef675c28333f06971abbd47bd37",
    "am_onyx": "e8452be16cd0f6da7b4579eaf7b1e4506e92524882053d86d72b96b9a7fed584",
    "am_puck": "dd1d8973f4ce4b7d8ae407c77a435f485dabc052081b80ea75c4f30b84f36223",
    "af_heart": MODELS["voices/af_heart.pt"],
    "af_sarah": MODELS["voices/af_sarah.pt"],
}

# One casting decision per person across testimony and all possible decisions.
# Each row specifies two voice timbres, the first one's percentage, and tempo.
CAST = {
    "brooklyn/shifts": ("kore", "heart", 60, .990),
    "brooklyn/yard": ("onyx", "michael", 66, .921),
    "riverside/market": ("nova", "sarah", 68, 1.012),
    "riverside/shops": ("michael", "eric", 69, .976),
    "avondale/tables": ("puck", "echo", 63, 1.040),
    "avondale/parking": ("aoede", "bella", 62, .985),
    "springfield/main": ("fenrir", "onyx", 62, .951),
    "springfield/clinics": ("eric", "michael", 58, .916),
    "san-marco/square": ("sarah", "river", 64, .925),
    "san-marco/books": ("echo", "michael", 66, 1.005),
    "stadium/kickoff": ("alloy", "aoede", 58, .954),
    "stadium/waterfront": ("bella", "nova", 59, 1.024),
    "downtown/encore": ("michael", "onyx", 71, .910),
    "downtown/riverfront": ("jessica", "heart", 58, 1.013),
    "lavilla/terminal": ("liam", "echo", 57, 1.025),
    "lavilla/uf": ("sky", "kore", 60, 1.032),
    "southbank/riverwalk": ("heart", "aoede", 71, .963),
    "southbank/hospital": ("fenrir", "puck", 67, 1.026),
    "eastside/errands": ("river", "sarah", 58, .932),
    "eastside/gates": ("kore", "jessica", 68, .994),
    "new-town/tuition": ("puck", "michael", 71, 1.039),
    "new-town/track": ("echo", "onyx", 61, .955),
    "durkeeville/trail": ("michael", "fenrir", 61, .996),
    "durkeeville/clinic": ("aoede", "sarah", 60, .913),
    "arlington/interchange": ("liam", "michael", 56, .993),
    "arlington/campus": ("bella", "sky", 62, 1.047),
    "regency/transfer": ("alloy", "heart", 65, .961),
    "regency/townsend": ("eric", "fenrir", 55, 1.002),
    "northside/clinic": ("onyx", "echo", 71, .938),
    "northside/capper": ("nova", "bella", 62, 1.030),
    "westside/tuition": ("puck", "liam", 64, 1.048),
    "westside/morse": ("fenrir", "echo", 65, .990),
    "lake-shore/shirley": ("sarah", "kore", 58, .958),
    "lake-shore/errands": ("sky", "heart", 57, 1.016),
    "cedar-hills/wilson": ("michael", "eric", 55, .911),
    "cedar-hills/southbound": ("kore", "alloy", 61, 1.006),
    "southside/emerson": ("heart", "jessica", 59, 1.018),
    "southside/crosstown": ("onyx", "fenrir", 67, .962),
    "baymeadows/office": ("aoede", "kore", 59, .977),
    "baymeadows/deerwood": ("echo", "puck", 60, 1.038),
    "unf/classes": ("liam", "puck", 55, 1.024),
    "unf/trails": ("sarah", "nova", 68, .985),
    "towncenter/payroll": ("bella", "heart", 68, 1.052),
    "towncenter/shoppers": ("michael", "liam", 73, .976),
    "airport/baggage": ("eric", "onyx", 55, .938),
    "airport/hotels": ("nova", "kore", 62, 1.021),
    "cecil/shifts": ("jessica", "aoede", 55, .984),
    "cecil/hangars": ("puck", "fenrir", 66, 1.035),
    "intracoastal/boulevard": ("michael", "echo", 64, .920),
    "intracoastal/crossing": ("heart", "alloy", 66, 1.006),
    "beaches/backup": ("alloy", "bella", 59, .987),
    "beaches/pier": ("fenrir", "eric", 62, .954),
    "neptune/shore": ("echo", "liam", 67, 1.014),
    "neptune/pier": ("sky", "bella", 65, 1.039),
    "atlantic/dining": ("kore", "sarah", 60, .971),
    "atlantic/inland": ("liam", "fenrir", 56, 1.008),
    "fscj-downtown/access": ("heart", "nova", 55, 1.016),
    "fscj-downtown/frequency": ("onyx", "eric", 57, .951),
    "fscj-south/access": ("puck", "eric", 70, 1.030),
    "fscj-south/frequency": ("sarah", "bella", 63, .993),
}

# Misaki annotations keep a spoken multi-word abbreviation or time attached
# to its original word on screen, including the bus numbers and road names.
PHONES = {
    "Forsyth": "fɔɹsˈIθ", "Townsend": "tˈWnzənd", "Emerson": "ˈɛməɹsən",
    "Baymeadows": "bˈA mˌɛdOz", "Kernan": "kˈɜɹnən", "Hodges": "hˈɑʤᵻz",
    "Penman": "pˈɛnmən", "JU": "ʤˌA jˈu", "JTB": "ʤˌA tˌi bˈi",
    "103rd": "wˌʌn ˌO θˈɜɹd", "6:50": "sˈɪks fˈɪfti", "5:25": "fˈIv twˌɛnti fˈIv",
}
LEXICON = {**READ_AS, **{word: f"[{word}](/{ipa}/)" for word, ipa in PHONES.items()}}

# A little space between adjacent words or extra stress on a question
# prevents the speaker from running them together. Keep the caption intact.
DELIVERY = {
    "new-town-track-quote": ("meet need", "meet... need"),
    "cedar-hills-wilson-quote": ("cart up", "cart, up"),
    "unf-classes-quote": ("Put", "[Put](/pˈʊt/)"),
    "baymeadows-deerwood-quote": ("need a stop", "need [a](/ˌA/) stop"),
    "westside-morse-reply": ("at Morse", "[at](/ˌæt/) Morse"),
    "fscj-downtown-access-quote": ("will we", "[will](/wˌɪl/) [we](/wˈi/)"),
}


def lines():
    read = """
        import { hearings, closureReply } from './src/council.js'
        import { residents } from './src/residents.js'
        console.log(JSON.stringify([hearings, residents, closureReply]))
    """
    hearings, people, closed = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", read], cwd=ROOT))
    if CAST.keys() != people.keys():
        raise ValueError("Cast list is out of date")
    for kind in ("quote", "reply", "missed", "fare", "capacity", "closed"):
        for key, person in people.items():
            id_, choice = key.split("/")
            request = hearings[id_]["requests"][choice]
            if kind == "closed":
                text = closed
            elif kind in ("fare", "capacity"):
                text = request.get(kind + "Miss")
            else:
                text = request[kind]
            if text:
                yield f"{id_}-{choice}-{kind}", key, person, text


def cast(models, voices):
    voices_by_id = {}
    voices.mkdir(parents=True, exist_ok=True)
    for name, checksum in SPEAKERS.items():
        filename = name + ".pt"
        path = voices / filename
        if not path.exists() and (models / filename).exists():
            path = models / filename
        with tempfile.TemporaryDirectory(dir=voices) as tmp:
            source = path if path.exists() else Path(tmp) / filename
            if source != path:
                subprocess.run([
                    "curl", "-fsSL", "--retry", "2", "-o", source,
                    f"https://huggingface.co/{REPO}/resolve/main/voices/{filename}",
                ], check=True)
            if hashlib.sha256(source.read_bytes()).hexdigest() != checksum:
                raise ValueError(f"Unexpected voice data for {name}")
            if source != path:
                source.replace(path)
        voices_by_id[name] = torch.load(path, map_location="cpu", weights_only=True)
    return voices_by_id


def pronounce(g2p, text, vocab):
    line = text.replace("’", "'")
    for word, spoken in LEXICON.items():
        line = re.sub(rf"\b{re.escape(word)}\b", spoken, line)
    phonemes, tokens = g2p(line)
    # Group punctuation and contractions with the printed word. Count in
    # spoken phones, ignoring stress tokens, pauses and inter-word spaces.
    starts = [0]
    n = 0
    for token in tokens:
        if token.phonemes is None:
            raise ValueError(f"Missing pronunciation for {token.text}")
        n += sum(c not in "ˈˌ ,.?!:" for c in token.phonemes)
        if token.whitespace:
            starts.append(n)
    if len(starts) != len(text.split()) or set(phonemes) - vocab.keys():
        raise ValueError(f"Check pronunciations in {text!r} -> {phonemes}")
    return phonemes, starts


def record(model, voices, g2p, item, output):
    stem, key, person, text = item
    a, b, percent, speed = CAST[key]
    prefix = "a" + person["voice"] + "_"
    spoken_text = text.replace(*DELIVERY[stem]) if stem in DELIVERY else text
    phonemes, starts = pronounce(g2p, spoken_text, model.vocab)
    mix = percent / 100
    i = len(phonemes) - 1
    voice = mix * voices[prefix + a][i] + (1 - mix) * voices[prefix + b][i]
    torch.manual_seed(2027)
    take = model(phonemes, voice, speed=speed, return_output=True)
    audio, cues = align(phonemes, take.audio.numpy(), take.pred_dur.numpy())
    phones = [[c["phone"], round(c["start"] * 1000), round(c["end"] * 1000)] for c in cues]
    spoken = [t for phone, t, _ in phones if phone != "sil"]
    words = [spoken[i] for i in starts]
    if not all(a < b for a, b in zip(words, words[1:])) or not np.isfinite(audio).all():
        raise ValueError(f"Invalid audio or word times for {stem}")
    subprocess.run([
        "ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "pipe:0",
        "-c:a", "aac", "-b:a", "80k", "-movflags", "+faststart",
        "-metadata", "artist=" + person["name"], "-metadata", "comment=" + text,
        str(output / f"{stem}.m4a"),
    ], input=audio.astype("<f4").tobytes(), check=True)
    timings = json.dumps({"words": words, "phones": phones}, ensure_ascii=False, separators=(",", ":"))
    (output / f"{stem}.json").write_text(timings, encoding="utf8")
    print(f"{stem} {person['name']} {len(audio) / RATE:.2f}s", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--models", type=Path, default=Path.home() / ".cache/skyway-voice")
    parser.add_argument("--voices", type=Path)
    parser.add_argument("--output", type=Path, default=ROOT / "public/residents")
    parser.add_argument("stems", nargs="*", help="Only render these filename stems")
    args = parser.parse_args()
    args.output.mkdir(exist_ok=True, parents=True)
    torch.set_num_threads(4)
    model, _ = load_voice(args.models)
    voices = cast(args.models, args.voices or args.models)
    g2p = en.G2P(trf=False, british=False)
    items = list(lines())
    if missing := set(args.stems) - {item[0] for item in items}:
        parser.error(f"Unknown stems {missing}")
    with torch.inference_mode():
        for item in items:
            if not args.stems or item[0] in args.stems:
                record(model, voices, g2p, item, args.output)


if __name__ == "__main__":
    main()

