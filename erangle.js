import * as T from "./three.js";
import { layout, roads, villages, randomStream } from "./erangle-layout.js";
import { crown, softFoliage } from "./realism.js";
const tau = 2 * Math.PI;
function canvas(n) {
  const c = document.createElement("canvas");
  c.width = c.height = n;
  return c.getContext("2d");
}
function texture(ctx) {
  const tex = new T.CanvasTexture(ctx.canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
function landscape(data, rng) {
  const c = canvas(2048);
  c.translate(1024, 1024);
  c.scale(2, 2);
  c.fillStyle = "#728745";
  c.fillRect(-512, -512, 1024, 1024);
  for (let i = 0; i < 650; i++) {
    const x = rng() * 1024 - 512,
      z = rng() * 1024 - 512;
    c.fillStyle = ["#a4ab543d", "#48643748", "#84934366", "#788d3644"][i % 4];
    c.beginPath();
    c.ellipse(x, z, 24 + rng() * 58, 20 + rng() * 30, rng() * 6, 0, tau);
    c.fill();
  }
  for (let x = -480; x < 460; x += 80)
    for (let z = -480; z < 460; z += 80) {
      if (rng() < 0.46) continue;
      c.fillStyle = ["#b1a555", "#ac9741", "#849752", "#94a453"][
        Math.floor(rng() * 4)
      ];
      c.fillRect(x + 3, z + 3, 74, 74);
      c.fillStyle = "#513d1929";
      for (let i = 0; i < 74; i += 2) c.fillRect(x + 3 + i, z + 3, 0.65, 74);
    }
  for (const [x, z] of villages) {
    c.fillStyle = "#85944d";
    c.fillRect(x - 52, z - 43, 104, 92);
  }
  function line(points, width, color) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineJoin = "round";
    c.stroke();
  }
  for (const { x, z } of data.homes) {
    c.fillStyle = "#a29870";
    c.fillRect(x - 6, z - 5, 12, 10);
    const dir = Math.sign(Math.round(z / 120) * 120 - z);
    line(
      [
        [x, z],
        [x, z + dir * 9],
        [Math.round(x / 240) * 240, z + dir * 9],
      ],
      2.5,
      "#baaa80",
    );
  }
  for (const path of roads) line(path, 11, "#aba17c");
  for (const path of roads) line(path, 8.4, "#555958");
  for (const path of roads) line(path, 7.4, "#ceccae");
  for (const path of roads) line(path, 6.9, "#575b5b");
  c.setLineDash([3, 5]);
  for (const path of roads) line(path, 0.27, "#dfc879");
  c.setLineDash([]);
  for (const { x, z } of data.homes) {
    for (let j = 0; j < 6; j++) {
      c.fillStyle = "#261f1410";
      c.fillRect(x - 5 - j * 0.25, z - 4 - j * 0.25, 10 + j * 0.5, 8 + j * 0.5);
    }
  }
  for (const [x, z, h] of data.trees) {
    c.fillStyle = "#1a312c58";
    c.beginPath();
    c.ellipse(x - h * 0.16, z + h * 0.12, h * 0.34, h * 0.23, -0.5, 0, tau);
    c.fill();
  }
  const chart = canvas(1024);
  chart.drawImage(c.canvas, 0, 0, 1024, 1024);
  chart.translate(512, 512);
  for (const { x, z } of data.homes) {
    chart.fillStyle = "#392b24";
    chart.fillRect(x - 6, z - 5, 12, 10);
    chart.fillStyle = "#de9662";
    chart.fillRect(x - 5, z - 4, 10, 8);
  }
  const detail = canvas(512);
  detail.fillStyle = "#b0b0b0";
  detail.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 48000; i++) {
    detail.fillStyle = i % 2 ? "#31260759" : "#fffddd73";
    detail.fillRect(rng() * 512, rng() * 512, 1 + rng() * 3, 1 + rng() * 2);
  }
  const grain = new T.CanvasTexture(detail.canvas);
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.anisotropy = 4;
  const mat = new T.MeshLambertMaterial({ map: texture(c) });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: grain };
    shader.fragmentShader =
      "uniform sampler2D grain;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
     float fleck=texture2D(grain,vMapUv*176.).r;
     float mottling=texture2D(grain,vMapUv*18.).r;
     diffuseColor.rgb*=clamp(.98+1.6*(fleck-.67)+.83*(mottling-.67),.35,1.6);`,
      );
  };
  const ground = new T.Mesh(new T.CircleGeometry(512, 180), mat);
  ground.rotation.x = -Math.PI / 2;
  return { ground, chart: chart.canvas };
}
function canopy(random) {
  const c = canvas(256);
  for (let i = 0; i < 240; i++) {
    const a = random() * tau,
      r = Math.sqrt(random()) * 101,
      x = 128 + Math.cos(a) * r,
      z = 128 + Math.sin(a) * r;
    for (let j = 0; j < 55; j++) {
      const shade = Math.floor(135 + random() * 118);
      c.fillStyle = "rgb(" + shade + "," + shade + "," + shade + ")";
      c.beginPath();
      c.ellipse(
        x + random() * 36 - 18,
        z + random() * 30 - 15,
        2 + random() * 4,
        1 + random() * 3,
        random() * 6,
        0,
        tau,
      );
      c.fill();
    }
  }
  return texture(c);
}
export function buildErangle(root, world, shape, addLoot, boxes, houses) {
  const data = layout(),
    rng = randomStream(18321);
  for (const [x, y, z, u, v, w] of data.boxes)
    boxes.push(new T.Box3(new T.Vector3(x, y, z), new T.Vector3(u, v, w)));
  for (const [x, z, kind, base = 0] of data.items)
    addLoot(x, z, kind, false, base);
  const { ground, chart } = landscape(data, rng);
  const roof = new T.CylinderGeometry(0.5, 0.5, 1, 3, 1, false, 0);
  const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 14),
    cone = new T.ConeGeometry(0.5, 1, 14);
  const trim = 0x493934,
    wood = 0x715336;
  for (const [
    i,
    { x, z, walls, floors, slabs, steps },
  ] of data.homes.entries()) {
    houses.push({ x, z, floors });
    const plaster = [0xeee2c9, 0xbd7651, 0xd9b478, 0xa0b2ad, 0xced0bd][i % 5];
    const tile = [0xa64c32, 0x4c5862, 0x72372a][i % 3];
    for (const part of walls) shape(world, plaster, ...part);
    const block = (c, dx, y, dz, w, h, d) =>
      shape(world, c, x + dx, y, z + dz, w, h, d);
    block(0x8d7561, 0, 0.02, 0, 10, 0.04, 8);
    for (const part of slabs) shape(world, 0x96704d, ...part);
    for (const part of steps) shape(world, 0xae8155, ...part);
    const top = (floors - 1) * 3.6;
    for (let level = 0; level < floors; level++) {
      const y = level * 3.6;
      if (level) {
        for (const sign of [-1, 1]) {
          block(0xd7ceb4, 0, y - 0.12, sign * 4.1, 10.4, 0.24, 0.23);
          block(0xd7ceb4, sign * 5.04, y - 0.12, 0, 0.23, 0.24, 8.2);
          for (const dx of [-3.1, 0, 3.1]) {
            block(0xe2d2b6, dx, y + 1, sign * 4.05, 2.26, 0.12, 0.42);
            for (const edge of [-1, 1])
              block(
                trim,
                dx + edge * 1.02,
                y + 1.81,
                sign * 4.02,
                0.11,
                1.62,
                0.15,
              );
            block(trim, dx, y + 2.62, sign * 4.04, 2.2, 0.14, 0.18);
          }
        }
      }
      if (level < floors - 1) {
        for (let j = 0; j <= 6; j++)
          block(
            trim,
            -2.41,
            y + j * 0.6 + 0.48,
            2 - (j * 4) / 6,
            0.075,
            0.95,
            0.075,
          );
        block(wood, -2.41, y + 2.75, 0, 0.1, 0.11, 5.38).rotation.x =
          Math.atan(0.9);
      }
    }
    block(trim, 0, top + 3.64, 0, 10.7, 0.15, 8.7);
    const gable = shape(
      world,
      plaster,
      x,
      top + 4.3,
      z,
      11.52,
      7.94,
      2.8,
      roof,
    );
    gable.rotation.x = -Math.PI / 2;
    for (const k of [-1, 1]) {
      const panel = block(tile, k * 2.63, top + 4.62, 0, 5.77, 0.19, 8.92);
      panel.rotation.z = -k * 0.39;
      for (const side of [-1, 1]) {
        block(trim, side * 1.04, 1.32, k * 4.04, 0.14, 2.65, 0.18);
        block(0xe4d6b6, side * 3.1, 1, k * 4.04, 2.34, 0.13, 0.35);
        for (const s of [-1, 1])
          block(
            0x365c56,
            side * 3.1 + s * 1.21,
            1.81,
            k * 4.08,
            0.38,
            1.64,
            0.11,
          );
        block(0x643e32, side * 3.1, 2.61, k * 4.04, 2.1, 0.13, 0.16);
      }
      block(trim, 0, 2.65, k * 4.08, 2.3, 0.18, 0.23);
      block(tile, 0, 2.92, k * 4.45, 2.8, 0.12, 1.1).rotation.x = k * 0.14;
      for (const s of [-1, 1])
        block(trim, k * 4.92, 1.85, s * 3.95, 0.17, 3.7, 0.16);
      block(0x80766c, k * 5, 0.21, 0, 0.11, 0.43, 8.06);
    }
    block(tile, 0, top + 5.76, 0, 0.29, 0.22, 9);
    block(0x745344, 2.6, top + 5.19, -2, 0.82, 2.36, 0.76);
    block(trim, 2.6, top + 6.39, -2, 0.96, 0.18, 0.91);
  }
  for (const [x, z, w] of data.fences) {
    for (const y of [0.43, 0.94]) shape(world, wood, x, y, z, w, 0.16, 0.14);
    for (let k = -3; k <= 3; k += 2)
      shape(world, trim, x + k, 0.62, z, 0.15, 1.24, 0.17);
  }
  for (const [x, z] of data.silos) {
    shape(world, 0x98a3a1, x, 5, z, 5, 10, 5, cylinder);
    shape(world, 0x605654, x, 10.8, z, 5.4, 1.8, 5.4, cone);
    for (let i = 1; i <= 10; i++)
      shape(world, 0x596367, x, i, z, 5.09, 0.085, 5.09, cylinder);
  }
  for (const [x, z] of data.bales) {
    shape(world, 0xb99751, x, 1, z, 2, 2.2, 2, cylinder).rotation.z =
      Math.PI / 2;
  }
  const rotors = [];
  for (const [x, z, type] of data.mills) {
    if (type === 1) {
      shape(world, 0x958272, x, 6, z, 5, 12, 5);
      shape(world, 0x414846, x, 15, z, 7, 7, 7, cone);
      for (const k of [-1, 1])
        for (const dx of [-1, 1]) {
          shape(world, 0x292b2a, x + dx, 10, z + k * 2.52, 0.65, 2, 0.12);
          shape(world, 0x292b2a, x + k * 2.52, 10, z + dx, 0.12, 2, 0.65);
        }
      continue;
    }
    if (type === 2) {
      shape(world, 0x9e8e78, x, 5, z, 5, 10, 5, cylinder);
      shape(world, 0x9b432b, x, 11.5, z, 8, 4, 8, cylinder);
      for (const y of [9.6, 11.5, 13.4])
        shape(world, trim, x, y, z, 8.2, 0.21, 8.2, cylinder);
      shape(world, 0x555554, x, 14.4, z, 8.5, 2, 8.5, cone);
      continue;
    }
    shape(
      world,
      0xe0d4b9,
      x,
      6,
      z,
      5,
      12,
      5,
      new T.CylinderGeometry(0.35, 0.6, 1, 12),
    );
    shape(world, 0x743c30, x, 13.12, z, 4.9, 2.6, 4.9, cone);
    const rotor = new T.Group();
    root.add(rotor);
    rotor.position.set(x, 10.9, z + 3.05);
    for (let k = 0; k < 4; k++) {
      const arm = new T.Group();
      rotor.add(arm);
      arm.rotation.z = (k * Math.PI) / 2;
      shape(arm, trim, 0, 4, 0, 0.19, 8.1, 0.18);
      shape(arm, 0xf0e6c9, 0.73, 5.15, 0, 1.28, 5.65, 0.09);
      for (let j = 3; j < 9; j++)
        shape(arm, wood, 0.68, j, 0.065, 1.4, 0.063, 0.08);
    }
    shape(rotor, trim, 0, 0, 0, 1.1, 1.1, 0.65);
    rotors.push(rotor);
  }
  // Instancing keeps tree density independent of the number of draw calls.
  const dummy = new T.Object3D(),
    color = new T.Color();
  function instances(geo, mat, n) {
    const m = new T.InstancedMesh(geo, mat, n);
    m.count = 0;
    m.castShadow = true;
    root.add(m);
    return (x, y, z, w, h, d, tint, angle = 0) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, angle, 0);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      m.setMatrixAt(m.count, dummy.matrix);
      m.setColorAt(m.count++, color.setHex(tint));
    };
  }
  const windClock = { value: 0 };
  function sway(material, grass) {
    material.customProgramCacheKey = () => (grass ? "grass" : "leaves");
    material.onBeforeCompile = (shader) => {
      shader.uniforms.windClock = windClock;
      softFoliage(shader);
      shader.vertexShader =
        "uniform float windClock;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
        vec3 at=instanceMatrix[3].xyz;
        float gust=sin(at.x*.37+at.z*.22+windClock*1.7)+.3*sin(at.z*2.+windClock*3.4);
        transformed.x+=gust*${grass ? "position.y*.23" : "(.5+position.y)*.027"};`,
        );
    };
    return material;
  }
  const leafMap = canopy(rng);
  const bark = instances(
    new T.CylinderGeometry(0.24, 0.5, 1, 6),
    new T.MeshLambertMaterial(),
    data.trees.length,
  );
  const leaves = instances(
    crown(rng),
    sway(
      new T.MeshLambertMaterial({
        map: leafMap,
        vertexColors: true,
        alphaTest: 0.42,
        side: T.DoubleSide,
      }),
      false,
    ),
    data.trees.filter((t) => !t[3]).length,
  );
  const pine = instances(
    crown(rng, true),
    sway(
      new T.MeshLambertMaterial({
        map: leafMap,
        vertexColors: true,
        alphaTest: 0.42,
        side: T.DoubleSide,
      }),
      false,
    ),
    data.trees.filter((t) => t[3]).length,
  );
  for (const [x, z, h, isPine] of data.trees) {
    bark(x, h * 0.34, z, 0.76, h * 0.68, 0.76, 0x52432e);
    if (isPine) {
      pine(
        x,
        h * 0.58,
        z,
        h * 0.52,
        h * 0.8,
        h * 0.52,
        [0x4f7355, 0x5a7d59, 0x64855d][Math.floor(rng() * 3)],
        rng() * tau,
      );
    } else {
      const tone = [0x577f35, 0x779331, 0x427033, 0x688c3b][
        Math.floor(rng() * 4)
      ];
      leaves(
        x,
        h * 0.7,
        z,
        h * (0.72 + rng() * 0.16),
        h * (0.68 + rng() * 0.12),
        h * (0.72 + rng() * 0.16),
        tone,
        rng() * tau,
      );
    }
  }
  // Distant ridges beyond the shoreline.
  const sea = new T.Mesh(
    new T.PlaneGeometry(3000, 3000),
    new T.MeshLambertMaterial({ color: 0x447886 }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.7;
  root.add(sea);
  const ridge = new T.PlaneGeometry(1660, 1660, 148, 148);
  ridge.rotateX(-Math.PI / 2);
  const p = ridge.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      r = Math.hypot(x, z);
    p.setY(
      i,
      Math.min(1, Math.max(0, (r - 543) / 160)) *
        (112 +
          48 * Math.sin(x * 0.025) +
          37 * Math.cos(z * 0.056) +
          rng() * 19) -
        3,
    );
  }
  ridge.computeVertexNormals();
  const hills = new T.MeshLambertMaterial({ color: 0x4a695c });
  hills.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <fog_fragment>",
      "gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.77,.86,.9),smoothstep(80.,1100.,vFogDepth)*.58+.21);",
    );
  };
  root.add(new T.Mesh(ridge, hills));
  // Rebuild only nearby 8 m patches. Sample the ground palette to keep grass off roads.
  const field = ground.material.map.image
    .getContext("2d")
    .getImageData(0, 0, 2048, 2048).data;
  const blade = new T.BufferGeometry();
  blade.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [
        -0.14, 0, 0, 0.14, 0, 0, -0.22, 1, 0, 0, 0, -0.12, 0, 0, 0.12, 0.26,
        0.8, 0.23,
      ],
      3,
    ),
  );
  // Upright normals match the ground. Dark roots seat each tuft in the soil.
  blade.setAttribute(
    "normal",
    new T.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3),
  );
  blade.setAttribute(
    "color",
    new T.Float32BufferAttribute(
      [0.45, 0.45, 1.1, 0.45, 0.45, 1.1].flatMap((n) => [n, n, n]),
      3,
    ),
  );
  const grass = new T.InstancedMesh(
    blade,
    sway(
      new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }),
      true,
    ),
    13000,
  );
  grass.frustumCulled = false;
  grass.receiveShadow = true;
  root.add(grass);
  let lastPatch;
  function grassAt(player) {
    const a = Math.floor(player.x / 8),
      b = Math.floor(player.z / 8),
      id = a * 1000 + b;
    if (id === lastPatch) return;
    lastPatch = id;
    grass.count = 0;
    for (let i = a - 3; i <= a + 3; i++)
      for (let j = b - 3; j <= b + 3; j++) {
        const random = randomStream(821213 + i * 1000 + j);
        for (let k = 0; k < 250; k++) {
          const x = (i + random()) * 8,
            z = (j + random()) * 8,
            h = 0.09 + random() ** 3 * 0.27;
          const px =
            (Math.floor(x * 2 + 1024) + 2048 * Math.floor(z * 2 + 1024)) * 4;
          if (field[px + 1] <= field[px] + 9 || x * x + z * z > 509 ** 2)
            continue;
          dummy.position.set(x, -0.006, z);
          dummy.rotation.y = k * 2.4;
          dummy.scale.set(h, h, h);
          dummy.updateMatrix();
          grass.setMatrixAt(grass.count, dummy.matrix);
          grass.setColorAt(
            grass.count++,
            color.setHex([0x839537, 0x97a74a, 0x657e2d, 0xa3a551][k % 4]),
          );
        }
      }
    grass.instanceMatrix.needsUpdate = true;
    if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
  }
  return {
    ground,
    chart,
    update(time, player) {
      windClock.value = time;
      grassAt(player);
      for (const rotor of rotors) {
        rotor.visible =
          Math.hypot(rotor.position.x - player.x, rotor.position.z - player.z) <
          200;
        rotor.rotation.z = time * 0.23 + 0.66;
      }
    },
  };
}
