// Read-only details about any player you share a room or friendship with.
import { ar, t } from "./i18n.js";
import { api, voice } from "./hub.js";
import { flag, basePic } from "./profile.js";
const $ = (id) => document.getElementById(id);
const box = $("whoCard"),
  photos = new Map();
let shown = null,
  details = null,
  room = null,
  ping = null,
  ticket = 0;
const code = (id) => "DF-" + String(id).padStart(6, "0");
function row(label, value) {
  const item = document.createElement("div"),
    name = document.createElement("span"),
    text = document.createElement("b");
  name.textContent = label;
  text.textContent = value;
  item.append(name, text);
  return item;
}
function draw() {
  if (!box.open) return;
  const live = room?.players[shown],
    own = shown === (room?.id ?? details?.me);
  $("whoName").textContent = details?.nickname || live?.name || "…";
  $("whoId").textContent = code(shown);
  flag($("whoFlag"), details?.country || "");
  $("whoCountry").textContent = $("whoFlag").title;
  $("whoPhoto").src = photos.get(shown)?.photo || basePic;
  const playing = live && room.phase !== "waiting";
  const facts = [];
  if (!playing)
    facts.push(
      row(
        t("STATUS"),
        live
          ? t("IN YOUR ROOM")
          : details
            ? t(details.online ? "CONNECTED" : "OFFLINE")
            : "…",
      ),
    );
  else {
    const away = !own && room.now - live.seen > 3;
    facts.push(
      row(
        t("STATUS"),
        !live.hp
          ? t(
              ["LEFT", "DISCONNECTED"].includes(live.death?.cause)
                ? live.death.cause
                : "OUT",
            )
          : away
            ? t("NO SIGNAL")
            : t(live.down ? "KNOCKED" : "PLAYING"),
      ),
      row(t("ELIMINATIONS"), live.kills || 0),
      row(t("DAMAGE"), Math.round(live.dealt || 0)),
    );
    const ms = own ? ping : live.ping;
    if (ms && live.hp && !away)
      facts.push(row(t("PING"), Math.round(ms) + " ms"));
  }
  if (live?.team) facts.push(row(t("TEAM"), live.team));
  $("whoFacts").replaceChildren(...facts);
  const add = $("whoFriend");
  add.hidden = !details || own || details.friend === "yes";
  add.disabled = details?.friend === "sent";
  add.textContent = t(
    { sent: "REQUEST SENT", asked: "ACCEPT FRIEND" }[details?.friend] ||
      "ADD FRIEND",
  );
  const mute = $("whoMute");
  mute.hidden = own || voice.status(shown).link === "off";
  mute.textContent = t(voice.muted(shown) ? "UNMUTE VOICE" : "MUTE VOICE");
}
async function load() {
  const id = shown,
    mine = ++ticket;
  try {
    const found = await api("card", { id, photo: photos.get(id)?.version });
    if (mine !== ticket) return;
    details = found;
    if (found.photo !== undefined)
      photos.set(id, { version: found.photo_version, photo: found.photo });
    $("whoNote").textContent = "";
  } catch (error) {
    if (mine === ticket) $("whoNote").textContent = t(error.message);
  }
  draw();
}
export function openCard(id, state = null, rtt = null) {
  if (shown !== id) details = null;
  shown = id;
  room = state;
  ping = rtt;
  $("whoNote").textContent = "";
  if (!box.open) box.showModal();
  draw();
  load();
}
// Keep the open card in step with the match.
export function updateCard(state, rtt = null) {
  if (!box.open) return;
  room = state;
  ping = rtt;
  draw();
}
export function closeCard() {
  ticket++;
  if (box.open) box.close();
}
export const cardOpen = () => box.open;
$("whoClose").onclick = closeCard;
$("whoCopy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(code(shown));
    $("whoNote").textContent = t("Player ID copied.");
  } catch {
    getSelection().selectAllChildren($("whoId"));
    $("whoNote").textContent = t("ID selected. Use Copy to share it.");
  }
};
$("whoFriend").onclick = async () => {
  const add = $("whoFriend");
  add.disabled = true;
  try {
    if (details.friend === "asked") await api("accept", { id: shown });
    else await api("friend", { name: code(shown) });
    await load();
  } catch (error) {
    $("whoNote").textContent = t(error.message);
    add.disabled = false;
  }
};
$("whoMute").onclick = () => {
  voice.toggleMute(shown);
  draw();
};
voice.onChange(draw);
