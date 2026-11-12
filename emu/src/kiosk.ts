// Verrouillage « ClarisImpact seulement » (niveau 1), côté page.
//
// Ce n'est PAS une barrière de sécurité (le code tourne chez le visiteur, qui peut
// ouvrir les outils de développement) : il évite les fausses manœuvres qui mèneraient
// au Finder ou arrêteraient la session, et relance l'émulateur si cela arrive quand même.
//
// Les coordonnées sont celles de l'écran invité 640×480 (System 7.5.3 + ClarisImpact
// 2.0, barre de menus de 20 px). Elles ne valent que pour cette configuration.
import {type Emulator} from "@/emulator/ui/ui";

type Rect = {x0: number; y0: number; x1: number; y1: number};

const inRect = (rect: Rect, x: number, y: number) =>
    x >= rect.x0 && x < rect.x1 && y >= rect.y0 && y < rect.y1;

const MENU_BAR: Rect = {x0: 0, y0: 0, x1: 640, y1: 20};
// Menus qui mènent hors de ClarisImpact : menu Apple (haut-gauche), aide et menu
// Application (haut-droite, change d'application).
const BLOCKED_MENU_TITLES: Rect[] = [
    {x0: 0, y0: 0, x1: 38, y1: 20},
    {x0: 575, y0: 0, x1: 640, y1: 20},
];
const FILE_MENU_TITLE: Rect = {x0: 38, y0: 0, x1: 72, y1: 20};
// Ligne « Quit » du menu File de ClarisImpact, quand le menu est déroulé.
const QUIT_ITEM: Rect = {x0: 30, y0: 266, x1: 200, y1: 296};
// Point sûr où relâcher le bouton : barre de menus, entre « Window » et l'horloge.
const SAFE_POINT = {x: 450, y: 8};

const inBlockedTitle = (x: number, y: number) =>
    BLOCKED_MENU_TITLES.some(rect => inRect(rect, x, y));

/**
 * Installe les garde-fous sur le canvas et sur la fenêtre. À appeler AVANT
 * `emulator.start()` : les écouteurs en phase de capture passent avant ceux de
 * l'émulateur et peuvent donc leur retirer l'événement.
 */
export function installInputGuards(
    canvas: HTMLCanvasElement,
    getEmulator: () => Emulator | undefined
) {
    let menuPressed = false; // bouton enfoncé depuis la barre de menus
    let fileMenuPressed = false; // … depuis le titre « File »

    const block = (event: Event) => {
        event.stopImmediatePropagation();
        event.preventDefault();
    };

    // Relâche le bouton de façon inoffensive : l'émulateur n'ayant pas vu le
    // relâchement réel, on le simule hors de tout menu pour le refermer sans choix.
    const releaseSafely = (button: number) => {
        const emulator = getEmulator();
        emulator?.handleExternalInput({
            type: "mousemove",
            x: SAFE_POINT.x,
            y: SAFE_POINT.y,
            deltaX: 0,
            deltaY: 0,
        });
        emulator?.handleExternalInput({type: "mouseup", button});
    };

    const risky = (x: number, y: number) =>
        inBlockedTitle(x, y) || (fileMenuPressed && inRect(QUIT_ITEM, x, y));

    canvas.addEventListener(
        "pointerdown",
        event => {
            const {offsetX: x, offsetY: y} = event;
            if (inBlockedTitle(x, y)) {
                block(event);
                return;
            }
            menuPressed = inRect(MENU_BAR, x, y);
            fileMenuPressed = menuPressed && inRect(FILE_MENU_TITLE, x, y);
        },
        {capture: true}
    );

    // Bouton enfoncé dans la barre de menus : faire glisser vers le menu Apple ou
    // sur « Quit » est ignoré, le pointeur invité reste au dernier endroit permis.
    canvas.addEventListener(
        "pointermove",
        event => {
            if (menuPressed && risky(event.offsetX, event.offsetY)) {
                block(event);
            }
        },
        {capture: true}
    );

    canvas.addEventListener(
        "pointerup",
        event => {
            const wasRisky =
                menuPressed && risky(event.offsetX, event.offsetY);
            menuPressed = false;
            fileMenuPressed = false;
            if (wasRisky) {
                block(event);
                releaseSafely(event.button);
            }
        },
        {capture: true}
    );

    canvas.addEventListener(
        "pointercancel",
        () => {
            menuPressed = false;
            fileMenuPressed = false;
        },
        {capture: true}
    );

    // Pas de menu contextuel du navigateur sur l'écran.
    canvas.addEventListener("contextmenu", event => event.preventDefault());

    // Clavier : Cmd+Q (Quit) et Cmd+Option+Échap (Forcer à quitter).
    window.addEventListener(
        "keydown",
        event => {
            if (event.metaKey && event.code === "KeyQ") {
                block(event);
            } else if (
                event.metaKey &&
                event.altKey &&
                event.code === "Escape"
            ) {
                block(event);
            }
        },
        {capture: true}
    );
}

// --- Surveillance du Finder ------------------------------------------------------

