import { selectedMode, modeLabel, selectedMap, mapName } from "./maps.js";
import { ar, t } from "./i18n.js";
import { initProfile, photoKey } from "./profile.js";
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
export function initHub(enter, prepare, offerRejoin) {
  const hub = $("hub");
  let me,
    room,
    busy = false,
    playing = false,
    rev = 0;
  const waiting = [];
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
      label.textContent = f.nickname;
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
  function drawRoom() {
    $("noRoom").hidden = !!room;
    $("roomView").hidden = !room;
    if (!room) return;
    $("hostMap").textContent =
      mapName(room.map) + " · " + modeLabel(room.format);
    $("swapTeam").hidden = !room.players[me.id]?.team;
    $("swapTeam").textContent = ar ? "تبديل الفريق" : "SWITCH TEAM";
    $("roomCode").textContent = room.code;
    $("roster").replaceChildren();
    for (const [id, p] of Object.entries(room.players)) {
      const row = document.createElement("div");
      row.className = "entry";
      row.textContent =
        (p.team ? "T" + p.team + " · " : "") +
        p.name +
        (+id === me.id ? "  (" + t("YOU") + ")" : "");
      const role = document.createElement("span");
      role.textContent = +id === room.host ? t("HOST") : t("READY");
      row.append(role);
      $("roster").append(row);
    }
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
      let state = await api(action, data);
      if (ticket !== rev || playing) return;
      if (state.nickname) {
        me = state;
        localStorage.dustConnected = "yes";
        if (me.room && hub.open) state = await api("room");
        else if (!me.room) room = null;
      }
      if (ticket !== rev || playing) return;
      if (state.left) {
        room = null;
        me.room = null;
      }
      if (state.code) {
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
  let polling = false;
  setInterval(async () => {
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
    try {
      await run("home", {}, true);
    } finally {
      polling = false;
    }
  }, 1500);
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
    playing = false;
    room = null;
  }
  return {
    reconnect,
    suspend,
    async exit() {
      playing = false;
      room = null;
      if (me) me.room = null;
      await run("leave");
      drawRoom();
    },
  };
}
