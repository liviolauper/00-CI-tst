// ==========================================================================
// tstUXI — comportements de la page de test (dépendance : GSAP).
// Sommaire :
//   1. Références et utilitaires
//   2. Apparitions au scroll (.reveal)
//   3. Anecdotes : activation du zoning principal / secondaire
//   3a. SCROLLSMOOTHER : défilement lissé + cartes épinglées
//   3b. EXEMPLE GSAP : carte du bloc 10, animation 100 % GSAP
//   4. Progression du scroll (barre, héros, chapitre en cours)
//   5. Lecteur audio (durée simulée tant qu'aucun fichier n'est fourni)
//   6. Exercices : fenêtres construites depuis le modèle, skip, palette
//   7. Démarrage
// GSAP (ScrollTrigger, pin…) viendra remplacer les sections 2 à 4 : chaque
// fonction correspond à un ScrollTrigger à créer.
// Toutes les lignes liées à ScrollSmoother portent la marque [ScrollSmoother]
// (à chercher avec Cmd+F), ici comme dans tstUXI.html et _tstUXI.scss.
// ==========================================================================

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollSmoother } from "gsap/ScrollSmoother"; // [ScrollSmoother]
import { CustomEase } from "gsap/CustomEase";

gsap.registerPlugin(ScrollTrigger, ScrollSmoother, CustomEase); // [ScrollSmoother]

// --------------------------------------------------------------------------
// 1. RÉFÉRENCES ET UTILITAIRES
// --------------------------------------------------------------------------
const root = document.documentElement;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const chapters = [...document.querySelectorAll("[data-chapter]")];
const beats = [...document.querySelectorAll(".beat")];
// Repères du récit (héros + blocs) : chacun porte data-audio-start (en secondes)
const marks = [...document.querySelectorAll(".hero, .beat")];

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

// [ScrollSmoother] Instance créée en section 3a (null si mouvement réduit)
let smoother = null;

// [ScrollSmoother] Position de scroll affichée : la valeur lissée si le
// ScrollSmoother tourne, sinon le scroll natif du navigateur
const getScrollY = () => (smoother ? smoother.scrollTop() : window.scrollY);

// 0 → 1 : avancement du scroll dans toute la page
const pageProgress = () => {
  const max = root.scrollHeight - window.innerHeight;
  return max > 0 ? clamp(getScrollY() / max) : 0; // [ScrollSmoother] getScrollY
};

// 125 → "2:05"
const formatTime = (seconds) => {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

// --------------------------------------------------------------------------
// 2. APPARITIONS AU SCROLL — ajoute .is-visible quand un bloc entre à l'écran
// --------------------------------------------------------------------------
function initReveal() {
  const items = document.querySelectorAll(".reveal");
  if (reduceMotion || !("IntersectionObserver" in window)) {
    items.forEach((item) => item.classList.add("is-visible"));
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { rootMargin: "0px 0px -12% 0px" }
  );
  items.forEach((item) => observer.observe(item));
}

// --------------------------------------------------------------------------
// 3. ANECDOTES — un .beat--anecdote devient actif (.is-active) lorsqu'il
//    occupe le centre de l'écran ; le CSS décale alors la narration principale.
// --------------------------------------------------------------------------
function initAnecdotes() {
  const anecdotes = document.querySelectorAll(".beat--anecdote");
  if (!("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) =>
        entry.target.classList.toggle("is-active", entry.isIntersecting)
      );
    },
    { rootMargin: "-40% 0px -40% 0px" } // bande étroite au milieu du viewport
  );
  anecdotes.forEach((anecdote) => observer.observe(anecdote));
}





