// Zone start in seconds and cumulative entrants, including human players.
export const waves = [
  [0, 50],
  [45, 70],
  [120, 85],
  [195, 95],
  [270, 100],
];
// Deterministic world coordinates. export-erangle.mjs writes the PHP collision snapshot.
export const villages = [
  [0, 285, "Windmill Vale", "وادي الطواحين"],
  [-240, 260, "Westhaven", "المرفأ الغربي"],
  [240, 235, "Goldfields", "الحقول الذهبية"],
  [0, 0, "Crossroads", "المفترق"],
  [-240, 0, "Oakridge", "تل البلوط"],
  [240, 0, "Highbank", "الضفة العليا"],
  [0, -265, "Northstead", "المزارع الشمالية"],
  [-240, -230, "Pinewood", "غابة الصنوبر"],
  [240, -275, "Eastwatch", "المرصد الشرقي"],
];
export const roads = [
  ...[-240, 0, 240].map((x) => [
    [x, -412],
    [x, 412],
  ]),
  [
    [-400, 0],
    [400, 0],
  ],
  [
    [-375, 245],
    [-240, 260],
    [0, 285],
    [240, 235],
    [375, 220],
  ],
  [
    [-380, -215],
    [-240, -230],
    [0, -265],
    [240, -275],
    [377, -227],
  ],
];
export function randomStream(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
export function layout() {
  const random = randomStream(7563),
    boxes = [],
    items = [],
    trees = [],
    homes = [],
    mills = [],
    silos = [],
    fences = [],
    bales = [];
  const spawns = [
    [0, 329],
    [240, 278],
    [-240, 303],
    [0, -222],
    [240, -232],
    [-240, -187],
    [240, 43],
    [-240, 43],
  ];
  function solid(x, y, z, w, h, d) {
    boxes.push([
      x - w / 2,
      y - h / 2,
      z - d / 2,
      x + w / 2,
      y + h / 2,
      z + d / 2,
    ]);
  }
  function cottage(x, z, floors = 1) {
    const walls = [],
      slabs = [],
      steps = [];
    for (let level = 0; level < floors; level++) {
      const base = level * 3.6;
      function part(dx, y, dz, w, h, d) {
        solid(x + dx, base + y, z + dz, w, h, d);
        walls.push([x + dx, base + y, z + dz, w, h, d]);
      }
      for (const s of [-1, 1]) {
        part(4.85 * s, 1.8, 0, 0.3, 3.6, 7.6);
        if (level) part(0, 0.5, s * 3.9, 2, 1, 0.25);
        part(0, 3.1, s * 3.9, 10, 1, 0.25);
        for (const k of [-1, 1]) {
          part(k * 1.55, 1.3, s * 3.9, 1.1, 2.6, 0.25);
          part(k * 4.55, 1.3, s * 3.9, 0.9, 2.6, 0.25);
          part(k * 3.1, 0.5, s * 3.9, 2, 1, 0.25);
        }
      }

      if (level === floors - 1) solid(x, base + 3.64, z, 10, 0.12, 8);
      else {
        // Floor opening on the west side with landings at both ends.
        for (const [dx, dz, w, d] of [
          [1.3, 0, 7.4, 8],
          [-3.7, 3, 2.6, 2],
          [-3.7, -3, 2.6, 2],
        ]) {
          const slab = [x + dx, base + 3.52, z + dz, w, 0.16, d];
          slabs.push(slab);
          solid(...slab);
        }
        for (let i = 0; i < 20; i++) {
          const stair = [
            x - 3.55,
            base + 0.09 + i * 0.18,
            z + 1.9 - i * 0.2,
            2.3,
            0.18,
            0.2,
          ];
          steps.push(stair);
          solid(...stair);
        }
      }
      if (!level)
        items.push(
          [x, z + 1.8, 0],
          [x - (floors > 1 ? 1.35 : 3), z - 1, 1],
          [x + 3, z, 2],
        );
      else items.push([x + 2.7, z - 1, level, base], [x, z + 1, 0, base]);
    }
    homes.push({ x, z, walls, slabs, steps, floors });
  }
  for (const [district, [x, z]] of villages.entries()) {
    for (const s of [-1, 1]) {
      for (const k of [-1, 1]) {
        cottage(x + s * 14, z + k * 18, k === 1 ? (s > 0 ? 3 : 2) : 1);
        fences.push([x + s * 9, z + k * 25, 6], [x + s * 19, z + k * 25, 6]);
        for (const dx of [9, 19])
          solid(x + s * dx, 0.57, z + k * 25, 6, 1.14, 0.16);
      }
      cottage(
        x + s * (34 + (district % 4) * 3),
        z + s * (18 + (district % 3) * 5),
      );
      for (
        let i = 0;
        i < (district % 3 === 1 ? 0 : district % 3 === 2 ? 2 : 1);
        i++
      ) {
        const sx = x + s * (40 + 7 * i),
          sz = z - s * 27;
        silos.push([sx, sz]);
        solid(sx, 5, sz, 5, 10, 5);
      }
    }
    mills.push([x - 28, z - 41, district % 3]);
    solid(x - 28, 6, z - 41, 5, 12, 5);
    items.push([x - 3.2, z + 38, 0], [x + 3.3, z + 35, 1], [x - 28, z - 36, 2]);
  }
  function clear(x, z) {
    if (
      Math.hypot(x, z) > 493 ||
      villages.some(([a, b]) => Math.abs(x - a) < 55 && Math.abs(z - b) < 50)
    )
      return false;
    for (const path of roads)
      for (let i = 1; i < path.length; i++) {
        const [a, b] = path[i - 1],
          [u, v] = path[i],
          dx = u - a,
          dz = v - b;
        const t = Math.max(
          0,
          Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)),
        );
        if (Math.hypot(x - a - t * dx, z - b - t * dz) < 7) return false;
      }
    return true;
  }
  for (let i = 0; i < 115; i++) {
    const a = random() * 960 - 480,
      b = random() * 960 - 480;
    for (let k = 0; k < 24; k++) {
      const x = Math.round(a + random() * 80 - 40),
        z = Math.round(b + random() * 80 - 40);
      if (
        !clear(x, z) ||
        trees.some(([u, v]) => (u - x) ** 2 + (v - z) ** 2 < 23)
      )
        continue;
      trees.push([x, z, 7 + random() * 8, i % 3 === 0]);
    }
  }
  for (const [x, z] of villages) {
    for (const s of [-1, 1])
      for (const [a, b] of [
        [7, 33],
        [23, 28],
        [8, -30],
        [30, 13],
        [24, -14],
        [7, -42],
        [31, 42],
      ])
        trees.push([x + s * a, z + b, 8 + random() * 5, s === 1 && a === 23]);
  }
  for (const [x, z] of trees) solid(x, 3, z, 0.65, 6, 0.65);
  for (let i = 0; i < 200; i++) {
    const x = Math.round(random() * 940 - 470),
      z = Math.round(random() * 940 - 470);
    if (
      !clear(x, z) ||
      trees.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < 16)
    )
      continue;
    bales.push([x, z]);
    solid(x, 1, z, 2.2, 2, 2);
  }
  return { boxes, items, spawns, homes, trees, mills, silos, fences, bales };
}

// Select the connected storey, including the flight directly above a return flight.
export function floorHeight(homes, x, z, previous = 0) {
  for (const h of homes) {
    const dx = x - h.x,
      dz = z - h.z;
    if (h.floors < 2 || Math.abs(dx) > 5 || Math.abs(dz) > 4) continue;
    const stairs = dx < -2.4 && Math.abs(dz) < 2;
    const rise = stairs ? (2 - dz) * 0.9 : 0;
    const n = Math.max(
      0,
      Math.min(
        h.floors - (stairs ? 2 : 1),
        Math.round((previous - rise) / 3.6),
      ),
    );
    return n * 3.6 + rise;
  }
  return 0;
}
