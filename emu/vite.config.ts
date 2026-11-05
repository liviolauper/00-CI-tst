import {defineConfig, type Plugin} from "vite";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
const LOCAL_DIR = path.join(ROOT, "local");

// SharedArrayBuffer (mode rapide de l'émulateur) exige l'isolation cross-origin.
// Sans ces en-têtes, l'émulateur démarre quand même en mode de repli (plus lent).
const headers = {
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Embedder-Policy": "require-corp",
};

// DEV UNIQUEMENT (apply: "serve") : sert et reçoit des fichiers dans emu/local
// (ISO d'installation, images disque exportées). Jamais inclus dans `vite build`.
//   GET/HEAD /emu/__local/<fichier>        (avec support des requêtes Range)
//   POST     /emu/__local/save?name=<fichier>   (corps = contenu du fichier)
function localFiles(): Plugin {
    return {
        name: "local-files",
        apply: "serve",
        configureServer(server) {
            fs.mkdirSync(LOCAL_DIR, {recursive: true});
            server.middlewares.use("/emu/__local", (req, res) => {
                const url = new URL(req.url ?? "/", "http://localhost");
                const name = path.basename(decodeURIComponent(url.pathname));
                if (req.method === "POST" && name === "save") {
                    const target = path.basename(
                        url.searchParams.get("name") ?? ""
                    );
                    if (!target) {
                        res.statusCode = 400;
                        res.end("name manquant");
                        return;
                    }
                    const out = fs.createWriteStream(
                        path.join(LOCAL_DIR, target)
                    );
                    req.pipe(out);
                    out.on("finish", () => {
                        res.statusCode = 200;
                        res.end("ok");
                    });
                    out.on("error", err => {
                        res.statusCode = 500;
                        res.end(String(err));
                    });
                    return;
                }
                const file = path.join(LOCAL_DIR, name);
                if (!name || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
                    res.statusCode = 404;
                    res.end("introuvable");
                    return;
                }
                const size = fs.statSync(file).size;
                const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? "");
                res.setHeader("Accept-Ranges", "bytes");
                res.setHeader("Content-Type", "application/octet-stream");
                if (range) {
                    const start = Number(range[1]);
                    const end = range[2]
                        ? Math.min(Number(range[2]), size - 1)
                        : size - 1;
                    res.statusCode = 206;
                    res.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
                    res.setHeader("Content-Length", String(end - start + 1));
                    if (req.method === "HEAD") {
                        res.end();
                        return;
                    }
                    fs.createReadStream(file, {start, end}).pipe(res);
                    return;
                }
                res.setHeader("Content-Length", String(size));
                if (req.method === "HEAD") {
                    res.end();
                    return;
                }
                fs.createReadStream(file).pipe(res);
            });
        },
    };
}

export default defineConfig(({command}) => ({
    // Dev : /emu/ (chemin fixe). Build : base relative, le dossier peut être déposé
    // n'importe où dans le site (dist/emu/, /projet/emu/…), voir src/emulator/ui/ui.ts.
    base: command === "build" ? "./" : "/emu/",
    resolve: {
        alias: {"@": fileURLToPath(new URL("./src", import.meta.url))},
    },
    worker: {format: "es"},
    assetsInclude: ["**/*.rom", "**/*.hda"],
    plugins: [localFiles()],
    server: {host: "127.0.0.1", port: 5174, headers},
    preview: {host: "127.0.0.1", port: 5175, headers},
    build: {outDir: "dist", assetsDir: "assets", chunkSizeWarningLimit: 2048},
    clearScreen: false,
}));