// ##########################################################################
// ##########################################################################
// 3a. [ScrollSmoother] DÉFILEMENT LISSÉ — EXEMPLE (lié à l'exemple 3b dessous)
//
//     Problème : une molette à crans fait avancer la page par sauts.
//     ScrollSmoother garde le scroll natif (barre de défilement, clavier),
//     mais déplace le contenu (#smooth-content) avec un léger retard : la
//     page « rattrape » le scroll en douceur au lieu de sauter.
//
//     Ce qu'il a fallu adapter ailleurs (marque [ScrollSmoother]) :
//     - tstUXI.html : enveloppes #smooth-wrapper > #smooth-content autour du
//       contenu ; barre du haut et lecteur audio laissés dehors (fixes) ;
//       chaque carte d'anecdote enveloppée dans un .side-pin ;
//     - _tstUXI.scss : position: sticky retiré (ne marche pas ici) ;
//     - ce fichier : getScrollY(), progression du scroll, boutons du lecteur.
//
//     Mouvement réduit : pas de ScrollSmoother, scroll natif.
// ##########################################################################
// ##########################################################################

function initSmoother() {
  if (reduceMotion) return;

  smoother = ScrollSmoother.create({
    wrapper: "#smooth-wrapper",
    content: "#smooth-content",
    // Temps (s) que met le contenu à rattraper le scroll. 1 = doux sans
    // paraître « mou » ; monter vers 1.5 pour une ambiance plus lente.
    smooth: 1,
    // Écrans tactiles : léger lissage seulement (le doigt est déjà fluide)
    smoothTouch: 0.1,
    // Met à jour barre de progression, héros, chapitre, lecteur à chaque
    // image du lissage (section 4)
    onUpdate: updateScroll,
  });

  // Liens internes (#top…) : défilement lissé au lieu du saut natif
  document.querySelectorAll('a[href^="#"]').forEach((link) =>
    link.addEventListener("click", (event) => {
      const target = document.querySelector(link.getAttribute("href"));
      if (!target) return;
      event.preventDefault();
      smoother.scrollTo(target, true, "top top");
    })
  );
}

// Cartes d'anecdote épinglées : remplace l'ancien position: sticky; top: 96px.
// La carte reste à 96 px du haut de l'écran tant que son bloc défile, puis
// repart avec lui. Grand écran seulement (en dessous : une seule colonne).
// On épingle l'enveloppe .side-pin, pas la carte : l'épinglage déplace
// l'élément avec transform, ce qui écraserait l'animation de la carte (y).
function initSidePins() {
  gsap.matchMedia().add("(min-width: 1181px)", () => {
    document.querySelectorAll(".side-pin").forEach((pin) => {
      const beat = pin.closest(".beat");
      ScrollTrigger.create({
        trigger: pin,
        start: "top 96px",
        // Durée de l'épinglage = hauteur du bloc − hauteur de la carte
        end: () => `+=${Math.max(0, beat.offsetHeight - pin.offsetHeight)}`,
        pin: true,
        pinSpacing: false, // comme sticky : n'ajoute pas d'espace à la page
        invalidateOnRefresh: true, // recalcule à chaque redimensionnement
      });
    });
  });
}

// ##########################################################################
// FIN DE L'EXEMPLE SCROLLSMOOTHER
// ##########################################################################






// ##########################################################################
// ##########################################################################
// 3b. EXEMPLE GSAP — CARTE DU BLOC 10 (« Pourquoi créer Claris ? »)
//
//     Toute l'animation de la carte est ici. Le CSS ne fait que la cacher
//     (visibility: hidden) le temps que ce fichier charge : _tstUXI.scss,
//     section 10, règle [data-gsap-reveal].
//     Imports GSAP : en haut du fichier.
//
//     Rendu :
//     - grand écran (> 1180 px) : fondu 0 → 1 + montée de 24 px ;
//     - petit écran (≤ 1180 px) : montée de 24 px seule, carte déjà opaque ;
//     - mouvement réduit : carte affichée tout de suite, sans animation.
//     Une seule fois, quand la carte passe sous 88 % de la hauteur de l'écran.
//     Durée 0,6 s, courbe = token --ease-standard du mode Neo.
// ##########################################################################
// ##########################################################################

