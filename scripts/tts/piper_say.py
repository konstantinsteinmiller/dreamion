#!/usr/bin/env python3
"""Synthesize one line with Piper → a WAV file.

    echo "<text>" | python scripts/tts/piper_say.py <model.onnx> <out.wav> [speakerId]

Uses the piper-tts Python API (stable across versions) rather than the CLI, so
flag churn between releases can't break the pipeline. Reads the line from stdin
(so any punctuation/quotes pass through untouched) and writes a mono WAV. The
optional speakerId selects one voice out of a MULTI-speaker model (libritts_r /
mls) — that's how one downloaded model yields many distinct voices.
"""
import sys
import wave
from piper import PiperVoice, SynthesisConfig

def main() -> int:
    if len(sys.argv) not in (3, 4):
        sys.stderr.write("usage: piper_say.py <model.onnx> <out.wav> [speakerId]  (text on stdin)\n")
        return 2
    model_path, out_path = sys.argv[1], sys.argv[2]
    speaker_id = int(sys.argv[3]) if len(sys.argv) == 4 and sys.argv[3] != "" else None
    text = sys.stdin.read().strip()
    if not text:
        sys.stderr.write("piper_say.py: empty text on stdin\n")
        return 3
    voice = PiperVoice.load(model_path)
    cfg = SynthesisConfig(speaker_id=speaker_id) if speaker_id is not None else None
    with wave.open(out_path, "wb") as wav:
        voice.synthesize_wav(text, wav, syn_config=cfg)
    return 0

if __name__ == "__main__":
    sys.exit(main())
