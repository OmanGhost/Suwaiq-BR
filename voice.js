// Voice chat between the people in one room. Sound travels directly between devices (WebRTC).
// The game server only carries the short setup messages, inside the normal room updates.
const gatherTime = 2000,
  connectTime = 10000,
  maxTries = 2;
const makeId = () =>
  Math.random().toString(36).slice(2) + Date.now().toString(36);
export function createVoice(loadServers) {
  const peers = new Map(),
    muted = new Set(),
    listeners = new Set();
  let room = null,
    session = makeId(),
    speaker = localStorage.dustSpeaker === "on",
    track = null,
    asking = false,
    problem = "",
    outbox = [],
    sentCount = 0,
    heard = 0,
    newest = 0,
    eager = 0,
    servers;
  const active = () => speaker || !!track;
  const changed = () => listeners.forEach((fn) => fn());
  const person = (id) => room?.players[id];
  // In team matches only teammates hear each other. The waiting room is open to everyone in it.
  function shares(id) {
    if (!room || room.phase === "waiting" || !Number(room.size)) return true;
    return person(id)?.team === person(room.id)?.team;
  }
  function route(id, peer) {
    peer.sender
      ?.replaceTrack(track && shares(id) ? track : null)
      .catch(() => {});
    peer.audio.muted = !speaker || muted.has(id) || !shares(id);
  }
  const routeAll = () => peers.forEach((peer, id) => route(id, peer));
  function post(to, data) {
    outbox.push({ n: ++sentCount, to, d: JSON.stringify(data) });
  }
  function drop(id) {
    const peer = peers.get(id);
    if (!peer) return;
    peers.delete(id);
    clearTimeout(peer.timer);
    peer.pc?.close();
    peer.audio.srcObject = null;
  }
  function open(id, theirs, call, tries) {
    drop(id);
    const peer = { theirs, call, tries, state: "wait", audio: new Audio() };
    peer.audio.autoplay = true;
    peers.set(id, peer);
    const pc = (peer.pc = new RTCPeerConnection({ iceServers: servers || [] }));
    pc.ontrack = ({ track: sound }) => {
      peer.audio.srcObject = new MediaStream([sound]);
      peer.audio.play().catch(() => {});
    };
    pc.onconnectionstatechange = () => {
      if (peers.get(id) !== peer) return;
      if (pc.connectionState === "connected") {
        clearTimeout(peer.timer);
        peer.state = "on";
        peer.tries = 0;
      } else if (pc.connectionState === "failed") retry(id, peer);
      else if (pc.connectionState === "disconnected") peer.state = "wait";
      changed();
    };
    peer.timer = setTimeout(() => retry(id, peer), connectTime);
    return peer;
  }
  const offers = (id) => room.id < id;
  function retry(id, peer) {
    if (peers.get(id) !== peer || peer.state === "fail") return;
    clearTimeout(peer.timer);
    if (offers(id) && peer.tries + 1 < maxTries)
      call(id, peer.theirs, peer.tries + 1);
    else peer.state = "fail";
    changed();
  }
  // Send one complete message instead of a stream of small ones.
  const gathered = (pc) =>
    new Promise((resolve) => {
      if (pc.iceGatheringState === "complete") return resolve();
      setTimeout(resolve, gatherTime);
      pc.addEventListener("icegatheringstatechange", () => {
        if (pc.iceGatheringState === "complete") resolve();
      });
      // Once our public address is known, the rest rarely matters.
      pc.addEventListener("icecandidate", ({ candidate }) => {
        if (candidate?.type === "srflx") setTimeout(resolve, 150);
      });
    });
  async function ready() {
    try {
      servers ??= await loadServers();
    } catch {}
  }
  async function call(id, theirs, tries = 0) {
    const peer = open(id, theirs, makeId(), tries);
    const { pc } = peer;
    try {
      peer.sender = pc.addTransceiver("audio", {
        direction: "sendrecv",
      }).sender;
      route(id, peer);
      await pc.setLocalDescription(await pc.createOffer());
      await gathered(pc);
      if (peers.get(id) !== peer) return;
      post(id, {
        kind: "offer",
        from: session,
        to: theirs,
        call: peer.call,
        sdp: pc.localDescription.sdp,
      });
    } catch {
      retry(id, peer);
    }
  }
  async function take(id, data) {
    if (data.to !== session || !active() || !person(id)) return;
    let peer = peers.get(id);
    try {
      if (data.kind === "answer") {
        if (peer?.call === data.call && peer.pc.signalingState !== "stable")
          await peer.pc.setRemoteDescription({ type: "answer", sdp: data.sdp });
        return;
      }
      if (data.kind !== "offer" || offers(id) || peer?.call === data.call)
        return;
      peer = open(id, data.from, data.call, 0);
      const { pc } = peer;
      await pc.setRemoteDescription({ type: "offer", sdp: data.sdp });
      const line = pc.getTransceivers()[0];
      line.direction = "sendrecv";
      peer.sender = line.sender;
      route(id, peer);
      await pc.setLocalDescription(await pc.createAnswer());
      await gathered(pc);
      if (peers.get(id) !== peer) return;
      post(id, {
        kind: "answer",
        from: session,
        to: data.from,
        call: data.call,
        sdp: pc.localDescription.sdp,
      });
    } catch {
      if (peer && peers.get(id) === peer) retry(id, peer);
    }
  }
  function reconcile() {
    if (!room) return;
    for (const [id, peer] of peers) {
      const theirs = person(id)?.voice?.s;
      if (!active() || !theirs || (theirs !== peer.theirs && offers(id)))
        drop(id);
      else route(id, peer);
    }
    if (active() && servers)
      for (const key of Object.keys(room.players)) {
        const id = +key,
          theirs = person(id).voice?.s;
        if (id > 0 && id !== room.id && theirs && offers(id) && !peers.has(id))
          call(id, theirs);
      }
  }
  // Our own level, to show that the microphone really picks up sound.
  let meter = null,
    meterWave = null,
    ownTalk = 0,
    everHeard = false,
    micSince = 0;
  function watchMic(stream) {
    everHeard = false;
    micSince = performance.now();
    try {
      const context = new AudioContext();
      const probe = context.createAnalyser();
      probe.fftSize = 1024;
      context.createMediaStreamSource(stream).connect(probe);
      context.resume().catch(() => {});
      meter = { context, probe };
      meterWave = new Float32Array(probe.fftSize);
    } catch {
      meter = null;
    }
  }
  function readMic() {
    if (!meter || !track) return;
    if (meter.context.state !== "running") return;
    meter.probe.getFloatTimeDomainData(meterWave);
    let peak = 0;
    for (const v of meterWave) peak = Math.max(peak, Math.abs(v));
    if (peak > 0.004) everHeard = true;
    if (peak > 0.03) ownTalk = performance.now() + 600;
  }
  function stopMic() {
    track?.stop();
    track = null;
    meter?.context.close().catch(() => {});
    meter = null;
    ownTalk = 0;
  }
  const askMic = (audio) => navigator.mediaDevices.getUserMedia({ audio });
  async function openMic() {
    try {
      return await askMic({
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      });
    } catch (error) {
      if (error.name === "NotAllowedError") throw error;
      // Some devices refuse these options, so try the plain microphone.
      return await askMic(true);
    }
  }
  // Turning voice off ends this session, so turning it on again starts cleanly.
  function refresh() {
    if (!active()) {
      session = makeId();
      outbox = [];
      sentCount = 0;
    } else eager = performance.now() + 10000;
    reconcile();
    routeAll();
    changed();
  }
  setInterval(() => {
    readMic();
    for (const peer of peers.values()) {
      if (peer.state !== "on" || peer.audio.muted) continue;
      const source = peer.pc
        .getReceivers()[0]
        ?.getSynchronizationSources()[0];
      if (!source || source.rtpTimestamp === peer.packet) continue;
      peer.packet = source.rtpTimestamp;
      if (source.audioLevel > 0.015) peer.talkUntil = performance.now() + 600;
    }
  }, 200);
  // Phones only start sound after a touch.
  addEventListener("pointerdown", () => {
    for (const { audio } of peers.values())
      if (audio.srcObject && audio.paused) audio.play().catch(() => {});
  });
  return {
    onChange: (fn) => listeners.add(fn),
    get mic() {
      return !!track;
    },
    get speaker() {
      return speaker;
    },
    get problem() {
      return problem;
    },
    // Setup messages are waiting, so the room should be checked more often.
    get busy() {
      return (
        (active() && performance.now() < eager) ||
        outbox.length > 0 ||
        [...peers.values()].some((peer) => peer.state === "wait") ||
        // Someone else is about to call us.
        (active() &&
          Object.entries(room?.players || {}).some(
            ([id, p]) => +id !== room.id && p.voice && !peers.has(+id),
          ))
      );
    },
    supported: !!(window.RTCPeerConnection && navigator.mediaDevices),
    // What to send with the next room update.
    outgoing() {
      if (!active())
        return room && person(room.id)?.voice ? { off: 1 } : undefined;
      return {
        s: session,
        m: track ? 1 : 0,
        ack: heard,
        out: outbox.slice(0, 4),
      };
    },
    // Read every reply. Messages have numbers, so repeats and late replies are harmless.
    receive(state) {
      if (!state?.players || !state.id) return;
      if (room && room.code !== state.code) this.leave();
      if (state.now > newest) {
        newest = state.now;
        room = state;
      }
      const mine = state.players[state.id]?.voice;
      if (mine?.s === session)
        outbox = outbox.filter((message) => message.n > mine.g);
      for (const { i, from, d } of state.mail || []) {
        if (i <= heard) continue;
        heard = i;
        let data;
        try {
          data = JSON.parse(d);
        } catch {
          continue;
        }
        ready().then(() => take(from, data));
      }
      if (active() && !servers) ready().then(reconcile);
      reconcile();
    },
    leave() {
      if (!room && !peers.size) return;
      for (const id of [...peers.keys()]) drop(id);
      stopMic();
      room = null;
      outbox = [];
      sentCount = heard = newest = 0;
      session = makeId();
      problem = "";
      changed();
    },
    toggleSpeaker() {
      speaker = !speaker;
      localStorage.dustSpeaker = speaker ? "on" : "off";
      refresh();
    },
    async toggleMic() {
      if (asking) return;
      problem = "";
      if (track) {
        stopMic();
        return refresh();
      }
      asking = true;
      const before = room?.code;
      try {
        const stream = await openMic();
        // The room may have closed while the browser was asking.
        if (!room || room.code !== before) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        track = stream.getAudioTracks()[0];
        watchMic(stream);
        track.onended = () => {
          stopMic();
          refresh();
        };
        speaker = true;
        localStorage.dustSpeaker = "on";
        refresh();
      } catch (error) {
        problem =
          {
            NotAllowedError:
              "Microphone blocked. Allow it for this site in your browser and phone settings, then reload.",
            NotFoundError: "No microphone found.",
          }[error.name] ||
          "The microphone is busy. Close calls and other apps that use it, then try again.";
      } finally {
        asking = false;
        changed();
      }
    },
    muted: (id) => muted.has(id),
    toggleMute(id) {
      muted.has(id) ? muted.delete(id) : muted.add(id);
      const peer = peers.get(id);
      if (peer) route(id, peer);
      changed();
    },
    // "off", "wait", "on" or "fail", and whether their microphone is open.
    status(id) {
      const theirs = person(id)?.voice;
      return {
        mic: id === room?.id ? !!track : !!theirs?.m,
        link: !theirs ? "off" : (peers.get(id)?.state ?? "wait"),
      };
    },
    talking: (id) =>
      (id === room?.id ? ownTalk : peers.get(id)?.talkUntil || 0) >
      performance.now(),
    // One line that says what voice is doing, or what to do next.
    advice() {
      if (problem) return [problem];
      if (!room) return [""];
      const others = Object.entries(room.players)
        .filter(([id, p]) => +id > 0 && +id !== room.id && p.hp !== 0)
        .map(([id, p]) => ({ id: +id, name: p.name, voice: p.voice }))
        .filter(({ id }) => shares(id));
      if (!active()) {
        const talker = others.find((p) => p.voice?.m);
        return talker
          ? ["{name} has the mic on. Turn on Speaker to listen.", talker.name]
          : [""];
      }
      if (
        track &&
        !everHeard &&
        meter?.context.state === "running" &&
        performance.now() - micSince > 5000
      )
        return ["Your mic is silent. Say something, or check that it is not muted."];
      if (!others.length) return ["Voice is on. Nobody else can hear you yet."];
      const state = (p) => peers.get(p.id)?.state;
      const failed = others.find((p) => p.voice && state(p) === "fail");
      if (failed)
        return [
          "The network is blocking voice with {name}. Try both on Wi-Fi.",
          failed.name,
        ];
      const off = others.find((p) => !p.voice);
      if (off)
        return ["{name} must turn on Mic or Speaker to hear you.", off.name];
      if (others.some((p) => state(p) !== "on")) return ["Connecting voice…"];
      return track
        ? ["Voice connected."]
        : ["Voice connected. Turn on Mic to talk."];
    },
    // For checks: how much sound arrived from one player.
    async received(id) {
      const stats = await peers.get(id)?.pc.getStats();
      for (const item of stats?.values() || [])
        if (item.type === "inbound-rtp") return item.bytesReceived;
      return 0;
    },
  };
}
