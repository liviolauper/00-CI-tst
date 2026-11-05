// Version minimale de src/defs/disks.ts d'Infinite Mac (Apache-2.0) :
// seuls les types et fonctions utilisés par le code de l'émulateur sont gardés.
// Le disque de ce projet est défini dans src/defs/system-disk.ts.
import {type EmulatorChunkedFileSpec} from "@/emulator/common/common";
import {type MachineDef, type MachineDefRAMSize} from "@/defs/machines";

type GeneratedChunkedFileSpec = Omit<
    EmulatorChunkedFileSpec,
    "prefetchChunks" | "baseUrl"
>;

export type EmulatorDiskDef = {
    // Manifeste généré par scripts/chunk_disk.py (import dynamique).
    generatedSpec: () => Promise<{default: GeneratedChunkedFileSpec}>;
    // Indices des chunks à précharger au démarrage (accélère le boot). Le worker
    // affiche dans la console la liste idéale si celle-ci est incomplète.
    prefetchChunks: number[];
    persistent?: boolean;
    isFloppy?: boolean;
    hasDeviceImageHeader?: boolean;
    extraMachineFiles?: Map<MachineDef, {[fileName: string]: string}>;
};

export type SystemFamily = "aux" | "macosx" | "next" | "beos";

export type SystemDiskDef = EmulatorDiskDef & {
    displayName: string;
    releaseDate: [year: number, month: number, date: number];
    customDate?: Date;
    description: string;
    preferredMachine: MachineDef;
    preferredRAMSize?: MachineDefRAMSize;
    family?: SystemFamily;
};

export function isSystemDiskDef(
    disk: EmulatorDiskDef | SystemDiskDef
): disk is SystemDiskDef {
    return "displayName" in disk && !("type" in disk);
}
