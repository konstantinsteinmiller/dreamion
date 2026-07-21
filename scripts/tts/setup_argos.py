#!/usr/bin/env python3
"""Install the Argos Translate English→German package (idempotent).

    python scripts/tts/setup_argos.py

Downloads + installs the offline en→de model once; a no-op if it is already
installed. Called by `voice-over:setup`.
"""
import sys
import argostranslate.package as package
import argostranslate.translate as translate

def already_installed() -> bool:
    langs = translate.get_installed_languages()
    en = next((l for l in langs if l.code == "en"), None)
    de = next((l for l in langs if l.code == "de"), None)
    return bool(en and de and en.get_translation(de))

def main() -> int:
    if already_installed():
        print("argos en→de already installed")
        return 0
    package.update_package_index()
    avail = package.get_available_packages()
    pkg = next((p for p in avail if p.from_code == "en" and p.to_code == "de"), None)
    if pkg is None:
        sys.stderr.write("no en→de Argos package found in the index\n")
        return 1
    package.install_from_path(pkg.download())
    print("installed argos en→de")
    return 0

if __name__ == "__main__":
    sys.exit(main())
