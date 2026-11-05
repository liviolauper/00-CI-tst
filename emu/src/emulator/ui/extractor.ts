// Stub : l'import/export de fichiers (archives, StuffIt, ZIP, impression) d'Infinite
// Mac n'est pas inclus dans ce build. Les signatures sont conservées pour ui.ts.
import {type EmulatorFileUpload} from "@/emulator/common/common";

export async function uploadsFromFile(
    file: File
): Promise<EmulatorFileUpload[]> {
    return [{name: file.name, url: URL.createObjectURL(file), size: file.size}];
}

export async function handleDirectoryExtraction(
    _extraction: unknown
): Promise<void> {}

export async function handleDirectoryExtractionRaw(
    _extraction: unknown
): Promise<void> {}
