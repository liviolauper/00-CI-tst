#!/usr/bin/env python3
"""Allège dist/Disk après `vite build` : ne garde que les chunks du disque kiosque.

public/Disk contient aussi les chunks du System 7.5.3 d'origine (utiles seulement
en développement pour réinstaller des logiciels). Ce script supprime de dist/Disk
tout chunk absent du manifeste du disque kiosque.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MANIFEST = os.path.join(ROOT, "src", "Data", "ClarisImpact Kiosk HD.dsk.json")
DIST_DISK = os.path.join(ROOT, "dist", "Disk")


def main():
    if not os.path.isdir(DIST_DISK):
        sys.exit("dist/Disk introuvable : lancer `vite build` d'abord")
    with open(MANIFEST) as manifest_file:
        keep = {sig + ".chunk" for sig in json.load(manifest_file)["chunks"] if sig}
    removed = kept = 0
    freed = 0
    for name in os.listdir(DIST_DISK):
        path = os.path.join(DIST_DISK, name)
        if name in keep:
            kept += 1
        elif name.endswith(".chunk"):
            freed += os.path.getsize(path)
            os.remove(path)
            removed += 1
    print(
        "dist/Disk : %d chunks gardés, %d retirés (%.1f Mo libérés)"
        % (kept, removed, freed / 1e6)
    )


if __name__ == "__main__":
    main()
