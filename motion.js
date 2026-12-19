// Smooth movement for online players. Positions carry the server time they were recorded at,
// and everyone is drawn at one shared moment slightly in the past.
const median = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
const maxAhead = 0.15;
export function createMotion() {
  let offset = null,
    delay = 0.12,
    offsets = [],
    waits = [];
  const tracks = new Map();
  return {
    // Call for every reply. The fastest recent reply gives the steadiest clock.
    observe(serverNow, local) {
      offsets.push(serverNow - local);
      if (offsets.length > 60) offsets.shift();
      const best = Math.max(...offsets);
      offset =
        offset === null || Math.abs(best - offset) > 0.5
          ? best
          : offset + Math.max(-0.004, Math.min(0.004, best - offset));
    },
    add(id, at, p, local) {
      let track = tracks.get(id);
      if (!track) tracks.set(id, (track = []));
      const last = track.at(-1);
      if (last && at <= last.at) return;
      const sample = { at, x: p.x, z: p.z, y: p.y, base: p.base || 0 };
      // Do not slide across the map after a long gap or a big correction.
      if (
        last &&
        (at - last.at > 1 || Math.hypot(p.x - last.x, p.z - last.z) > 8)
      )
        track.length = 0;
      else if (last && id > 0) {
        waits.push(local + offset - last.at);
        if (waits.length > 60) waits.shift();
        const goal = Math.max(0.05, Math.min(0.3, median(waits)));
        delay += (goal - delay) * 0.05;
      }
      track.push(sample);
      if (track.length > 12) track.shift();
    },
    // The server time shown on screen at this local time.
    shown: (local) => (offset === null ? null : local + offset - delay),
    at(id, time) {
      const track = tracks.get(id);
      if (!track?.length || time === null) return null;
      let i = track.length - 1;
      while (i > 0 && track[i].at > time) i--;
      const a = track[i],
        b = track[i + 1];
      if (b) {
        const k = Math.max(0, (time - a.at) / (b.at - a.at));
        const mix = (key) => a[key] + (b[key] - a[key]) * Math.min(1, k);
        return { x: mix("x"), z: mix("z"), y: mix("y"), base: mix("base") };
      }
      // Carry on briefly when the next position is late.
      const before = track[i - 1];
      if (!before) return a;
      const ahead = Math.max(0, Math.min(maxAhead, time - a.at));
      const span = Math.max(0.05, a.at - before.at);
      return {
        ...a,
        x: a.x + ((a.x - before.x) / span) * ahead,
        z: a.z + ((a.z - before.z) / span) * ahead,
      };
    },
  };
}