function initGsapCard() {
  const card = document.querySelector("[data-gsap-reveal]");
  if (!card) return;

  // Courbe identique au CSS : cubic-bezier(0.22, 0.61, 0.36, 1)
  const easeStandard = CustomEase.create("ease-standard", "M0,0 C0.22,0.61 0.36,1 1,1");

  // Coupe les transitions CSS héritées de .beat .side : elles freineraient GSAP
  card.style.transition = "none";

  // Retient si l'apparition a déjà eu lieu (utile si la fenêtre change de taille)
  let played = false;

  // gsap.matchMedia : relance le code quand une condition change
  const mm = gsap.matchMedia();

  mm.add(
    {
      bigScreen: "(min-width: 1181px)",
      reducedMotion: "(prefers-reduced-motion: reduce)",
    },
    (context) => {
      const { bigScreen, reducedMotion } = context.conditions;

      // Mouvement réduit, ou apparition déjà jouée : carte visible, immobile
      if (reducedMotion || played) {
        gsap.set(card, { autoAlpha: 1, y: 0 });
        return;
      }

      // État de départ : 24 px plus bas ; transparente sur grand écran seulement
      // (autoAlpha = opacity + visibility : remplace le visibility: hidden du CSS)
      gsap.set(card, { autoAlpha: bigScreen ? 0 : 1, y: 24 });

      // Apparition au scroll
      gsap.to(card, {
        autoAlpha: 1,
        y: 0,
        duration: 0.6,
        ease: easeStandard,
        scrollTrigger: {
          // Déclencheur = le bloc : la carte est épinglée, sa position varie.
          // [ScrollSmoother] scroller : rien à préciser, ScrollSmoother le
          // règle par défaut pour tous les ScrollTrigger.
          // +24 : la carte, décalée de 24 px, commence 24 px sous le haut du bloc.
          trigger: card.closest(".beat"),
          start: "top+=24 88%",
          once: true,
          onEnter: () => {
            played = true;
          },
        },
      });
    }
  );
}

// ##########################################################################
// FIN DE L'EXEMPLE GSAP
// ##########################################################################







// --------------------------------------------------------------------------
// 4. PROGRESSION DU SCROLL — met à jour des variables CSS et le chapitre
//    courant. Un seul écouteur, limité à une exécution par image (rAF).
// --------------------------------------------------------------------------
const state = {
  chapter: chapters[0] ?? null, // chapitre actuellement lu
  beat: null, // bloc de narration actuellement lu
  mark: null, // repère courant (héros ou bloc), pour le lecteur
  listeners: [], // fonctions appelées à chaque mise à jour
};

// Dernier élément dont le haut a dépassé 45 % de la hauteur de l'écran
const currentOf = (elements) =>
  elements.filter((el) => el.getBoundingClientRect().top < window.innerHeight * 0.45).pop() ?? elements[0];

function updateScroll() {
  const progress = pageProgress();
  root.style.setProperty("--story-progress", progress.toFixed(4));
  if (!reduceMotion) {
    // Avancement du héros : 0 en haut, 1 quand il a quitté l'écran
    const heroProgress = clamp(getScrollY() / window.innerHeight); // [ScrollSmoother] getScrollY
    root.style.setProperty("--hero-p", heroProgress.toFixed(4));
  }

  state.chapter = currentOf(chapters);
  state.beat = currentOf(beats) ?? null;
  state.mark = currentOf(marks);
  document.querySelector("[data-chapter-label]").textContent = state.chapter?.dataset.chapter ?? "";
  state.listeners.forEach((listener) => listener(progress));
}

function initScroll() {
  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      updateScroll();
    });
  };
  // [ScrollSmoother] S'il tourne, son onUpdate appelle déjà updateScroll
  // (section 3a). L'écouteur natif ne sert qu'en mouvement réduit.
  if (!smoother) window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  updateScroll();
}

