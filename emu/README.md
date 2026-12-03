# emu — System 7.5.3 + ClarisImpact 2.0 dans le navigateur

Émulateur **auto-hébergé** : Basilisk II compilé en WebAssembly, dérivé d'[Infinite Mac](https://github.com/mihaip/infinite-mac) (Apache-2.0, voir `NOTICE.md`). Aucun serveur d'émulation : tout tourne dans le navigateur du visiteur, le serveur ne sert que des fichiers statiques.

Au chargement de la page, System 7.5.3 démarre (≈ 5 s) et ClarisImpact 2.0 s'ouvre tout seul sur une page **« Untitled 1 – Drawing »** vierge (le document est dans `System Folder › Startup Items`). Écran 800×600 (résolution native, pas d'agrandissement). Le verrouillage « ClarisImpact seulement » est désactivé (voir plus bas) ; rien n'est conservé d'un chargement à l'autre.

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
| `src/main.ts` | Page : crée l'`Emulator` (800×600, Quadra 650, disque kiosque), branche le verrouillage (désactivé) |
| `src/kiosk.ts` | Verrouillage : garde-fous souris/clavier, surveillance du Finder, agrandissement de la fenêtre au démarrage |
| `src/kiosk-signatures.ts` | Empreinte du titre « Special » du Finder (référence de la surveillance) |
| `src/defs/system-disk.ts` | Définition des disques (System 7.5.3 d'origine, disque kiosque) |
| `src/Data/*.dsk.json` | Manifestes de disque (liste des chunks de 256 Ko) |
| `public/Disk/*.chunk` | Chunks de disque, nommés par leur hash, chargés à la demande |
| `public/sw.js` | Service worker (cache des chunks), généré par `npm run sw` |
| `local/` | **Non versionné, jamais publié** : ISO d'installation, images disque exportées |

## Verrouillage « ClarisImpact seulement » (niveau 1)

**Désactivé.** Aucun des points ci-dessous n'est actif ; le dossier partagé et le presse-papiers sont rétablis, le bouton « Réinitialiser » est masqué. Le visiteur peut quitter ClarisImpact et utiliser le Finder.

Pour réactiver : `KIOSK_ENABLED = true` (`src/main.ts`), retirer `hidden` du bouton (`../src/index.html`), et pour couper les sorties de l'invité reprendre `src/emulator/ui/ui.ts` et `src/Data/BasiliskIIPrefs.txt` du commit `ad2c8de`.

Description du verrouillage, une fois actif (code : `src/kiosk.ts`) :

- **Menus** : appuyer sur le menu Apple (haut gauche) ou sur aide / Application (haut droite) est ignoré ; faire glisser un menu vers ces zones aussi.
- **Quit** : `Cmd+Q` et `Cmd+Option+Échap` bloqués ; relâcher le bouton sur la ligne « Quit » du menu File est ignoré (le menu se referme sans choix).
- **Retour au Finder** : si la barre de menus montre le Finder (empreinte du titre « Special » ≥ 80 % pendant ≈ 2 s), la page se recharge (disque neuf, ≈ 18 s). Surveillance armée une fois la fenêtre agrandie (le Finder est visible quelques secondes au démarrage).
- **Fenêtre pleine taille** : le document enregistré ne mémorise pas la taille de la fenêtre, qui laisse à droite une bande de bureau (icônes du Finder). Au démarrage, `WindowGrower` tire sa case de redimensionnement jusqu'au bord de l'écran (gestes envoyés par `handleExternalInput`, donc hors des garde-fous) ; l'écran de démarrage, noir, masque l'opération. Abandon après 3 essais ou 45 s : l'écran noir ne reste jamais.
- **Sorties de l'invité** : plus de dossier partagé (`extfs` retiré de `BasiliskIIPrefs.txt`), presse-papiers invité ↔ visiteur coupé dans `ui.ts`, pas d'import de fichier ni de CD en production, pause automatique hors écran (`autoPause`).
- **Bouton « Réinitialiser »** (page d'index) : recharge l'iframe, donc un disque neuf.

**Limites.** Ce n'est pas une barrière de sécurité : le code tourne chez le visiteur, qui peut ouvrir les outils de développement et piloter l'émulateur. Cela évite les fausses manœuvres et relance la session si elles arrivent. Rien n'est conservé entre deux chargements. Un visiteur peut encore déplacer la fenêtre (bureau visible) : cliquer le bureau ramène au Finder, donc relance automatique en ≈ 2 s. Les modules du Control Strip (profondeur, volume) restent accessibles.

**Dépendances de géométrie** (valables pour ce disque : barre de menus de 20 px, ClarisImpact 2.0) : zones de menus et ligne « Quit » (y 266–296) dans `kiosk.ts` ; bord droit de la fenêtre à l'ouverture (colonnes x = 601-602) et case de redimensionnement (≈ 594, 471). Si le disque ou la présentation de ClarisImpact change, relever à nouveau ces valeurs. **Relevées en 640×480** : à refaire pour l'écran 800×600 avant toute réactivation.

### Maintenance (`npm run dev` seulement)

| URL | Effet |
|---|---|
| `/emu/?persist=1` | System 7.5.3 d'origine, disque **persistant** (OPFS du navigateur) : installer des logiciels |
| `/emu/?edit=kiosk` | Disque kiosque, persistant : le régler |
| `/emu/?unlock=1` | Sans verrouillage, rien de persistant |
| `&reset=1` | Efface d'abord le disque persistant choisi |
| `&cd=<fichier>` | Monte `local/<fichier>` comme CD-ROM |

Ne pas recharger une page `reset=1` en cours de session : cela efface le disque. Après un changement de fichier source, laisser Vite finir son rechargement avant d'ouvrir la page (sinon le worker précédent tient encore le disque).

**Recaler l'empreinte du Finder** (`src/kiosk-signatures.ts`) : `?unlock=1`, File › Quit dans ClarisImpact, puis dans la console `__emu.signature()` ; recopier la valeur. Mesurer la même chose dans ClarisImpact et vérifier `__emu.similarity(a, b)` < 0,8. La zone est le titre « Special » (toujours actif ; « View » et « Label » sont grisés selon les fenêtres ouvertes et la sélection).

## Refaire le disque (installer ou modifier un logiciel)

1. Placer l'ISO dans `local/` (ex. `local/ClarisImpact2.iso`).
2. Ouvrir `http://127.0.0.1:5174/emu/?persist=1&reset=1&cd=ClarisImpact2.iso` : System 7.5.3 d'origine, disque persistant, ISO monté comme CD. (Pour reprendre le disque kiosque existant : `?edit=kiosk&reset=1`.)
3. Installer / régler dans l'émulateur. Fermer les fenêtres du Finder, puis **Special › Shut Down**.
4. Dans la console du navigateur : `await __emu.dump("System7.5.3-ClarisImpact.dsk")` → écrit l'image dans `local/`.
5. `npm run disk -- local/System7.5.3-ClarisImpact.dsk "ClarisImpact Kiosk HD"` → chunks + manifeste.
6. Si le démarrage change beaucoup, relever la « complete set of ideal prefetch chunks » du worker et la copier dans `prefetchChunks` (`src/defs/system-disk.ts`).

## Intégration dans le site (iframe)

Le starter Parcel (dossier parent) embarque l'émulateur par une iframe de **même origine** :

- `src/index.html` : `<iframe data-src="emu/" width="800" height="600" allow="cross-origin-isolated">` et un bouton `.emu__reset`. `data-src` et non `src` : Parcel ne cherche pas à le résoudre, et `src/js/main.js` ne charge l'iframe que lorsqu'elle approche de l'écran ; le même fichier branche le bouton (rechargement de l'iframe).
- `.proxyrc.js` (dev) : pose COOP/COEP sur **toutes** les réponses (la page d'index doit aussi être isolée, sinon l'iframe retombe en mode lent) et sert `emu/dist` sous `/emu/`.
- `npm run dev` (racine) reconstruit `emu` puis lance Parcel ; `npm run build` reconstruit `emu`, construit le site et copie `emu/dist` dans `dist/emu`.

## Hébergement

- Pour le mode rapide (SharedArrayBuffer), servir la page avec `Cross-Origin-Opener-Policy: same-origin` et `Cross-Origin-Embedder-Policy: require-corp` (déjà posés par `npm run dev` / `preview`). Sans eux l'émulateur démarre en mode de repli, plus lent.
- Le dossier `emu/` est relogeable (chemins relatifs) : le déposer à côté de la page qui l'embarque (`/emu/`, `/projet/emu/`…). HTTPS (ou localhost) requis. **La page d'index doit aussi** porter les deux en-têtes COOP/COEP, pas seulement `emu/`.
- Compresser les chunks côté serveur (gzip/brotli) accélère le démarrage.
- **Droits** : la ROM Apple, System 7.5.3 et ClarisImpact 2.0 sont protégés. Ne pas ouvrir ce site au public sans vérifier les droits.

## État et reste à faire

- Fait : démarrage, ClarisImpact sur Drawing vierge en pleine fenêtre, verrouillage niveau 1 (codé, actuellement désactivé), build de production testé, intégration en iframe dans l'index du starter (dev et build servis avec COOP/COEP : page et iframe isolées).
- À faire : intégration dans la vraie page scrollytelling (déclenchement au défilement, pause hors écran), en-têtes COOP/COEP sur l'hébergeur final.
- À vérifier dans Chrome : l'enregistrement du service worker a échoué dans le navigateur intégré de l'outil de développement (non bloquant : il ne sert qu'à la mise en cache).
