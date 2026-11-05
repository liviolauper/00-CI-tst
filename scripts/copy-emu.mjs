// Après `parcel build` : copie le build de l'émulateur (emu/dist) dans dist/emu,
// pour que le site déployé contienne l'iframe et son contenu de même origine.
import fs from "node:fs";

fs.cpSync("emu/dist", "dist/emu", { recursive: true });
console.log("emu/dist → dist/emu");
