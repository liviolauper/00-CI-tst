# Crédits et licences

Ce sous-projet est dérivé d'**Infinite Mac** de Mihai Parparita
(https://github.com/mihaip/infinite-mac, licence Apache-2.0, texte dans
`LICENSE-infinite-mac.txt`). Il en reprend la couche d'émulation (`src/emulator/`)
et les binaires WebAssembly.

## Fichiers modifiés par rapport à l'original

- `src/emulator/ui/ui.ts` : service worker enregistré depuis `BASE_URL`, URL de base
  des chunks de disque dérivée de `BASE_URL` (en-tête de fichier mis à jour) ;
  passerelle de presse-papiers retirée (lecture au collage, écriture depuis l'invité).
- `src/emulator/ui/config.ts` : un disque persistant peut être le disque de démarrage.
- `src/Data/BasiliskIIPrefs.txt` : dossier partagé (`extfs /Shared/`) retiré.
- Remplacés par des versions réduites : `src/emulator/ui/emulators.ts`,
  `src/emulator/worker/emulators.ts` (Basilisk II seul), `src/emulator/ui/extractor.ts`
  (stub), `src/defs/machines.ts` (Quadra 650 seul), `src/defs/disks.ts`.
- Ajoutés : `src/main.ts`, `src/kiosk.ts`, `src/kiosk-signatures.ts`, `src/dev-tools.ts`,
  `src/defs/system-disk.ts`, `scripts/chunk_disk.py`, `scripts/prune_dist.py`,
  `vite.config.ts`, `index.html`.
- Non repris : tout le reste d'Infinite Mac (appli React, Worker Cloudflare,
  Infinite HD, bibliothèque, CD-ROMs, réseau, autres émulateurs).

## Basilisk II

`src/emulator/worker/emscripten/BasiliskII.{js,wasm}` est Basilisk II (GPL-2.0)
compilé en WebAssembly par Infinite Mac. Sources correspondantes :
https://github.com/mihaip/macemu (fork de https://github.com/cebix/macemu).
Ce binaire est identique à celui servi par infinitemac.org (même empreinte).

## Contenus Apple et Claris (droits réservés)

`src/Data/Quadra-650.rom` (ROM Macintosh), System 7.5.3 (disque `public/Disk`) et
ClarisImpact 2.0 (installé dans ce disque) sont des logiciels protégés. Ils sont
présents ici pour un projet d'étude : ne pas les publier sur un site ouvert au public
sans vérifier les droits (accès restreint recommandé).
