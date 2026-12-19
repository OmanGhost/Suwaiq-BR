import { selectedMode, modeLabel, selectedMap, mapName } from "./maps.js";
import { ar, t } from "./i18n.js";
import { initProfile, photoKey } from "./profile.js";
import { createVoice } from "./voice.js";
const $ = (id) => document.getElementById(id);
export async function api(action, data = {}) {
  if (!navigator.onLine)
    throw Error(t("Offline. Play Solo or reconnect to use multiplayer."));
  if (action === "home") data = { ...data, photoKey: photoKey() };
  const res = await fetch("api.php", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Dustfall": "1" },
    body: JSON.stringify({ action, gz: 1, ...data }),
    signal: AbortSignal.timeout(4500),
  });
  if (!res.ok || !res.headers.get("content-type")?.includes("application/json"))
    throw Error(t("Open the game through the PHP server."));
  const state = await res.json();
  if (state.error) throw Error(state.error);
  return state;
}
export const voice = createVoice(async () => (await api("ice")).ice);
// The microphone and speaker buttons in the room and in the match.
export function voiceAdvice() {
  if (!voice.supported)
    return t("Voice does not work in this browser. Open the game in Chrome or Safari.");
  const [key, name] = voice.advice();
  return key ? t(key).replace("{name}", name || "") : "";
}
export function voiceButtons(mic, speaker, labels = false) {
  function draw() {
    const set = (button, on, icon, text) => {
      button.classList.toggle("on", on);
      button.setAttribute("aria-pressed", on);
      button.querySelector("img").src = icon;
      if (labels) button.querySelector("span").textContent = t(text);
    };
    set(
      mic,
      voice.mic,
      voice.mic ? "mic.svg" : "mic-off.svg",
      voice.mic ? "MIC ON" : "MIC OFF",
    );
    set(
      speaker,
      voice.speaker,
      voice.speaker ? "volume-2.svg" : "volume-x.svg",
      voice.speaker ? "SPEAKER ON" : "SPEAKER OFF",
    );
  }
  mic.onclick = () => voice.toggleMic();
  speaker.onclick = () => voice.toggleSpeaker();
  voice.onChange(draw);
  draw();
}
export function initHub(enter, prepare, offerRejoin, showCard) {
  const hub = $("hub");
  let me,
    room,
    busy = false,
    playing = false,
    rev = 0;
  const waiting = [];
  voiceButtons($("micButton"), $("speakerButton"), true);
  $("voiceBar").hidden = !voice.supported;
  voice.onChange(() => drawRoom());
  $("roster").onclick = (e) => {
    const id = +e.target.closest("[data-id]")?.dataset.id;
    if (!id) return;
    if (id === me.id) $("editName").click();
    else showCard(id, room);
  };
  function setBusy(value) {
    busy = value;
    for (const selector of [
      "#joinForm button",
      "#addForm button",
      "#createRoom",
    ])
      hub.querySelector(selector).disabled = value;
  }
  function release() {
    setBusy(false);
    for (const resolve of waiting.splice(0)) resolve();
  }
  const profile = initProfile(async (action, data) => {
    // Serialize profile edits with lobby updates, and discard outdated background polls.
    while (busy) await new Promise((resolve) => waiting.push(resolve));
    if (playing) return;
    setBusy(true);
    ++rev;
    try {
      me = await api(action, data);
      localStorage.dustConnected = "yes";
      drawFriends();
      return me;
    } finally {
      release();
    }
  });
  function tab(friends) {
    $("friendsTab").classList.toggle("selected", friends);
    $("roomsTab").classList.toggle("selected", !friends);
    $("roomPane").hidden = friends;
    $("friendPane").hidden = !friends;
    $("hubTitle").textContent = friends ? t("FRIENDS") : t("MULTIPLAYER");
    $("hubError").textContent = "";
  }
  let incoming, listKey;
  function reply(friend, accept) {
    if (!friend || busy) return;
    if (accept) {
      prepare();
      if (!hub.open) {
        tab(true);
        hub.showModal();
      }
    }
    run(accept ? "acceptInvite" : "declineInvite", {
      id: friend.id,
      code: friend.room,
    });
  }
  $("inviteJoin").onclick = () => reply(incoming, true);
  $("inviteDecline").onclick = () => reply(incoming, false);
  $("inviteFriends").onclick = () => {
    tab(true);
    hub.scrollTop = 0;
  };
  function drawFriends() {
    profile.sync(me);
    $("tag").textContent =
      $("myName").textContent =
      $("nickname").textContent =
        me.nickname;
    const friends = me.friends.filter((f) => f.accepted);
    const online = friends.filter((f) => f.online).length;
    const invitations = me.room ? [] : friends.filter((f) => f.invited);
    const requests = me.friends.filter(
      (f) => !f.accepted && f.sender !== me.id,
    );
    incoming = invitations[0];
    $("badge").textContent = requests.length + invitations.length || "";
    $("inviteNotice").hidden = !incoming || hub.open;
    $("inviteName").textContent = incoming?.nickname || "";
    $("friendsTab").textContent =
      t("FRIENDS") +
      (invitations.length ? " (" + invitations.length + ")" : "");
    const sent = room?.sentInvites || [];
    const key = JSON.stringify([
      me.friends,
      me.room,
      sent,
      Object.keys(room?.players || {}),
    ]);
    if (key === listKey) return;
    listKey = key;
    const list = $("friendList");
    list.replaceChildren();
    $("friendSummary").textContent = ar
      ? "الأصدقاء " + friends.length + "  ·  المتصلون " + online
      : friends.length +
        (friends.length === 1 ? " FRIEND  ·  " : " FRIENDS  ·  ") +
        online +
        " ONLINE";
    if (!me.friends.length)
      list.textContent = t(
        "Add friends by player name or ID, then invite them to a match.",
      );
    const priority = (f) =>
      f.invited ? 0 : requests.includes(f) ? 1 : f.accepted ? 2 : 3;
    for (const f of [...me.friends].sort((a, b) => priority(a) - priority(b))) {
      const member = !!room?.players[f.id],
        invited = invitations.includes(f),
        pending = sent.includes(f.id);
      const row = document.createElement("div"),
        label = document.createElement("div"),
        status = document.createElement("small");
      row.className = "entry";
      const name = document.createElement("button");
      name.type = "button";
      name.className = "nameLink";
      name.textContent = f.nickname;
      name.onclick = () => showCard(f.id, member ? room : null);
      label.append(name);
      status.textContent = invited
        ? t("GAME INVITE")
        : member
          ? t("IN YOUR ROOM")
          : pending
            ? t("INVITED")
            : f.accepted
              ? f.room
                ? t("IN A ROOM")
                : f.online
                  ? ar
                    ? t("Connected")
                    : "ONLINE"
                  : t("OFFLINE")
              : f.sender === me.id
                ? t("SENT")
                : t("FRIEND REQUEST");
      row.classList.toggle("incoming", invited);
      row.classList.toggle("available", !!f.online && !!f.accepted);
      label.append(status);
      row.append(label);
      list.append(row);
      function button(text, fn) {
        const b = document.createElement("button");
        b.textContent = text;
        b.onclick = fn;
        row.append(b);
      }
      if (invited) {
        button(t("JOIN"), () => reply(f, true));
        button(t("DECLINE"), () => reply(f, false));
        continue;
      }
      if (pending) {
        button(t("CANCEL"), () => run("cancelInvite", { id: f.id }));
        continue;
      }
      if (
        f.accepted &&
        f.online &&
        !member &&
        !f.room &&
        Object.keys(room?.players || {}).length < (room?.limit || 8)
      )
        button(t("INVITE"), () => {
          prepare();
          run("invite", { id: f.id });
        });
      if (!f.accepted && f.sender !== me.id)
        button(t("ACCEPT"), () => run("accept", { id: f.id }));
      if (f.room && !me.room)
        button(t("JOIN"), () => {
          prepare();
          run("join", { code: f.room });
        });
      button(
        f.accepted
          ? t("REMOVE")
          : f.sender === me.id
            ? t("CANCEL")
            : t("DECLINE"),
        () => {
          if (!f.accepted || confirm(t("Remove this friend?")))
            run("remove", { id: f.id });
        },
      );
    }
  }
  let rosterKey;
  function drawRoster() {
    $("roster").replaceChildren();
    for (const [key, p] of Object.entries(room.players)) {
      const id = +key,
        row = document.createElement("div"),
        name = document.createElement("button"),
        role = document.createElement("span"),
        { mic, link } = voice.status(id);
      row.className = "entry";
      name.type = "button";
      name.className = "nameLink";
      name.dataset.id = id;
      name.textContent =
        (p.team ? "T" + p.team + " · " : "") +
        p.name +
        (id === me.id ? "  (" + t("YOU") + ")" : "");
      role.textContent = id === room.host ? t("HOST") : t("READY");
      row.append(name);
      if (link !== "off" || mic) {
        const sign = document.createElement("img");
        sign.className = "voiceSign";
        sign.dataset.voice = id;
        sign.src = mic ? "mic.svg" : "mic-off.svg";
        sign.alt = t(mic ? "MIC ON" : "MIC OFF");
        row.append(sign);
      }
      row.append(role);
      $("roster").append(row);
    }
  }
  function drawRoom() {
    $("noRoom").hidden = !!room;
    $("roomView").hidden = !room;
    if (!room) return;
    $("hostMap").textContent =
      mapName(room.map) + " · " + modeLabel(room.format);
    $("swapTeam").hidden = !room.players[me.id]?.team;
    $("swapTeam").textContent = ar ? "تبديل الفريق" : "SWITCH TEAM";
    $("roomCode").textContent = room.code;
    const note = voiceAdvice();
    if ($("voiceNote").textContent !== note) $("voiceNote").textContent = note;
    const rows = Object.entries(room.players).map(([id, p]) => [
      id,
      p.name,
      p.team,
      +id === room.host,
      voice.status(+id),
    ]);
    // Redraw only after a change, so a tap on a name is never lost.
    const look = JSON.stringify([room.code, rows]);
    if (look !== rosterKey) {
      rosterKey = look;
      drawRoster();
    }
    for (const sign of $("roster").querySelectorAll(".voiceSign"))
      sign.classList.toggle("talking", voice.talking(+sign.dataset.voice));
    const host = room.host === me.id,
      ready = Object.keys(room.players).length >= 2;
    $("inviteFriends").hidden =
      Object.keys(room.players).length >= (room.limit || 8);
    const names = me.friends
      .filter((f) => room.sentInvites?.includes(f.id))
      .map((f) => f.nickname);
    $("pendingInvites").textContent = names.length
      ? t("INVITED") + " · " + names.join(", ")
      : "";
    $("launch").hidden = !host;
    $("launch").disabled = !ready;
    $("waitText").textContent = !ready
      ? t("Invite friends or share your room code.")
      : host
        ? t("Everyone is ready.")
        : t("Waiting for the host to start.");
  }
  async function run(action = "home", data = {}, poll = false) {
    if (playing || busy) return;
    const ticket = ++rev;
    if (!poll) {
      setBusy(true);
      $("hubError").textContent = "";
    }
    try {
      if (!me && action !== "home") {
        me = await api("home");
        drawFriends();
      }
      if (action === "create" || action === "invite") {
        data.map = selectedMap();
        data.format = selectedMode();
      }
      let state = await api(action, { ...data, voice: voice.outgoing() });
      if (ticket !== rev || playing) return;
      if (state.nickname) {
        me = state;
        localStorage.dustConnected = "yes";
        if (me.room && hub.open) 
          state = await api("room", { voice: voice.outgoing() });
        else if (!me.room) room = null;
      }
      if (ticket !== rev || playing) return;
      if (state.left) {
        room = null;
        me.room = null;
      }
      if (state.code) {
        voice.receive(state);
        room = state;
        me.room = state.code;
        if (["create", "join", "invite", "acceptInvite"].includes(action)) {
          tab(false);
          hub.scrollTop = 0;
        }
        if (room.phase !== "waiting" && hub.open) {
          playing = true;
          $("playerCard").close();
          hub.close();
          enter(room);
          return;
        }
      }
      if (!room) voice.leave();
      drawFriends();
      drawRoom();

      if (!poll || $("hubError").textContent === t("Failed to fetch"))
        $("hubError").textContent = "";
    } catch (err) {
      if (ticket === rev) $("hubError").textContent = t(err.message);
    } finally {
      if (!poll) release();
    }
  }
  function open(friends = false) {
    if (offerRejoin()) return;
    tab(friends);
    $("inviteNotice").hidden = true;
    hub.showModal();
    run();
  }
  $("friends").onclick = () => open(true);
  $("online").onclick = () => open();
  $("roomsTab").onclick = () => tab(false);
  $("friendsTab").onclick = () => tab(true);
  $("createRoom").onclick = () => {
    prepare();
    run("create");
  };
  $("launch").onclick = () => {
    prepare();
    run("launch");
  };
  $("swapTeam").onclick = () => run("swap");
  $("leaveRoom").onclick = () => run("leave");
  for (const [form, action] of [
    ["addForm", "friend"],
    ["joinForm", "join"],
  ]) {
    $(form).onsubmit = (e) => {
      e.preventDefault();
      if (busy) return;
      prepare();
      run(action, Object.fromEntries(new FormData(e.target)));
      e.target.reset();
    };
  }
  hub.onclose = async () => {
    while (busy) await new Promise((resolve) => waiting.push(resolve));
    if (!playing && !hub.open) {
      if (me?.room) run("leave");
      else if (me) drawFriends();
    }
  };
  if (localStorage.dustConnected) run();
  let polling = false,
    polled = 0;
  setInterval(() => {
    if (room && hub.open) drawRoom();
  }, 250);
  setInterval(async () => {
    // Check more often while voice is connecting.
    const quick = !!room && hub.open && voice.busy;
    if (!quick && performance.now() - polled < 1450) return;
    if (
      polling ||
      busy ||
      playing ||
      $("lobby").hidden ||
      document.hidden ||
      (!hub.open && !me)
    )
      return;
    polling = true;
    const full = performance.now() - polled >= 1450;
    if (full) polled = performance.now();
    try {
      await run(full ? "home" : "room", {}, true);
    } finally {
      polling = false;
    }
  }, 375);
  async function reconnect(saved, discard = false) {
    while (busy) await new Promise((resolve) => waiting.push(resolve));
    if (playing) return false;
    setBusy(true);
    ++rev;
    try {
      const state = await api(discard ? "leave" : "rejoin", {
        code: saved.code,
        round: saved.round,
      });
      if (state.left || discard) {
        if (me?.room === saved.code) me.room = null;
        room = null;
        drawRoom();
        return false;
      }
      room = state;
      playing = true;
      enter(room, saved);
      return true;
    } finally {
      release();
    }
  }
  function suspend() {
    voice.leave();
    playing = false;
    room = null;
  }
  return {
    reconnect,
    suspend,
    async exit() {
      voice.leave();
      playing = false;
      room = null;
      if (me) me.room = null;
      await run("leave");
      drawRoom();
    },
  };
}
