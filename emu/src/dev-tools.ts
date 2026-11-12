// Outils de développement (chargés uniquement en `vite dev`, voir main.ts) :
// remise à zéro et export du disque persistant (stocké dans l'OPFS du navigateur).
import {type EmulatorDiskDef} from "@/defs/disks";
import {generateChunkUrl} from "@/emulator/common/common";
import {
    dataFileName,
    dirtyChunksFileName,
} from "@/emulator/common/disk-saver";

const BASE = import.meta.env.BASE_URL;

export async function resetPersistentDisk(disk: EmulatorDiskDef) {
    const spec = (await disk.generatedSpec()).default;
    const opfs = await navigator.storage.getDirectory();
    for (const name of [dirtyChunksFileName(spec), dataFileName(spec)]) {
        // Le worker d'une page précédente peut encore tenir le fichier : on réessaie.
        for (let attempt = 0; ; attempt++) {
            try {
                await opfs.removeEntry(name);
                break;
            } catch (err) {
                if (err instanceof DOMException && err.name === "NotFoundError") {
                    break;
                }
                const locked =
                    err instanceof DOMException &&
                    err.name === "NoModificationAllowedError";
                if (!locked || attempt >= 20) {
                    throw err;
                }
                await new Promise(resolve => setTimeout(resolve, 500));
            }
        }
    }
}

function countBits(bytes: Uint8Array): number {
    let count = 0;
    for (const byte of bytes) {
        for (let bit = 0; bit < 8; bit++) {
            if (byte & (1 << bit)) {
                count++;
            }
        }
    }
    return count;
}

// Reconstruit l'image brute complète (chunks modifiés de l'OPFS + chunks
// d'origine) et l'envoie à emu/local/<targetName> via le plugin de vite.config.ts.
// L'émulateur doit être arrêté (le worker verrouille les fichiers OPFS).
export async function dumpPersistentDisk(
    disk: EmulatorDiskDef,
    targetName: string
) {
    const spec = (await disk.generatedSpec()).default;
    const opfs = await navigator.storage.getDirectory();
    let dirty: Uint8Array | undefined;
    let data: Uint8Array | undefined;
    for (let attempt = 0; attempt < 20; attempt++) {
        try {
            const dirtyFile = await (
                await opfs.getFileHandle(dirtyChunksFileName(spec))
            ).getFile();
            const dataFile = await (
                await opfs.getFileHandle(dataFileName(spec))
            ).getFile();
            dirty = new Uint8Array(await dirtyFile.arrayBuffer());
            data = new Uint8Array(await dataFile.arrayBuffer());
            break;
        } catch (err) {
            // Le worker peut encore tenir les fichiers : on réessaie.
            console.warn("OPFS pas encore lisible, nouvel essai", err);
            await new Promise(resolve => setTimeout(resolve, 500));
        }
    }
    if (!dirty || !data) {
        throw new Error("Impossible de lire le disque persistant (OPFS)");
    }
    const image = new Uint8Array(spec.totalSize);
    image.set(data.subarray(0, Math.min(data.length, image.length)));
    const base = {...spec, baseUrl: `${BASE}Disk`};
    for (let i = 0; i < spec.chunks.length; i++) {
        if (!spec.chunks[i]) {
            continue; // chunk nul d'origine (écrit dans `data` s'il a été modifié)
        }
        if (dirty[i >> 3] & (1 << (i & 7))) {
            continue; // chunk modifié : déjà copié depuis `data`
        }
        const response = await fetch(generateChunkUrl(base, i));
        image.set(new Uint8Array(await response.arrayBuffer()), i * spec.chunkSize);
    }
    const response = await fetch(
        `${BASE}__local/save?name=${encodeURIComponent(targetName)}`,
        {method: "POST", body: image}
    );
    return {
        ok: response.ok,
        bytes: image.length,
        dirtyChunks: countBits(dirty),
        target: targetName,
    };
}
