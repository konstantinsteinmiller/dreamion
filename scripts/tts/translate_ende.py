#!/usr/bin/env python3
"""Offline batch translation English → German with Argos Translate.

    echo '{"ID": "English text", ...}' | python scripts/tts/translate_ende.py

Reads a JSON object {id: englishText} on stdin, prints {id: germanText} on
stdout. Fully local + free (no network at call time once the en→de package is
installed by `voice-over:setup`). Used to fill missing German dialogue/SVM text
before it is voiced, so the generated German audio has matching captions.
"""
import sys
import json
import argostranslate.translate as translate

# force UTF-8 I/O — on Windows Python defaults stdout to cp1252, which mangled
# every umlaut (ä→a byte the Node reader turned into U+FFFD) before this.
try:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stdin.reconfigure(encoding="utf-8")
except Exception:  # noqa: BLE001 — older Pythons / non-reconfigurable streams
    pass

def main() -> int:
    data = json.load(sys.stdin)
    out = {}
    for k, v in data.items():
        try:
            out[k] = translate.translate(v, "en", "de")
        except Exception as e:  # noqa: BLE001 — one bad line must not sink the batch
            sys.stderr.write(f"translate_ende.py: failed on {k}: {e}\n")
            out[k] = v  # fall back to the English source
    json.dump(out, sys.stdout, ensure_ascii=False)
    return 0

if __name__ == "__main__":
    sys.exit(main())
