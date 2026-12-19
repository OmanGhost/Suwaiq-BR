import { initCareer, tracker, missionNotice } from "./career.js";
import { buildErangle } from "./erangle.js";
import { villages, floorHeight, waves } from "./erangle-layout.js";
import { modeLabel, selectedMode, selectedMap, mapName } from "./maps.js";
import { ar, t } from "./i18n.js";
import {
  wallet,
  initStore,
  colors as palettes,
  weapons,
  payout,
  icon,
} from "./store.js";
import { api, initHub, voice, voiceAdvice, voiceButtons } from "./hub.js";
import { openCard, updateCard, closeCard, cardOpen } from "./card.js";
import { createMotion } from "./motion.js";
import { options, preferences } from "./options.js";
import { createSoundBank } from "./audio.js";
import * as T from "./three.js";
import { createRecoil, createImpacts } from "./feedback.js";
import { mergeGeometries } from "./merge.js";
import {
  grade,
  captureSky,
  bulletRise,
  weaponFinish,
  reflect,
  maxHealth,
  shotZone,
  shotDamage,
  spread,
  climb,
  desert,
  pebbles,
} from "./realism.js";
const recoil = createRecoil();
let impacts;
const $ = (id) => document.getElementById(id),
  hud = $("hud"),
  lobby = $("lobby"),
  panel = $("panel"),
  map = $("mini").getContext("2d");
const touch = matchMedia("(pointer:coarse)").matches;
const pi = Math.PI,
  rand = Math.random,
  dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  clamp = (x, l, h) => Math.min(h, Math.max(l, x));
let net = null,
  stance = "stand",
  altitude = 0,
  vertical = 0,
  sprint = false;
// Momentum, smoothed eye level and weapon heat give movement and fire weight.
let velX = 0,
  velZ = 0,
  eyeLevel = 1.55,
  heat = 0,
  lowered = 0,
  dealt = 0;
const eyeLevels = { stand: 1.55, crouch: 1.06, prone: 0.59 };
initCareer(wallet);
let shownKills = 0;
let roundKey,
  kit = [0, 1],
  outfit = [0, 0];
let playSound, reserve, armor, pickupText, pickupUntil;
let supplies = [],
  houses = [];
function spatialSound(kind, b, range, volume) {
  if (muted) return;
  const distance = dist(player, b);
  if (distance >= range) return;
  const dx = b.x - player.x,
    dz = b.z - player.z;
  const pan = clamp(
    (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(0.01, distance),
    -1,
    1,
  );
  playSound(kind, volume * (1 - distance / range) ** 1.45, pan);
}
let scene,
  cam,
  renderer,
  world,
  ring,
  gun,
  flash,
  sky,
  player,
  bots,
  actors,
  boxes = [],
  mode = "lobby",
  time,
  radius,
  kills,
  slot,
  ammo,
  cool,
  reload,
  zoom,
  fire,
  warning,
  hit,
  damage,
  walk,
  muted = false,
  audio;
let tap = false,
  keys = {},
  stick = [0, 0],
  yaw = 0,
  pitch = 0,
  lookID,
  drag,
  anchor;
const center = { x: 0, z: 0 },
  slots = [...document.querySelectorAll("[data-slot]")];
let xp = Number(localStorage.dustXp) || 0;
function level() {
  $("level").textContent =
    (ar ? "المستوى " : "LV. ") +
    String(1 + Math.floor(xp / 5)).padStart(2, "0");
}
level();
function beep(freq, length = 0.1, vol = 0.06) {
  if (!audio || muted) return;
  const oscillator = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime;
  oscillator.type = "triangle";
  oscillator.frequency.value = freq;
  oscillator.frequency.exponentialRampToValueAtTime(freq * 0.24, t + length);
  gain.gain.value = (vol * options.volume) / 100;
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start();
  oscillator.stop(t + length);
}
function dialog(title, body, action, callback, back = true) {
  $("saveExit").hidden = true;
  $("back").textContent = t("RETURN TO LOBBY");
  panel.querySelector("h2").textContent = title;
  $("description").innerHTML = body;
  $("confirm").textContent = action;
  $("confirm").onclick = () => {
    panel.close();
    callback();
  };
  $("back").hidden = !back;
  $("back").style.display = back ? "flex" : "none";
  panel.showModal();
}
const guide = ar
  ? "ابقَ داخل الدائرة البيضاء على الخريطة وكن آخر الناجين. اجمع الذخيرة والدروع والإسعافات بالمرور فوق الصناديق المضيئة. افتح الحقيبة للعلاج أو تغيير المنظار. اضغط مطولًا على G أو زر نوفا لمعاينة المسار، واسحب لتعديله ثم أفلت للرمي. يبدأ العد التنازلي من 8 ثوانٍ. استخدم H أو زر السحابة للدخان. تبدأ استعادة الصحة بعد 6 ثوانٍ.<br><br>" +
    (touch
      ? "تحرك بالعصا اليسرى واسحب يمين الشاشة للنظر. اضغط على أحد زري الإطلاق لإطلاق النار، والهدف للتقريب، والسهم الدائري للتلقيم. المس السلاح لتبديله واسم المنظار لتغييره. السهم المزدوج للركض والأزرار السفلية لتغيير الوضعية."
      : "الحركة WASD • الركض Shift<br>النظر بالفأرة • إطلاق بالزر الأيسر • تقريب بالأيمن<br>التلقيم R • تبديل السلاح 1 أو 2 • القائمة Esc<br>الحقيبة B أو Tab • تغيير المنظار Q<br>الميكروفون T • مكبر الصوت Y<br>القفز Space • الانحناء C • الانبطاح Z")
  : "Be the last survivor. Stay inside the white circle on the map. Walk over glowing cases to collect ammo, armor or medkits. Open the backpack to use medkits or change sights. Hold G or the orbit button to preview Nova. Drag to adjust and release to throw. Nova counts down for eight seconds. H or the cloud button uses smoke. Health regenerates after 6 seconds.<br><br>" +
    (touch
      ? "Move with the left stick. Drag on the right to look. Hold the large crosshair to fire. Use either fire button. Tap the target to zoom, circular arrow to reload, or a weapon to switch. Tap the sight name to cycle sights. Double arrows toggle sprint. The lower buttons change stance."
      : "WASD &nbsp; Move &nbsp; • &nbsp; Shift &nbsp; Sprint<br>Mouse &nbsp; Look &nbsp; • &nbsp; Left click &nbsp; Fire<br>Right click &nbsp; Zoom &nbsp; • &nbsp; R &nbsp; Reload<br>1 / 2 &nbsp; Switch weapons &nbsp; • &nbsp; Esc &nbsp; Menu<br>B / Tab &nbsp; Backpack &nbsp; • &nbsp; Q &nbsp; Cycle sights<br>T &nbsp; Microphone &nbsp; • &nbsp; Y &nbsp; Speaker<br>Space &nbsp; Jump &nbsp; • &nbsp; C &nbsp; Crouch &nbsp; • &nbsp; Z &nbsp; Prone");
$("help").onclick = () =>
  dialog(t("CONTROLS"), guide, t("GOT IT"), () => {}, false);
$("full").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    dialog(
      t("FULLSCREEN"),
      t("Fullscreen is unavailable in this browser."),
      t("OK"),
      () => {},
      false,
    );
  }
};
$("sound").onclick = () => {
  muted = !muted;
  $("sound").firstChild.src = muted ? "volume-x.svg" : "volume-2.svg";
};
$("back").onclick = () => {
  clearSave(!!net);
  panel.close();
  bag.close();
  if (net) {
    net = null;
    onlineHub.exit();
  }
  $("netStatus").textContent = "";
  mode = "lobby";
  hud.hidden = true;
  lobby.hidden = false;
};
panel.oncancel = (e) => {
  e.preventDefault();
  if (mode === "over") $("back").click();
  else $("confirm").click();
};
function resetInput() {
  cancelNova();
  keys = {};
  tap = fire = zoom = false;
  stick = [0, 0];
  lookID = anchor = drag = null;
  $("stick").firstChild.style.transform = "";
  sprint = false;
}
// Phones play in full screen. Browsers only allow this right after a tap.
function fillScreen() {
  if (!touch || document.fullscreenElement) return;
  document.documentElement
    .requestFullscreen?.({ navigationUI: "hide" })
    ?.catch(() => {});
}
function resume() {
  fillScreen();
  mode = "play";
  frameCount = 0;
  measuredAt = last = performance.now();
  nextFrame = 0;
  resetInput();
  audio?.resume();
  if (!touch && !net)
    renderer.domElement.requestPointerLock?.()?.catch(() => {});
}
function pause() {
  if (mode !== "play") return;
  mode = "paused";
  resetInput();
  document.exitPointerLock?.();
  dialog(
    net ? t("MATCH CONTINUES") : t("PAUSED"),
    tracker(kills, matchTotal) + guide,
    t("RESUME"),
    resume,
  );
  $("saveExit").hidden = false;
  $("saveExit").textContent = net
    ? t("REJOIN LATER · 2 MIN")
    : t("SAVE & EXIT");
  $("back").textContent = t("LEAVE MATCH");
  if (net) {
    const names = document.createElement("div");
    names.id = "pausePlayers";
    for (const [id, p] of humans(net.room)) {
      const name = document.createElement("button");
      name.textContent = p.name;
      name.onclick = () => openCard(+id, net?.room, net?.rtt);
      names.append(name);
    }
    $("description").prepend(names);
  }
}
$("pauseBtn").onclick = pause;
// Solo is saved and can be resumed. Online keeps running, so offer the choices.
$("homeBtn").onclick = () => {
  if (mode !== "play") return;
  if (net || !saveMatch()) pause();
  else suspendMatch();
};
document.onpointerlockchange = () => {
  if (!document.pointerLockElement && !drag) pause();
};
window.onblur = pause;
document.onvisibilitychange = () => {
  if (document.hidden) pause();
};
function finish(rank) {
  closeCard();
  clearSave(!!net);
  cancelNova();
  bag.close();
  if (panel.open) panel.close();
  mode = "over";
  document.exitPointerLock?.();
  const places = Math.ceil(matchTotal / size);
  const paid = payout(roundKey, {
    kills,
    rank,
    total: places,
    format,
    seconds: time,
    map: large ? "erangle" : "canyon",
    online: !!net,
  });
  let reward = t("Match reward already collected");
  if (paid) {
    xp += kills + (rank === 1 ? 5 : 0);
    localStorage.dustXp = xp;
    level();
    reward = "+" + paid.earned + (ar ? " عملة" : " COINS");
    if (paid.points)
      reward +=
        "<br>" +
        (ar ? "المهام · +" : "MISSIONS · +") +
        paid.points +
        (ar ? " نقطة · تشمل المكافأة " : " PTS · INCLUDES ") +
        paid.bonus +
        (ar ? " عملة" : " BONUS COINS");
  }
  dialog(
    rank === 1 ? t("VICTORY") : t("ELIMINATED"),
    ar
      ? `الترتيب <bdi dir="ltr">#${rank} / ${places}</bdi><br>الإقصاءات ${kills}<br>الضرر ${Math.round(dealt)}<br>مدة البقاء ${Math.floor(time / 60)} د ${Math.floor(time % 60)} ث<small>${reward}</small>`
      : `PLACEMENT &nbsp; #${rank} / ${places}<br>KILLS &nbsp; ${kills}<br>DAMAGE &nbsp; ${Math.round(dealt)}<br>SURVIVED &nbsp; ${Math.floor(time / 60)}m ${Math.floor(time % 60)}s<small>${reward}</small>`,
    net ? t("LOBBY") : t("PLAY AGAIN"),
    net ? () => $("back").click() : start,
    !net,
  );
  if (lastEvent) {
    const line = document.createElement("small");
    line.textContent = lastEvent;
    $("description").append(line);
  }
}
function switchTo(i) {
  if (i === slot) return;
  slot = i;
  applySight();
  reload = 0;
  zoom = false;
  gun.children.forEach((c, k) => (c.visible = k === kit[i]));
  cool = Math.max(cool, 0.23);
}
function refill() {
  if (player?.down) return;
  if (reload > 0) return;
  if (reserve[slot] && ammo[slot] < capacity[slot]) {
    zoom = false;
    reload = reloadTime[slot];
    beep(710);
  } else {
    pickupText =
      ammo[slot] === capacity[slot] ? t("ALREADY FULL") : t("NO RESERVE AMMO");
    pickupUntil = time + 1;
  }
}
slots.forEach((btn, i) => (btn.onpointerdown = () => switchTo(i)));
$("reload").onpointerdown = refill;
$("aim").onpointerdown = () => (zoom = !zoom);
$("fire").onpointerdown = (e) => {
  tap = fire = true;
  e.target.setPointerCapture(e.pointerId);
};
$("fire").onlostpointercapture = () => (fire = false);
$("stick").onpointerdown = (e) => {
  anchor = e.pointerId;
  $("stick").setPointerCapture(anchor);
  moveStick(e);
};
function moveStick(e) {
  const r = $("stick").getBoundingClientRect(),
    x = ((e.clientX - r.left) / r.width) * 108 - 54,
    y = ((e.clientY - r.top) / r.height) * 108 - 54,
    s = Math.max(36, Math.hypot(x, y));
  stick = [x / s, y / s];
  $("stick").firstChild.style.transform =
    `translate(${(36 * x) / s}px,${(36 * y) / s}px)`;
}
$("stick").onlostpointercapture = () => {
  anchor = null;
  stick = [0, 0];
  $("stick").firstChild.style.transform = "";
};
window.onkeydown = (e) => {
  if (
    (e.code === "KeyB" || e.code === "Tab") &&
    (mode === "play" || bag.open)
  ) {
    e.preventDefault();
    if (!e.repeat) bag.open ? closeBag() : openBag();
    return;
  }
  if (mode === "play" && e.code === "KeyQ" && !e.repeat)
    $("opticButton").click();
  if (mode !== "play" || cardOpen()) return;
  if (net && !e.repeat) {
    if (e.code === "KeyT") $("hudMic").click();
    if (e.code === "KeyY") $("hudSpeaker").click();
  }
  if (e.code === "KeyF" && !e.repeat) toggleHelp();
  keys[e.code] = true;
  if (!e.repeat) {
    if (e.code === "KeyG") beginNova("keyboard");
    if (e.code === "KeyH") toss(1);
    if (e.code === "Space") jump();
    if (e.code === "KeyC") posture("crouch");
    if (e.code === "KeyZ") posture("prone");
  }
  if (!e.repeat && e.code === "KeyM") toggleChart();
  if (!e.repeat && e.code === "KeyL") togglePlayers();
  if (!e.repeat && e.code === "KeyR") refill();
  if (e.code === "Digit1" || e.code === "Digit2") switchTo(+e.key - 1);
  if (e.code === "Escape" || e.code === "KeyP") {
    e.preventDefault();
    pause();
  }
};
window.onkeyup = (e) => {
  keys[e.code] = false;
  if (e.code === "KeyG") releaseNova("keyboard");
};
window.oncontextmenu = (e) => e.preventDefault();
function look(dx, dy) {
  const s =
    (touch ? 0.005 : 0.0023) * (zoom ? 0.86 / power[equipped[kit[slot]]] : 1);
  yaw -= (dx * s * options.sensitivity) / 100;
  pitch = clamp(pitch - (dy * s * options.sensitivity) / 100, -1.24, 1.24);
}
window.onpointermove = (e) => {
  if (mode !== "play") return;
  if (e.pointerId === anchor) moveStick(e);
  else if (document.pointerLockElement) look(e.movementX, e.movementY);
  else if (lookID === e.pointerId) {
    look(e.clientX - drag.x, e.clientY - drag.y);
    drag = { x: e.clientX, y: e.clientY };
  }
};
window.onmouseup = (e) => {
  if (!touch) {
    fire = !!(e.buttons & 1);
    zoom = !!(e.buttons & 2);
  }
};
window.onmousedown = (e) => {
  if (document.pointerLockElement) {
    fire = !!(e.buttons & 1);
    zoom = !!(e.buttons & 2);
  }
};
window.onpointerup = window.onpointercancel = (e) => {
  if (e.pointerId === lookID) lookID = drag = null;
  if (e.pointerType === "mouse") {
    fire = !!(e.buttons & 1);
    zoom = !!(e.buttons & 2);
  }
};
const materials = new Map(),
  cube = new T.BoxGeometry(),
  cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 10);
