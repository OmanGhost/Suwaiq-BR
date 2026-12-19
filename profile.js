import { ar, t } from "./i18n.js";
import { countries } from "./countries.js";
const $ = (id) => document.getElementById(id);
if (ar && Intl.DisplayNames) {
  const regions = new Intl.DisplayNames(["ar"], { type: "region" });
  for (const country of countries)
    country[1] = regions.of(country[0].toUpperCase()) || country[1];
}
export const basePic = "icon-192.png";
let cached = JSON.parse(localStorage.dustProfile || "null");
export function photoKey() {
  return cached ? cached.id + ":" + cached.version : "";
}
export function flag(el, code) {
  const i = countries.findIndex((c) => c[0] === code);
  el.hidden = i < 0;
  el.title = i < 0 ? "" : countries[i][1];
  el.setAttribute("aria-label", el.title);
  if (i >= 0)
    el.style.backgroundPosition =
      ((i % 16) * 100) / 15 + "% " + (Math.floor(i / 16) * 100) / 15 + "%";
}
async function scalePhoto(file) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  )
    throw Error(t("Choose a JPG, PNG or WebP smaller than 10 MB."));
  const image = await createImageBitmap(file);
  try {
    const side = Math.min(image.width, image.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#14202b";
    ctx.fillRect(0, 0, 256, 256);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      image,
      (image.width - side) / 2,
      (image.height - side) / 2,
      side,
      side,
      0,
      0,
      256,
      256,
    );
    return canvas.toDataURL("image/jpeg", 0.89);
  } finally {
    image.close();
  }
}
export function initProfile(request) {
  const card = $("playerCard"),
    form = $("profileForm"),
    country = $("country"),
    name = $("playerName"),
    feedback = $("profileFeedback");
  let pending,
    operation = 0,
    connected = false,
    saving = false;
  for (const [code, label] of ar
    ? [...countries].sort((a, b) => a[1].localeCompare(b[1], "ar"))
    : countries)
    country.add(new Option(label, code));
  function display() {
    if (!cached) return;
    $("profilePic").src = cached.photo || basePic;
    $("nickname").textContent = $("tag").textContent = cached.nickname;
    flag($("playerFlag"), cached.country);
  }
  function sync(player) {
    const { id, nickname, country, photo_version: version } = player;
    const photo =
      player.photo === undefined && cached?.id === id
        ? cached.photo
        : player.photo;
    if (
      cached?.id === id &&
      nickname === cached.nickname &&
      cached.country === country &&
      cached.version === version
    )
      return;
    cached = { id, nickname, country, version, photo };
    try {
      localStorage.dustProfile = JSON.stringify(cached);
    } catch {}
    display();
  }
  function previewPhoto() {
    const img = pending === undefined ? cached?.photo : pending;
    $("largePhoto").src = img || basePic;
    $("removePhoto").hidden = !img;
  }
  function enable(editable) {
    for (const id of [
      "choosePhoto",
      "photoLink",
      "removePhoto",
      "saveProfile",
      "country",
      "playerName",
    ])
      $(id).disabled = !editable;
  }
  function populate() {
    const xp = Number(localStorage.dustXp) || 0;
    $("cardLevel").textContent =
      (ar ? "المستوى " : "LV. ") +
      String(1 + Math.floor(xp / 5)).padStart(2, "0");
    $("progressText").textContent = ar
      ? "الخبرة " + (xp % 5) + " من 5"
      : (xp % 5) + " / 5 XP";
    $("levelProgress").value = xp % 5;
    $("profileId").textContent = cached
      ? "DF-" + String(cached.id).padStart(6, "0")
      : "—";
    $("copyPlayer").disabled = !cached;
    name.value = cached?.nickname || "";
    $("cardName").textContent = cached?.nickname || "PLAYER_01";
    country.value = cached?.country || "";
    flag($("chosenFlag"), country.value);
    flag($("formFlag"), country.value);
    previewPhoto();
  }
  async function open() {
    const token = ++operation;
    connected = false;
    pending = undefined;
    enable(false);
    populate();
    feedback.textContent = t("Connecting…");
    card.showModal();
    try {
      await request("home");
      if (operation !== token) return;
      connected = true;
      populate();
      enable(true);
      feedback.textContent = "";
    } catch (err) {
      if (operation === token)
        feedback.textContent = cached
          ? t("Offline preview. Reconnect to edit.")
          : t(err.message);
    }
  }
  $("profileButton").onclick = $("editName").onclick = open;
  $("profileClose").onclick = () => card.close();
  card.oncancel = (e) => {
    if (saving) e.preventDefault();
  };
  card.onclose = () => {
    operation++;
  };
  country.onchange = () => {
    flag($("formFlag"), country.value);
    flag($("chosenFlag"), country.value);
  };
  name.oninput = () => {
    $("cardName").textContent = name.value || cached.nickname;
  };
  $("photoLink").onclick = $("choosePhoto").onclick = () =>
    $("photoFile").click();
  $("photoFile").onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const token = ++operation;
    enable(false);
    feedback.textContent = t("Preparing photo…");
    try {
      const photo = await scalePhoto(file);
      if (token !== operation) return;
      pending = photo;
      previewPhoto();
      feedback.textContent = "";
    } catch (err) {
      if (token === operation) feedback.textContent = t(err.message);
    } finally {
      if (token === operation) enable(connected);
    }
  };
  $("removePhoto").onclick = () => {
    pending = null;
    previewPhoto();
  };
  $("copyPlayer").onclick = async () => {
    const text = $("profileId").textContent;
    try {
      await navigator.clipboard.writeText(text);
      feedback.textContent = t("Player ID copied.");
    } catch {
      const range = document.createRange();
      range.selectNodeContents($("profileId"));
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      feedback.textContent = t("ID selected. Use Copy to share it.");
    }
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!connected || saving) return;
    const data = { name: name.value.trim(), country: country.value };
    if (pending !== undefined)
      data.photo = pending === null ? null : pending.split(",")[1];
    saving = true;
    enable(false);
    $("profileClose").disabled = true;
    feedback.textContent = t("Saving…");
    try {
      await request("profile", data);
      pending = undefined;
      populate();
      feedback.textContent = t("Profile saved.");
    } catch (err) {
      feedback.textContent = t(err.message);
    } finally {
      saving = false;
      enable(true);
      $("profileClose").disabled = false;
    }
  };
  display();
  return { sync };
}
