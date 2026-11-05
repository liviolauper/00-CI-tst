import {type SystemDiskDef} from "@/defs/disks";
import {QUADRA_650} from "@/defs/machines";

// Disque de démarrage : System 7.5.3, découpé en chunks de 256 Ko par
// `npm run disk` (manifeste dans src/Data, chunks dans public/Disk).
export const SYSTEM_7_5_3_DISK: SystemDiskDef = {
    displayName: "System 7.5.3",
    description: "System 7.5.3 (Apple, 1996) sur un Quadra 650 émulé.",
    releaseDate: [1996, 3, 11],
    // Liste d'Infinite Mac pour l'image d'origine (valable tant que le disque
    // n'est pas modifié ; sinon relever la liste idéale dans la console).
    prefetchChunks: [
        0, 3, 6, 7, 8, 11, 12, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 26,
        27, 28, 29, 30, 31, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 61,
        62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 82, 84, 85, 93, 94, 95, 97,
        98, 99, 100, 102, 104, 105, 106, 107, 110, 111, 112, 114, 115, 116, 117,
        119, 120, 121, 123, 125,
    ],
    preferredMachine: QUADRA_650,
    generatedSpec: () => import("@/Data/System 7.5.3 HD.dsk.json"),
};

// Disque « kiosque » : le disque ci-dessus + ClarisImpact 2.0 installé et un
// document Drawing vierge (« Untitled 1 - Drawing ») dans Startup Items, donc
// ouvert automatiquement au démarrage. Fabriqué dans l'émulateur lui-même :
// `?persist=1&reset=1&cd=ClarisImpact2.iso` (voir README.md), puis
// `__emu.dump(...)` et `npm run disk`.
export const CLARIS_IMPACT_KIOSK_DISK: SystemDiskDef = {
    displayName: "System 7.5.3 + ClarisImpact 2.0",
    description:
        "System 7.5.3 sur Quadra 650 avec ClarisImpact 2.0 prêt à dessiner.",
    releaseDate: [1996, 3, 11],
    // Liste idéale relevée dans la console du worker au premier démarrage.
    prefetchChunks: [
        0, 3, 6, 7, 8, 11, 12, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 26,
        27, 28, 29, 30, 31, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 61,
        62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 82, 84, 85, 93, 94, 95, 97,
        98, 99, 100, 102, 104, 105, 106, 107, 110, 111, 112, 114, 115, 116, 117,
        119, 120, 121, 123, 197, 198, 199, 200, 201, 202,
    ],
    preferredMachine: QUADRA_650,
    generatedSpec: () => import("@/Data/ClarisImpact Kiosk HD.dsk.json"),
};
