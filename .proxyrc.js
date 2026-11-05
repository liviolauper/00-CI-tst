// Serveur de dev de Parcel (`npm run dev`). Deux rôles pour l'émulateur
// System 7.5.3 + ClarisImpact 2.0 (sous-projet emu/) :
//  1. Poser les en-têtes d'isolation cross-origin sur TOUTES les réponses, y compris
//     la page d'index : sans eux, l'iframe de l'émulateur retombe sur le mode lent.
//  2. Servir le build de l'émulateur (emu/dist, produit par `npm run emu:build`)
//     sous /emu/, donc de même origine que la page.
// À l'hébergement, reproduire ces deux points (voir emu/README.md).
const fs = require("fs");
const path = require("path");

const EMU_DIST = path.join(__dirname, "emu", "dist");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".wasm": "application/wasm",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

module.exports = function (app) {
  app.use((req, res, next) => {
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
    next();
  });

  app.use("/emu", (req, res) => {
    const [originalPath] = req.originalUrl.split("?");
    if (originalPath === "/emu") {
      res.statusCode = 301;
      res.setHeader("Location", "/emu/");
      res.end();
      return;
    }
    let relative;
    try {
      relative = decodeURIComponent(req.url.split("?")[0]);
    } catch (e) {
      res.statusCode = 400;
      res.end("URL invalide");
      return;
    }
    if (relative.endsWith("/")) {
      relative += "index.html";
    }
    const file = path.join(EMU_DIST, relative);
    if (
      !file.startsWith(EMU_DIST + path.sep) ||
      !fs.existsSync(file) ||
      !fs.statSync(file).isFile()
    ) {
      res.statusCode = 404;
      res.end("Introuvable dans emu/dist (lancer `npm run emu:build` ?)");
      return;
    }
    res.setHeader(
      "Content-Type",
      TYPES[path.extname(file)] || "application/octet-stream"
    );
    res.setHeader("Content-Length", fs.statSync(file).size);
    res.setHeader("Cache-Control", "no-cache");
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    fs.createReadStream(file).pipe(res);
  });
};
