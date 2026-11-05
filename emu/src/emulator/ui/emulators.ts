// Version réduite à Basilisk II (68k) de src/emulator/ui/emulators.ts d'Infinite Mac.
import BasiliskIIWasmPath from "@/emulator/worker/emscripten/BasiliskII.wasm?url";
import {type EmulatorDef} from "@/emulator/common/emulators";

export function getEmulatorWasmPath(def: EmulatorDef): string {
    if (def.emulatorType !== "BasiliskII") {
        throw new Error(`Émulateur ${def.emulatorType} absent de ce build`);
    }
    return BasiliskIIWasmPath;
}
