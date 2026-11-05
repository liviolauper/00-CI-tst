// Version minimale de src/defs/machines.ts d'Infinite Mac (Apache-2.0) :
// une seule machine, le Quadra 650 émulé par Basilisk II (68040).
// Les autres machines ont été retirées avec leurs ROM.
import quadra650RomPath from "@/Data/Quadra-650.rom";
import basiliskPrefsPath from "@/Data/BasiliskIIPrefs.txt";
import {type EmulatorDef, type EmulatorCpu} from "@/emulator/common/emulators";
import {type SystemFamily} from "@/defs/disks";

export type MachineDef = EmulatorDef & {
    name: string;
    cpu: EmulatorCpu;
    speedGovernorTargetIPS?: number;
    romPath: string;
    gestaltID: number;
    modifier?: "FDHD";
    prefsPath: string;
    fixedScreenSize?: MachineScreenSize;
    videoDevice?: VideoDevice;
    supportedScreenSizes?: {default: MachineScreenSize[]} & Partial<
        Record<SystemFamily, MachineScreenSize[]>
    >;
    mfsOnly?: boolean;
    bezelStyle: "Beige" | "Platinum" | "Pinstripes" | "NeXT";
    ramSizes: MachineDefRAMSize[]; // La première valeur est celle par défaut
    platform?: MachinePlatform;
    extraFiles?: {[fileName: string]: string};
    verboseBootEnvVars?: {[name: string]: string};
    hasSCSI?: boolean;
    canBootFromROM?: boolean;
    requiresCompactSCSIDriver?: boolean;
    isHidden?: boolean;
};

export type MachineScreenSize = {
    width: number;
    height: number;
    monitorId?: string;
};

export type MachineDefRAMSize = `${number}M` | `${number}K`;

export type MachinePlatform = "Macintosh" | "NeXT";

export type VideoDevice = "Toby" | "MDC12" | "V8";

export const QUADRA_650: MachineDef = {
    name: "Quadra 650",
    cpu: "68040",
    romPath: quadra650RomPath,
    speedGovernorTargetIPS: 8_000_000,
    gestaltID: 36,
    emulatorType: "BasiliskII",
    prefsPath: basiliskPrefsPath,
    bezelStyle: "Platinum",
    ramSizes: ["128M", "64M", "32M", "16M", "8M", "4M"],
};

// Références conservées uniquement pour que src/emulator/ui/config.ts compile
// (elles ne servent qu'aux émulateurs PowerPC, absents de ce build).
const unused = undefined as unknown as MachineDef;
export const IMAC_G3 = unused;
export const POWER_MACINTOSH_6100 = unused;
export const POWER_MACINTOSH_7200 = unused;
export const POWER_MACINTOSH_7500 = unused;
export const POWER_MACINTOSH_G3_BEIGE = unused;
export const POWER_MACINTOSH_G3_BW_DPPC = unused;

export function machineSupportedScreenSizes(
    machine: MachineDef,
    family?: SystemFamily
): MachineScreenSize[] | undefined {
    const sizes = machine.supportedScreenSizes;
    return sizes?.[family ?? "default"] ?? sizes?.default;
}
