const $ = (id) => document.getElementById(id);
export const options = {
  sensitivity: 100,
  volume: 85,
  size: 100,
  opacity: 90,
  autoReload: true,
  autoSprint: true,
  frameCap: "60",
  quality: "normal",
  ...JSON.parse(localStorage.dustSettings || "{}"),
};
export function preferences(onChange) {
  const hud = $("hud"),
    prefs = $("preferences");
  const pads = [
    "stick",
    "nova",
    "smoke",
    "fire",
    "leftFire",
    "aim",
    "sprint",
    "reload",
    "prone",
    "crouch",
    "jump",
  ];
  let layout = JSON.parse(localStorage.dustLayout || "{}");
  const key = () => (innerWidth > innerHeight ? "wide" : "tall");
  function apply() {
    hud.style.setProperty("--padOpacity", options.opacity / 100);
    hud.style.setProperty("--padSize", options.size / 100);
    for (const id of pads) {
      const el = $(id),
        pos = layout[key()]?.[id];
      if (!pos) {
        el.style.left = el.style.top = el.style.right = el.style.bottom = "";
        continue;
      }
      const x = el.offsetWidth / 2,
        y = el.offsetHeight / 2;
      el.style.left =
        Math.max(0, Math.min(innerWidth - 2 * x, pos[0] * innerWidth - x)) +
        "px";
      el.style.top =
        Math.max(0, Math.min(innerHeight - 2 * y, pos[1] * innerHeight - y)) +
        "px";
      el.style.right = el.style.bottom = "auto";
    }
    onChange();
  }
  for (const [id, value] of Object.entries(options)) {
    const el = $(id);
    if (!el) continue;
    el.type === "checkbox" ? (el.checked = value) : (el.value = value);
    function label() {
      if (el.type === "range")
        el.previousElementSibling.textContent = el.value + "%";
    }
    label();
    el.oninput = () => {
      options[id] =
        el.type === "checkbox"
          ? el.checked
          : el.type === "range"
            ? +el.value
            : el.value;
      localStorage.dustSettings = JSON.stringify(options);
      label();
      apply();
    };
  }
  document
    .querySelectorAll(".close")
    .forEach((b) => (b.onclick = () => b.closest("dialog").close()));
  $("settings").onclick = () => prefs.showModal();
  $("apply").onclick = () => prefs.close();
  $("customize").onclick = () => {
    prefs.close();
    hud.hidden = false;
    hud.classList.add("editing");
    $("layoutEditor").hidden = false;
    apply();
  };
  $("resetLayout").onclick = () => {
    layout[key()] = {};
    apply();
  };
  $("saveLayout").onclick = () => {
    localStorage.dustLayout = JSON.stringify(layout);
    hud.hidden = true;
    hud.classList.remove("editing");
    $("layoutEditor").hidden = true;
    prefs.showModal();
  };
  for (const id of pads) {
    const el = $(id);
    el.classList.add("adjustable");
    el.addEventListener(
      "pointerdown",
      (e) => {
        if (!hud.classList.contains("editing")) return;
        e.stopImmediatePropagation();
        el.setPointerCapture(e.pointerId);
        el.onpointermove = (ev) => {
          const positions = (layout[key()] ??= {});
          positions[id] = [ev.clientX / innerWidth, ev.clientY / innerHeight];
          apply();
        };
        el.onpointerup = el.onpointercancel = () => (el.onpointermove = null);
      },
      true,
    );
  }
  window.addEventListener("resize", apply);
  apply();
  return apply;
}
