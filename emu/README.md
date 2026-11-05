# emu — System 7.5.3 + ClarisImpact 2.0 dans le navigateur

Émulateur **auto-hébergé** : Basilisk II compilé en WebAssembly, dérivé d'[Infinite Mac](https://github.com/mihaip/infinite-mac) (Apache-2.0, voir `NOTICE.md`). Aucun serveur d'émulation : tout tourne dans le navigateur du visiteur, le serveur ne sert que des fichiers statiques.

Au chargement de la page, System 7.5.3 démarre (≈ 5 s) et ClarisImpact 2.0 s'ouvre tout seul sur une page **« Untitled 1 – Drawing »** vierge (le document est dans `System Folder › Startup Items`). Écran 640×480.

## Lancer

```sh
npm install
npm run dev        # http://127.0.0.1:5174/emu/
npm run build      # dist/ (≈ 54 Mo dont ≈ 50 Mo de chunks de disque)
npm run preview    # http://127.0.0.1:5175/  (sert dist/ à la racine)
```

## Fichiers utiles

| Chemin | Rôle |
|---|---|
| `src/main.ts` | Page : crée l'`Emulator` (640×480, Quadra 650, disque kiosque) |
| `src/defs/system-disk.ts` | Définition des disques (System 7.5.3 d'origine, disque kiosque) |
| `src/Data/*.dsk.json` | Manifestes de disque (liste des chunks de 256 Ko) |
| `public/Disk/*.chunk` | Chunks de disque, nommés par leur hash, chargés à la demande |
| `public/sw.js` | Service worker (cache des chunks), généré par `npm run sw` |
| `local/` | **Non versionné, jamais publié** : ISO d'installation, images disque exportées |

## Refaire le disque (installer ou modifier un logiciel)

1. Placer l'ISO dans `local/` (ex. `local/ClarisImpact2.iso`).
2. Ouvrir `http://127.0.0.1:5174/emu/?persist=1&reset=1&cd=ClarisImpact2.iso` : System 7.5.3 d'origine, disque **persistant** (OPFS du navigateur), ISO monté comme CD. (Ne pas recharger avec `reset=1` en cours de session : il efface le disque.)
3. Installer / régler dans l'émulateur, puis **Special › Shut Down**.
4. Dans la console du navigateur : `await __emu.dump("System7.5.3-ClarisImpact.dsk")` → écrit l'image dans `local/`.
5. `npm run disk -- local/System7.5.3-ClarisImpact.dsk "ClarisImpact Kiosk HD"` → chunks + manifeste.
6. Relever dans la console du worker la « complete set of ideal prefetch chunks » et la copier dans `prefetchChunks` (`src/defs/system-disk.ts`).

## Intégration dans le site (iframe)

Le starter Parcel (dossier parent) embarque l'émulateur par une iframe de **même origine** :

- `src/index.html` : `<iframe data-src="emu/" width="640" height="480" allow="cross-origin-isolated">`. `data-src` et non `src` : Parcel ne cherche pas à le résoudre, et `src/js/main.js` ne charge l'iframe que lorsqu'elle approche de l'écran.
- `.proxyrc.js` (dev) : pose COOP/COEP sur **toutes** les réponses (la page d'index doit aussi être isolée, sinon l'iframe retombe en mode lent) et sert `emu/dist` sous `/emu/`.
- `npm run dev` (racine) reconstruit `emu` puis lance Parcel ; `npm run build` reconstruit `emu`, construit le site et copie `emu/dist` dans `dist/emu`.

## Hébergement

- Pour le mode rapide (SharedArrayBuffer), servir la page avec `Cross-Origin-Opener-Policy: same-origin` et `Cross-Origin-Embedder-Policy: require-corp` (déjà posés par `npm run dev` / `preview`). Sans eux l'émulateur démarre en mode de repli, plus lent.
- Le dossier `emu/` est relogeable (chemins relatifs) : le déposer à côté de la page qui l'embarque (`/emu/`, `/projet/emu/`…). HTTPS (ou localhost) requis. **La page d'index doit aussi** porter les deux en-têtes COOP/COEP, pas seulement `emu/`.
- Compresser les chunks côté serveur (gzip/brotli) accélère le démarrage.
- **Droits** : la ROM Apple, System 7.5.3 et ClarisImpact 2.0 sont protégés. Ne pas ouvrir ce site au public sans vérifier les droits.

## État et reste à faire

- Fait : démarrage, ClarisImpact sur Drawing vierge, build de production testé, intégration en iframe dans l'index du starter (dev et build servis avec COOP/COEP : page et iframe isolées).
- À faire : verrouillage « ClarisImpact seulement » (menus Apple/Application, Quit, relance auto), palette de formes visible et fenêtre pleine taille, intégration dans la vraie page scrollytelling (déclenchement au défilement, pause hors écran), en-têtes COOP/COEP sur l'hébergeur final.
- À vérifier dans Chrome : l'enregistrement du service worker a échoué dans le navigateur intégré de l'outil de développement (non bloquant : il ne sert qu'à la mise en cache).
