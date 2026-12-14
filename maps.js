import { ar, t } from "./i18n.js";
const $ = (id) => document.getElementById(id);
export const selectedMap = () =>
  localStorage.dustMap === "erangle" ? "erangle" : "canyon";
export const mapName = (key) =>
  key === "erangle" ? t("ERANGLE") : t("RED CANYON");
const modes = ["solo", "squad", "2", "3", "4"];
export const selectedMode = () =>
  modes.includes(localStorage.dustMode) ? localStorage.dustMode : "squad";
export const modeLabel = (m) =>
  m === "squad" ? (ar ? "فرق" : "SQUADS") : +m ? m + "v" + m : t("SOLO");
function refresh() {
  const m = selectedMode();
  $("pickMode").textContent = $("onlineMode").textContent = modeLabel(m) + " ⌄";
  $("soloLabel").textContent = localStorage.dustSoloRound
    ? t("RESUME")
    : m === "solo"
      ? t("PLAY SOLO")
      : ar
        ? "لعب محلي"
        : "OFFLINE";
  for (const b of $("modeChoices").children)
    b.setAttribute("aria-pressed", b.dataset.choice === m);
  const key = selectedMap();
  $("mapName").textContent = $("onlineMap").textContent = mapName(key);
  $("playerCount").textContent = t(
    key === "erangle" ? "100 PLAYERS" : "16 PLAYERS",
  );
  $("roomSize").textContent = t(
    key === "erangle"
      ? "2–8 friends plus bots · 100 total"
      : "2–8 players · Free for all",
  );
  if (m !== "solo") {
    const n = +m ? 2 * Number(m) : key === "erangle" ? 100 : 16;
    $("playerCount").textContent = n + (ar ? " لاعبًا" : " PLAYERS");
    $("roomSize").textContent =
      modeLabel(m) +
      (ar ? " · تعوّض الروبوتات المقاعد الشاغرة" : " · Bots fill open slots");
  }
  $("lobby").classList.toggle("green", key === "erangle");
  for (const b of document.querySelectorAll("[data-map]"))
    b.setAttribute("aria-pressed", b.dataset.map === key);
}
$("modeTitle").textContent = ar ? "نمط اللعب" : "MATCH MODE";
$("modeHelp").textContent = ar
  ? "في الفرق، اقترب من زميلك المصاب واضغط إنعاش أو F. تساعد الروبوتات زملاءها تلقائيًا."
  : "In team modes, approach a downed ally and tap Revive or press F. Bots rescue their teammates automatically.";
for (const m of modes) {
  const b = document.createElement("button");
  b.dataset.choice = m;
  b.textContent =
    modeLabel(m) +
    "  ·  " +
    (m === "solo"
      ? ar
        ? "كل لاعب بمفرده"
        : "Free for all"
      : m === "squad"
        ? ar
          ? "فرق من أربعة"
          : "Battle royale in fours"
        : ar
          ? "فريقان"
          : "Two teams");
  b.onclick = () => {
    localStorage.dustMode = m;
    refresh();
    $("modes").close();
  };
  $("modeChoices").append(b);
}
$("modeClose").onclick = () => $("modes").close();
$("pickMode").onclick = $("onlineMode").onclick = () => $("modes").showModal();
$("pickMap").onclick = $("onlineMap").onclick = () => {
  refresh();
  $("mapPicker").showModal();
};
for (const b of document.querySelectorAll("[data-map]"))
  b.onclick = () => {
    localStorage.dustMap = b.dataset.map;
    refresh();
    $("mapPicker").close();
  };
refresh();