// --------------------------------------------------------------------------
// 5. LECTEUR AUDIO — deux modes :
//    - sans data-src : durée simulée (data-duration), position = scroll ;
//    - avec data-src : vrai <audio>, recalé sur le data-audio-start du bloc
//      quand le lecteur joue et que le scroll change de bloc.
//    Chaque bloc porte data-audio-start (secondes) : repères du récit
//    (ici calculés depuis le nombre de mots à 120 mots/minute).
// --------------------------------------------------------------------------
function initPlayer() {
  const player = document.querySelector("[data-player]");
  if (!player) return;

  const ui = {
    audio: player.querySelector("audio"),
    toggle: player.querySelector("[data-player-toggle]"),
    prev: player.querySelector("[data-player-prev]"),
    next: player.querySelector("[data-player-next]"),
    range: player.querySelector("[data-player-range]"),
    label: player.querySelector("[data-player-label]"),
    current: player.querySelector("[data-player-current]"),
    total: player.querySelector("[data-player-total]"),
    mute: player.querySelector("[data-player-mute]"),
    speed: player.querySelector("[data-player-speed]"),
    transcriptBtn: player.querySelector("[data-player-transcript]"),
    transcript: player.querySelector("[data-player-transcript-box]"),
  };
  const hasAudio = Boolean(player.dataset.src);
  const duration = Number(player.dataset.duration) || 240;
  const speeds = [1, 1.25, 1.5, 0.75];
  let speedIndex = 0;
  let playing = false;

  if (hasAudio) ui.audio.src = player.dataset.src;
  ui.total.textContent = formatTime(duration);

  // Affichage : temps, curseur, intitulé (chapitre · bloc), texte du bloc en cours
  const render = (progress) => {
    const title = state.mark?.dataset.title;
    ui.range.value = Math.round(progress * 1000);
    ui.current.textContent = formatTime(progress * duration);
    ui.label.textContent = [state.chapter?.dataset.chapter, title].filter(Boolean).join(" · ");
    ui.transcript.textContent = state.beat?.querySelector(".body")?.textContent ?? "";
  };
  state.listeners.push(render);

  // Lecture / pause
  ui.toggle.addEventListener("click", () => {
    playing = !playing;
    ui.toggle.textContent = playing ? "❚❚" : "▶";
    ui.toggle.setAttribute("aria-pressed", String(playing));
    ui.toggle.setAttribute("aria-label", playing ? "Pause" : "Lecture");
    if (hasAudio) playing ? ui.audio.play() : ui.audio.pause();
  });

  // Mode muet
  ui.mute.addEventListener("click", () => {
    const muted = ui.mute.getAttribute("aria-pressed") !== "true";
    ui.mute.setAttribute("aria-pressed", String(muted));
    ui.mute.textContent = muted ? "🔇" : "🔊";
    ui.audio.muted = muted;
  });

  // Vitesse
  ui.speed.addEventListener("click", () => {
    speedIndex = (speedIndex + 1) % speeds.length;
    ui.audio.playbackRate = speeds[speedIndex];
    ui.speed.textContent = `${speeds[speedIndex]}×`;
  });

  // Transcription
  ui.transcriptBtn.addEventListener("click", () => {
    const open = ui.transcript.hidden;
    ui.transcript.hidden = !open;
    ui.transcriptBtn.setAttribute("aria-pressed", String(open));
  });

  // Aller à une position (0 → 1) : on fait défiler la page en conséquence
  const seekTo = (progress) => {
    const max = root.scrollHeight - window.innerHeight;
    // [ScrollSmoother] scrollTo du smoother, sinon les deux lissages se battent
    if (smoother) smoother.scrollTo(progress * max, true);
    else window.scrollTo({ top: progress * max, behavior: "auto" });
  };
  ui.range.addEventListener("input", () => seekTo(Number(ui.range.value) / 1000));

  // Bloc précédent / suivant
  const jump = (step) => {
    const index = marks.indexOf(state.mark);
    const target = marks[clamp(index + step, 0, marks.length - 1)];
    if (!target) return;
    // [ScrollSmoother] même raison que seekTo
    if (smoother) smoother.scrollTo(target, true, "center center");
    else target.scrollIntoView({ behavior: "auto", block: "center" });
  };
  ui.prev.addEventListener("click", () => jump(-1));
  ui.next.addEventListener("click", () => jump(1));

  // Vrai audio : recaler sur le repère du bloc lorsqu'il change
  let lastMark = state.mark;
  state.listeners.push(() => {
    if (!hasAudio || !playing || state.mark === lastMark) return;
    lastMark = state.mark;
    ui.audio.currentTime = Number(state.mark?.dataset.audioStart) || 0;
  });
}

