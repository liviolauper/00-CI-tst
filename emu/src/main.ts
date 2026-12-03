import {Emulator, type EmulatorDelegate} from "@/emulator/ui/ui";
import {type EmulatorDiskFile} from "@/emulator/common/common";
import {QUADRA_650} from "@/defs/machines";
import {
    CLARIS_IMPACT_KIOSK_DISK,
    SYSTEM_7_5_3_DISK,
} from "@/defs/system-disk";
import {
    FinderWatchdog,
    WindowGrower,
    installInputGuards,
    menuBarSignature,
    signatureSimilarity,
} from "@/kiosk";
import {FINDER_MENU_SIGNATURE} from "@/kiosk-signatures";

// Format 4:3 prévu dans le croquis du site.
const SCREEN_WIDTH = 800;
const SCREEN_HEIGHT = 600;

const canvas = document.getElementById("screen") as HTMLCanvasElement;
const statusEl = document.getElementById("status") as HTMLElement;

function setStatus(text: string | null, withReload = false) {
    statusEl.hidden = text === null;
    if (text === null) {
        return;
    }
    statusEl.textContent = text;
    if (withReload) {
        const button = document.createElement("button");
        button.textContent = "Relancer";
        button.addEventListener("click", () => location.reload());
        statusEl.append(document.createElement("br"), button);
    }
}

// Paramètres d'URL réservés au développement (`vite dev`), pour la maintenance du disque :
//   ?persist=1     System 7.5.3 d'origine, persistant (OPFS), pour installer des logiciels
//   ?edit=kiosk    disque kiosque, persistant, pour en régler l'état (fenêtre, palette…)
//   ?unlock=1      désactive le verrouillage sans rien rendre persistant
//   ?reset=1       efface d'abord le disque persistant choisi
//   ?cd=<fichier>  monte emu/local/<fichier> comme lecteur CD-ROM
const params = new URLSearchParams(location.search);
const devMode = import.meta.env.DEV;
const persistBase = devMode && params.get("persist") === "1";
const editKiosk = devMode && params.get("edit") === "kiosk";
const maintenance =
    persistBase || editKiosk || (devMode && params.get("unlock") === "1");
const cdName = devMode ? params.get("cd") : null;
const disk = persistBase
    ? {...SYSTEM_7_5_3_DISK, persistent: true}
    : editKiosk
      ? {...CLARIS_IMPACT_KIOSK_DISK, persistent: true}
      : CLARIS_IMPACT_KIOSK_DISK;
// Verrouillage « ClarisImpact seulement » (niveau 1, voir src/kiosk.ts) : DÉSACTIVÉ.
// Passer à `true` pour le réactiver (voir aussi README.md).
const KIOSK_ENABLED: boolean = false;
const kiosk = KIOSK_ENABLED && !maintenance;
// Kiosque : écran de démarrage opaque, il masque le Finder et l'agrandissement
// automatique de la fenêtre jusqu'à ce que ClarisImpact soit prêt.
statusEl.classList.toggle("opaque", kiosk);

let emulator: Emulator | undefined;
let lastFrame: ImageData | undefined;

// Réinitialisation complète : la page (donc l'iframe qui la contient) est rechargée,
// ce qui redémarre System 7.5.3 sur un disque neuf, ClarisImpact sur le Drawing vierge.
function resetSession() {
    setStatus("Réinitialisation…");
    window.setTimeout(() => location.reload(), 600);
}

async function boot() {
    setStatus("Démarrage de System 7.5.3…");
    if (devMode && params.get("reset") === "1") {
        const {resetPersistentDisk} = await import("@/dev-tools");
        await resetPersistentDisk(disk);
    }
    const diskFiles: EmulatorDiskFile[] = [];
    if (cdName) {
        const url = `${import.meta.env.BASE_URL}__local/${encodeURIComponent(cdName)}`;
        const head = await fetch(url, {method: "HEAD"});
        const size = Number(head.headers.get("content-length"));
        diskFiles.push({name: cdName, url, size, isCDROM: true});
    }
    const hasSharedArrayBuffer = typeof SharedArrayBuffer !== "undefined";
    if (!hasSharedArrayBuffer) {
        console.warn(
            "SharedArrayBuffer indisponible : mode de repli (plus lent). " +
                "Servir la page avec COOP same-origin + COEP require-corp."
        );
    }
    const watchdog = kiosk
        ? new FinderWatchdog(
              FINDER_MENU_SIGNATURE,
              resetSession,
              () => lastFrame
          )
        : undefined;
    // Fenêtre agrandie : on lève l'écran de démarrage et on arme la surveillance du
    // Finder (pas avant : le Finder est visible quelques secondes au démarrage).
    const grower = kiosk
        ? new WindowGrower(
              () => emulator,
              () => lastFrame,
              () => {
                  setStatus(null);
                  watchdog?.start();
              }
          )
        : undefined;
    const delegate: EmulatorDelegate = {
        emulatorDidMakeLoadingProgress(_emulator, total, left) {
            setStatus(`Chargement… ${total - left}/${total}`);
        },
        emulatorDidFinishLoading() {
            if (kiosk) {
                setStatus("Démarrage de System 7.5.3…");
            } else {
                setStatus(null);
            }
        },
        emulatorDidDrawScreen(_emulator, frame) {
            lastFrame = frame;
        },
        emulatorDidHaveError(_emulator, error) {
            setStatus(`Erreur : ${error}`, true);
        },
        emulatorDidExit() {
            if (kiosk) {
                resetSession();
            } else {
                setStatus("Session terminée.", true);
            }
        },
    };
    if (kiosk) {
        installInputGuards(canvas, () => emulator);
    }
    emulator = new Emulator(
        {
            machine: QUADRA_650,
            useSharedMemory: hasSharedArrayBuffer,
            screenWidth: SCREEN_WIDTH,
            screenHeight: SCREEN_HEIGHT,
            screenCanvas: canvas,
            disks: [disk],
            diskFiles,
            cdroms: [],
            // Kiosque : pause quand l'iframe n'est plus à l'écran.
            flags: {autoPause: kiosk},
        },
        delegate
    );
    void emulator.start();
    grower?.start();
}

void boot();

// Accès de débogage depuis la console : __emu.emulator, __emu.signature(), …
(window as unknown as {__emu: unknown}).__emu = {
    get emulator() {
        return emulator;
    },
    kiosk,
    // Empreinte de la barre de menus de l'image courante (pour FINDER_MENU_SIGNATURE).
    signature() {
        return lastFrame ? menuBarSignature(lastFrame) : null;
    },
    similarity: signatureSimilarity,
    // Arrête l'émulateur puis exporte le disque persistant vers emu/local/<nom>.
    async dump(targetName: string) {
        if (!devMode || !(persistBase || editKiosk)) {
            throw new Error("Disponible en dev avec ?persist=1 ou ?edit=kiosk");
        }
        emulator?.stop();
        const {dumpPersistentDisk} = await import("@/dev-tools");
        return dumpPersistentDisk(disk, targetName);
    },
};
