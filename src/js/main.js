// Charge l'iframe de l'émulateur (System 7.5.3 + ClarisImpact 2.0, dossier emu/)
// seulement lorsqu'elle approche de l'écran : son démarrage télécharge plusieurs Mo.
document.querySelectorAll("iframe[data-src]").forEach((frame) => {
  const load = () => {
    frame.src = frame.dataset.src;
    frame.removeAttribute("data-src");
  };
  if (!("IntersectionObserver" in window)) {
    load();
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        load();
      }
    },
    { rootMargin: "600px 0px" }
  );
  observer.observe(frame);
});

// Bouton « Réinitialiser » : recharge l'iframe, donc l'émulateur redémarre sur un
// disque neuf (ClarisImpact sur un Drawing vierge). Rien n'est conservé entre deux
// chargements.
document.querySelectorAll(".emu__reset").forEach((button) => {
  const frame = button.closest(".emu")?.querySelector("iframe");
  if (!frame) {
    return;
  }
  button.addEventListener("click", () => {
    if (frame.dataset.src) {
      return; // pas encore chargée : rien à réinitialiser
    }
    try {
      frame.contentWindow.location.reload();
    } catch {
      frame.src = frame.src; // page de l'iframe d'une autre origine
    }
  });
});