// Zone de la barre de menus occupée par le titre « Special » du Finder. Il est toujours
// actif, contrairement à « View » et « Label » qui sont grisés selon les fenêtres
// ouvertes et la sélection ; dans ClarisImpact la même zone tombe sur « Arrange ».
const SIGNATURE_REGION = {x: 208, y: 3, width: 48, height: 14};
const DARK_LUMINANCE = 110;

/** Empreinte de la barre de menus : pixels sombres, réduits 2×2, en hexadécimal. */
export function menuBarSignature(frame: ImageData): string {
    return bitsToHex(menuBarBits(frame));
}

function menuBarBits(frame: ImageData): number[] {
    const {x, y, width, height} = SIGNATURE_REGION;
    const bits: number[] = [];
    for (let cy = 0; cy < height; cy += 2) {
        for (let cx = 0; cx < width; cx += 2) {
            let dark = 0;
            for (let dy = 0; dy < 2; dy++) {
                for (let dx = 0; dx < 2; dx++) {
                    const px = x + cx + dx;
                    const py = y + cy + dy;
                    const i = (py * frame.width + px) * 4;
                    const luminance =
                        0.299 * frame.data[i] +
                        0.587 * frame.data[i + 1] +
                        0.114 * frame.data[i + 2];
                    if (luminance < DARK_LUMINANCE) {
                        dark++;
                    }
                }
            }
            bits.push(dark >= 2 ? 1 : 0);
        }
    }
    return bits;
}

function bitsToHex(bits: number[]): string {
    let hex = "";
    for (let i = 0; i < bits.length; i += 4) {
        const nibble =
            ((bits[i] ?? 0) << 3) |
            ((bits[i + 1] ?? 0) << 2) |
            ((bits[i + 2] ?? 0) << 1) |
            (bits[i + 3] ?? 0);
        hex += nibble.toString(16);
    }
    return hex;
}

function hexToBits(hex: string, length: number): number[] {
    const bits: number[] = [];
    for (const char of hex) {
        const nibble = parseInt(char, 16);
        bits.push((nibble >> 3) & 1, (nibble >> 2) & 1, (nibble >> 1) & 1, nibble & 1);
    }
    return bits.slice(0, length);
}

/** Indice de Jaccard entre les pixels sombres de deux empreintes (0 à 1). */
export function signatureSimilarity(a: string, b: string): number {
    const length = Math.max(a.length, b.length) * 4;
    const bitsA = hexToBits(a, length);
    const bitsB = hexToBits(b, length);
    let both = 0;
    let either = 0;
    for (let i = 0; i < length; i++) {
        if (bitsA[i] || bitsB[i]) {
            either++;
            if (bitsA[i] && bitsB[i]) {
                both++;
            }
        }
    }
    return either === 0 ? 0 : both / either;
}

/**
 * Détecte le retour au Finder (ClarisImpact quitté ou planté) en comparant la barre
 * de menus à l'empreinte de référence du Finder, environ deux fois par seconde.
 * Après `REQUIRED_HITS` constats consécutifs (≈ 2 s), appelle `onFinder`.
 *
 * Fonctionne sur un minuteur et non à chaque image dessinée : un Finder immobile ne
 * produit plus d'image, il faut donc relire l'image courante (le même objet
 * ImageData, mis à jour à chaque dessin).
 */
export class FinderWatchdog {
    static readonly SAMPLE_INTERVAL_MS = 400;
    static readonly SIMILARITY_THRESHOLD = 0.8;
    static readonly REQUIRED_HITS = 5;

    #reference: string;
    #onFinder: () => void;
    #getFrame: () => ImageData | undefined;
    #timer: number | undefined;
    #hits = 0;

    constructor(
        reference: string,
        onFinder: () => void,
        getFrame: () => ImageData | undefined
    ) {
        this.#reference = reference;
        this.#onFinder = onFinder;
        this.#getFrame = getFrame;
    }

    start() {
        if (!this.#reference || this.#timer !== undefined) {
            return;
        }
        this.#timer = window.setInterval(
            () => this.#sample(),
            FinderWatchdog.SAMPLE_INTERVAL_MS
        );
    }

    stop() {
        if (this.#timer !== undefined) {
            window.clearInterval(this.#timer);
            this.#timer = undefined;
        }
        this.#hits = 0;
    }

    #sample() {
        const frame = this.#getFrame();
        if (!frame) {
            return;
        }
        const similarity = signatureSimilarity(
            this.#reference,
            menuBarSignature(frame)
        );
        if (similarity >= FinderWatchdog.SIMILARITY_THRESHOLD) {
            this.#hits++;
            if (this.#hits >= FinderWatchdog.REQUIRED_HITS) {
                this.#hits = 0;
                this.#onFinder();
            }
        } else {
            this.#hits = 0;
        }
    }
}

// --- Fenêtre pleine taille au démarrage ------------------------------------------

