import { t } from "./i18n.js";
const install = document.getElementById("install");
let promptEvent;
function standalone() {
  return (
    matchMedia("(display-mode: standalone)").matches || navigator.standalone
  );
}
install.hidden = !!standalone();
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  promptEvent = event;
  install.textContent = t("INSTALL GAME");
});
window.addEventListener("appinstalled", () => {
  install.hidden = true;
  promptEvent = null;
});
install.onclick = async () => {
  if (promptEvent) {
    const request = promptEvent;
    promptEvent = null;
    await request.prompt();
    return;
  }
  const help = document.getElementById("installHelp");
  help.querySelector("p").textContent = !isSecureContext
    ? t(
        "Installation and offline play require HTTPS or a browser on localhost. This network address is using HTTP.",
      )
    : t(
        "Open your browser menu and choose Install app or Add to Home Screen. On iPhone or iPad, use Share, then Add to Home Screen. Solo mode works offline after the first download.",
      );
  help.showModal();
};
if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("./sw.js")
    .then(() => navigator.serviceWorker.ready)
    .then(
      () =>
        (document.getElementById("cacheStatus").textContent =
          t("Solo ready offline")),
    )
    .catch(
      () =>
        (document.getElementById("cacheStatus").textContent = t(
          "Offline files unavailable. Reconnect and reload.",
        )),
    );
}
