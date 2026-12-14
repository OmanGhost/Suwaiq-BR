import { ar, t } from "./i18n.js";
import { modeLabel, mapName } from "./maps.js";
const $ = (id) => document.getElementById(id);
const missions = [5, 10, 20];
const pts = ar ? "نقطة" : "PTS",
  coins = ar ? "عملة" : "COINS",
  killsLabel = ar ? "إقصاءات" : "KILLS";
const title = ar ? "المهام" : "MISSIONS";
function prizes(goal) {
  return "+" + goal * 10 + " " + pts + " · +" + goal * 3 + " " + coins;
}
export function missionNotice(previous, kills) {
  const goal = missions.findLast((n) => previous < n && kills >= n);
  return goal ? title + " · " + goal + " ✓  " + prizes(goal) : "";
}
export function tracker(kills, total) {
  return (
    '<div class="missionStrip">' +
    title +
    " · " +
    missions
      .filter((n) => n < total)
      .map(
        (n) =>
          '<bdi dir="ltr">' +
          (kills >= n ? "✓ " + n : kills + "/" + n) +
          "</bdi>",
      )
      .join("  ·  ") +
    "</div>"
  );
}
export function record(
  wallet,
  { kills, rank, seconds, map, online, total, format },
) {
  const c = (wallet.career ??= {
    matches: 0,
    wins: 0,
    kills: 0,
    best: 0,
    seconds: 0,
    points: 0,
    history: [],
    counts: {},
  });
  const achieved = missions.filter((n) => kills >= n);
  let sum = 0;
  for (const goal of achieved) {
    sum += goal;
    c.counts[goal] = (c.counts[goal] || 0) + 1;
  }
  const bonus = sum * 3,
    points = sum * 10,
    earned = 10 + 5 * kills + (rank === 1 ? 30 : 0) + bonus;
  seconds = Math.floor(seconds);
  c.matches++;
  c.wins += Number(rank === 1);
  c.kills += kills;
  c.seconds += seconds;
  c.best = Math.max(c.best, kills);
  c.points += points;
  c.history.unshift({
    date: Date.now(),
    map,
    online,
    format,
    rank,
    total,
    kills,
    seconds,
    earned,
    points,
  });
  c.history = c.history.slice(0, 50);
  wallet.coins += earned;
  return { earned, points, bonus };
}
const duration = (s) =>
  Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
function stats(c) {
  const n = c.matches || 0,
    w = c.wins || 0,
    k = c.kills || 0,
    s = c.seconds || 0;
  const fields = [
    [ar ? "المباريات" : "MATCHES", n],
    [ar ? "الانتصارات" : "WINS", w],
    [
      ar ? "نسبة الفوز" : "WIN RATE",
      n ? ((100 * w) / n).toFixed(1) + "%" : "—",
    ],
    [ar ? "مجموع الإقصاءات" : "TOTAL KILLS", k],
    [ar ? "أفضل مباراة" : "BEST KILLS", c.best || 0],
    [ar ? "متوسط الإقصاءات" : "KILLS / MATCH", n ? (k / n).toFixed(2) : "—"],
    [
      ar ? "الوقت الإجمالي" : "TIME PLAYED",
      Math.floor(s / 3600) +
        (ar ? " س " : "h ") +
        Math.floor((s % 3600) / 60) +
        (ar ? " د" : "m"),
    ],
    [
      ar ? "متوسط البقاء" : "AVG SURVIVAL",
      n ? duration(Math.floor(s / n)) : "—",
    ],
    [ar ? "نقاط المهام" : "MISSION PTS", c.points || 0],
  ];
  return (
    '<div class="statGrid">' +
    fields
      .map(
        ([label, value]) =>
          "<div><small>" +
          label +
          "</small><strong>" +
          value +
          "</strong></div>",
      )
      .join("") +
    "</div>"
  );
}
function goals(c) {
  return (
    "<p>" +
    (ar
      ? "حقق الإقصاءات في مباراة واحدة. تتراكم المكافآت وتُضاف تلقائيًا عند انتهاء المباراة."
      : "Reach each target in one match. Rewards stack and are paid automatically when you finish.") +
    "</p>" +
    missions
      .map(
        (n) =>
          "<article><strong>" +
          n +
          "</strong><div><b>" +
          (ar ? "أقصِ " + n + " من الأعداء" : "Eliminate " + n + " enemies") +
          "</b><small>" +
          (ar ? "مرات الإنجاز" : "COMPLETIONS") +
          " · " +
          (c.counts?.[n] || 0) +
          (n === 20 ? " · " + mapName("erangle") : "") +
          "</small></div><em>" +
          prizes(n) +
          "</em></article>",
      )
      .join("")
  );
}
function history(c) {
  if (!c.history?.length)
    return (
      "<p>" +
      (ar
        ? "أكمل مباراة لعرض أول نتيجة هنا."
        : "Finish a match to see your first result here.") +
      "</p>"
    );
  const fmt = new Intl.DateTimeFormat(ar ? "ar-OM" : "en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  return c.history
    .map(
      (r) =>
        '<article><strong dir="ltr">#' +
        Number(r.rank) +
        "<small>/ " +
        Number(r.total) +
        "</small></strong><div><b>" +
        mapName(r.map) +
        " · " +
        (r.online
          ? t("ONLINE")
          : r.format && r.format !== "solo"
            ? ar
              ? "محلي"
              : "OFFLINE"
            : t("SOLO")) +
        (r.format && r.format !== "solo" ? " · " + modeLabel(r.format) : "") +
        "</b><small>" +
        fmt.format(r.date) +
        "</small></div><div><b>" +
        Number(r.kills) +
        " " +
        killsLabel +
        '</b><small dir="ltr">' +
        duration(r.seconds) +
        "</small></div><em>+" +
        Number(r.earned) +
        " " +
        coins +
        "<small>+" +
        Number(r.points) +
        " " +
        pts +
        "</small></em></article>",
    )
    .join("");
}
export function initCareer(wallet) {
  const tabs = [
    ar ? "الإحصائيات" : "STATISTICS",
    title,
    ar ? "آخر ٥٠ مباراة" : "LAST 50 MATCHES",
  ];
  const dialog = $("career"),
    nav = $("careerTabs"),
    body = $("careerBody");
  $("careerOpen").textContent = $("careerTitle").textContent = ar
    ? "السجل"
    : "CAREER";
  $("careerClose").onclick = () => dialog.close();
  function show(i) {
    const c = wallet.career || {};
    $("missionPoints").textContent = (c.points || 0) + " " + pts;
    Array.from(nav.children).forEach((b, j) =>
      b.setAttribute("aria-pressed", i === j),
    );
    body.innerHTML = [stats, goals, history][i](c);
    body.scrollTop = 0;
  }
  tabs.forEach((label, i) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = () => show(i);
    nav.append(b);
  });
  $("careerOpen").onclick = () => {
    show(0);
    dialog.showModal();
  };
}