// À l'ouverture, la fenêtre Drawing de ClarisImpact laisse à droite une bande de
// bureau (icônes du Finder) : son bord droit est une ligne noire de 2 px, x = 601-602.
// Le document enregistré ne mémorise pas la taille de la fenêtre : on l'agrandit donc
// au démarrage, en tirant sa case de redimensionnement jusqu'au bord de l'écran.
const WINDOW_EDGE_COLUMNS = [601, 602];
const WINDOW_EDGE_ROWS = {from: 40, to: 470, step: 10};
const GROW_FROM = {x: 594, y: 471};
const GROW_TO = {x: 639, y: 479};

function luminanceAt(frame: ImageData, x: number, y: number): number {
    const i = (y * frame.width + x) * 4;
    return (
        0.299 * frame.data[i] +
        0.587 * frame.data[i + 1] +
        0.114 * frame.data[i + 2]
    );
}

/** La fenêtre Drawing a-t-elle sa taille d'ouverture (bande de bureau à droite) ? */
export function windowHasDefaultSize(frame: ImageData): boolean {
    let dark = 0;
    let total = 0;
    for (const x of WINDOW_EDGE_COLUMNS) {
        for (
            let y = WINDOW_EDGE_ROWS.from;
            y <= WINDOW_EDGE_ROWS.to;
            y += WINDOW_EDGE_ROWS.step
        ) {
            total++;
            if (luminanceAt(frame, x, y) < DARK_LUMINANCE) {
                dark++;
            }
        }
    }
    return dark / total >= 0.95;
}

const sleep = (ms: number) =>
    new Promise<void>(resolve => window.setTimeout(resolve, ms));

/**
 * Agrandit la fenêtre Drawing dès qu'elle apparaît à sa taille d'ouverture, puis
 * appelle `onDone` (lever l'écran de démarrage, armer la surveillance du Finder).
 * Abandonne après `TIMEOUT_MS` ou `MAX_ATTEMPTS` essais : l'écran de démarrage ne
 * doit jamais rester indéfiniment.
 *
 * Les gestes passent par `handleExternalInput`, pas par le DOM : les garde-fous de
 * `installInputGuards` ne les voient pas.
 */
export class WindowGrower {
    static readonly SAMPLE_INTERVAL_MS = 400;
    static readonly STABLE_HITS = 3;
    static readonly MAX_ATTEMPTS = 3;
    static readonly TIMEOUT_MS = 45_000;
    static readonly SETTLE_MS = 800;

    #getEmulator: () => Emulator | undefined;
    #getFrame: () => ImageData | undefined;
    #onDone: () => void;
    #timer: number | undefined;
    #startedAt = 0;
    #hits = 0;
    #attempts = 0;
    #busy = false;
    #finished = false;

    constructor(
        getEmulator: () => Emulator | undefined,
        getFrame: () => ImageData | undefined,
        onDone: () => void
    ) {
        this.#getEmulator = getEmulator;
        this.#getFrame = getFrame;
        this.#onDone = onDone;
    }

    start() {
        if (this.#timer !== undefined) {
            return;
        }
        this.#startedAt = performance.now();
        this.#timer = window.setInterval(
            () => this.#sample(),
            WindowGrower.SAMPLE_INTERVAL_MS
        );
    }

    stop() {
        if (this.#timer !== undefined) {
            window.clearInterval(this.#timer);
            this.#timer = undefined;
        }
    }

    #sample() {
        if (this.#finished || this.#busy) {
            return;
        }
        if (performance.now() - this.#startedAt > WindowGrower.TIMEOUT_MS) {
            void this.#finish();
            return;
        }
        const frame = this.#getFrame();
        if (!frame) {
            return;
        }
        if (windowHasDefaultSize(frame)) {
            if (this.#attempts >= WindowGrower.MAX_ATTEMPTS) {
                void this.#finish();
                return;
            }
            this.#hits++;
            if (this.#hits >= WindowGrower.STABLE_HITS) {
                this.#hits = 0;
                void this.#grow();
            }
        } else {
            this.#hits = 0;
            if (this.#attempts > 0) {
                void this.#finish(); // la fenêtre a bien changé de taille
            }
        }
    }

    async #grow() {
        this.#busy = true;
        this.#attempts++;
        const emulator = this.#getEmulator();
        if (emulator) {
            const move = (x: number, y: number) =>
                emulator.handleExternalInput({
                    type: "mousemove",
                    x,
                    y,
                    deltaX: 0,
                    deltaY: 0,
                });
            move(GROW_FROM.x, GROW_FROM.y);
            await sleep(250);
            emulator.handleExternalInput({type: "mousedown", button: 0});
            await sleep(200);
            const steps = 12;
            for (let i = 1; i <= steps; i++) {
                move(
                    Math.round(GROW_FROM.x + ((GROW_TO.x - GROW_FROM.x) * i) / steps),
                    Math.round(GROW_FROM.y + ((GROW_TO.y - GROW_FROM.y) * i) / steps)
                );
                await sleep(40);
            }
            await sleep(200);
            emulator.handleExternalInput({type: "mouseup", button: 0});
            await sleep(600);
        }
        this.#busy = false;
    }

    async #finish() {
        if (this.#finished) {
            return;
        }
        this.#finished = true;
        this.stop();
        await sleep(WindowGrower.SETTLE_MS);
        this.#onDone();
    }
}
