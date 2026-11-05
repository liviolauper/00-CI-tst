import {Emulator, type EmulatorDelegate} from "@/emulator/ui/ui";
import {type EmulatorDiskFile} from "@/emulator/common/common";
import {QUADRA_650} from "@/defs/machines";
import {
    CLARIS_IMPACT_KIOSK_DISK,
    SYSTEM_7_5_3_DISK,
} from "@/defs/system-disk";

// Format 4:3 prévu dans le croquis du site.
const SCREEN_WIDTH = 640;
const SCREEN_HEIGHT = 480;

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

let emulator: Emulator | undefined;

// Paramètres d'URL réservés au développement (`vite dev`) :
//   ?persist=1     disque de démarrage persistant (OPFS), pour installer des logiciels
//   ?reset=1       efface d'abord le disque persistant
//   ?cd=<fichier>  monte emu/local/<fichier> comme lecteur CD-ROM
const params = new URLSearchParams(location.search);
const devMode = import.meta.env.DEV;
const persist = devMode && params.get("persist") === "1";
const cdName = devMode ? params.get("cd") : null;
// Par défaut : le disque kiosque (System 7.5.3 + ClarisImpact). Avec ?persist=1 :
// le System 7.5.3 d'origine, persistant, pour (ré)installer des logiciels.
const disk = persist
    ? {...SYSTEM_7_5_3_DISK, persistent: true}
    : CLARIS_IMPACT_KIOSK_DISK;

async function boot() {
    setStatus("Démarrage de System 7.5.3…");
    if (devMode && params.get("reset") === "1") {
        const {resetPersistentDisk} = await import("@/dev-tools");
        await resetPersistentDisk(SYSTEM_7_5_3_DISK);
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
    const delegate: EmulatorDelegate = {
        emulatorDidMakeLoadingProgress(_emulator, total, left) {
            setStatus(`Chargement… ${total - left}/${total}`);
        },
        emulatorDidFinishLoading() {
            setStatus(null);
        },
        emulatorDidHaveError(_emulator, error) {
            setStatus(`Erreur : ${error}`, true);
        },
        emulatorDidExit() {
            setStatus("Session terminée.", true);
        },
    };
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
            flags: {},
        },
        delegate
    );
    void emulator.start();
}

void boot();

// Accès de débogage depuis la console : __emu.emulator, __emu.dump("nom.dsk"), …
(window as unknown as {__emu: unknown}).__emu = {
    get emulator() {
        return emulator;
    },
    // Arrête l'émulateur puis exporte le disque persistant vers emu/local/<nom>.
    async dump(targetName: string) {
        if (!devMode || !persist) {
            throw new Error("Disponible en dev avec ?persist=1");
        }
        emulator?.stop();
        const {dumpPersistentDisk} = await import("@/dev-tools");
        return dumpPersistentDisk(disk, targetName);
    },
};
