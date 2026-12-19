import { record } from "./career.js";
import { ar, t } from "./i18n.js";
const $ = (id) => document.getElementById(id);
// Bullet speed is in meters per second. Keep power and speed aligned with match.php.
export const weapons = [
  {
    name: "VIPER",
    icon: "ar",
    size: 30,
    delay: 0.114,
    power: 24,
    speed: 880,
    reload: 1.35,
  },
  {
    name: "TALON",
    icon: "sr",
    size: 5,
    delay: 1.05,
    power: 80,
    speed: 760,
    reload: 1.9,
  },
  {
    name: "PULSE",
    icon: "smg",
    size: 40,
    delay: 0.086,
    power: 24,
    speed: 400,
    reload: 1.2,
  },
  {
    name: "EMBER",
    icon: "dmr",
    size: 12,
    delay: 0.37,
    power: 40,
    speed: 800,
    reload: 1.6,
  },
];
// The same palette keys are used for shop previews and player models.
export const colors = [
  [
    ["Ranger", 0, "#52504a", "#e95a21"],
    ["Glacier", 80, "#bdd9eb", "#2575df"],
    ["Nightfall", 120, "#28233f", "#bd68ff"],
    ["Outrider", 160, "#93422a", "#ffbf42"],
  ],
  [
    ["Factory", 0, "#42484c", "#d17829"],
    ["Tidal", 60, "#176884", "#59ffea"],
    ["Cherry", 100, "#8c1c3e", "#ff98bd"],
    ["Solar", 140, "#c68b28", "#fff1a2"],
  ],
];
const defaults = {
  coins: 150,
  owned: [[0], [0]],
  skin: [0, 0],
  kit: [0, 1],
  day: "",
  correct: 0,
  rounds: [],
};
function read() {
  return { ...defaults, ...JSON.parse(localStorage.dustShop || "{}") };
}
export const wallet = read();
function save() {
  localStorage.dustShop = JSON.stringify(wallet);
  counters();
}
function counters() {
  $("coins").textContent = $("balance").textContent = wallet.coins;
}
export function payout(round, result) {
  Object.assign(wallet, read());
  if (wallet.rounds.includes(round)) return null;
  const reward = record(wallet, result);
  wallet.rounds = [round, ...wallet.rounds.slice(0, 49)];
  save();
  return reward;
}
export function icon(i) {
  return (
    '<svg viewBox="0 0 240 75"><use href="#' + weapons[i].icon + '"/></svg>'
  );
}
export function initStore(preview) {
  const market = $("outfit"),
    stock = $("stock"),
    note = $("shopNote"),
    buy = $("purchase");
  const canvas = $("avatar"),
    home = $("operator"),
    categories = [...$("categories").children];
  let view = "loadout",
    type = 0,
    choice = 0,
    solution = 0;
  function pickKit() {
    for (const [i, b] of [...$("kitCards").children].entries()) {
      const key = wallet.kit[i],
        w = weapons[key];
      b.innerHTML = icon(key) + "<b>" + w.icon.toUpperCase() + "</b> " + w.name;
      b.onclick = () => open("loadout", i);
    }
  }
  function render() {
    counters();
    pickKit();
    const load = view === "loadout",
      earn = view === "earn",
      item = colors[type][choice];
    for (const btn of market.querySelectorAll("[data-view]"))
      btn.classList.toggle("chosen", view === btn.dataset.view);
    categories.forEach((b, i) => {
      b.classList.toggle("chosen", i === type);
      b.textContent = load
        ? [t("PRIMARY"), t("SECONDARY")][i]
        : [t("CHARACTERS"), t("GUN SKINS")][i];
    });
    $("rewards").hidden = !earn;
    $("categories").hidden = stock.hidden = buy.hidden = earn;
    stock.replaceChildren();
    note.textContent = "";
    const skin = [...wallet.skin];
    if (!load && !earn) skin[type] = choice;
    preview(...skin, load ? choice : wallet.kit[0]);
    $("displayName").textContent = load
      ? weapons[choice].name
      : earn
        ? "Suwaiq BR"
        : item[0].toUpperCase();
    if (earn) return;
    function card(index, label, caption, art) {
      const b = document.createElement("button");
      b.innerHTML =
        art + "<div>" + label + "<small>" + caption + "</small></div>";
      b.classList.toggle("chosen", index === choice);
      b.onclick = () => {
        choice = index;
        render();
      };
      stock.append(b);
    }
    if (load) {
      weapons.forEach((w, i) => {
        if (i % 2 !== type) return;
        card(
          i,
          w.name + " / " + w.icon.toUpperCase(),
          wallet.kit[type] === i
            ? t("EQUIPPED")
            : w.size + (ar ? " طلقة" : " rounds"),
          icon(i),
        );
      });
      const w = weapons[choice];
      note.textContent = ar
        ? w.power +
          " ضرر · " +
          w.speed +
          " م/ث · " +
          w.size +
          " طلقة · " +
          w.reload +
          " ث للتلقيم"
        : w.power +
          " damage  ·  " +
          w.speed +
          " m/s  ·  " +
          w.size +
          " rounds  ·  " +
          w.reload +
          "s reload";
      buy.textContent =
        wallet.kit[type] === choice ? t("EQUIPPED") : t("EQUIP") + " " + w.name;
      buy.disabled = wallet.kit[type] === choice;
      return;
    }
    colors[type].forEach(([name, price, base, accent], i) => {
      const owned = wallet.owned[type].includes(i);
      if (view === "inventory" && !owned) return;
      const art = type
        ? '<div class="weaponArt" style="color:' +
          base +
          '">' +
          icon(wallet.kit[0]) +
          "</div>"
        : '<div class="swatch" style="--base:' +
          base +
          ";--accent:" +
          accent +
          '"></div>';
      card(
        i,
        name.toUpperCase(),
        wallet.skin[type] === i
          ? t("EQUIPPED")
          : owned
            ? t("OWNED")
            : price + (ar ? " عملة" : " COINS"),
        art,
      );
    });
    const owned = wallet.owned[type].includes(choice);
    const selected = wallet.skin[type] === choice;
    buy.disabled = selected || (!owned && item[1] > wallet.coins);
    buy.textContent = selected
      ? t("EQUIPPED")
      : owned
        ? t("EQUIP")
        : ar
          ? "شراء وتجهيز · " + item[1] + " عملة"
          : "BUY & EQUIP  ·  " + item[1] + " COINS";
    note.textContent =
      buy.disabled && !selected
        ? ar
          ? "تحتاج إلى " + (item[1] - wallet.coins) + " عملة إضافية."
          : "Earn " + (item[1] - wallet.coins) + " more coins to unlock."
        : type
          ? t("One finish applies to all four guns.")
          : t("Cosmetic only. Match stats stay the same.");
  }
  function select(next, category = 0) {
    view = next;
    type = category;
    choice = view === "loadout" ? wallet.kit[type] : wallet.skin[type];
    if (view === "earn") challenge();
    render();
  }
  function open(next, category) {
    Object.assign(wallet, read());
    $("showroom").prepend(canvas);
    market.showModal();
    select(next, category);
  }
  market.onclose = () => {
    home.prepend(canvas);
    preview(...wallet.skin, wallet.kit[0]);
  };
  $("marketClose").onclick = () => market.close();
  $("changeKit").onclick = () => open("loadout");
  $("inventoryOpen").onclick = () => open("inventory");
  $("shopOpen").onclick = () => open("shop");
  $("coinOpen").onclick = () => open("earn");
  for (const btn of market.querySelectorAll("[data-view]"))
    btn.onclick = () => select(btn.dataset.view);
  categories.forEach((b, i) => (b.onclick = () => select(view, i)));
  buy.onclick = () => {
    Object.assign(wallet, read());
    if (view === "loadout") wallet.kit[type] = choice;
    else {
      const price = colors[type][choice][1];
      if (!wallet.owned[type].includes(choice)) {
        if (wallet.coins < price) return render();
        wallet.coins -= price;
        wallet.owned[type].push(choice);
      }
      wallet.skin[type] = choice;
    }
    save();
    render();
    note.textContent = t("Equipped. Saved on this device.");
  };
  function challenge(msg = "") {
    const day = new Date().toISOString().slice(0, 10);
    if (wallet.day !== day) {
      wallet.day = day;
      wallet.correct = 0;
      save();
    }
    const n = wallet.correct;
    $("puzzle").hidden = n >= 3;
    $("dailyNote").textContent =
      msg +
      (n >= 3
        ? t("Daily rewards complete.")
        : ar
          ? "مكافآت اليوم " + n + " من 3"
          : n + " / 3 rewards earned");
    const a = 2 + Math.floor(Math.random() * 10),
      b = 2 + Math.floor(Math.random() * 8),
      c = 1 + Math.floor(Math.random() * 12);
    solution = a * b + c;
    $("question").textContent = a + " × " + b + " + " + c + " =";
    $("answer").value = "";
  }
  $("puzzle").onsubmit = (e) => {
    e.preventDefault();
    Object.assign(wallet, read());
    if (
      wallet.correct >= 3 ||
      wallet.day !== new Date().toISOString().slice(0, 10)
    )
      return challenge();
    if ($("answer").valueAsNumber !== solution) {
      $("dailyNote").textContent = t("Try again. Multiply first.");
      return;
    }
    wallet.correct++;
    wallet.coins += 10;
    save();
    challenge(ar ? "ربحت 10 عملات!  " : "+10 coins!   ");
  };
  window.addEventListener("storage", (e) => {
    if (e.key !== "dustShop") return;
    Object.assign(wallet, read());
    counters();
    pickKit();
    if (market.open) render();
  });
  counters();
  pickKit();
}