function shape(parent, color, x, y, z, w, h, d, geo = cube) {
  if (!materials.has(color))
    materials.set(
      color,
      new T.MeshLambertMaterial({ color, flatShading: true }),
    );
  const mesh = new T.Mesh(geo, materials.get(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  parent.add(mesh);
  return mesh;
}
function group(parent) {
  const g = new T.Group();
  parent.add(g);
  return g;
}
function batch(g) {
  const sets = new Map();
  for (const m of g.children) {
    m.updateMatrix();
    if (!sets.has(m.material)) sets.set(m.material, []);
    sets.get(m.material).push(m.geometry.clone().applyMatrix4(m.matrix));
  }
  g.clear();
  for (const [mat, list] of sets) g.add(new T.Mesh(mergeGeometries(list), mat));
}
function resize() {
  if (!cam) return;
  renderer.setSize(innerWidth, innerHeight);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
}
window.onresize = resize;
let root,
  sun,
  ambient,
  large = false,
  extent = 100,
  zoneStart = 15,
  scenery,
  grid;
const environments = new Map();
function build() {
  renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  grade(renderer);
  document.body.append(renderer.domElement);
  renderer.domElement.onpointerdown = (e) => {
    if (mode !== "play") return;
    if (e.pointerType === "mouse") {
      if (!document.pointerLockElement)
        renderer.domElement.requestPointerLock?.()?.catch(() => {});
      if (e.button === 0 && (!net || document.pointerLockElement))
        tap = fire = true;
      if (e.button === 2) zoom = true;
    }
    lookID = e.pointerId;
    drag = { x: e.clientX, y: e.clientY };
  };
  scene = new T.Scene();
  scene.fog = new T.FogExp2(0xffd299, 0.0058);
  cam = new T.PerspectiveCamera(70, 1, 0.035, 600);
  scene.add(cam);
  resize();
  ambient = new T.HemisphereLight(0xfff4df, 0xac8677, 1.55);
  scene.add(ambient);
  sun = new T.DirectionalLight(0xffe4b4, 2.65);
  sun.position.set(60, 80, -40);

  scene.add(sun, sun.target);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  sun.castShadow = true;
  sun.shadow.mapSize.set(touch ? 2048 : 4096, touch ? 2048 : 4096);
  sun.position.set(120, 160, -80);
  Object.assign(sun.shadow.camera, {
    left: -111,
    right: 111,
    top: 111,
    bottom: -111,
    near: 10,
    far: 365,
  });
  sun.shadow.normalBias = 0.045;
  sun.shadow.bias = -0.00012;
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  sky = new T.Mesh(
    new T.SphereGeometry(450, 40, 20),
    new T.ShaderMaterial({
      uniforms: { green: { value: 0 }, skyTime: { value: 0 } },
      side: T.BackSide,
      vertexShader:
        "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `
 uniform float green,skyTime; varying vec3 v;
 float hash(vec2 p){return fract(sin(dot(p,vec2(15.2,73.3)))*42731.72);}
 float noise(vec2 p){
 vec2 a=floor(p),t=fract(p);t=t*t*(3.-2.*t);
 return mix(mix(hash(a),hash(a+vec2(1,0)),t.x),mix(hash(a+vec2(0,1)),hash(a+1.),t.x),t.y);
 }
 void main(){
 vec3 n=normalize(v);
 float s=distance(n,normalize(vec3(.65,.38,-1.)));
 vec3 sky=mix(mix(vec3(1.,.79,.56),vec3(.78,.89,.94),green),mix(vec3(.14,.43,.65),vec3(.17,.46,.75),green),smoothstep(0.,.73,n.y));
 vec2 p=n.xz/max(.05,n.y)*vec2(1.5,3.);
 p+=vec2(.005,.0015)*skyTime; float f=noise(p)*.53+noise(2.1*p)*.27+noise(4.3*p)*.13+noise(9.*p)*.07;
 sky=mix(sky,mix(vec3(1.,.91,.81),vec3(1.),green),smoothstep(.49,.81,f)*smoothstep(.04,.3,n.y)*.74);
 gl_FragColor=vec4(sky+vec3(1.,.73,.34)*(.065/(s+.02)+1.-smoothstep(.065,.07,s)),1.);
 }`,
    }),
  );
  scene.add(sky);
  ring = new T.Mesh(
    new T.CylinderGeometry(1, 1, 60, 100, 1, true),
    new T.MeshBasicMaterial({
      color: 0x219fff,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    }),
  );
  scene.add(ring);
  gun = group(cam);
  for (let i = 0; i < weapons.length; i++) buildViewWeapon(group(gun), i);
  flash = new T.Mesh(
    new T.OctahedronGeometry(0.095),
    new T.MeshBasicMaterial({ color: 0xffdf65 }),
  );
  cam.add(flash);
}
function canyon() {
  let seed = 183;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const sand = document.createElement("canvas");
  sand.width = sand.height = 512;
  const ctx = sand.getContext("2d");
  ctx.fillStyle = "#d59d68";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 18000; i++) {
    ctx.fillStyle = i % 2 ? "#85461d30" : "#ffe3ad42";
    ctx.fillRect(random() * 512, random() * 512, random() * 6, random() * 3);
  }
  const tex = new T.CanvasTexture(sand);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(37, 37);
  tex.anisotropy = 8;
  const ground = new T.Mesh(
    new T.PlaneGeometry(500, 500),
    new T.MeshLambertMaterial({ map: tex }),
  );
  desert(ground.material);
  ground.rotation.x = -pi / 2;

  function block(x, z, w, h, d, color) {
    boxes.push(
      new T.Box3(
        new T.Vector3(x - w / 2, 0, z - d / 2),
        new T.Vector3(x + w / 2, h, z + d / 2),
      ),
    );
    shape(world, color, x, h / 2, z, w, h, d);
  }
  for (let i = 0; i < 65; i++) {
    const a = i * 2.4,
      r = 133 + random() * 72,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      h = 12 + random() * 45;
    for (let j = 0; j < 3; j++)
      shape(
        world,
        [0xa35638, 0xbe6943, 0x98472d][j],
        x,
        h * (0.2 + j * 0.32),
        z,
        58 - j * 11,
        h * 0.4,
        56 - j * 12,
        cylinder,
      );
  }
  for (let x = -80; x <= 80; x += 20)
    for (let z = -80; z <= 80; z += 20) {
      const a = x + random() * 9 - 4,
        b = z + random() * 9 - 4 - (x === 0 && z === 0 ? 7 : 0);
      if (Math.hypot(a, b) > 94 || (Math.abs(a) < 7 && b > 40)) continue;
      const type = random();
      if (type < 0.29) {
        house(a, b, random() < 0.52);
      } else if (type < 0.66) {
        const col = random() < 0.5 ? 0x396371 : 0xa44225;
        block(a, b, 7, 3, 3, col);
        for (let k = -3.3; k < 3.5; k += 0.55)
          shape(world, col, a + k, 1.5, b, 0.15, 2.96, 3.14);
        for (const y of [0.12, 2.88])
          shape(world, 0x383634, a, y, b, 7.1, 0.2, 3.18);
      } else {
        block(a, b, 3, 2.4, 3, 0x975226);
        for (const y of [0.2, 2.2])
          shape(world, 0x473933, a, y, b, 3.1, 0.22, 3.1);
      }
    }
  for (let i = 0; i < 600; i++) {
    const x = random() * 200 - 100,
      z = random() * 200 - 100;
    if (houses.some((h) => Math.abs(h.x - x) < 5.4 && Math.abs(h.z - z) < 4.4))
      continue;
    for (let k = -1; k <= 1; k++)
      shape(
        world,
        0x926731,
        x + k * 0.17,
        0.2,
        z,
        0.08,
        0.35 + random() * 0.48,
        0.1,
      ).rotation.z = -k * 0.52;
  }

  house(-8, 58, true);
  house(8, 61, false);
  addLoot(0, 67, 0);
  addLoot(2, 64, 1);

  for (const h of houses) {
    for (const k of [-1, 1]) {
      const x = h.x + k * 6.22,
        z = h.z + k * 2;
      if (!blocked(x, z) && Math.hypot(x, z) > 6) palm(x, z, 5 + rand() * 3);
    }
  }

  pebbles(root, 100, (x, z) =>
    houses.some((h) => Math.abs(h.x - x) < 5.2 && Math.abs(h.z - z) < 4.2),
  );
  return { ground };
}
// Relief and reflections are the costly part of the look. Phones only get them
// on High, and soldiers only reflect the sky on High.
function surfaceDetail() {
  if (!world) return;
  const relief =
    options.quality === "high" || (options.quality === "normal" && !touch);
  for (const { material } of world.children) {
    if (!!material.bumpMap === relief) continue;
    material.bumpMap = relief ? material.map : null;
    material.bumpScale = 1.6;
    material.needsUpdate = true;
  }
  const place = environments.get(large ? "erangle" : "canyon");
  const light = relief ? (place.light ??= captureSky(renderer, sky)) : null;
  scene.environment = options.quality === "high" ? light : null;
  gun.traverse((m) => {
    if (m.material?.isMeshStandardMaterial) reflect(m.material, light);
  });
}
function cell(x, z) {
  return Math.floor(x / 20) * 1000 + Math.floor(z / 20);
}
function indexWalls() {
  const index = new Map();
  for (const b of boxes) {
    for (
      let x = Math.floor((b.min.x - 1) / 20);
      x <= Math.floor((b.max.x + 1) / 20);
      x++
    )
      for (
        let z = Math.floor((b.min.z - 1) / 20);
        z <= Math.floor((b.max.z + 1) / 20);
        z++
      ) {
        const k = x * 1000 + z;
        if (!index.has(k)) index.set(k, []);
        index.get(k).push(b);
      }
  }
  return index;
}
function loadEnvironment(key) {
  large = key === "erangle";
  extent = large ? 500 : 100;
  zoneStart = large ? 45 : 15;
  if (root) root.visible = false;
  if (!environments.has(key)) {
    root = group(scene);
    world = group(root);
    supplies = [];
    houses = [];
    boxes = [];
    grid = null;
    scenery = large
      ? buildErangle(root, world, shape, addLoot, boxes, houses)
      : canyon();
    root.add(scenery.ground);
    batch(world);
    weather(world.children);
    for (const mesh of world.children)
      mesh.castShadow = mesh.receiveShadow = true;
    scenery.ground.receiveShadow = true;
    impacts = createImpacts(
      root,
      world,
      scenery.ground,
      supplies,
      cam,
      cloudTexture(),
    );
    grid = indexWalls();
    environments.set(key, {
      root,
      world,
      scenery,
      boxes,
      houses,
      supplies,
      impacts,
      grid,
    });
  }
  ({ root, world, scenery, boxes, houses, supplies, impacts, grid } =
    environments.get(key));
  root.visible = true;
  $("radar").classList.toggle("countryside", large);
  scene.fog = new T.FogExp2(
    large ? 0xc5dce7 : 0xffd299,
    large ? 0.00365 : 0.0058,
  );
  ambient.color.setHex(large ? 0xf0f7ff : 0xfff4df);
  ambient.groundColor.setHex(large ? 0x909674 : 0xac8677);
  sun.color.setHex(large ? 0xffe6be : 0xffe4b4);
  ambient.intensity = large ? 1.75 : 2;
  sun.intensity = large ? 3.05 : 2.65;
  sky.material.uniforms.green.value = large ? 1 : 0;
  sky.scale.setScalar(large ? 3.6 : 1);
  surfaceDetail();
  cam.far = large ? 1800 : 600;
  sun.target.position.set(0, 0, 0);
  sun.position.set(120, 160, -80);
  sun.shadow.needsUpdate = true;
  $("mini").classList.remove("expanded");
}
const probe = new T.Vector3(),
  ray = new T.Ray(),
  impact = new T.Vector3();
function blocked(x, z, base = 0) {
  probe.set(x, base + 1, z);
  return (
    Math.hypot(x, z) > extent - 1 ||
    (grid ? grid.get(cell(x, z)) || [] : boxes).some(
      (b) => b.distanceToPoint(probe) < 0.48,
    )
  );
}
function move(a, x, z) {
  function step(nx, nz) {
    const next = large ? floorHeight(houses, nx, nz, a.base) : 0;
    if (Math.abs(next - a.base) > 0.46 || blocked(nx, nz, next)) return;
    a.x = nx;
    a.z = nz;
    a.base = next;
  }
  if (x) step(a.x + x, a.z);
  if (z) step(a.x, a.z + z);
}
function wall(origin, dir, max) {
  ray.set(origin, dir);
  // Short local checks only need cells intersecting the segment bounds.
  function test(list) {
    if (!list) return;
    for (const box of list)
      if (ray.intersectBox(box, impact))
        max = Math.min(max, origin.distanceTo(impact));
  }
  if (large && grid && max <= 120) {
    const x = origin.x + dir.x * max,
      z = origin.z + dir.z * max;
    const endX = Math.floor(Math.max(x, origin.x) / 20),
      endZ = Math.floor(Math.max(z, origin.z) / 20);
    for (let i = Math.floor(Math.min(x, origin.x) / 20); i <= endX; i++)
      for (let j = Math.floor(Math.min(z, origin.z) / 20); j <= endZ; j++)
        test(grid.get(i * 1000 + j));
  } else test(boxes);
  return max;
}
let matchTotal = 16,
  waveIndex = 0,
  footDistance = 0,
  footSide = 1;
const actorPool = [];
// At small screen sizes use one instanced silhouette per distant participant.
let distantActors;
function updateActorDetail() {
  if (!large) {
    if (distantActors) distantActors.count = 0;
    return;
  }
  if (!distantActors) {
    const pieces = [
      [0, 1.75, 0, 0.34, 0.38, 0.33],
      [0, 1.22, 0, 0.51, 0.76, 0.37],
      [0, 1.36, 0.24, 0.65, 0.19, 0.2],
      [-0.135, 0.44, 0, 0.2, 0.9, 0.23],
      [0.135, 0.44, 0, 0.2, 0.9, 0.23],
    ].map(([x, y, z, w, h, d]) =>
      new T.BoxGeometry(w, h, d).translate(x, y, z),
    );
    distantActors = new T.InstancedMesh(
      mergeGeometries(pieces),
      new T.MeshLambertMaterial({ color: 0x37342d }),
      99,
    );
    distantActors.frustumCulled = false;
    scene.add(distantActors);
  }
  distantActors.count = 0;
  const detailRange = 65 * (zoom ? power[equipped[kit[slot]]] : 1);
  for (const b of bots) {
    b.model.visible = !!b.hp && dist(player, b) <= detailRange;
    if (b.hp && !b.down && !b.model.visible) {
      b.model.updateMatrix();
      distantActors.setMatrixAt(distantActors.count++, b.model.matrix);
    }
  }
  distantActors.instanceMatrix.needsUpdate = true;
}
let format = "solo",
  size = 1,
  duel = false,
  helpId = null;
const ally = (a, b) => size > 1 && a.team === b.team;
const up = (a) => a.hp > 0 && !a.down;
function nearby(a, b) {
  if (dist(a, b) > 3 || Math.abs(a.base - b.base) > 1) return false;
  const o = new T.Vector3(a.x, a.base + 0.8, a.z);
  return wall(o, new T.Vector3(b.x - a.x, b.base - a.base, b.z - a.z), 1) >= 1;
}
function toggleHelp() {
  const friend = bots.find(
    (b) => b.hp && b.down && ally(player, b) && nearby(player, b),
  );
  helpId = helpId != null || !friend ? null : friend.uid;
}
$("revive").onclick = toggleHelp;
// Assign one nearby bot per casualty so the rest can keep fighting.
function assignRescues() {
  for (const b of bots) b.rescue = null;
  for (const a of actors) {
    if (!a.hp || !a.down || a.uid === helpId) continue;
    let best = Infinity,
      helper;
    for (const b of bots) {
      if (!up(b) || b.rescue || !ally(a, b)) continue;
      const d = dist(a, b);
      if (d < best) {
        helper = b;
        best = d;
      }
    }
    if (helper) helper.rescue = a;
  }
}
function rescueTick(dt) {
  if (!actors.some((a) => a.hp && a.down)) return;
  const teams = new Set(actors.filter(up).map((a) => a.team));
  for (const a of actors) {
    if (!a.hp || !a.down) continue;
    if (time >= a.down || !teams.has(a.team)) {
      a.down = 0;
      const source = actors[a.by];
      hurt(a, 999, source, a.cause, true);
      continue;
    }
    const helper = actors.find(
      (b) =>
        up(b) &&
        ally(a, b) &&
        nearby(a, b) &&
        (b === player ? helpId === a.uid : b.rescue === a),
    );
    if (!helper) {
      a.progress = 0;
      continue;
    }
    a.progress = (a.progress || 0) + dt;
    if (a.progress >= 3) {
      a.down = a.progress = 0;
      a.hp = 40;
      a.hurt = time;
      if (a === player) {
        stance = "stand";
        pickupText = ar ? "تم إنعاشك" : "REVIVED";
        pickupUntil = time + 2;
      }
      if (helper === player) helpId = null;
    }
  }
}
const tagPosition = new T.Vector3();
function teamHud() {
  const info = $("rescueInfo"),
    rev = $("revive");
  if (size === 1) return;
  let close = null;
  for (const b of bots) {
    if (!ally(player, b)) continue;
    if (!b.tag) {
      b.tag = document.createElement("span");
      $("allyTags").append(b.tag);
    }
    const pos = tagPosition
      .set(b.x, b.base + (b.down ? 1.15 : 2.24), b.z)
      .project(cam);
    b.tag.hidden =
      !b.hp ||
      pos.z > 1 ||
      pos.z < -1 ||
      Math.abs(pos.x) > 1 ||
      Math.abs(pos.y) > 1;
    if (!b.tag.hidden) {
      b.tag.style.left = 50 + pos.x * 50 + "%";
      b.tag.style.top = 50 - pos.y * 50 + "%";
      b.tag.classList.toggle("down", !!b.down);
      b.tag.textContent =
        (b.down ? "✚ " + Math.max(0, Math.ceil(b.down - time)) + "s" : "◆") +
        " " +
        b.name +
        " · " +
        Math.round(dist(player, b)) +
        "m";
      b.tag.style.setProperty("--health", Math.ceil((b.hp * 100) / maxHealth) + "%");
    }
    if (b.hp && b.down && nearby(player, b) && (!close || b.uid === helpId))
      close = b;
  }
  if (!close || close.uid !== helpId || player.down) helpId = null;
  rev.hidden = !!player.down || !close;
  if (!rev.hidden)
    rev.textContent =
      helpId != null
        ? (ar ? "إلغاء" : "CANCEL") +
          " · " +
          Math.ceil(((close.progress || 0) * 100) / 3) +
          "%"
        : (ar ? "إنعاش" : "REVIVE") + (touch ? " · " : " [F] · ") + close.name;
  info.textContent = player.down
    ? player.progress
      ? (ar ? "جارٍ إنعاشك " : "REVIVING ") +
        Math.floor((player.progress * 100) / 3) +
        "%"
      : (ar ? "مصاب · ازحف إلى ساتر " : "KNOCKED · CRAWL TO COVER ") +
        Math.max(0, Math.ceil(player.down - time)) +
        "s"
    : "";
}
function nextActor() {
  const b = (actorPool[bots.length] ??= { model: character() });
  b.model.scale.setScalar(1);
  b.base = 0;
  b.cd = 0;
  b.stride = 0;
  Object.assign(b, {
    tag: null,
    goal: null,
    down: 0,
    progress: 0,
    rescue: null,
    uid: bots.length + 1,
    team: Math.floor((bots.length + 1) / size),
  });
  b.target = null;
  b.model.visible = true;
  bots.push(b);
  return b;
}
function deploySolo(total, zoneRadius) {
  while (actors.length < total) {
    const i = bots.length,
      b = nextActor();
    styleRig(b.model, 0, 0, 0);
    b.name = callsigns[i % callsigns.length] + (i < 15 ? "" : "-" + (i + 1));
    for (let attempt = 0; ; attempt++) {
      const angle = rand() * pi * 2,
        r = Math.sqrt(rand()) * zoneRadius * 0.89;
      b.x = Math.sin(angle) * r;
      b.z = Math.cos(angle) * r;
      const lead = actors[b.team * size];
      if (
        size > 1 &&
        lead?.hp &&
        dist(lead, center) < zoneRadius - 5 &&
        attempt < 80
      ) {
        b.x = lead.x + Math.sin(angle) * (2 + attempt * 0.1);
        b.z = lead.z + Math.cos(angle) * (2 + attempt * 0.1);
      } else if (duel && !lead && attempt < 60) {
        b.x = player.x + rand() * 14 - 7;
        b.z = player.z - 32 - rand() * 9;
      } else if (!i && !attempt) {
        b.x = large ? 2 : 1;
        b.z = large ? 263 : 49;
      }
      if (blocked(b.x, b.z)) continue;
      const gap = large ? Math.min(32, zoneRadius * 0.23) : 9;
      if (
        attempt < 120 &&
        actors.some(
          (a) =>
            a.hp && dist(b, a) < (ally(a, b) ? 1.6 : a === player ? gap : 9),
        )
      )
        continue;
      break;
    }
    b.hp = maxHealth;
    b.cd = 2 + rand() * 4;
    b.turn = rand() * 0.25;
    b.stride = rand();
    b.side = rand() < 0.5 ? 1 : -1;
    b.model.position.set(b.x, 0, b.z);
    actors.push(b);
  }
}
function remainingEntrants() {
  return matchTotal - bots.length - 1;
}
function selfSteps(distance, dt) {
  if (altitude > 0 || vertical > 0 || distance < 0.0001 || stance === "prone") {
    footDistance = 0;
    return;
  }
  const fast = distance / dt > 6,
    crouched = stance === "crouch";
  const stride = fast ? 2 : crouched ? 1.35 : 1.72;
  footDistance += distance;
  if (footDistance < stride) return;
  footDistance -= stride;
  footSide *= -1;
  if (!muted)
    playSound("step", crouched ? 0.22 : fast ? 0.57 : 0.4, footSide * 0.09);
}
function start(saved = null) {
  fillScreen();
  $("feed").replaceChildren();
  lastEvent = killMessage = "";
  $("fpsReadout").textContent = "";

  stance = "stand";
  altitude = vertical = 0;
  try {
    if (!renderer) build();
    loadEnvironment(
      net ? net.room.map || "canyon" : saved?.map || selectedMap(),
    );
  } catch (err) {
    console.error(err);
    dialog(
      t("3D UNAVAILABLE"),
      t("Enable WebGL in your browser to play."),
      t("OK"),
      () => {},
      false,
    );
    return;
  }

  prepareAudio();
  lobby.hidden = true;
  hud.hidden = false;
  applyPreferences();
  format = net
    ? net.room.format || "solo"
    : saved
      ? saved.format || "solo"
      : selectedMode();
  pingMeter(net);
  duel = !!Number(format);
  size = duel ? +format : format === "squad" ? 4 : 1;
  helpId = null;
  $("allyTags").replaceChildren();
  $("rescueInfo").textContent = "";
  $("revive").hidden = true;
  player = {
    team: 0,
    uid: 0,
    base: 0,
    x: 0,
    z: large ? 329 : 72,
    hp: maxHealth,
    hurt: 0,
  };
  actors = [player];
  matchTotal = duel
    ? size * 2
    : large
      ? waves.at(-1)[1]
      : net
        ? Object.keys(net.room.players).length
        : 16;
  for (const actor of actorPool) {
    actor.model.visible = false;
    if (actor.crawler) actor.crawler.visible = false;
  }
  bots = [];
  waveIndex = 0;
  footDistance = 0;
  footSide = 1;
  $("waveStatus").hidden = !large || duel;
  if (!net)
    deploySolo(
      saved ? saved.bots.length + 1 : large && !duel ? waves[0][1] : matchTotal,
      extent,
    );
  flights.forEach(land);
  flights = [];
  recoil.reset();
  impacts.reset();
  time =
    kills =
    cool =
    reload =
    warning =
    damage =
    hit =
    walk =
    yaw =
    pitch =
      0;
  radius = extent;
  medkits = 0;
  velX = velZ = heat = lowered = dealt = 0;
  $("damageNumbers").replaceChildren();
  roundKey = net ? "room-" + net.room.start : cryptoRandomId();
  kit = [...(saved?.kit || wallet.kit)];
  outfit = [...(saved?.outfit || wallet.skin)];
  for (const [i, key] of kit.entries()) {
    const w = weapons[key];
    capacity[i] = w.size;
    reloadTime[i] = w.reload;
    slots[i].innerHTML = icon(key) + w.name + " <b></b>";
    pocketGuns[i].innerHTML =
      icon(key) +
      "<div>" +
      w.name +
      " <b>" +
      w.icon.toUpperCase() +
      "</b><small></small></div><strong></strong>";
  }
  for (const [key, model] of gun.children.entries())
    paintView(model, key, outfit[1]);
  resetThrows();
  ammo = [...capacity];
  reserve = capacity.map((n) => n * 2);
  armor = 0;
  pickupUntil = 0;
  for (const item of supplies) item.mesh.visible = !item.drop;
  slot = -1;
  switchTo(saved?.slot ?? 0);
  if (saved) restoreKit(saved);
  if (net) setupOnline(saved);
  else if (saved) restoreSolo(saved);
  shownKills = kills;
  eyeLevel = eyeLevels[stance];
  resume();
  saveMatch();
  beep(480);
}
$("deploy").onclick = () => {
  if (!offerMatch(false)) start();
};
// Bullets in flight. Each covers its own distance per frame, so far targets
// must be led. Online copies are visual and the server decides the hits.
let flights = [];
function launch(shot) {
  const line = new T.Line(
    new T.BufferGeometry().setFromPoints([shot.o, shot.o]),
    new T.LineBasicMaterial({ color: 0xffdc68 }),
  );
  line.frustumCulled = false;
  line.visible = !shot.hidden;
  scene.add(line);
  flights.push({ ...shot, line, gone: 0 });
}
function land(f) {
  scene.remove(f.line);
  f.line.geometry.dispose();
  f.line.material.dispose();
}
function pathPoint(f, s) {
  const p = f.o.clone().addScaledVector(f.d, s);
  if (!f.ghost) p.y += bulletRise(weapons[f.key].speed, s);
  return p;
}
// The curve is followed in straight pieces short enough to hide the difference.
function pathPiece(f, from, to) {
  const start = pathPoint(f, from),
    dir = pathPoint(f, to).sub(start),
    length = dir.length();
  return { start, dir: dir.divideScalar(length || 1), length };
}
// Distance along the path to the first wall or the ground.
function pathLimit(f, limit) {
  for (let s = 0; s < limit; s += 40) {
    const end = Math.min(limit, s + 40),
      { start, dir, length } = pathPiece(f, s, end);
    const floor = dir.y < 0 ? Math.min(length, -start.y / dir.y) : length;
    const reach = wall(start, dir, floor);
    if (reach < length) return s + ((end - s) * Math.max(0, reach)) / length;
  }
  return limit;
}
const bulletBox = new T.Box3();
function bulletTarget(f, from, to) {
  // Start a little early to catch targets that step in between two frames.
  from = Math.max(0, from - 1);
  const { start, dir, length } = pathPiece(f, from, to);
  let range = length,
    victim = null;
  ray.set(start, dir);
  for (const b of bots) {
    if (!up(b) || b === f.shooter || ally(b, f.shooter)) continue;
    bulletBox.min.set(b.x - 0.53, b.base, b.z - 0.53);
    bulletBox.max.set(b.x + 0.53, b.base + 2, b.z + 0.53);
    if (!ray.intersectBox(bulletBox, impact)) continue;
    const reach = bulletBox.containsPoint(start)
      ? 0
      : start.distanceTo(impact);
    if (reach > range) continue;
    range = reach;
    victim = b;
  }
  return victim && { victim, range, start, dir };
}
function flyBullets(dt) {
  flights = flights.filter((f) => {
    const next = Math.min(f.limit, f.gone + weapons[f.key].speed * dt);
    const struck = f.ghost ? null : bulletTarget(f, f.gone, next);
    if (struck && !net) {
      const { victim, range, start, dir } = struck;
      const zone = shotZone(start, dir, {
        x: victim.x,
        z: victim.z,
        base: victim.base,
        eye: victim.base + 1.55,
      });
      const { power, name } = weapons[f.key];
      markHit(zone === "head");
      hurt(victim, shotDamage(f.key, power, zone), player, name);
      hit = 0.17;
      impacts.trace(start, dir, range, "player");
    }
    if (!struck && next >= f.limit && !f.ghost) {
      const last = pathPiece(f, Math.max(0, f.limit - 2), f.limit);
      impacts.trace(last.start, last.dir, last.length, null);
    }
    if (struck || next >= f.limit) {
      land(f);
      return false;
    }
    f.gone = next;
    const points = f.line.geometry.attributes.position;
    const tail = Math.max(0, next - Math.min(14, f.limit * 0.3));
    for (const [i, s] of [tail, next].entries()) {
      // The streak leaves the muzzle and joins the line of sight.
      const side = f.offset ? Math.max(0, 1 - s / 30) : 0;
      const p = pathPoint(f, s);
      if (side) p.addScaledVector(f.offset, side);
      points.setXYZ(i, p.x, p.y, p.z);
    }
    points.needsUpdate = true;
    return true;
  });
}
function hurt(a, n, source, cause, final = false) {
  if (!a.hp || a.down || (source && source !== a && ally(a, source))) return;
  if (a === player && source) {
    const absorbed = Math.min(armor, n);
    armor -= absorbed;
    n -= absorbed;
  }
  if (source === player && a !== player && !final)
    countDamage(Math.min(a.hp, n), cause !== "NOVA");
  a.hp = Math.max(0, a.hp - n);
  if (a === player) {
    damage = 0.55;
    a.hurt = time;
    if (source) beep(100);
  }
  if (!a.hp && !final && size > 1 && actors.some((b) => up(b) && ally(b, a))) {
    a.hp = 1;
    a.down = time + 24;
    a.progress = 0;
    a.by = source?.uid;
    a.cause =
      cause ||
      (source === player ? weapons[kit[slot]].name : source ? "VIPER" : "ZONE");
    if (a === player) {
      resetInput();
      if (bag.open) closeBag();
    }
    if (source === player) {
      pickupText = (ar ? "أسقطت " : "KNOCKED ") + a.name;
      pickupUntil = time + 2;
    }
    return;
  }
  if (!a.hp)
    elimination(
      source === player ? (a === player ? null : t("YOU")) : source?.name,
      cause ||
        (source
          ? source === player
            ? weapons[kit[slot]].name
            : "VIPER"
          : "ZONE"),
      a === player ? t("YOU") : a.name,
      source === player && a !== player,
      a === player,
    );
  if (a.hp <= 0 && a.model) {
    a.model.visible = false;
    dropLoot(a);
    if (source === player) {
      kills++;
      warning = 2.4;
      beep(1200, 0.3);
    }
  }
}
// Float each hit beside the crosshair and keep the match total.
let popColumn = 0;
function countDamage(amount, bullet) {
  dealt += amount;
  const pop = document.createElement("span");
  pop.textContent = Math.round(amount);
  pop.classList.toggle("head", bullet && $("hit").classList.contains("head"));
  // Step sideways so quick hits stay readable.
  popColumn = (popColumn + 1) % 3;
  pop.style.left = popColumn * 2.1 + "em";
  $("damageNumbers").append(pop);
  if ($("damageNumbers").children.length > 8)
    $("damageNumbers").firstChild.remove();
  setTimeout(() => pop.remove(), 850);
}
function shotCone() {
  return spread(kit[slot], {
    zoom,
    stance,
    heat,
    speed: Math.hypot(velX, velZ),
    air: altitude > 0,
  });
}
function markHit(head) {
  $("hit").classList.toggle("head", head);
  if (!head) return;
  pickupText = ar ? "إصابة في الرأس" : "HEADSHOT";
  pickupUntil = time + 0.9;
}
function shoot() {
  if (cool > 0 || reload > 0) return;
  if (!ammo[slot]) {
    if (options.autoReload) refill();
    return;
  }
  ammo[slot]--;
  const w = weapons[kit[slot]];
  cool = w.delay;
  if (!muted) playSound(slot ? "sr" : "ar", slot ? 0.94 : 0.71);
  const key = kit[slot],
    o = cam.position;
  const cone = shotCone() * Math.sqrt(rand()),
    turn = rand() * 2 * pi;
  const shotPitch = cam.rotation.x + Math.sin(turn) * cone,
    shotYaw = cam.rotation.y + (Math.cos(turn) * cone) / Math.cos(shotPitch);
  const d = new T.Vector3(
    -Math.sin(shotYaw) * Math.cos(shotPitch),
    Math.sin(shotPitch),
    -Math.cos(shotYaw) * Math.cos(shotPitch),
  );
  const limit = 2 * extent + 10;
  launch({
    key,
    o: o.clone(),
    d,
    limit: pathLimit({ key, o, d }, limit),
    shooter: player,
    hidden: zoom,
    offset: cam.localToWorld(new T.Vector3(0.24, -0.2, -0.96)).sub(o),
  });
  if (net) {
    const view = net.motion.shown(performance.now() / 1000);
    net.queue.push({
      // The moment on screen, so the server can judge the shot by what we saw.
      view: view === null ? null : +(view - followTime).toFixed(3),
      n: ++net.shotSeq,
      slot: key,
      yaw: +shotYaw.toFixed(5),
      pitch: +shotPitch.toFixed(5),
      fired: performance.now(),
    });
    if (net.queue.length > 12) net.queue.shift();
  }
  recoil.kick(key);
  const rise = climb(key, stance) * (touch ? 0.6 : 1);
  pitch = clamp(pitch + rise, -1.24, 1.24);
  yaw += rise * (rand() - 0.5) * 0.7;
  heat = Math.min(1, heat + (key % 2 ? 0.5 : 0.16));
  if (!ammo[slot] && options.autoReload) refill();
}
function ai(b, dt) {
  b.model.scale.y = 1;
  if (b.down) {
    const buddy =
      actors.find((a) => up(a) && a.rescue === b) ||
      actors.find((a) => up(a) && ally(a, b));
    if (buddy && !b.progress && dist(b, buddy) > 2.1) {
      const face = Math.atan2(buddy.x - b.x, buddy.z - b.z);
      move(b, Math.sin(face) * dt * 0.9, Math.cos(face) * dt * 0.9);
      b.model.rotation.y = face;
      b.model.position.set(b.x, b.base, b.z);
    }
    return;
  }
  b.model.visible = true;
  if (size > 1) {
    if (!b.rescue?.down || !b.rescue.hp) b.rescue = null;
    if (b.rescue) {
      const a = b.rescue;
      const angle = Math.atan2(a.x - b.x, a.z - b.z);
      if (!nearby(b, a)) {
        const x = b.x,
          z = b.z;
        move(b, Math.sin(angle) * dt * 5, Math.cos(angle) * dt * 5);
        if (x === b.x && z === b.z)
          move(
            b,
            Math.cos(angle) * b.side * dt * 4,
            -Math.sin(angle) * b.side * dt * 4,
          );
      }
      b.model.position.set(b.x, b.base, b.z);
      b.model.rotation.y = angle;
      return;
    }
  }
  b.cd -= dt;
  b.turn -= dt;
  if (b.turn <= 0) {
    b.turn = 0.22 + rand() * 0.28;
    b.target = null;
    let best = 55;
    for (const a of actors) {
      if (a === b || !up(a) || ally(a, b)) continue;
      const r = dist(b, a);
      if (r >= best) continue;
      const o = new T.Vector3(b.x, b.base + 1.4, b.z),
        d = new T.Vector3(
          a.x - b.x,
          (a.eye ?? a.base + 1.55) - (b.base + 1.4),
          a.z - b.z,
        ).normalize();
      if (!obscured(a, b) && wall(o, d, r) >= r) {
        best = r;
        b.target = a;
      }
    }
    if (rand() < 0.14) b.side *= -1;
  }
  const t = b.target && up(b.target) ? b.target : null,
    run = dist(b, center) > radius - 6;
  const leader = size > 1 && actors.find((a) => up(a) && ally(a, b));
  const follow = leader && leader !== b && !run && (!t || dist(b, leader) > 15);
  if (follow && !t && dist(b, leader) < 4) return;
  const goal = follow ? leader : run || !t ? center : t;
  let angle = Math.atan2(goal.x - b.x, goal.z - b.z);
  if (!follow && t && !run) angle += b.side * (dist(b, t) < 12 ? 1.8 : 1);
  else if (!follow) angle += b.side * 0.48;
  if (!run && !t && dist(b, center) < 10) angle += 1.3;
  const speed = dt * (follow ? 5.8 : run ? 5 : t ? 1.65 : 2.7),
    x = b.x,
    z = b.z;
  move(b, Math.sin(angle) * speed, Math.cos(angle) * speed);
  if (x === b.x && z === b.z)
    move(
      b,
      Math.cos(angle) * speed * b.side,
      -Math.sin(angle) * speed * b.side,
    );
  const prev = Math.floor(b.stride);
  b.stride += Math.hypot(b.x - x, b.z - z) / (run ? 1.12 : 0.79);
  if (Math.floor(b.stride) > prev) spatialSound("step", b, 26, 0.94);
  const stride = Math.cos(pi * b.stride) * (run ? 0.72 : 0.36);
  b.model.children[1].rotation.x = stride;
  b.model.children[2].rotation.x = -stride;
  b.model.children[0].position.y = Math.abs(stride) * 0.09;
  b.model.position.set(b.x, b.base, b.z);
  b.model.rotation.y = t ? Math.atan2(t.x - b.x, t.z - b.z) : angle;
  if (t && b.cd <= 0) {
    const o = new T.Vector3(b.x, b.base + 1.35, b.z),
      end = new T.Vector3(t.x, (t.eye ?? t.base + 1.55) - 0.18, t.z),
      d = end.clone().sub(o).normalize();
    if (!obscured(b, t) && wall(o, d, 60) >= o.distanceTo(end)) {
      b.cd = 0.65 + rand() * 0.85;
      const near = dist(b, player) < 95 || t === player;
      if (rand() < (t === player ? 0.36 : 0.56)) {
        if (near && t !== player)
          impacts.trace(o, d, o.distanceTo(end), "player");
        hurt(t, weapons[0].power, b);
      } else if (near) {
        end.x += rand() * 5 - 2.5;
        d.subVectors(end, o).normalize();
        end.copy(impacts.trace(o, d, wall(o, d, 110), null));
      }
      if (near) {
        const limit = o.distanceTo(end);
        launch({ key: 0, o, d, limit, shooter: b, ghost: true });
      }
      spatialSound("ar", b, 65, 0.44);
    }
  }
}
function toggleChart() {
  if (large && mode === "play") $("mini").classList.toggle("expanded");
}
$("mini").onclick = toggleChart;
function drawHud(count) {
  teamHud();
  $("alive").textContent = count;
  if (large && !duel) {
    const n = bots.length + 1;
    $("waveStatus").textContent =
      t("WAVE") +
      " " +
      (waveIndex + 1) +
      " · " +
      (ar ? "\u2066" : "") +
      n +
      "/100" +
      (ar ? "\u2069" : "");
  }
  if (kills !== shownKills) {
    const message = missionNotice(shownKills, kills);
    shownKills = kills;
    if (message) {
      pickupText = message;
      pickupUntil = time + 2.8;
    }
  }
  $("kills").textContent = kills;
  const deg = Math.round(((((-yaw * 180) / pi) % 360) + 360) % 360) % 360;
  $("bearing").textContent =
    ["N", "NE", "E", "SE", "S", "SW", "W", "NW", "N"][Math.round(deg / 45)] +
    "  " +
    deg +
    "°";
  $("hp").style.background =
    "linear-gradient(90deg," +
    (player.hp < maxHealth * 0.3 ? "#ff573e" : "white") +
    " " +
    (player.hp * 100) / maxHealth +
    "%,#111a " +
    (player.hp * 100) / maxHealth +
    "%)";
  $("hpText").textContent = Math.ceil(player.hp) + " / " + maxHealth;
  $("dealt").textContent = Math.round(dealt);
  $("armor").style.width = armor * 2 + "%";
  $("pickup").textContent = time < pickupUntil ? pickupText : "";
  $("scope").hidden = !zoom;
  $("loading").hidden = reload <= 0;
  if (reload > 0) {
    $("loading").querySelector("progress").value =
      1 - reload / reloadTime[slot];
    $("loading").querySelector("span").textContent = ar
      ? "جارٍ التلقيم " + reload.toFixed(1) + " ث"
      : "RELOADING  " + reload.toFixed(1) + "s";
  }
  $("damage").style.opacity = damage;
  $("hit").style.opacity = hit > 0 ? 1 : 0;
  $("notice").textContent =
    dist(player, center) > radius
      ? t("OUTSIDE ZONE")
      : warning > 0
        ? killMessage
        : reload > 0
          ? ""
          : !ammo[slot] && !reserve[slot]
            ? t("EMPTY - FIND AMMO")
            : !ammo[slot]
              ? t("RELOAD")
              : "";
  slots.forEach((el, i) => {
    el.classList.toggle("active", slot === i);
    el.querySelector("b").textContent = ammo[i] + " / " + reserve[i];
  });
  const full = large && $("mini").classList.contains("expanded");
  if (large) {
    const scale = full ? 0.292 : 1.28;
    map.setTransform(
      scale,
      0,
      0,
      scale,
      150 - (full ? 0 : player.x * scale),
      150 - (full ? 0 : player.z * scale),
    );
    map.fillStyle = "#426b80";
    map.fillRect(-710, -710, 1420, 1420);
    map.save();
    map.beginPath();
    map.arc(0, 0, 500, 0, 2 * pi);
    map.clip();
    map.drawImage(scenery.chart, -512, -512);
    map.restore();
    if (full) {
      map.font = "bold 30px Cairo, sans-serif";
      map.textAlign = "center";
      map.fillStyle = "#fff";
      map.strokeStyle = "#16242e";
      map.lineWidth = 8;
      for (const [x, z, en, arabic] of villages) {
        map.strokeText(ar ? arabic : en, x, z - 42);
        map.fillText(ar ? arabic : en, x, z - 42);
      }
    }
  } else {
    map.setTransform(1.45, 0, 0, 1.45, 150, 150);
    map.fillStyle = "#583d2cde";
    map.fillRect(-110, -110, 220, 220);
    map.fillStyle = "#c39764";
    map.beginPath();
    map.arc(0, 0, 100, 0, 2 * pi);
    map.fill();
    map.fillStyle = "#543f38";
    for (const b of boxes)
      if (b.min.y < 0.5)
        map.fillRect(b.min.x, b.min.z, b.max.x - b.min.x, b.max.z - b.min.z);
    for (const h of houses) map.fillRect(h.x - 5, h.z - 4, 10, 8);
  }
  for (const item of supplies)
    if (
      item.mesh.visible &&
      Math.abs(item.base - player.base) < 1 &&
      dist(item, player) < 24
    ) {
      map.fillStyle = "#" + lootColors[item.kind].toString(16);
      map.fillRect(item.x - 1.6, item.z - 1.6, 3.2, 3.2);
    }
  map.strokeStyle = "white";
  map.lineWidth = full ? 6 : 2;
  map.beginPath();
  map.arc(0, 0, radius, 0, 2 * pi);
  map.stroke();
  for (const b of bots)
    if (b.hp && ally(player, b)) {
      const w = full ? 20 : 5;
      map.fillStyle = b.down ? "#ffad47" : "#48ffdb";
      map.fillRect(b.x - w / 2, b.z - w / 2, w, w);
    } else if (b.hp && b.cd > 0.9 && dist(b, player) < 40) {
      map.fillStyle = "#ff3322";
      map.fillRect(b.x - 2, b.z - 2, 4, 4);
    }
  map.translate(player.x, player.z);
  if (full) map.scale(4, 4);
  map.rotate(-yaw);
  map.beginPath();
  map.moveTo(0, -9);
  map.lineTo(6, 6);
  map.lineTo(0, 3);
  map.lineTo(-6, 6);
  map.closePath();
  map.fillStyle = "#ffcf20";
  map.strokeStyle = "black";
  map.stroke();
  map.fill();
  $("timer").textContent =
    time < zoneStart
      ? t("ZONE") + " " + Math.ceil(zoneStart - time) + (ar ? " ث" : "s")
      : t("ZONE") + " " + Math.ceil(radius) + (ar ? " م" : "m");
}
function tick(dt) {
  time += dt;
  const waiting = !!player.down || helpId != null || (net && time < 0);
  if (player.down) {
    fire = tap = false;
    stance = "prone";
    sprint = false;
    vertical = altitude = 0;
    zoom = false;
    cancelNova();
  }
  if (helpId != null) cancelNova();
  if (net)
    $("netStatus").textContent =
      net.error ||
      (time < 0
        ? (ar ? "تبدأ المباراة خلال " : "DEPLOYING IN ") + Math.ceil(-time)
        : !touch && !document.pointerLockElement
          ? t("CLICK TO LOOK")
          : "");

  radius = clamp(
    extent - (time - zoneStart) * (large ? 1.45 : 0.73),
    2,
    extent,
  );
  if (large && !net && !duel) {
    while (waveIndex + 1 < waves.length && time >= waves[waveIndex + 1][0]) {
      deploySolo(waves[++waveIndex][1], radius);
    }
  }
  ring.scale.set(radius, 1, radius);
  const x = stick[0] + (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0),
    z = stick[1] + (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
  const speed =
    ((player.down
      ? 1.1
      : waiting
        ? 0
        : stance === "prone"
          ? 1.6
          : stance === "crouch"
            ? 3
            : zoom
              ? 2.7
              : keys.ShiftLeft ||
                  sprint ||
                  (touch && options.autoSprint && Math.hypot(...stick) > 0.94)
                ? 7.6
                : 5)) /
    Math.max(1, Math.hypot(x, z));
  // Ease into and out of a run. Steering is weaker in the air.
  const goalX = (x * Math.cos(yaw) + z * Math.sin(yaw)) * speed,
    goalZ = (z * Math.cos(yaw) - x * Math.sin(yaw)) * speed;
  const grip = waiting ? 1 : 1 - Math.exp(-dt * (altitude ? 2.5 : 12));
  velX += (goalX - velX) * grip;
  velZ += (goalZ - velZ) * grip;
  if (!speed || (!x && !z && Math.hypot(velX, velZ) < 0.05)) velX = velZ = 0;
  const oldX = player.x,
    oldZ = player.z;
  move(player, velX * dt, velZ * dt);
  if (!net && !waiting) collectLoot();
  const distance = Math.hypot(player.x - oldX, player.z - oldZ);
  if (!waiting) selfSteps(distance, dt);
  if (!altitude) walk += distance * 2.2;
  vertical -= dt * 10;
  altitude = Math.max(0, altitude + vertical * dt);
  if (!altitude) vertical = 0;
  eyeLevel = T.MathUtils.damp(eyeLevel, eyeLevels[stance], 13, dt);
  player.eye = player.base + eyeLevel + altitude;
  const pace = distance / dt;
  cam.position.set(
    player.x,
    player.eye +
      (zoom || altitude || player.down
        ? 0
        : Math.sin(walk) * 0.0035 * Math.min(7, pace)),
    player.z,
  );
  for (const id of ["crouch", "prone", "sprint"])
    $(id).classList.toggle("on", id === "sprint" ? sprint : stance === id);
  if (reload > 0 || aimingNova) zoom = false;
  recoil.step(dt, zoom ? power[equipped[kit[slot]]] : 1);
  cam.rotation.set(pitch + recoil.y, yaw + recoil.x, 0, "YXZ");
  cam.fov = T.MathUtils.damp(
    cam.fov,
    zoom
      ? (2 *
          Math.atan(Math.tan((36 * pi) / 180) / power[equipped[kit[slot]]]) *
          180) /
          pi
      : 72,
    24,
    dt,
  );
  if (large) scene.fog.density = zoom ? 0.00125 : 0.00235;
  crawlView(distance, dt);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  cool -= dt;
  heat = Math.max(0, heat - dt * 2.2);
  hit -= dt;
  damage = Math.max(0, damage - dt * 1.8);
  warning -= dt;
  if (reload > 0) {
    reload -= dt;
    if (reload <= 0) {
      reload = 0;
      const amount = Math.min(reserve[slot], capacity[slot] - ammo[slot]);
      reserve[slot] -= amount;
      ammo[slot] += amount;
      beep(560);
    }
  }
  updateThrows(dt);
  if (!waiting && !aimingNova && (fire || tap)) shoot();
  flyBullets(dt);
  tap = false;
  gun.visible = !waiting && !zoom && !aimingNova;
  const cycle = reload > 0 ? Math.sin((pi * reload) / reloadTime[slot]) : 0;
  // Carry the weapon low while sprinting and raise it as soon as you fire.
  lowered = T.MathUtils.damp(
    lowered,
    pace > 6 && cool <= 0 && reload <= 0 ? 1 : 0,
    cool > 0 ? 30 : 9,
    dt,
  );
  gun.position.set(
    (cam.aspect < 1 ? 0.142 : 0.26) -
      cycle * 0.075 +
      Math.cos(walk * 0.5) * 0.002 * Math.min(7, pace),
    -0.31 + Math.sin(walk) * 0.012 - cycle * 0.095 - lowered * 0.05,
    -0.06 + recoil.view * 0.085,
  );
  gun.rotation.set(
    cycle * 0.33 + recoil.view * 0.078 - lowered * 0.16,
    0.13 + cycle * 0.21 + lowered * 0.42,
    -cycle * 0.65 + recoil.x * 7,
  );
  flash.visible =
    gun.visible &&
    cool > weapons[kit[slot]].delay - 0.045 &&
    cool <= weapons[kit[slot]].delay;
  flash.position.copy(gun.position);
  flash.position.z -= 1;
  flash.position.y += recoil.view * 0.078;
  flash.position.x -= 0.13;
  if (net) {
    animateRivals(dt);
  } else {
    for (const a of actors)
      if (a.hp && dist(a, center) > radius)
        hurt(a, dt * (time > (large ? 380 : 145) ? 30 : 9));
    if (time - player.hurt > 6 && up(player))
      player.hp = Math.min(maxHealth, player.hp + dt * 4);
    if (size > 1) assignRescues();
    for (const b of bots) if (b.hp) ai(b, dt);
    if (size > 1) rescueTick(dt);
  }
  const count = bots.filter((b) => b.hp).length + 1;
  sky.position.copy(cam.position);
  sky.material.uniforms.skyTime.value = time;
  if (large) {
    scenery.update(time, player);
    if (dist(player, sun.target.position) > 45) {
      sun.target.position.set(player.x, 0, player.z);
      sun.position.set(player.x + 120, 160, player.z - 80);
      sun.shadow.needsUpdate = true;
    }
    for (const item of supplies) {
      const nearby = dist(player, item) < 74;
      for (const piece of item.mesh.children) piece.visible = nearby;
    }
  }
  impacts.step(dt);
  const gap = Math.round(
    clamp(
      (Math.tan(shotCone()) / Math.tan((cam.fov * pi) / 360)) * innerHeight * 0.5,
      6,
      46,
    ),
  );
  if (gap !== shownGap)
    $("reticle").style.setProperty("--gap", (shownGap = gap) + "px");
  updateActorDetail();
  showCrawlers(dt);
  drawHud(count);
  renderer.render(scene, cam);
  if (
    !net &&
    (!player.hp ||
      (!remainingEntrants() && !bots.some((b) => b.hp && !ally(player, b))))
  )
    finish(
      player.hp
        ? 1
        : size > 1
          ? Math.max(
              2,
              1 +
                new Set(
                  bots
                    .filter((b) => b.hp && !ally(b, player))
                    .map((b) => b.team),
                ).size +
                Math.floor(remainingEntrants() / size),
            )
          : Math.max(2, count + remainingEntrants()),
    );
}
let last = performance.now(),
  shownGap;
function frame(now) {
  requestAnimationFrame(frame);

  if (mode !== "play" || now <= last) return;
  // Carry fractional deadlines across display refreshes.
  const limit = Number(options.frameCap);
  if (limit) {
    const period = 1000 / limit;
    if (now + 0.5 < nextFrame) return;
    nextFrame = now - nextFrame >= period ? now + period : nextFrame + period;
  }
  tick(Math.min(0.06, (now - last) / 1000));
  last = now;
  frameCount++;
  if (now - measuredAt >= 1000) {
    $("fpsReadout").textContent =
      Math.round((frameCount * 1000) / (now - measuredAt)) + " FPS";
    frameCount = 0;
    measuredAt = now;
  }
}
requestAnimationFrame(frame);
const lootColors = [0xffbf27, 0x4ccaff, 0x50ed97];
const lootModels = [];
function addLoot(x, z, kind, drop = false, base = 0) {
  if (!lootModels[kind]) {
    const g = new T.Group(),
      c = lootColors[kind];
    shape(g, 0x222930, 0, 0.22, 0, 0.88, 0.41, 0.57);
    shape(g, 0x3d4852, 0, 0.415, 0, 0.92, 0.105, 0.61);
    for (const s of [-1, 1]) shape(g, c, s * 0.31, 0.25, 0, 0.078, 0.45, 0.64);
    batch(g);
    const glow = new T.MeshBasicMaterial({ color: c });
    const diamond = new T.Mesh(new T.OctahedronGeometry(0.16), glow);
    diamond.position.y = 0.9;
    g.add(diamond);
    const pole = new T.Mesh(cube, glow);
    pole.scale.set(0.016, 0.37, 0.016);
    pole.position.y = 0.61;
    g.add(pole);
    const halo = new T.Mesh(new T.RingGeometry(0.57, 0.6, 28), glow);
    halo.rotation.x = -pi / 2;
    halo.position.y = 0.07;
    g.add(halo);
    lootModels[kind] = g;
  }
  const mesh = lootModels[kind].clone();
  mesh.position.set(x, base + 0.055, z);
  root.add(mesh);
  const item = { x, z, kind, mesh, drop, base };
  supplies.push(item);
  return item;
}
function dropLoot(bot) {
  if (bot.drop?.mesh.parent !== root)
    bot.drop = supplies.find((item) => item.owner === bot);
  const item = (bot.drop ??= addLoot(bot.x, bot.z, 0, true));
  item.owner = bot;
  item.x = bot.x;
  item.z = bot.z;
  item.base = bot.base;
  item.mesh.position.set(bot.x, bot.base + 0.055, bot.z);
  item.mesh.visible = true;
}
function collectLoot() {
  for (const item of supplies) {
    if (!item.mesh.visible) continue;
    const r = dist(player, item);
    if (r > 1.65 || Math.abs(item.base - player.base) > 1) continue;
    const o = new T.Vector3(player.x, player.base + 0.6, player.z),
      dir = new T.Vector3(item.x - player.x, 0, item.z - player.z).normalize();
    if (wall(o, dir, r) < r) continue;
    if (item.kind === 0) {
      gainPack(1);
      pickupText = packLabel();
      if (!ammo[slot] && options.autoReload) refill();
    } else if (item.kind === 1) {
      if (armor >= 50) continue;
      armor = 50;
      pickupText = t("ARMOR   50 / 50");
    } else {
      if (medkits >= 5) continue;
      medkits++;
      pickupText = t("+1 MEDKIT");
    }
    pickupUntil = time + 1.7;
    item.mesh.visible = false;
    beep(970, 0.16, 0.11);
  }
}
function house(x, z, tank) {
  houses.push({ x, z });
  const plaster = houses.length % 3 === 0 ? 0xc4764f : 0xecd1a4,
    trim = 0x5a3930,
    paint = houses.length % 2 ? 0x247178 : 0xb94b2b;
  function part(c, dx, y, dz, w, h, d, solid = false) {
    shape(world, c, x + dx, y, z + dz, w, h, d);
    if (solid)
      boxes.push(
        new T.Box3(
          new T.Vector3(x + dx - w / 2, y - h / 2, z + dz - d / 2),
          new T.Vector3(x + dx + w / 2, y + h / 2, z + dz + d / 2),
        ),
      );
  }
  part(0x96715c, 0, 0.02, 0, 10, 0.04, 8);
  part(trim, 0, 3.77, 0, 10.65, 0.24, 8.65, true);
  part(plaster, 0, 4.04, 0, 10, 0.34, 8);
  for (const s of [-1, 1]) {
    // Opposing doorways and full-depth window openings
    part(plaster, 0, 3.12, s * 3.85, 10, 1.06, 0.3, true);
    for (const k of [-1, 1]) {
      part(plaster, k * 1.52, 1.295, s * 3.85, 0.96, 2.59, 0.3, true);
      part(plaster, k * 4.5, 1.295, s * 3.85, 1, 2.59, 0.3, true);
      part(plaster, k * 3, 0.5, s * 3.85, 2, 1, 0.3, true);
      part(trim, k * 3, 1, s * 3.85, 2.25, 0.1, 0.58);
      part(paint, k * 3, 2.76, s * 4.19, 2.45, 0.13, 0.74);
      part(trim, k * 1.075, 1.3, s * 4, 0.12, 2.6, 0.18);
      part(paint, k * 3, 0.21, s * 4, 3.8, 0.29, 0.04);
      part(plaster, s * 4.85, 1.825, k * 2.4, 0.3, 3.65, 2.6, true);
    }
    part(plaster, s * 4.85, 0.5, 0, 0.3, 1, 2.2, true);
    part(plaster, s * 4.85, 3.12, 0, 0.3, 1.06, 2.2, true);
    part(trim, s * 4.85, 1, 0, 0.58, 0.1, 2.45);
    part(trim, 0, 2.63, s * 4, 2.3, 0.16, 0.24);
    part(paint, 0, 2.87, s * 4.59, 2.87, 0.12, 1.25);
    for (let j = -3; j <= 3; j++)
      part(0xf5d098, j * 0.4, 2.87, s * 4.6, 0.16, 0.13, 1.26);
    part(trim, s * 2.6, 3.54, 0, 0.24, 0.28, 8.95);
    part(trim, 0, 0.045, s * 1.82, 3.34, 0.01, 0.13);
  }
  part(paint, 0, 0.043, 0, 3.35, 0.012, 3.45);
  for (const k of [-1, 1]) part(0xecc28c, k * 1.47, 0.055, 0, 0.07, 0.01, 3.4);
  part(0x704536, 3.76, 0.49, -2.65, 1.55, 0.98, 1.42, true);
  part(0x523329, 3.76, 1, -2.65, 1.64, 0.12, 1.5);
  for (let j = -3; j <= 3; j++) part(trim, j * 1.33, 3.54, 0, 0.12, 0.19, 7.53);
  if (tank) {
    shape(world, 0x713d29, x + 2, 5.66, z, 3.3, 2.9, 3.3, cylinder);
    for (const y of [4.4, 6.9])
      shape(world, 0x413632, x + 2, y, z, 3.48, 0.21, 3.48, cylinder);
  }
  addLoot(x, z + 1.6, 0);
  addLoot(x - 2.7, z - 0.55, 1);
  addLoot(x + 2.7, z + 0.5, 2);
}
// Apply a tileable, multi-scale surface grain in world units to the static geometry.
function weather(meshes) {
  const surface = document.createElement("canvas");
  surface.width = surface.height = 512;
  const ctx = surface.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 512, 512);
  for (const n of [8, 32, 128, 512]) {
    const layer = document.createElement("canvas");
    layer.width = layer.height = n;
    const c = layer.getContext("2d");
    for (let i = 0; i < n * n; i++) {
      c.fillStyle =
        "rgba(0,0,0," + Math.pow(rand(), 3) * (n === 512 ? 0.26 : 0.145) + ")";
      c.fillRect(i % n, Math.floor(i / n), 1, 1);
    }
    ctx.drawImage(layer, 0, 0, 512, 512);
  }
  for (let i = 0; i < 450; i++) {
    ctx.fillStyle = "rgba(46,35,24," + rand() * 0.12 + ")";
    ctx.fillRect(rand() * 512, rand() * 512, rand() * 13, rand() * 2);
  }
  const texture = new T.CanvasTexture(surface);
  function finish(rows, columns, brick) {
    const panel = document.createElement("canvas");
    panel.width = panel.height = 512;
    const c = panel.getContext("2d");
    c.drawImage(surface, 0, 0);
    const w = 512 / columns,
      h = 512 / rows;
    for (let i = 0; i < rows; i++) {
      for (let j = -1; j < columns; j++) {
        const x = w * (j + (i % 2) * 0.5),
          y = h * i;
        c.fillStyle = "rgba(38,22,12," + rand() * 0.2 + ")";
        c.fillRect(x, y, w, h);
        c.fillStyle = brick ? "#251a1566" : "#2e1c13a1";
        c.fillRect(x, y, w, brick ? 4 : 2);
        c.fillRect(x, y, 2, h);
        c.fillStyle = "#fff9d944";
        c.fillRect(x, y + (brick ? 4 : 2), w, 2);
        if (!brick) {
          for (let k = 0; k < 20; k++) {
            c.fillStyle = "#40290828";
            c.fillRect(x + w * rand(), y + rand() * h, w * rand() * 0.44, 0.7);
          }
        }
      }
    }
    const tex = new T.CanvasTexture(panel);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }
  const planks = finish(16, 2, false),
    tile = finish(12, 11, true);
  const woodColors = [
    0x8d7561, 0x96704d, 0xae8155, 0x715336, 0x704536, 0x523329,
  ];
  const roofColors = [0xa64c32, 0x4c5862, 0x72372a];
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 4;
  for (const mesh of meshes) {
    const { position: p, normal: n, uv } = mesh.geometry.attributes;
    for (let i = 0; i < p.count; i++) {
      const top = Math.abs(n.getY(i)) > 0.65,
        side = Math.abs(n.getX(i)) > 0.65;
      uv.setXY(
        i,
        (side ? p.getZ(i) : p.getX(i)) * 0.28,
        (top ? p.getZ(i) : p.getY(i)) * 0.28,
      );
    }
    mesh.material = mesh.material.clone();
    const tint = mesh.material.color.getHex();
    mesh.material.map = woodColors.includes(tint)
      ? planks
      : roofColors.includes(tint)
        ? tile
        : texture;
    // Contact darkening around foundations and the lower sections of plaster.
    const shade = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const strength = 0.58 + 0.42 * clamp(p.getY(i) / 1.3, 0, 1);
      shade.fill(strength, i * 3, i * 3 + 3);
    }
    mesh.geometry.setAttribute("color", new T.BufferAttribute(shade, 3));
    mesh.material.vertexColors = true;
  }
}
function palm(x, z, height) {
  const trunk = 0x69412e;
  shape(world, trunk, x, height * 0.5, z, 0.42, height, 0.42, cylinder);
  boxes.push(
    new T.Box3(
      new T.Vector3(x - 0.19, 0, z - 0.19),
      new T.Vector3(x + 0.19, height, z + 0.19),
    ),
  );
  for (let j = 0.3; j < height; j += 0.45)
    shape(world, 0x805339, x, j, z, 0.46, 0.15, 0.46, cylinder);
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4,
      stretch = 2.45 + rand() * 1.25,
      rise = 1.6 - (i % 3) * 0.82;
    const color = [0x75813b, 0x585f2a, 0x495636][i % 3];
    for (let j = 0; j < 7; j++) {
      const f = (j + 0.5) / 7,
        len = stretch * f;
      const leaf = shape(
        world,
        color,
        x + Math.sin(a) * len,
        height + rise * f - 1.75 * f * f,
        z + Math.cos(a) * len,
        0.1 + 0.78 * Math.sin(pi * f),
        0.09,
        stretch / 6,
      );
      leaf.rotation.set(
        Math.atan2(3.5 * f - rise, stretch),
        a,
        0.16 * Math.sin(i),
        "YXZ",
      );
    }
  }
}
function prepareAudio() {
  if (!audio) {
    audio = new AudioContext();
    const play = createSoundBank(audio);
    playSound = (kind, vol, pan) =>
      play(kind, (vol * options.volume) / 100, pan);
  }
  audio.resume();
}
function jump() {
  if (!altitude) {
    stance = "stand";
    vertical = 4.6;
  }
}
function posture(name) {
  if (!altitude) stance = stance === name ? "stand" : name;
  sprint = false;
}
$("jump").onpointerdown = jump;
$("crouch").onpointerdown = () => posture("crouch");
$("prone").onpointerdown = () => posture("prone");
$("sprint").onpointerdown = () => {
  sprint = !sprint;
  stance = "stand";
};
$("leftFire").onpointerdown = $("fire").onpointerdown;
$("leftFire").onlostpointercapture = $("fire").onlostpointercapture;
$("fire").addEventListener("pointerdown", (e) => {
  if (mode !== "play") return;
  lookID = e.pointerId;
  drag = { x: e.clientX, y: e.clientY };
});
const applyPreferences = preferences(() => {
  if (!renderer || hud.classList.contains("editing")) return;
  renderer.setPixelRatio(
    Math.min(
      devicePixelRatio,
      { low: 0.75, normal: 1.25, high: 2 }[options.quality],
    ),
  );
  renderer.shadowMap.enabled = options.quality !== "low";
  surfaceDetail();
  resize();
});
const onlineHub = initHub(
  (room, saved) => {
    closeCard();
    net = {
      room,

      peers: new Map(),
      reported: new Set(),
      last: performance.now(),
      packs: 0,
      picked: 0,
      landed: new Map(),
      heads: room.players[room.id].heads || 0,
      // Shots stay queued until the server has answered for them.
      queue: [],
      link: cryptoRandomId(),
      motion: createMotion(),
      seq: 0,
      flying: 0,
      applied: 0,
      retryAt: 0,
      shotSeq: room.players[room.id].shotSeq || 0,
      hits: 0,
    };
    start(saved);
    if (mode === "play") sync(net);
    else {
      net = null;
      onlineHub.suspend();
    }
  },
  () => {
    fillScreen();
    prepareAudio();
  },
  () => offerMatch(true),
  openCard,
);
function setupOnline(saved) {
  const { room, peers } = net;
  const local = room.players[room.id];
  player.team = local.team;
  player.uid = room.id;
  player.x = local.x;
  player.z = local.z;
  yaw = local.yaw;
  player.base = local.base || 0;
  player.eye = local.y;
  registerPeers(room);
  time = room.now - room.start;
  if (saved) {
    net.packs = saved.packs;
    net.picked = saved.picked;
    net.hits = local.hits;
    kills = local.kills;
    dealt = local.dealt || 0;
    for (const [id, p] of Object.entries(room.players))
      if (p.death) net.reported.add(id);
    updateOnline(room);
  }
}
function registerPeers(room) {
  for (const [id, v] of Object.entries(room.players)) {
    if (+id === room.id || net.peers.has(id)) continue;
    const b = nextActor();
    Object.assign(b, {
      x: v.x,
      z: v.z,
      team: v.team,
      uid: +id,
      name: v.name,
      hp: v.hp,
      shots: v.shots,
      goal: v,
      base: v.base || 0,
    });
    b.model.position.set(b.x, b.base, b.z);
    b.model.visible = v.hp > 0;
    styleRig(b.model, v.suit, v.finish, v.active);
    net.peers.set(id, b);
  }
  waveIndex = room.wave ?? 0;
}
const followTime = 1 / 30;
function animateRivals(dt) {
  const shown = net.motion.shown(performance.now() / 1000);
  for (const [id, b] of net.peers) {
    if (!b.hp) continue;
    const p = { ...b.goal, ...net.motion.at(+id, shown) },
      weight = 1 - Math.exp(-dt / followTime),
      dx = (p.x - b.x) * weight,
      dz = (p.z - b.z) * weight;
    const before = Math.floor(b.stride);
    b.stride += Math.hypot(dx, dz) / 1.15;
    if (!b.down && before !== Math.floor(b.stride))
      spatialSound("step", b, 26, 0.94);
    b.x += dx;
    b.z += dz;
    b.cd -= dt;
    b.base = p.base || 0;
    b.model.position.set(b.x, Math.max(b.base, p.y - 1.55), b.z);
    b.model.scale.y = Math.min(1, (p.y - b.base + 0.43) / 1.98);
    b.model.rotation.y = p.yaw + pi;
    b.model.children[1].rotation.x = Math.cos(pi * b.stride) * 0.38;
    b.model.children[2].rotation.x = -b.model.children[1].rotation.x;
  }
}
function showServerShot(shooter, v) {
  if (!v.shotFX) return;
  const [start, dir, range, , , , key] = v.shotFX;
  const o = new T.Vector3().fromArray(start),
    d = new T.Vector3().fromArray(dir);
  // Show nearby fire, and distant rounds that pass close to you.
  const along = clamp(
    (player.x - o.x) * d.x + (player.eye - o.y) * d.y + (player.z - o.z) * d.z,
    0,
    range,
  );
  const gap = Math.hypot(
    o.x + d.x * along - player.x,
    o.y + d.y * along - player.eye,
    o.z + d.z * along - player.z,
  );
  if (dist(player, v) > 95 && gap > 8) return;
  launch({ key: key ?? v.slot, o, d, limit: range, shooter });
}
// The server confirms where a bullet struck a player.
function showServerHit(id, v) {
  const before = net.landed.get(id);
  net.landed.set(id, v.landed || 0);
  if (before === undefined || !(v.landed > before)) return;
  const [point, dir, kind, target] = v.hitFX;
  if (target === net.room.id) return;
  const d = new T.Vector3().fromArray(dir);
  impacts.trace(
    new T.Vector3().fromArray(point).addScaledVector(d, -1),
    d,
    1,
    kind,
  );
}
function updateOnline(r) {
  registerPeers(r);
  const p = r.players[r.id];
  const names = (id) => (+id === r.id ? t("YOU") : r.players[id]?.name);
  for (const [id, other] of Object.entries(r.players).sort(
    (a, b) => (a[1].death?.at || 0) - (b[1].death?.at || 0),
  )) {
    if (!other.death || net.reported.has(id)) continue;
    net.reported.add(id);
    const { by, cause } = other.death;
    elimination(names(by), cause, names(id), by === r.id, +id === r.id);
  }
  time = r.now - r.start;
  for (const event of r.events || []) acceptThrow(event);
  charges = p.charges || charges;
  if (p.hp < player.hp || p.armor < armor) {
    damage = 0.55;
    beep(100);
  }
  for (const [id, v] of Object.entries(r.players)) showServerHit(id, v);
  if (p.hits > net.hits) {
    hit = 0.19;
    markHit((p.heads || 0) > net.heads);
  }
  net.heads = p.heads || 0;
  if ((p.dealt || 0) > dealt) countDamage(p.dealt - dealt, true);
  if (p.kills > kills) {
    warning = 2.4;
    beep(1200, 0.3);
  }
  net.hits = p.hits;
  kills = p.kills;
  medkits = p.kits || 0;
  if (
    (p.down || player.down) &&
    Math.hypot(player.x - p.x, player.z - p.z) > 0.45
  ) {
    player.x = p.x;
    player.z = p.z;
    player.base = p.base;
  }
  if (p.down && !player.down) {
    resetInput();
    if (bag.open) closeBag();
  }
  if (!p.down && player.down) stance = "stand";
  player.down = p.down ? p.down - r.start : 0;
  player.progress = p.progress || 0;
  player.hp = p.hp;
  armor = p.armor;
  if (p.picked > net.picked) {
    const extra = p.ammoPacks - net.packs;
    gainPack(extra);
    net.packs = p.ammoPacks;
    net.picked = p.picked;
    pickupText = extra ? packLabel() : t(p.pickup);
    pickupUntil = time + 1.7;
    beep(970, 0.16, 0.11);
    if (!ammo[slot] && options.autoReload) refill();
  }
  for (const i of Object.keys(r.taken)) supplies[i].mesh.visible = false;
  for (const [id, b] of net.peers) {
    const v = r.players[id];
    if (v.shots > b.shots) {
      showServerShot(b, v);
      spatialSound(v.slot % 2 ? "sr" : "ar", b, 65, 0.51);
      b.cd = 1.4;
    }
    b.shots = v.shots;
    b.down = v.down ? v.down - r.start : 0;
    b.progress = v.progress || 0;
    b.hp = v.hp;
    b.goal = v;
    styleRig(b.model, v.suit, v.finish, v.active);
    b.model.visible = v.hp > 0;
  }
  if (!p.hp || r.phase === "over")
    finish(
      r.winner === r.id || (size > 1 && r.winnerTeam === p.team)
        ? 1
        : p.rank || 2,
    );
}
// Send the next update without waiting for the last reply. Slow servers get one at a time.
function nextSync(session) {
  if (net !== session || mode === "over") return;
  clearTimeout(session.timer);
  const { rtt, best } = session;
  const single = rtt == null || session.error || rtt > best * 2 + 60;
  if (session.flying >= (single ? 1 : 2)) return;
  const now = performance.now();
  const people = humans(session.room).length;
  const ready = single
    ? session.last + 65
    : session.sentAt + Math.min(80 + 12 * (people - 2), rtt + 65);
  session.timer = setTimeout(
    () => sync(session),
    Math.max(0, ready - now, session.retryAt - now),
  );
}
async function sync(session) {
  if (net !== session || mode === "over") return;
  // Report each shot's age so the server can place its bullet in flight.
  const shots = session.queue.map(({ fired, ...shot }) => ({
    ...shot,
    age: Math.round(performance.now() - fired) / 1000,
  }));
  const toss = net.toss;
  const sent = (session.sentAt = performance.now());
  session.flying++;
  const seq = ++session.seq;
  try {
    const heal = session.heal;
    const request = api("sync", {
      link: session.link,
      voice: voice.outgoing(),
      seq,
      ping: Math.round(session.rtt ?? 0),
      code: session.room.code,
      round: session.room.start,
      help: mode === "play" ? helpId : null,
      heal,
      toss,
      suit: outfit[0],
      finish: outfit[1],
      active: kit[slot],
      x: toss?.x ?? player.x,
      z: toss?.z ?? player.z,
      base: toss?.base ?? player.base,
      y: toss?.y ?? player.eye ?? 1.55,
      yaw: toss?.yaw ?? yaw,
      shots,
    });
    nextSync(session);
    const r = await request;
    if (net !== session) return;
    const sentUpTo = shots.at(-1)?.n ?? 0;
    session.queue = session.queue.filter((s) => s.n > sentUpTo);
    if (r.left) {
      suspendMatch();
      clearSave(true);
      unavailable();
      return;
    }
    voice.receive(r);
    if (mode === "reconnecting") resume();
    session.error = "";
    session.last = performance.now();
    const sample = session.last - sent;
    session.rtt =
      session.rtt == null ? sample : session.rtt * 0.8 + sample * 0.2;
    session.best = Math.min(session.best ?? sample, sample);
    if (heal && session.heal === heal) session.heal = false;
    if (toss && session.toss === toss) session.toss = null;
    // Replies can overlap. Skip one that is older than the state on screen.
    if (r.now > session.applied) {
      session.applied = r.now;
      session.room = r;
      const local = session.last / 1000;
      session.motion.observe(r.now, local);
      for (const [id, v] of Object.entries(r.players))
        if (+id !== r.id)
          session.motion.add(
            +id,
            (+id > 0 ? v.synced : r.start + (r.botTick || 0)) || 0,
            v,
            local,
          );
      updateOnline(r);
      refreshBag();
    }
    pingMeter(session);
  } catch (e) {
    if (net !== session) return;
    // One lost request is harmless while others still get through.
    if (performance.now() - session.last < 600) {
      session.retryAt = performance.now() + 250;
      return;
    }
    session.retryAt = performance.now() + 750;
    session.error = t("RECONNECTING…");
    pingMeter(session);
    if (mode === "play") {
      mode = "reconnecting";
      resetInput();
      $("netStatus").textContent = session.error;
    }
    if (performance.now() - session.last > 5000) {
      if (saveMatch()) {
        suspendMatch();
        offerMatch(true);
        return;
      }
    }
  } finally {
    session.flying--;
    nextSync(session);
  }
}
const callsigns =
  "Dune Kestrel Flint Ghost Sable Mako Bolt Echo Rook Frost Ridge Nova Vega Axel Ember".split(
    " ",
  );
let killMessage = "",
  lastEvent = "",
  nextFrame = 0,
  frameCount = 0,
  measuredAt = 0;
function elimination(
  killer,
  cause,
  victim,
  personal = false,
  localDeath = false,
) {
  const entry = document.createElement("div");
  const label = document.createElement("b");
  label.textContent = t(cause);
  entry.append(
    (killer || victim) + " ",
    label,
    killer ? " \u2192 " + victim : "",
  );
  if (personal) {
    entry.className = "mine";
    killMessage = ar
      ? "أقصيت " + victim + " باستخدام " + t(cause)
      : "YOU ELIMINATED " + victim + " WITH " + cause;
    warning = 2.4;
  }
  if (localDeath || personal)
    lastEvent = killer
      ? personal
        ? killMessage
        : ar
          ? "أقصاك " + killer + " باستخدام " + t(cause)
          : "ELIMINATED BY " + killer + " WITH " + cause
      : cause === "ZONE"
        ? t("ELIMINATED BY THE ZONE")
        : cause;
  const feed = $("feed");
  feed.prepend(entry);
  if (feed.children.length > 3) feed.lastChild.remove();
  setTimeout(() => entry.remove(), 5200);
}
const humans = (room) =>
  Object.entries(room.players).filter(([id]) => +id > 0);
// Who is in the match, and how well each one is connected.
function drawPlayers(state) {
  const list = $("playerList"),
    present = $("present");
  present.hidden = !state;
  $("hudMic").hidden = $("hudSpeaker").hidden = !state || !voice.supported;
  if (!state) return (list.hidden = true);
  const { room } = state;
  let connected = 0;
  const rows = humans(room).map(([id, p]) => {
    const own = +id === room.id;
    const lost = own ? state.error : room.now - p.seen > 3;
    const ms = own ? state.rtt : p.ping;
    if (p.hp && !lost) connected++;
    return {
      id: +id,
      mic: voice.status(+id).mic,
      talking: voice.talking(+id),
      name:
        (p.team ? "T" + p.team + " · " : "") +
        p.name +
        (own ? " (" + t("YOU") + ")" : ""),
      status: !p.hp
        ? ["LEFT", "DISCONNECTED"].includes(p.death?.cause)
          ? t(p.death.cause)
          : t("OUT")
        : lost
          ? t("NO SIGNAL")
          : (ms ? Math.round(ms) : "--") + " ms",
      color: !p.hp ? "#aab2bd" : pingColor(ms, lost),
    };
  });
  present.lastElementChild.textContent = connected + "/" + rows.length;
  // While the list is closed, it still shows who is talking.
  const full = state.showList ?? room.now - room.start < 8;
  state.full = full;
  const visible = full ? rows : rows.filter((row) => row.talking);
  list.hidden = !visible.length;
  // Pings change constantly, so refresh the text twice a second.
  if (list.hidden || performance.now() < (state.listAt || 0)) return;
  state.listAt = performance.now() + 500;
  updateCard(room, state.rtt);
  list.replaceChildren(
    ...visible.map(({ id, name, status, color, mic, talking }) => {
      const row = document.createElement("div"),
        label = document.createElement("span"),
        value = document.createElement("b");
      row.dataset.id = id;
      label.textContent = name;
      if (mic) {
        const sign = document.createElement("img");
        sign.className = talking ? "voiceSign talking" : "voiceSign";
        sign.src = "mic.svg";
        sign.alt = t("MIC ON");
        label.prepend(sign);
      }
      value.textContent = full ? status : "";
      value.style.color = color;
      row.append(label, value);
      return row;
    }),
  );
}
function togglePlayers() {
  if (!net) return;
  net.showList = !net.full;
  net.listAt = 0;
  drawPlayers(net);
}
$("connection").onpointerdown = togglePlayers;
$("playerList").onpointerdown = (e) => {
  const id = +e.target.closest("[data-id]")?.dataset.id;
  if (!id || !net) return;
  e.preventDefault();
  resetInput();
  openCard(id, net.room, net.rtt);
};
voiceButtons($("hudMic"), $("hudSpeaker"));
// Explain voice in the match too, whenever there is something new to say.
let lastAdvice = "";
setInterval(() => {
  const advice = net ? voiceAdvice() : "";
  if (advice === lastAdvice || (net && mode !== "play")) return;
  lastAdvice = advice;
  if (!advice) return;
  pickupText = advice;
  pickupUntil = time + 4;
}, 500);
const pingColor = (ms, lost) =>
  lost
    ? "#ff7667"
    : !ms
      ? "white"
      : ms <= 80
        ? "#78efaa"
        : ms <= 160
          ? "#ffd264"
          : "#ff7667";
function pingMeter(state) {
  const ms = state?.rtt;
  drawPlayers(state);
  $("ping").textContent = !state
    ? modeLabel(format)
    : state.error
      ? t("OFFLINE")
      : ms == null
        ? "-- ms"
        : Math.round(ms) + " ms";
  $("connection").style.color = state ? pingColor(ms, state.error) : "#e4e7ed";
}

// A single rig is shared by the lobby, bots and online rivals.
const bevel = new T.BoxGeometry(1, 1, 1, 3, 3, 3);
const coords = bevel.attributes.position;
for (let i = 0; i < coords.count; i++) {
  const p = new T.Vector3().fromBufferAttribute(coords, i);
  const q = p.clone().multiplyScalar(2.28).clampScalar(-0.38, 0.38);
  const edge = p.clone().sub(q);
  for (const k of ["x", "y", "z"]) if (Math.abs(p[k]) < 0.49) edge[k] = 0;
  q.add(edge.normalize().multiplyScalar(0.12));
  coords.setXYZ(i, q.x, q.y, q.z);
}
bevel.computeVertexNormals();
// Sculpt irregular cross sections to form cloth, boots and helmet shells.
function profile(rows, sides = 16, folds = 0) {
  const xyz = [],
    uv = [],
    indices = [];
  for (let j = 0; j < rows.length; j++) {
    const [y, w, d, z = 0, x = 0] = rows[j];
    for (let i = 0; i <= sides; i++) {
      const theta = (2 * pi * i) / sides;
      const wrinkle =
        1 +
        folds * (Math.cos(theta * 5 + j * 2) + 0.5 * Math.sin(theta * 3 - j));
      xyz.push(
        x + Math.sin(theta) * w * wrinkle,
        y + folds * 0.2 * Math.sin(theta * 2 + j),
        z + Math.cos(theta) * d * wrinkle,
      );
      uv.push(i / sides, j / (rows.length - 1));
      const a = j * (sides + 1) + i,
        b = a + sides + 1;
      if (i < sides && j < rows.length - 1)
        indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
function fabric() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(256, 256);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const n = 194 + rand() * 45 + ((x + y) % 3 === 0 ? 15 : 0);
      img.data.set([n, n, n, 255], (y * 256 + x) * 4);
    }
  ctx.putImageData(img, 0, 0);
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}
const ellipsoid = new T.SphereGeometry(0.5, 16, 10);
const suitMat = new T.MeshStandardMaterial({
  map: fabric(),
  vertexColors: true,
  roughness: 0.76,
  metalness: 0.13,
});
const upAxis = new T.Vector3(0, 1, 0);
const deltaLimb = new T.Vector3();
function span(segment, start, end) {
  segment.position.copy(start);
  segment.scale.y = deltaLimb.subVectors(end, start).length();
  segment.quaternion.setFromUnitVectors(upAxis, deltaLimb.normalize());
}
function poseCrawl(rig, a, heading, distance, dt) {
  rig.position.set(a.x, a.base, a.z);
  rig.rotation.y = heading;
  const state = rig.userData;
  state.phase = (state.phase || 0) + (distance * 2 * pi) / 0.76;
  state.effort = T.MathUtils.damp(
    state.effort || 0,
    Math.min(1, distance / Math.max(0.001, dt)),
    12,
    dt,
  );
  const sway = Math.sin(state.phase) * state.effort;
  const [body, head] = rig.children;
  body.position.set(
    0.033 * sway,
    0.506 + Math.sin(time * 3) * 0.009 + 0.015 * Math.abs(sway),
    -0.25,
  );
  body.rotation.set(
    1.36 + 0.034 * Math.cos(time * 2),
    0.075 * sway,
    0.036 * sway,
  );
  head.position.set(0, 0.664, 0.4);
  head.rotation.set(0.36 + 0.05 * Math.sin(time * 3), 0.065 * sway, 0);
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    const [upper, fore, thigh, shin, hand, boot] = rig.children.slice(
      2 + i * 6,
      8 + i * 6,
    );
    const reach = 0.177 * sway * s;
    const lift = Math.cos(state.phase) * s * state.effort;
    const shoulder = new T.Vector3(
      0.244 * s,
      0.605 + 0.018 * sway * s,
      0.246 - 0.022 * sway * s,
    );
    const wrist = new T.Vector3(
      0.269 * s,
      0.048 + 0.114 * Math.max(0, lift),
      0.356 + reach,
    );
    // Bend each elbow out and back while keeping the glove planted.
    const axis = wrist.clone().sub(shoulder);
    const bend = Math.sqrt(Math.max(0, 0.332 ** 2 - axis.lengthSq() / 4));
    const elbow = new T.Vector3(0.45 * s, 0, -1)
      .projectOnPlane(axis.normalize())
      .normalize()
      .multiplyScalar(bend)
      .add(shoulder.clone().lerp(wrist, 0.5));
    span(upper, shoulder, elbow);
    span(fore, elbow, wrist);
    hand.position.copy(wrist);
    const hip = new T.Vector3(
      0.12 * s + body.position.x,
      body.position.y,
      -0.25,
    );
    const knee = new T.Vector3(
      0.163 * s,
      0.107 + 0.07 * Math.max(0, -lift),
      -0.089 - reach,
    );
    const ankle = new T.Vector3(
      0.183 * s,
      0.177 + 0.04 * Math.max(0, -lift),
      knee.z - 0.406,
    );
    span(thigh, hip, knee);
    span(shin, knee, ankle);
    boot.position.copy(ankle);
  }
}
let localCrawl;
function crawlView(distance, dt) {
  if (localCrawl) localCrawl.visible = false;
  hud.classList.toggle("crawling", !!player.down);
  if (!player.down) return;
  localCrawl ??= character(scene, true);
  styleRig(localCrawl, outfit[0]);
  poseCrawl(localCrawl, player, yaw + pi, distance, dt);
  const angle = clamp(pitch - 0.32, -1.14, 0.09);
  cam.rotation.set(angle, yaw, 0, "YXZ");
  const back = new T.Vector3(0.34, 0, 1)
    .normalize()
    .applyQuaternion(cam.quaternion);
  const clearance = wall(cam.position, back, 2.65);
  localCrawl.visible = clearance > 1.05;
  if (localCrawl.visible) cam.position.addScaledVector(back, clearance - 0.16);
}
function showCrawlers(dt) {
  for (const b of bots) {
    if (b.crawler) b.crawler.visible = false;
    if (!b.down || !b.hp) continue;
    b.model.visible = false;
    b.crawler ??= character(scene, true);
    const rig = b.crawler;
    rig.visible = true;
    styleRig(rig, b.goal?.suit || 0);
    const distance = Math.min(
      dt * 1.2,
      Math.hypot(rig.position.x - b.x, rig.position.z - b.z),
    );
    poseCrawl(rig, b, b.model.rotation.y, distance, dt);
  }
}
let prototypeRig, crawlTemplate;
function character(parent = scene, crawl = false) {
  const template = crawl ? crawlTemplate : prototypeRig;
  if (template) {
    const copy = template.clone();
    parent.add(copy);
    return copy;
  }
  const g = group(parent),
    body = group(g);
  const ink = 0x171c20,
    carbon = 0x262b2e,
    slate = 0x535958,
    cloth = 0x52504a,
    sand = 0x896e50,
    orange = 0xe95a21;
  function part(c, x, y, z, w, h, d, geo = bevel, target = body) {
    return shape(target, c, x, y, z, w, h, d, geo);
  }
  const form = (c, rows, wrinkles = 0, target = body) =>
    part(c, 0, 0, 0, 1, 1, 1, profile(rows, 20, wrinkles), target);
  function link(c, a, b, w, d = w, geo = ellipsoid) {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b);
    const m = part(
      c,
      ...from.clone().lerp(to, 0.5).toArray(),
      w,
      from.distanceTo(to) + 0.06,
      d,
      geo,
    );
    m.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      to.sub(from).normalize(),
    );
  }
  function combine(group) {
    const list = [];
    for (const m of group.children) {
      m.updateMatrix();
      const geo = m.geometry.clone().applyMatrix4(m.matrix),
        count = geo.attributes.position.count;
      const colors = new Float32Array(count * 3);
      for (let j = 0; j < count; j++) {
        const p = geo.attributes.position;
        const shade =
          0.85 +
          0.15 * Math.max(-1, p.getY(j) % 1) +
          0.09 * Math.sin(p.getY(j) * 46 + p.getX(j) * 21);
        const fabric =
          m.material.color.getHex() === cloth ||
          m.material.color.getHex() === sand;
        const fleck = fabric
          ? 0.78 +
            0.22 * Math.cos(p.getX(j) * 135 + p.getY(j) * 82 + p.getZ(j) * 96)
          : 1;
        m.material.color
          .clone()
          .multiplyScalar(shade * fleck)
          .toArray(colors, j * 3);
      }
      const c = m.material.color.getHex();
      const zone = m.userData.carried
        ? c === orange
          ? 4
          : 3
        : [orange, 0xa93812, 0xcd4e13].includes(c)
          ? 2
          : [cloth, sand, 0x41494a, 0x484944, 0x595449, 0x746047].includes(c)
            ? 1
            : 0;
      geo.setAttribute(
        "paint",
        new T.BufferAttribute(new Float32Array(count).fill(zone), 1),
      );
      geo.setAttribute("color", new T.BufferAttribute(colors, 3));
      list.push(geo);
    }
    group.clear();
    group.add(new T.Mesh(mergeGeometries(list), suitMat));
  }
  if (!crawl)
    for (const s of [-1, 1]) {
      const leg = group(g);
      leg.position.set(s * 0.098, 0.97, 0);
      leg.rotation.z = s * 0.093;
      leg.rotation.y = s * 0.15;
      function gear(c, y, z, w, h, d, x = 0, geo = bevel) {
        return part(c, x, y, z, w, h, d, geo, leg);
      }
      form(
        cloth,
        [
          [-0.79, 0.059, 0.063],
          [-0.764, 0.084, 0.093],
          [-0.71, 0.079, 0.082],
          [-0.67, 0.096, 0.094],
          [-0.6, 0.098, 0.107, -0.012],
          [-0.54, 0.087, 0.089],
          [-0.505, 0.095, 0.094],
          [-0.478, 0.087, 0.096, 0.013],
          [-0.45, 0.097, 0.111, 0.015],
          [-0.42, 0.091, 0.099],
          [-0.39, 0.098, 0.114],
          [-0.34, 0.101, 0.128],
          [-0.28, 0.11, 0.129],
          [-0.2, 0.105, 0.117],
          [-0.15, 0.11, 0.136],
          [-0.045, 0.116, 0.14],
          [0.06, 0.104, 0.123],
          [0.095, 0.057, 0.075],
        ],
        0.048,
        leg,
      );
      gear(ink, -0.235, 0, 0.232, 0.048, 0.266, 0, cylinder);
      gear(sand, -0.237, 0.007, 0.073, 0.175, 0.19, s * 0.105);
      gear(0x604f40, -0.19, 0.01, 0.076, 0.062, 0.201, s * 0.108);
      gear(ink, -0.461, 0.088, 0.159, 0.205, 0.103, 0, ellipsoid);
      gear(0x50493e, -0.458, 0.131, 0.132, 0.146, 0.061);
      gear(slate, -0.451, 0.157, 0.089, 0.089, 0.027);
      for (const y of [-0.513, -0.397])
        gear(carbon, y, 0, 0.2, 0.025, 0.227, 0, cylinder);
      form(
        0x3a302a,
        [
          [-0.941, 0.086, 0.14, 0.046],
          [-0.9, 0.093, 0.15, 0.062],
          [-0.865, 0.084, 0.142, 0.059],
          [-0.84, 0.076, 0.105, 0.027],
          [-0.82, 0.079, 0.094],
          [-0.77, 0.074, 0.087],
          [-0.716, 0.081, 0.096],
          [-0.698, 0.086, 0.093],
          [-0.694, 0, 0],
        ],
        0.012,
        leg,
      );
      gear(ink, -0.938, 0.054, 0.178, 0.056, 0.322);
      gear(carbon, -0.889, 0.154, 0.174, 0.084, 0.145, 0, ellipsoid);
      for (let i = 0; i < 6; i++)
        gear(
          ink,
          -0.855 + i * 0.02,
          0.123 - i * 0.006,
          0.088,
          0.009,
          0.014,
        ).rotation.z = i % 2 ? 0.16 : -0.16;
      for (let i = 0; i < 6; i++)
        gear(0x131517, -0.964, -0.073 + i * 0.05, 0.169, 0.012, 0.029);
      combine(leg);
    }
  form(
    cloth,
    [
      [0.86, 0.12, 0.09],
      [0.92, 0.201, 0.156],
      [1.04, 0.193, 0.145],
      [1.13, 0.181, 0.137],
      [1.24, 0.204, 0.146],
      [1.4, 0.24, 0.157],
      [1.49, 0.251, 0.142],
      [1.55, 0.218, 0.117],
      [1.604, 0.106, 0.094],
      [1.7, 0.075, 0.065],
    ],
    0.029,
  );
  form(carbon, [
    [1.085, 0.188, 0.15],
    [1.105, 0.21, 0.171],
    [1.34, 0.23, 0.192],
    [1.48, 0.235, 0.179],
    [1.54, 0.198, 0.134],
    [1.56, 0.111, 0.087],
  ]);
  part(ink, 0, 1.34, 0.159, 0.337, 0.321, 0.082);
  part(0x484944, 0, 1.396, 0.202, 0.27, 0.14, 0.02);
  for (let i = 0; i < 4; i++)
    part(carbon, 0, 1.343 + i * 0.034, 0.216, 0.258, 0.02, 0.019);
  part(ink, 0, 1.043, 0, 0.435, 0.082, 0.355, cylinder);
  part(sand, 0, 1.042, 0.172, 0.093, 0.067, 0.028);
  part(ink, 0, 1.042, 0.191, 0.056, 0.037, 0.017);
  part(0x534535, 0, 1.332, -0.205, 0.38, 0.517, 0.214);
  part(sand, 0, 1.318, -0.307, 0.312, 0.356, 0.108);
  part(0x342e28, 0, 1.39, -0.366, 0.318, 0.096, 0.033);
  for (let k = -1; k <= 1; k++) {
    part(0x746047, 0.105 * k, 1.194, 0.211, 0.099, 0.192, 0.077);
    part(0x544a3d, 0.105 * k, 1.24, 0.246, 0.092, 0.062, 0.026);
    part(ink, 0.105 * k, 1.212, 0.258, 0.029, 0.068, 0.019);
  }
  for (const s of [-1, 1]) {
    part(sand, s * 0.153, 1.478, 0.13, 0.067, 0.213, 0.071).rotation.z =
      s * 0.16;
    part(carbon, s * 0.159, 1.483, 0.17, 0.067, 0.045, 0.026);
    part(ink, s * 0.091, 1.31, -0.375, 0.034, 0.435, 0.033);
    part(sand, s * 0.194, 1.035, 0.089, 0.091, 0.139, 0.129);
  }
  const headStart = body.children.length;
  // Hood and contoured helmet
  form(
    ink,
    [
      [1.63, 0.063, 0.069],
      [1.68, 0.094, 0.12, 0.012],
      [1.78, 0.119, 0.132, 0.008],
      [1.894, 0.116, 0.13],
      [1.94, 0.074, 0.086],
      [1.97, 0, 0],
    ],
    0.014,
  );
  form(0x41494a, [
    [1.818, 0.134, 0.162, -0.004],
    [1.853, 0.145, 0.171, -0.013],
    [1.895, 0.14, 0.163, -0.016],
    [1.95, 0.118, 0.135, -0.02],
    [1.98, 0.08, 0.1, -0.018],
    [1.998, 0.028, 0.045, -0.01],
    [2, 0, 0],
  ]);
  part(ink, 0, 1.858, 0.038, 0.306, 0.049, 0.345, ellipsoid);
  part(carbon, 0, 1.809, 0.105, 0.273, 0.107, 0.136, ellipsoid);
  for (const s of [-1, 1]) {
    part(
      0xcf6918,
      0.057 * s,
      1.811,
      0.156,
      0.129,
      0.059,
      0.049,
      bevel,
    ).rotation.y = s * 0.34;
    part(
      0xffc37c,
      0.056 * s,
      1.824,
      0.178,
      0.092,
      0.007,
      0.007,
      ellipsoid,
    ).rotation.y = 0.34 * s;
    part(ink, 0.138 * s, 1.78, -0.013, 0.057, 0.137, 0.111, ellipsoid);
    part(slate, 0.163 * s, 1.781, -0.014, 0.023, 0.09, 0.082, ellipsoid);
    part(ink, 0.134 * s, 1.89, -0.026, 0.026, 0.035, 0.162);
    for (let k = 0; k < 3; k++)
      part(slate, 0.15 * s, 1.89, -0.077 + k * 0.045, 0.009, 0.017, 0.017);
  }
  part(carbon, 0, 1.724, 0.106, 0.197, 0.143, 0.123, ellipsoid);
  for (let i = 0; i < 5; i++)
    part(ink, 0, 1.69 + i * 0.014, 0.162, 0.127, 0.01, 0.009, ellipsoid);
  part(ink, 0, 1.922, 0.146, 0.092, 0.084, 0.034);
  part(0x6b6a61, 0, 1.924, 0.162, 0.055, 0.048, 0.021);
  const headEnd = body.children.length;
  for (let i = 0; i < 4; i++) {
    part(
      i % 2 ? 0xa93812 : 0xcd4e13,
      0,
      1.572 + i * 0.022,
      0.013,
      0.369 - i * 0.014,
      0.089,
      0.334,
      ellipsoid,
    ).rotation.z = (i - 1.5) * 0.128;
  }
  link(
    orange,
    [-0.112, 1.624, -0.031],
    [-0.227, 1.454, -0.244],
    0.094,
    0.051,
    bevel,
  );
  link(
    0xc54818,
    [-0.23, 1.46, -0.237],
    [-0.286, 1.198, -0.24],
    0.078,
    0.028,
    bevel,
  );
  if (crawl) {
    const head = group(g);
    for (const m of body.children.slice(headStart, headEnd)) head.add(m);
    combine(body);
    combine(head);
    body.children[0].geometry.translate(0, -0.97, 0);
    head.children[0].geometry.translate(0, -1.64, 0);
    for (const side of [-1, 1]) {
      // Segments are built along local +Y, then aligned between joints.
      for (const [width, color] of [
        [0.184, cloth],
        [0.14, 0x595449],
        [0.228, cloth],
        [0.18, cloth],
      ]) {
        const section = group(g);
        part(color, 0, 0.5, 0, width, 1.32, width * 1.06, ellipsoid, section);
        part(color, 0, 0.35, 0, width * 0.94, 0.65, width, cylinder, section);
        part(
          carbon,
          0,
          0.91,
          0,
          width * 0.88,
          0.34,
          width * 0.93,
          ellipsoid,
          section,
        );
        part(
          width === 0.184 ? orange : ink,
          0,
          0.7,
          0,
          width * 1.02,
          0.09,
          width * 1.04,
          cylinder,
          section,
        );
        if (width === 0.228)
          part(sand, side * 0.105, 0.4, 0, 0.08, 0.4, 0.18, bevel, section);
        combine(section);
      }
      const hand = group(g),
        boot = group(g);
      part(carbon, 0, 0, 0.02, 0.119, 0.078, 0.143, ellipsoid, hand);
      for (let i = 0; i < 4; i++)
        part(
          ink,
          (i - 1.5) * 0.025,
          -0.012,
          0.102,
          0.025,
          0.041,
          0.099 - i * 0.005,
          ellipsoid,
          hand,
        );
      part(
        ink,
        -side * 0.054,
        -0.01,
        0.052,
        0.045,
        0.052,
        0.09,
        ellipsoid,
        hand,
      ).rotation.y = -side * 0.47;
      part(0x493b31, 0, 0, 0, 0.159, 0.156, 0.217, ellipsoid, boot);
      part(0x392e28, 0, -0.048, -0.032, 0.167, 0.215, 0.149, bevel, boot);
      part(ink, 0, -0.045, -0.109, 0.176, 0.262, 0.035, bevel, boot);
      for (let i = 0; i < 5; i++)
        part(
          carbon,
          0,
          -0.144 + 0.047 * i,
          -0.13,
          0.14,
          0.023,
          0.016,
          bevel,
          boot,
        );
      combine(hand);
      combine(boot);
    }
    // Soft contact shadow under the hips and limbs, including on low graphics.
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d"),
      fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, "#140e08aa");
    fade.addColorStop(0.55, "#140e0855");
    fade.addColorStop(1, "#140e0800");
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 64, 64);
    const contact = new T.Mesh(
      new T.PlaneGeometry(1.12, 2),
      new T.MeshBasicMaterial({
        map: new T.CanvasTexture(canvas),
        transparent: true,
        depthWrite: false,
      }),
    );
    contact.rotation.x = -pi / 2;
    contact.position.set(0, 0.016, -0.09);
    g.add(contact);
    crawlTemplate = g.clone();
    return g;
  }
  // Folded sleeves and gloves
  for (const s of [-1, 1]) {
    const shoulder = [s * 0.241, 1.492, 0],
      elbow = [s * 0.321, 1.17, 0.062],
      hand = s === 1 ? [0.104, 1.307, 0.331] : [-0.297, 1.122, 0.329];
    link(cloth, shoulder, elbow, 0.173, 0.185);
    part(cloth, s * 0.245, 1.47, 0.004, 0.174, 0.194, 0.2, ellipsoid);
    part(carbon, 0.288 * s, 1.405, 0.006, 0.112, 0.169, 0.191, ellipsoid);
    part(
      orange,
      0.289 * s,
      1.37,
      0.018,
      0.176,
      0.038,
      0.202,
      cylinder,
    ).rotation.z = 0.21 * s;
    part(carbon, ...elbow, 0.151, 0.161, 0.16, ellipsoid);
    link(0x595449, elbow, hand, 0.147, 0.16);
    const v = new T.Vector3(...hand).sub(new T.Vector3(...elbow)).normalize();
    for (let k = 0; k < 4; k++) {
      const p = new T.Vector3(...elbow).lerp(
        new T.Vector3(...hand),
        0.27 + k * 0.151,
      );
      const band = part(
        k === 3 ? ink : cloth,
        ...p.toArray(),
        0.147 - k * 0.005,
        0.035,
        0.157 - k * 0.007,
        cylinder,
      );
      band.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v);
    }
    part(ink, ...hand, 0.144, 0.117, 0.1, ellipsoid);
    for (let k = 0; k < 4; k++)
      part(
        carbon,
        hand[0] + (k - 1.5) * 0.026,
        hand[1] + 0.014 + k * 0.009,
        hand[2] + 0.036,
        0.026,
        0.072,
        0.043,
        ellipsoid,
      );
  }
  const weapon = group(body);
  weapon.position.set(0, 1.29, 0.293);
  weapon.rotation.z = 0.41;
  const detail = (c, x, y, w, h, d, z = 0) =>
    part(c, x, y, z, w, h, d, bevel, weapon);
  detail(ink, 0.027, 0, 0.565, 0.099, 0.093);
  detail(slate, -0.286, 0, 0.27, 0.088, 0.085);
  detail(ink, -0.482, 0, 0.164, 0.041, 0.043);
  detail(carbon, -0.564, 0, 0.083, 0.052, 0.06);
  detail(slate, 0.332, 0, 0.176, 0.063, 0.054);
  detail(ink, 0.437, -0.033, 0.116, 0.131, 0.082);
  detail(slate, -0.048, -0.108, 0.085, 0.152, 0.064).rotation.z = -0.14;
  detail(ink, 0.128, -0.099, 0.063, 0.12, 0.067);
  detail(orange, -0.171, 0, 0.022, 0.105, 0.103);
  detail(ink, 0.048, 0.077, 0.111, 0.062, 0.071);
  for (let i = 0; i < 14; i++)
    detail(slate, -0.36 + 0.035 * i, 0.053, 0.021, 0.015, 0.078);
  for (let i = 0; i < 7; i++)
    detail(ink, -0.393 + 0.03 * i, 0.006, 0.016, 0.039, 0.01, 0.043);
  weapon.updateMatrix();
  for (const m of [...weapon.children]) {
    m.userData.carried = true;
    m.applyMatrix4(weapon.matrix);
    body.add(m);
  }
  body.remove(weapon);
  combine(body);
  prototypeRig = g.clone();
  return g;
}

function preview() {
  const canvas = $("avatar");
  const stage = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 20);
  const view = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  const model = character(stage);
  styleRig(model, ...wallet.skin, wallet.kit[0]);
  initStore((...args) => styleRig(model, ...args));
  stage.add(new T.HemisphereLight(0xffedd8, 0x997e71, 1.5));
  for (const [x, y, z, c, p] of [
    [-4, 5, 3, 0xffdbb6, 3],
    [4, 2, 2, 0x96c7ff, 1.4],
    [-3, 3, -4, 0xff9a43, 6.2],
  ]) {
    const light = new T.DirectionalLight(c, p);
    light.position.set(x, y, z);
    stage.add(light);
  }
  camera.position.set(0, 1.28, 5);
  camera.lookAt(0, 1.01, 0);
  $("operator").hidden = false;
  lobby.classList.add("live");
  function resizePreview() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    view.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    view.setSize(w, h, false);
    camera.top = Math.max(1.089, (0.94 * h) / w);
    camera.bottom = -camera.top;
    camera.right = (camera.top * w) / h;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resizePreview).observe(canvas);
  resizePreview();
  let angle = -0.34,
    dragging = null,
    prev = 0;
  canvas.onpointerdown = (e) => {
    dragging = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (dragging != null) {
      angle += (e.clientX - dragging) * 0.014;
      dragging = e.clientX;
    }
  };
  canvas.onlostpointercapture = () => (dragging = null);
  canvas.onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight")
      angle += e.key === "ArrowLeft" ? -0.25 : 0.25;
  };
  function paint(now) {
    requestAnimationFrame(paint);
    if (
      mode !== "lobby" ||
      document.hidden ||
      now - prev < (dragging == null ? 33 : 0)
    )
      return;
    prev = now;
    model.rotation.y = angle + 0.038 * Math.sin(now * 0.0009);
    model.children[0].position.y = 0.008 * Math.sin(now * 0.0025);
    view.render(stage, camera);
  }
  requestAnimationFrame(paint);
}
try {
  preview();
} catch (e) {
  console.warn("Character preview unavailable", e);
}
function cryptoRandomId() {
  return [...crypto.getRandomValues(new Uint32Array(3))].join("-");
}
const bag = $("bag"),
  pocketGuns = [...document.querySelectorAll(".bagGun")];
const optics = [t("RED DOT"), t("HOLO"), "2×", "3×", "6×", "8×"];
const power = [1, 1, 2, 3, 6, 8];
let medkits = 0;
const equipped = JSON.parse(localStorage.dustOptics || "[0,4]");
equipped[2] ??= 1;
equipped[3] ??= 3;
const capacity = [30, 5],
  reloadTime = [1.35, 1.9];
function reticle(i, icon = false) {
  const red = "#ff3326",
    line = icon ? "#fbf1e0" : "#15191a";
  const dot =
    '<circle fill="' +
    red +
    '" r="' +
    (icon ? 10 : i < 2 ? 1.65 : 0.83) +
    '"/>';
  if (i === 0) return dot;
  const ring = (radius, width, color) =>
    '<circle fill="none" stroke="' +
    color +
    '" stroke-width="' +
    width +
    '" r="' +
    radius +
    '"/>';
  if (i === 1) return ring(icon ? 48 : 12, icon ? 8 : 1.15, red) + dot;
  const w = icon ? 7 : i >= 4 ? 0.48 : 0.78;
  let marks =
    '<path stroke="' +
    line +
    '" stroke-width="' +
    w +
    '" d="M-97 0H-4 M4 0H97 M0 -97V-4 M0 4V97"/>';
  if (i === 2) marks += ring(icon ? 42 : 18, icon ? 6 : 1.25, red);
  if (i === 3)
    marks +=
      '<path d="M-9 6L0 -2L9 6" fill="none" stroke="' +
      red +
      '" stroke-width="' +
      (icon ? 11 : 2) +
      '"/>';
  if (i >= 4) {
    const gap = i === 4 ? 12 : 8;
    for (let k = gap; k < 67; k += gap) {
      const len = k % (gap * 2) ? 3 : 5;
      marks +=
        '<path stroke="' +
        line +
        '" stroke-width="' +
        w +
        '" d="M-' +
        len +
        " " +
        k +
        "h" +
        len * 2 +
        " M" +
        k +
        " -3v6 M-" +
        k +
        ' -3v6"/>';
    }
    if (i === 5) marks += ring(icon ? 56 : 27, w, line);
  }
  return marks + dot;
}
function applySight() {
  const i = equipped[kit[slot]];
  $("scope").dataset.kind = i;
  $("glass").innerHTML = reticle(i);
  $("opticButton").textContent = optics[i];
  if (gun)
    for (const [id, g] of gun.children.entries()) {
      const group = g.getObjectByName("optics");
      if (group)
        group.children.forEach(
          (m, k) => (m.visible = k === Math.min(2, equipped[id])),
        );
    }
}
function chooseSight(i) {
  equipped[kit[slot]] = i;
  localStorage.dustOptics = JSON.stringify(equipped);
  applySight();
  refreshBag();
  beep(730, 0.06);
}
for (const [i, name] of optics.entries()) {
  const btn = document.createElement("button");
  btn.innerHTML =
    '<svg viewBox="-100 -100 200 200">' +
    (i === 1
      ? '<rect x="-89" y="-71" width="178" height="142" rx="26" stroke="white" stroke-width="12" fill="none"/>'
      : '<circle r="90" fill="none" stroke="white" stroke-width="12"/>') +
    reticle(i, true) +
    "</svg>" +
    name;
  btn.onclick = () => chooseSight(i);
  $("optics").append(btn);
}
pocketGuns.forEach(
  (btn, i) =>
    (btn.onclick = () => {
      switchTo(i);
      refreshBag();
    }),
);
function refreshBag() {
  if (!bag.open) return;
  $("bagMode").textContent = net ? t("MATCH LIVE") : t("SOLO PAUSED");
  $("life").textContent = Math.ceil(player.hp) + " / " + maxHealth;
  $("protection").textContent = Math.ceil(armor);
  $("kits").textContent = ar ? medkits + " من 5" : medkits + " / 5";
  $("heal").disabled = !medkits || player.hp >= maxHealth || !!net?.heal;
  $("manualReload").disabled =
    reload > 0 || ammo[slot] >= capacity[slot] || !reserve[slot];
  $("opticLabel").textContent = weapons[kit[slot]].name + "  /  " + t("SIGHTS");
  for (const [i, btn] of pocketGuns.entries()) {
    btn.classList.toggle("selected", i === slot);
    btn.setAttribute("aria-pressed", i === slot);
    btn.querySelector("small").textContent = optics[equipped[kit[i]]];
    btn.querySelector("strong").textContent = ammo[i] + " / " + reserve[i];
  }
  for (const [i, btn] of [...$("optics").children].entries()) {
    btn.classList.toggle("selected", i === equipped[kit[slot]]);
    btn.setAttribute("aria-pressed", i === equipped[kit[slot]]);
  }
}
function openBag() {
  if (player?.down) return;
  if (mode !== "play") return;
  mode = "inventory";
  resetInput();
  document.exitPointerLock?.();
  bag.showModal();
  refreshBag();
}
function closeBag() {
  if (!bag.open) return;
  bag.close();
  resume();
  if (net && !touch)
    renderer.domElement.requestPointerLock?.()?.catch(() => {});
}
$("bagButton").onclick = openBag;
$("bagClose").onclick = $("bagDone").onclick = closeBag;
bag.oncancel = (e) => {
  e.preventDefault();
  closeBag();
};
$("manualReload").onclick = () => {
  refill();
  closeBag();
};
$("opticButton").onclick = () => chooseSight((equipped[kit[slot]] + 1) % 6);
$("heal").onclick = () => {
  if (!medkits || player.hp >= maxHealth) return;
  if (net) net.heal = cryptoRandomId();
  else {
    medkits--;
    player.hp = Math.min(maxHealth, player.hp + 45);
  }
  beep(850, 0.2);
  refreshBag();
};
function buildViewWeapon(g, variant) {
  const frame = 0x292e33,
    metal = 0x42484c,
    black = 0x13191e,
    wear = 0x747875,
    trim = [0x6e5638, 0x4f5b63, 0x3f5750, 0x643f39][variant];
  const block = (color, x, y, z, w, h, d, parent = g) =>
    shape(parent, color, x, y, z, w, h, d, bevel);
  function tube(parent, c, x, y, z, r, d) {
    const m = shape(parent, c, x, y, z, r, r, d, cylinder);
    m.scale.set(r, d, r);
    m.rotation.x = pi / 2;
  }
  block(frame, 0, -0.002, -0.341, 0.149, 0.148, 0.68);
  block(black, 0, 0.069, -0.36, 0.138, 0.026, 0.675);
  block(metal, 0, 0.002, -0.656, 0.128, 0.118, 0.245);
  tube(g, black, 0, 0.014, -0.81, 0.069, [0.4, 0.62, 0.19, 0.49][variant]);
  tube(g, trim, 0, 0.014, -0.856, 0.08, 0.035);
  for (const side of [-1, 1]) {
    block(metal, 0.073 * side, -0.009, -0.28, 0.019, 0.079, 0.44);
    block(trim, 0.075 * side, 0.039, -0.412, 0.013, 0.016, 0.222);
    block(black, 0.076 * side, -0.004, -0.181, 0.022, 0.039, 0.109);
    for (let j = 0; j < 6; j++)
      block(black, 0.065 * side, 0.016, -0.54 - 0.037 * j, 0.013, 0.046, 0.021);
    for (let j = 0; j < 3; j++)
      shape(
        g,
        wear,
        0.081 * side,
        0.014,
        -0.12 - 0.104 * j,
        0.019,
        0.01,
        0.019,
        cylinder,
      ).rotation.z = pi / 2;
  }
  for (let j = 0; j < 16; j++)
    block(
      j % 2 ? metal : 0x383c40,
      0,
      0.086,
      -0.11 - 0.034 * j,
      0.111,
      0.014,
      0.02,
    );
  block(trim, 0, 0.069, -0.615, 0.146, 0.024, 0.055);
  // Sleeve and glove on the near side
  linkArm(0x45433d, [-0.42, -0.4, 0.03], [-0.15, -0.155, -0.459], 0.227);
  linkArm(black, [-0.18, -0.177, -0.414], [-0.107, -0.097, -0.487], 0.209);
  shape(g, 0x35312b, -0.097, -0.073, -0.536, 0.191, 0.181, 0.235, ellipsoid);
  for (let j = 0; j < 4; j++)
    block(
      0x242323,
      -0.085,
      -0.05,
      -0.485 - 0.042 * j,
      0.098,
      0.117,
      0.039,
    ).rotation.z = -0.26;
  block(0x4a433a, -0.11, 0.002, -0.473, 0.073, 0.081, 0.169).rotation.x = 0.22;
  function linkArm(c, a, b, w) {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b);
    const m = shape(
      g,
      c,
      ...from.clone().lerp(to, 0.5).toArray(),
      w,
      from.distanceTo(to) + 0.12,
      w,
      cylinder,
    );
    m.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      to.sub(from).normalize(),
    );
  }
  if (variant === 2) {
    block(trim, 0, 0.047, -0.479, 0.163, 0.054, 0.137);
    for (const side of [-1, 1])
      block(black, side * 0.081, 0.014, -0.2, 0.014, 0.101, 0.209);
  } else if (variant === 3) {
    for (let j = 0; j < 5; j++)
      tube(g, trim, 0, 0.014, -0.84 - 0.039 * j, 0.085, 0.018);
    block(metal, 0, 0.019, -0.26, 0.168, 0.106, 0.33);
  }
  batch(g);
  const fabrics = [0x45433d, 0x35312b, 0x242323, 0x4a433a];
  for (const m of g.children) {
    const color = m.material.color.getHex();
    if ([trim, frame, metal].includes(color)) {
      m.userData.base = color;
      m.userData.accent = color === trim;
    }
    weaponFinish(m, fabrics.includes(color));
    // Skins recolor each weapon separately.
    m.material.color = m.material.color.clone();
  }
  // Slim the receiver and sights to rifle proportions.
  g.scale.set(0.74, 0.88, 1.06);
  const attachment = group(g);
  attachment.name = "optics";
  for (let type = 0; type < 3; type++) {
    const o = group(attachment);
    block(black, 0, 0.104, -0.354, 0.1, 0.026, 0.13, o);
    if (type === 2) {
      for (const [z, r, d, c] of [
        [-0.353, 0.125, 0.354, frame],
        [-0.527, 0.158, 0.138, black],
        [-0.226, 0.161, 0.086, metal],
        [-0.179, 0.17, 0.067, black],
        [-0.142, 0.145, 0.008, 0x193f4b],
        [-0.137, 0.107, 0.007, 0x225160],
        [-0.133, 0.086, 0.004, 0x11252d],
        [-0.255, 0.165, 0.011, trim],
      ])
        tube(o, c, 0, 0.192, z, r, d);
      shape(o, black, 0, 0.269, -0.339, 0.081, 0.071, 0.081, cylinder);
      shape(o, metal, 0, 0.302, -0.339, 0.084, 0.011, 0.084, cylinder);
    } else {
      const w = type ? 0.07 : 0.05,
        y = type ? 0.226 : 0.206;
      for (const s of [-1, 1])
        block(
          frame,
          s * w,
          (0.121 + y) / 2,
          -0.355,
          0.011,
          y - 0.109,
          0.055,
          o,
        );
      block(frame, 0, y, -0.355, w * 2 + 0.01, 0.011, 0.055, o);
      block(trim, 0, 0.127, -0.317, 0.042, 0.007, 0.008, o);
      if (!type)
        shape(o, 0xff4220, 0, 0.164, -0.352, 0.006, 0.006, 0.006, ellipsoid);
    }
    batch(o);
    for (const m of o.children)
      if (m.material.color.getHex() !== 0xff4220) weaponFinish(m, false);
  }
}
function styleRig(model, suit = 0, finish = 0, key = 0) {
  const code = [suit, finish, key].join(":");
  if (model.userData.appearance === code) return;
  model.userData.appearance = code;
  model.traverse((m) => {
    if (!m.isMesh || !m.geometry.attributes.paint) return;
    const base = m.userData.original || m.geometry;
    m.userData.original = base;
    if (m.geometry !== base) m.geometry.dispose();
    m.geometry = base;
    if (!suit && !finish && !key) return;
    const mesh = base.clone();
    const { paint, color, position } = mesh.attributes;
    const palette = [
      null,
      ...palettes[0][suit].slice(2),
      ...palettes[1][finish].slice(2),
    ].map((c) => new T.Color(c));
    for (let j = 0; j < color.count; j++) {
      const region = paint.getX(j);
      if (!region) continue;
      if (region >= 3 && key) {
        const x = position.getX(j);
        const offset = x * ([1, 1.2, 0.8, 1.09][key] - 1);
        position.setXYZ(
          j,
          x + offset,
          position.getY(j) + 0.42 * offset,
          position.getZ(j),
        );
      }
      if (region <= 2 ? !suit : !finish) continue;
      const c = palette[region];
      const k =
        region === 1
          ? 0.44 + Math.min(0.56, color.getX(j) * 5)
          : region === 3
            ? 0.75
            : 1;
      color.setXYZ(j, c.r * k, c.g * k, c.b * k);
    }
    m.geometry = mesh;
  });
}
function paintView(g, key, finish) {
  for (const m of g.children) {
    if (!m.userData.base) continue;
    m.material.color.set(
      finish ? palettes[1][finish][m.userData.accent ? 3 : 2] : m.userData.base,
    );
  }
}
function gainPack(count) {
  for (let i = 0; i < 2; i++) reserve[i] += capacity[i] * count;
}
function packLabel() {
  return kit
    .map((key, i) => "+" + capacity[i] + " " + weapons[key].name)
    .join(" / ");
}
// Shared arcade effects. Server events use the same elapsed match clock.
let charges = [2, 2],
  throws = [],
  throwAt = -1;
const received = new Set();
const tossButtons = [$("nova"), $("smoke")];
const novaButton = $("nova");
let aimingNova = null;
function beginNova(source) {
  if (
    aimingNova ||
    mode !== "play" ||
    time < 0 ||
    time - throwAt < 0.8 ||
    !charges[0] ||
    net?.toss
  )
    return;
  aimingNova = { source };
  zoom = fire = tap = false;
  novaButton.classList.add("on");
}
function cancelNova() {
  aimingNova = null;
  novaButton.classList.remove("on");
}
function releaseNova(source) {
  if (aimingNova?.source !== source) return;
  cancelNova();
  toss(0);
}
novaButton.onpointerdown = (e) => {
  if (e.button !== 0) return;
  beginNova(e.pointerId);
  if (aimingNova?.source !== e.pointerId) return;
  novaButton.setPointerCapture(e.pointerId);
  aimingNova.x = e.clientX;
  aimingNova.y = e.clientY;
};
novaButton.onpointermove = (e) => {
  if (aimingNova?.source !== e.pointerId || document.pointerLockElement) return;
  look(e.clientX - aimingNova.x, e.clientY - aimingNova.y);
  aimingNova.x = e.clientX;
  aimingNova.y = e.clientY;
};
novaButton.onpointerup = (e) => releaseNova(e.pointerId);
novaButton.onpointercancel = novaButton.onlostpointercapture = (e) => {
  if (aimingNova?.source === e.pointerId) cancelNova();
};
$("smoke").onpointerdown = () => toss(1);
function discardThrow(e) {
  scene.remove(e.art);
  e.art.traverse((m) => {
    if (m.isSprite) m.material.dispose();
    else if (m.isMesh) {
      m.geometry.dispose();
      m.material.dispose();
    }
  });
}
function resetThrows() {
  for (const event of throws) discardThrow(event);
  throws = [];
  received.clear();
  charges = [2, 2];
  throwAt = -1;
  $("haze").hidden = true;
  $("novaTimer").hidden = $("throwGuide").hidden = true;
}
function toss(kind) {
  if (player.down || helpId != null) return;
  if (aimingNova) return;
  if (
    mode !== "play" ||
    time < 0 ||
    time - throwAt < 0.8 ||
    !charges[kind] ||
    net?.toss
  )
    return;
  throwAt = time;
  zoom = fire = tap = false;
  const id = cryptoRandomId();
  if (net) {
    net.toss = {
      id,
      kind,
      yaw,
      pitch,
      x: player.x,
      z: player.z,
      base: player.base,
      y: player.eye ?? 1.55,
    };
    return;
  }
  charges[kind]--;
  acceptThrow({ id, kind, at: time, ...landing(kind) });
}
function landing(kind) {
  const d = new T.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const length = Math.max(
    0,
    wall(
      new T.Vector3(player.x, player.base + 1, player.z),
      d,
      kind ? 9 : clamp(21 + 22 * pitch, 2, 25),
    ) - 0.4,
  );
  return {
    yaw,
    base: player.base,
    sy: player.eye ?? 1.55,
    sx: player.x,
    sz: player.z,
    x: player.x + d.x * length,
    z: player.z + d.z * length,
  };
}
let vaporMap;
function cloudTexture() {
  if (vaporMap) return vaporMap;
  const c = document.createElement("canvas");
  c.width = c.height = 192;
  const ctx = c.getContext("2d");
  let seed = 413;
  const noise = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 220; i++) {
    const theta = noise() * pi * 2,
      d = noise() * 69;
    const x = 96 + Math.cos(theta) * d,
      y = 96 + Math.sin(theta) * d,
      r = 12 + noise() * 32;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, "rgba(255,255,255,.31)");
    gradient.addColorStop(1, "rgba(219,227,235,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 192, 192);
  }
  vaporMap = new T.CanvasTexture(c);
  return vaporMap;
}
function acceptThrow(event) {
  if (received.has(event.id)) return;
  received.add(event.id);
  const art = group(scene);
  const orb = new T.Mesh(
    new T.IcosahedronGeometry(0.145, 1),
    new T.MeshBasicMaterial({ color: event.kind ? 0xbbfaff : 0xff7c20 }),
  );
  art.add(orb);
  const ring = new T.Mesh(
    new T.RingGeometry(0.94, 1, 48),
    new T.MeshBasicMaterial({
      color: event.kind ? 0xc4f4ff : 0xff8335,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -pi / 2;
  ring.position.set(event.x, (event.base || 0) + 0.09, event.z);
  art.add(ring);
  const cloud = group(art);
  cloud.position.set(event.x, (event.base || 0) + 0.8, event.z);
  for (let i = 0; i < (event.kind ? 15 : 9); i++) {
    const angle = 2.4 * i,
      offset = i ? 1.8 + (i % 4) * 0.48 : 0;
    const puff = new T.Sprite(
      new T.SpriteMaterial({
        map: cloudTexture(),
        color: event.kind
          ? [0x808990, 0xadb4ba, 0xc0c7cb][i % 3]
          : [0xff8a24, 0xff5531, 0xffe8a9][i % 3],
        rotation: angle,
        transparent: true,
        depthWrite: false,
      }),
    );
    puff.scale.setScalar(6.5 + (i % 3) * 0.6);
    puff.position.set(
      Math.sin(angle) * offset,
      (i % 3) * 0.75,
      Math.cos(angle) * offset,
    );
    cloud.add(puff);
  }
  throws.push({ ...event, art, orb, ring, cloud });
}
function obscured(a, b) {
  return throws.some((e) => {
    if (Math.abs((e.base || 0) - a.base) > 2.4) return false;
    if (!e.kind || time - e.at < 1.2 || time - e.at > 8.6) return false;
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const t = clamp(
      ((e.x - a.x) * dx + (e.z - a.z) * dz) / (dx * dx + dz * dz || 1),
      0,
      1,
    );
    return Math.hypot(a.x + t * dx - e.x, a.z + t * dz - e.z) < 4.8;
  });
}
function updateThrows(dt) {
  let fog = 0;
  for (const [i, button] of tossButtons.entries()) {
    button.querySelector("strong").textContent = charges[i];
    button.disabled =
      !charges[i] || time < 0 || time - throwAt < 0.8 || !!net?.toss;
  }
  throws = throws.filter((e) => {
    const age = time - e.at,
      burst = age - (e.delay ?? (e.kind ? 1.2 : 8));
    const t = clamp(age / 0.92, 0, 1);
    flightPoint(e, t, e.orb.position);
    e.orb.visible = burst < 0;
    e.ring.scale.setScalar(
      burst < 0 ? 1 + 0.24 * Math.sin(age * 15) : Math.min(6, burst * 15),
    );
    e.ring.material.opacity = burst < 0 ? 0.8 : Math.max(0, 1 - burst * 1.4);
    e.cloud.visible = burst >= 0;
    if (burst < 0) return true;
    if (!e.played) {
      e.played = true;
      spatialSound(e.kind ? "hiss" : "nova", e, 50, 0.93);
      if (!net && !e.kind) {
        for (const target of actors) {
          const r = Math.hypot(dist(e, target), target.base - (e.base || 0));
          if (!target.hp || r >= 6) continue;
          const d = new T.Vector3(
            target.x - e.x,
            target.base - (e.base || 0),
            target.z - e.z,
          );
          if (wall(new T.Vector3(e.x, (e.base || 0) + 0.8, e.z), d, 1) < 1)
            continue;
          hurt(target, Math.round(115 * (1 - r / 6)), player, "NOVA");
          if (target !== player) hit = 0.18;
        }
      }
    }
    const opacity = e.kind
      ? Math.min(1, burst * 2, 8.3 - burst)
      : 1 - burst / 0.7;
    if (opacity <= 0 && burst > 0.01) {
      discardThrow(e);
      return false;
    }
    e.cloud.rotation.y += dt * 0.12;
    e.cloud.scale.setScalar(
      e.kind ? Math.min(1, burst * 2) : Math.min(1.15, 0.23 + burst * 2.3),
    );
    for (const p of e.cloud.children) {
      p.material.opacity = opacity * (e.kind ? 0.9 : 0.94);
      p.material.rotation += dt * 0.18;
    }
    if (e.kind && Math.abs((e.base || 0) - player.base) < 2.4)
      fog = Math.max(fog, opacity * clamp((5.6 - dist(player, e)) / 2, 0, 1));
    return true;
  });
  drawNovaGuide();
  $("haze").hidden = fog <= 0;
  $("haze").style.opacity = fog;
}
// The held preview and flying orb sample the same curve.
function flightPoint(e, t, out) {
  const remaining = 1 - t;
  const length = Math.hypot(e.x - e.sx, e.z - e.sz);
  const side = e.kind ? 0 : 0.42 * remaining;
  const lift = e.kind ? 3.8 : Math.min(3.8, length * 0.16);
  const end = (e.base || 0) + 0.18;
  const start = e.kind ? (e.base || 0) + 1.43 : (e.sy ?? 1.55) - 0.34;
  return out.set(
    e.sx + (e.x - e.sx) * t + side * Math.cos(e.yaw || 0),
    end + (start - end) * remaining + lift * Math.sin(pi * t),
    e.sz + (e.z - e.sz) * t - side * Math.sin(e.yaw || 0),
  );
}
const guideCanvas = $("throwGuide"),
  guidePen = guideCanvas.getContext("2d"),
  screenPoint = new T.Vector3();
function drawNovaGuide() {
  $("reticle").hidden = !!aimingNova;
  const live = throws.filter((e) => !e.kind && !e.played);
  const mine = live.filter((e) => !net || e.owner === net.room.id);
  const timer = $("novaTimer");
  timer.hidden = !aimingNova && !mine.length;
  if (!timer.hidden) {
    const remaining = mine.map((e) =>
      Math.ceil(Math.max(0, e.at + (e.delay ?? 8) - time)),
    );
    timer.textContent = aimingNova
      ? t("NOVA   /   RELEASE TO THROW   ·   8s")
      : (ar ? "نوفا  /  " : "NOVA   /   ") +
        remaining.map((n) => n + (ar ? " ث" : "s")).join("   ·   ");
    timer.classList.toggle(
      "urgent",
      !aimingNova && remaining.some((n) => n <= 3),
    );
  }
  guideCanvas.hidden = !aimingNova && !live.length;
  if (guideCanvas.hidden) return;
  const w = innerWidth,
    h = innerHeight,
    pixel = Math.min(2, devicePixelRatio);
  if (
    guideCanvas.width !== Math.round(w * pixel) ||
    guideCanvas.height !== Math.round(h * pixel)
  ) {
    guideCanvas.width = Math.round(w * pixel);
    guideCanvas.height = Math.round(h * pixel);
  }
  const c = guidePen;
  c.setTransform(pixel, 0, 0, pixel, 0, 0);
  c.clearRect(0, 0, w, h);
  c.lineJoin = c.lineCap = "round";
  function project(v) {
    v.project(cam);
    if (v.z > 1 || v.z < -1) return false;
    v.x = (v.x + 1) * w * 0.5;
    v.y = (1 - v.y) * h * 0.5;
    return true;
  }
  function arc(e) {
    c.beginPath();
    let started = false;
    for (let j = 0; j <= 90; j++) {
      const p = flightPoint(e, j / 90, screenPoint);
      if (!project(p)) {
        started = false;
        continue;
      }
      if (started) c.lineTo(p.x, p.y);
      else c.moveTo(p.x, p.y);
      started = true;
    }
    c.strokeStyle = "#251003aa";
    c.lineWidth = 6;
    c.stroke();
    c.strokeStyle = "#ffad19";
    c.lineWidth = 3.5;
    c.stroke();
    c.setLineDash([5, 10]);
    c.lineDashOffset = -time * 30;
    c.strokeStyle = "#fff4b2";
    c.lineWidth = 2;
    c.stroke();
    c.setLineDash([]);
  }
  function marker(e, text, urgent) {
    const p = screenPoint.set(e.x, (e.base || 0) + 0.18, e.z);
    if (!project(p)) return;
    const x = clamp(p.x, 28, w - 28),
      y = clamp(p.y, 38, h - 20);
    const color = urgent ? "#ff664c" : "#ffbe35";
    c.beginPath();
    c.arc(x, y, 9, 0, 2 * pi);
    c.strokeStyle = "#241808";
    c.lineWidth = 5;
    c.stroke();
    c.strokeStyle = color;
    c.lineWidth = 2.5;
    c.stroke();
    c.beginPath();
    c.arc(x, y, 3, 0, 2 * pi);
    c.fillStyle = color;
    c.fill();
    c.font = ar ? "bold 13px Cairo" : "bold 13px sans-serif";
    c.textAlign = "center";
    const width = c.measureText(text).width + 14;
    c.fillStyle = "#10141aee";
    c.fillRect(x - width / 2, y - 35, width, 20);
    c.fillStyle = color;
    c.fillText(text, x, y - 20);
  }
  for (const e of live) {
    const own = !net || e.owner === net.room.id;
    if (!own && dist(player, e) > 10) continue;
    if (own && time - e.at < 0.92) arc(e);
    const seconds = Math.ceil(e.at + (e.delay ?? 8) - time);
    marker(e, seconds + (ar ? " ث" : "s"), seconds <= 3 || !own);
  }
  if (aimingNova) {
    const e = landing(0);
    arc(e);
    marker(e, Math.round(dist(player, e)) + (ar ? " م" : " m"), false);
  }
}

// Online world state stays on the server. Solo saves only simulation data, never WebGL objects.
const recovery = $("recovery");
const saveKey = (online) => (online ? "dustOnlineRound" : "dustSoloRound");
function readSave(online) {
  try {
    const data = JSON.parse(localStorage.getItem(saveKey(online)));
    return data?.version === 1 ? data : null;
  } catch {
    return null;
  }
}
function updateResumeLabels() {
  $("soloLabel").textContent = readSave(false)
    ? t("RESUME")
    : selectedMode() === "solo"
      ? t("PLAY SOLO")
      : ar
        ? "لعب محلي"
        : "OFFLINE";
  $("onlineLabel").textContent = readSave(true) ? t("REJOIN") : t("ONLINE");
}
function clearSave(online) {
  localStorage.removeItem(saveKey(online));
  updateResumeLabels();
}
function saveMatch() {
  if (
    !player?.hp ||
    !["play", "paused", "inventory", "reconnecting"].includes(mode)
  )
    return;
  const data = {
    version: 1,
    map: large ? "erangle" : "canyon",
    roundKey,
    format,
    kit,
    outfit,
    ammo,
    reserve,
    slot,
    reload,
    cool,
    stance,
    pitch,
    throwAt,
  };
  if (net) {
    Object.assign(data, {
      round: net.room.start,
      code: net.room.code,
      packs: net.packs,
      picked: net.picked,
    });
  } else {
    Object.assign(data, {
      time,
      yaw,
      altitude,
      vertical,
      player,
      kills,
      dealt,
      medkits,
      armor,
      charges,
      waveIndex,
      bots: bots.map(
        ({
          x,
          z,
          base,
          hp,
          cd,
          turn,
          stride,
          side,
          drop,
          down,
          by,
          cause,
          progress,
        }) => ({
          down,
          by,
          cause,
          progress,
          x,
          z,
          base,
          hp,
          cd,
          turn,
          stride,
          side,
          dropped: !!drop?.mesh.visible && drop.mesh.parent === root,
        }),
      ),
      taken: supplies.flatMap((item, i) =>
        !item.drop && !item.mesh.visible ? [i] : [],
      ),
      events: throws.map(({ art, orb, ring, cloud, ...event }) => event),
    });
  }
  try {
    localStorage.setItem(saveKey(!!net), JSON.stringify(data));
    return true;
  } catch (err) {
    console.warn("Match checkpoint unavailable", err);
  }
}
function restoreKit(s) {
  roundKey = s.roundKey;
  ammo = s.ammo;
  reserve = s.reserve;
  cool = s.cool;
  reload = s.reload;
  stance = s.stance;
  pitch = s.pitch;
  throwAt = s.throwAt;
}
function restoreSolo(s) {
  Object.assign(player, s.player);
  time = s.time;
  yaw = s.yaw;
  altitude = s.altitude;
  vertical = s.vertical;
  kills = s.kills;
  dealt = s.dealt || 0;
  armor = s.armor;
  medkits = s.medkits;
  charges = s.charges;
  waveIndex = s.waveIndex;
  for (const [i, data] of s.bots.entries()) {
    const b = bots[i];
    Object.assign(b, data);
    b.turn = 0;
    b.model.visible = b.hp > 0;
    b.model.position.set(b.x, b.base, b.z);
    if (data.dropped) dropLoot(b);
  }
  for (const index of s.taken)
    if (supplies[index]) supplies[index].mesh.visible = false;
  for (const event of s.events) acceptThrow(event);
}
$("saveExit").onclick = () => {
  if (saveMatch()) suspendMatch();
  else $("saveExit").textContent = t("Save failed. Free device storage.");
};
function suspendMatch() {
  closeCard();
  if (net) onlineHub.suspend();
  net = null;
  mode = "lobby";
  document.exitPointerLock?.();
  panel.close();
  bag.close();
  resetInput();
  $("netStatus").textContent = "";
  hud.hidden = true;
  lobby.hidden = false;
  updateResumeLabels();
}
function unavailable() {
  dialog(
    t("DISCONNECTED"),
    t("This match is no longer available."),
    t("OK"),
    () => {},
    false,
  );
}
function offerMatch(online) {
  const saved = readSave(online);
  if (!saved || mode !== "lobby") return false;
  const join = $("rejoinMatch"),
    discard = $("discardMatch");
  $("savedMap").textContent =
    mapName(saved.map) +
    " · " +
    (online ? t("ONLINE") + " · " : "") +
    modeLabel(saved.format);
  $("savedInfo").textContent = online
    ? t(
        "The match continues while you are away. Rejoin within two minutes of losing connection if you are still alive.",
      )
    : t("Your solo match is paused on this device.");
  $("recoveryError").textContent = "";
  function busy(value) {
    join.disabled = discard.disabled = $("later").disabled = value;
    join.textContent = value ? t("REJOINING…") : t("REJOIN");
  }
  busy(false);
  recovery.oncancel = (e) => {
    if (join.disabled) e.preventDefault();
  };
  $("later").onclick = () => recovery.close();
  async function proceed(leave) {
    if (leave && !confirm(t("Leave this match permanently?"))) return;
    if (!online) {
      recovery.close();
      if (leave) clearSave(false);
      else start(saved);
      return;
    }
    busy(true);
    try {
      if (!leave) {
        fillScreen();
        prepareAudio();
      }
      const entered = await onlineHub.reconnect(saved, leave);
      recovery.close();
      if (!entered) {
        clearSave(true);
        if (!leave) unavailable();
      }
    } catch (err) {
      $("recoveryError").textContent = t(
        "Reconnect to the server and try again.",
      );
    } finally {
      busy(false);
    }
  }
  join.onclick = () => proceed(false);
  discard.onclick = () => proceed(true);
  recovery.showModal();
  return true;
}
setInterval(saveMatch, 1000);
window.addEventListener("pagehide", saveMatch);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) saveMatch();
});
updateResumeLabels();
if (!document.querySelector("dialog[open]"))
  offerMatch(true) || offerMatch(false);
