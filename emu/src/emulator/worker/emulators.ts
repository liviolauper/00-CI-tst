import {type EmulatorDef} from "@/emulator/common/emulators";

// Version réduite à Basilisk II de src/emulator/worker/emulators.ts d'Infinite Mac.
// Suppose qu'Emscripten a été lancé avec
// `-s MODULARIZE -s EXPORT_ES6 -s EXPORT_NAME=emulator`.
export function importEmulator(def: EmulatorDef): Promise<{default: any}> {
    if (def.emulatorType !== "BasiliskII") {
        throw new Error(`Émulateur ${def.emulatorType} absent de ce build`);
    }
    return import("@/emulator/worker/emscripten/BasiliskII");
}
