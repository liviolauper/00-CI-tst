// ==========================================================================
// tstUXI — comportements de la page de test (aucune dépendance).
// Sommaire :
//   1. Références et utilitaires
//   2. Apparitions au scroll (.reveal)
//   3. Anecdotes : activation du zoning principal / secondaire
//   4. Progression du scroll (barre, héros, chapitre en cours)
//   5. Lecteur audio (durée simulée tant qu'aucun fichier n'est fourni)
//   6. Exercice : skip / réouverture, outils de la palette
//   7. Démarrage
// GSAP (ScrollTrigger, pin…) viendra remplacer les sections 2 à 4 : chaque
// fonction correspond à un ScrollTrigger à créer.
// ==========================================================================

// --------------------------------------------------------------------------
// 1. RÉFÉRENCES ET UTILITAIRES
// --------------------------------------------------------------------------
const root = document.documentElement;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const chapters = [...document.querySelectorAll("[data-chapter]")];
const beats = [...document.querySelectorAll(".beat")];

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

// 0 → 1 : avancement du scroll dans toute la page
const pageProgress = () => {
  const max = root.scrollHeight - window.innerHeight;
  return max > 0 ? clamp(window.scrollY / max) : 0;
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

// --------------------------------------------------------------------------
// 4. PROGRESSION DU SCROLL — met à jour des variables CSS et le chapitre
//    courant. Un seul écouteur, limité à une exécution par image (rAF).
// --------------------------------------------------------------------------
const state = {
  chapter: chapters[0] ?? null, // chapitre actuellement lu
  beat: null, // passage de narration actuellement lu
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
    const heroProgress = clamp(window.scrollY / window.innerHeight);
    root.style.setProperty("--hero-p", heroProgress.toFixed(4));
  }

  state.chapter = currentOf(chapters);
  state.beat = currentOf(beats) ?? null;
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
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  updateScroll();
}

// --------------------------------------------------------------------------
// 5. LECTEUR AUDIO — deux modes :
//    - sans data-src : durée simulée (data-duration), position = scroll ;
//    - avec data-src : vrai <audio>, recalé sur data-audio-start du chapitre
//      quand le lecteur joue et que le lecteur de scroll change de passage.
//    Chaque chapitre porte data-audio-start (secondes) : repères du récit.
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

  // Affichage : temps, curseur, intitulé du chapitre, transcription du passage
  const render = (progress) => {
    ui.range.value = Math.round(progress * 1000);
    ui.current.textContent = formatTime(progress * duration);
    ui.label.textContent = state.chapter?.dataset.chapter ?? "";
    ui.transcript.textContent = state.beat?.dataset.narration ?? "";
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
    window.scrollTo({ top: progress * max, behavior: reduceMotion ? "auto" : "smooth" });
  };
  ui.range.addEventListener("input", () => seekTo(Number(ui.range.value) / 1000));

  // Chapitre précédent / suivant
  const jump = (step) => {
    const index = chapters.indexOf(state.chapter);
    const target = chapters[clamp(index + step, 0, chapters.length - 1)];
    target?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
  };
  ui.prev.addEventListener("click", () => jump(-1));
  ui.next.addEventListener("click", () => jump(1));

  // Vrai audio : recaler sur le repère du chapitre lorsqu'il change
  let lastChapter = state.chapter;
  state.listeners.push(() => {
    if (!hasAudio || !playing || state.chapter === lastChapter) return;
    lastChapter = state.chapter;
    ui.audio.currentTime = Number(state.chapter?.dataset.audioStart) || 0;
  });
}

// --------------------------------------------------------------------------
// 6. EXERCICE — « skip l'exercice » replie la fenêtre ; la palette arme la
//    zone de travail (simple retour visuel : le vrai exercice viendra après).
// --------------------------------------------------------------------------
function initExercise() {
  const exercise = document.querySelector("[data-exercise]");
  const notice = document.querySelector("[data-exercise-skipped]");
  if (!exercise || !notice) return;

  const setSkipped = (skipped) => {
    exercise.classList.toggle("is-skipped", skipped);
    notice.hidden = !skipped;
  };
  exercise.querySelector("[data-skip]").addEventListener("click", () => setSkipped(true));
  notice.querySelector("[data-unskip]").addEventListener("click", () => setSkipped(false));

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
}

// --------------------------------------------------------------------------
// 7. DÉMARRAGE
// --------------------------------------------------------------------------
initReveal();
initAnecdotes();
initScroll();
initPlayer();
initExercise();
