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
const update = document.getElementById("update");
let registration,
  restarting = false,
  labelTimer;
function showUpdate(label, busy = false) {
  clearTimeout(labelTimer);
  update.textContent = t(label);
  update.disabled = busy;
  update.classList.toggle("ready", label === "UPDATE NOW");
}
function showResult(label) {
  showUpdate(label);
  labelTimer = setTimeout(() => showUpdate("CHECK FOR UPDATE"), 3000);
}
// The first download is not an update, because no earlier version is in control.
function followDownload() {
  const worker = registration.installing;
  if (!worker || !navigator.serviceWorker.controller) return;
  showUpdate("DOWNLOADING…", true);
  worker.addEventListener("statechange", () => {
    if (worker.state === "installed") showUpdate("UPDATE NOW");
    else if (worker.state === "redundant") showResult("CHECK FAILED");
  });
}
update.onclick = async () => {
  if (registration?.waiting) {
    restarting = true;
    showUpdate("UPDATE NOW", true);
    registration.waiting.postMessage("activate");
    return;
  }
  showUpdate("CHECKING…", true);
  try {
    if (registration) {
      await registration.update();
      if (registration.waiting) showUpdate("UPDATE NOW");
      else if (!registration.installing) showResult("UP TO DATE");
      return;
    }
    // Without offline files, compare the page on the server instead.
    const page = await fetch("index.html", { cache: "no-store" });
    if (!page.ok) throw Error("Update check failed");
    const latest = new DOMParser()
      .parseFromString(await page.text(), "text/html")
      .getElementById("version")?.textContent;
    if (latest && latest !== document.getElementById("version").textContent)
      location.reload();
    else showResult("UP TO DATE");
  } catch {
    showResult("CHECK FAILED");
  }
};
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (restarting && !document.getElementById("lobby").hidden)
      location.reload();
  });
  navigator.serviceWorker
    .register("./sw.js")
    .then((found) => {
      registration = found;
      registration.addEventListener("updatefound", followDownload);
      if (registration.waiting) showUpdate("UPDATE NOW");
      else followDownload();
      return navigator.serviceWorker.ready;
    })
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
