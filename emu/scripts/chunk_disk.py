#!/usr/bin/env python3
"""Découpe une image disque brute en chunks de 256 Kio adressés par leur hash.

Même format que scripts/import-disks.py d'Infinite Mac (Apache-2.0) :
  - chunks : <signature>.chunk dans public/Disk (les chunks entièrement nuls
    ne sont pas écrits, leur signature est une chaîne vide dans le manifeste) ;
  - manifeste : src/Data/<nom>.dsk.json {name, totalSize, chunks, chunkSize}.

Usage (depuis emu/) :
  python3 -I scripts/chunk_disk.py <image.dsk> "<nom>"
Exemple :
  python3 -I scripts/chunk_disk.py ~/System\\ 7.5.3\\ HD.dsk "System 7.5.3 HD"
"""
import hashlib
import json
import os
import sys

CHUNK_SIZE = 256 * 1024
ZERO_CHUNK = b"\0" * CHUNK_SIZE
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DISK_DIR = os.path.join(ROOT, "public", "Disk")
DATA_DIR = os.path.join(ROOT, "src", "Data")


def main(image_path, name):
    os.makedirs(DISK_DIR, exist_ok=True)
    os.makedirs(DATA_DIR, exist_ok=True)
    chunks = []
    seen = set()
    zero_chunks = 0
    written = 0
    total_size = 0
    with open(image_path, "rb") as image:
        while True:
            chunk = image.read(CHUNK_SIZE)
            if not chunk:
                break
            total_size += len(chunk)
            if chunk == ZERO_CHUNK:
                chunks.append("")
                zero_chunks += 1
                continue
            signature = hashlib.blake2b(
                chunk, digest_size=16, salt=b"raw"
            ).hexdigest()
            chunks.append(signature)
            if signature in seen:
                continue
            seen.add(signature)
            chunk_path = os.path.join(DISK_DIR, signature + ".chunk")
            if not os.path.exists(chunk_path):
                with open(chunk_path, "wb") as chunk_file:
                    chunk_file.write(chunk)
                written += 1
    manifest = {
        "name": name,
        "totalSize": total_size,
        "chunks": chunks,
        "chunkSize": CHUNK_SIZE,
    }
    manifest_path = os.path.join(DATA_DIR, name + ".dsk.json")
    with open(manifest_path, "w") as manifest_file:
        json.dump(manifest, manifest_file, indent=4)
    print(
        "%s : %d chunks (%d uniques, %d nuls), %d fichiers écrits, %.1f Mo"
        % (name, len(chunks), len(seen), zero_chunks, written, total_size / 1e6)
    )
    print("manifeste :", manifest_path)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