// --------------------------------------------------------------------------
// 6. EXERCICES — chaque .exercise-slot du HTML reçoit une fenêtre System 7.5.3
//    clonée depuis #exercise-template. « skip l'exercice » la replie (et
//    « Le rouvrir » la rétablit) ; la palette arme la zone de travail (simple
//    retour visuel : le vrai exercice viendra après).
// --------------------------------------------------------------------------
function buildExercise(slot, template) {
  const { n, title, shapes, time, model, modelLabel, note } = slot.dataset;
  const clone = template.content.cloneNode(true);
  const fill = (name, text) => (clone.querySelector(`[data-slot="${name}"]`).textContent = text);
  const exercise = clone.querySelector(".exercise");
  const skipped = clone.querySelector(".exercise-skipped");

  // Textes : consigne (déjà dans le slot), titre, durée et formes fournies
  fill("step", `Exercice ${n}.`);
  fill("title", title);
  fill("task", slot.querySelector(".exercise-slot__task").textContent);
  fill("meta", [shapes && `Formes : ${shapes}`, time && `Durée indicative : ${time}`].filter(Boolean).join(" · "));
  fill("n", n);

  // Modèle à reproduire (logo, photo) : cadre de gauche, sinon cadre de travail seul
  const modelFrame = clone.querySelector('[data-slot="model"]');
  modelFrame.hidden = !model;
  clone.querySelector(".retro-canvas__frames").classList.toggle("retro-canvas__frames--solo", !model);
  if (model) {
    modelFrame.setAttribute("aria-label", modelLabel);
    modelFrame.dataset.model = model;
  }

  // Note de production (ressource à fournir), hors fenêtre
  const noteEl = clone.querySelector('[data-slot="note"]');
  noteEl.hidden = !note;
  if (note) noteEl.textContent = `À prévoir : ${note}`;

  // Skip / réouverture
  const setSkipped = (value) => {
    exercise.classList.toggle("is-skipped", value);
    skipped.hidden = !value;
  };
  exercise.querySelector("[data-skip]").addEventListener("click", () => setSkipped(true));
  skipped.querySelector("[data-unskip]").addEventListener("click", () => setSkipped(false));

  // Palette : un seul outil actif à la fois
  const tools = [...exercise.querySelectorAll(".retro-tool")];
  const zone = exercise.querySelector("[data-drop-zone]");
  tools.forEach((tool) =>
    tool.addEventListener("click", () => {
      const wasActive = tool.classList.contains("is-active");
      tools.forEach((other) => other.classList.remove("is-active"));
      tool.classList.toggle("is-active", !wasActive);
      zone.classList.toggle("is-armed", !wasActive);
    })
  );

  slot.replaceChildren(clone);
}

function initExercises() {
  const template = document.querySelector("#exercise-template");
  if (!template) return;
  document.querySelectorAll(".exercise-slot").forEach((slot) => buildExercise(slot, template));
}

// --------------------------------------------------------------------------
// 7. DÉMARRAGE
// --------------------------------------------------------------------------
initExercises(); // en premier : la hauteur de la page en dépend
initSmoother(); // [ScrollSmoother] avant tout ScrollTrigger
initReveal();
initAnecdotes();
initSidePins(); // [ScrollSmoother] remplace le sticky des cartes
initGsapCard();
initScroll();
initPlayer();
