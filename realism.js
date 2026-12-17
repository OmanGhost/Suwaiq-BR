import * as T from "./three.js";

// Filmic curve with slightly muted colors, applied in the material shaders so
// phones do not pay for a separate post-processing pass.
T.ShaderChunk.tonemapping_pars_fragment =
  T.ShaderChunk.tonemapping_pars_fragment.replace(
    "vec3 CustomToneMapping( vec3 color ) { return color; }",
    `vec3 CustomToneMapping( vec3 color ) {
      vec3 c = ACESFilmicToneMapping( color );
      return clamp( mix( vec3( dot( c, vec3( .2126, .7152, .0722 ) ) ), c, .8 ), 0., 1. );
    }`,
  );
export function grade(renderer) {
  renderer.toneMapping = T.CustomToneMapping;
  renderer.toneMappingExposure = 1.22;
}

// Image based light for metal and fabric, captured once per map from its sky.
export function captureSky(renderer, sky) {
  const stage = new T.Scene(),
    copy = new T.Mesh(sky.geometry, sky.material);
  copy.scale.setScalar(0.1);
  stage.add(copy);
  const generator = new T.PMREMGenerator(renderer);
  const { toneMapping } = renderer;
  renderer.toneMapping = T.NoToneMapping;
  const map = generator.fromScene(stage, 0, 0.1, 100).texture;
  renderer.toneMapping = toneMapping;
  generator.dispose();
  return map;
}
export function weaponFinish(mesh, cloth) {
  const color = mesh.material.color;
  mesh.material = new T.MeshStandardMaterial({
    color,
    roughness: cloth ? 0.94 : 0.43,
    metalness: cloth ? 0 : 0.2,
    envMapIntensity: 0.9,
  });
  mesh.material.userData.metal = !cloth;
}
// Metal needs something to reflect, so it falls back to a painted look without it.
export function reflect(material, light) {
  if (!material.userData.metal || material.envMap === light) return;
  material.envMap = light;
  material.metalness = light ? 0.62 : 0.2;
  material.needsUpdate = true;
}

// ---- Ballistics. Keep these tables aligned with shotDamage() in match.php. ----
const head = [2.3, 2.5, 1.9, 2.35],
  falloff = [
    [100, 300, 0.75],
    [0, 0, 1],
    [40, 120, 0.6],
    [150, 400, 0.85],
  ];
export function shotZone(o, d, target) {
  const rise = target.eye - target.base;
  const x = target.x - o.x,
    y = target.eye + 0.25 - o.y,
    z = target.z - o.z;
  const along = x * d.x + y * d.y + z * d.z;
  if (Math.hypot(x - d.x * along, y - d.y * along, z - d.z * along) <= 0.2)
    return "head";
  return rise > 1.3 && o.y + d.y * along < target.base + 0.8 ? "leg" : "body";
}
export function shotDamage(key, power, zone, range) {
  const [near, far, least] = falloff[key];
  const fade = far
    ? 1 - (1 - least) * Math.min(1, Math.max(0, (range - near) / (far - near)))
    : 1;
  return Math.round(
    power * fade * (zone === "head" ? head[key] : zone === "leg" ? 0.75 : 1),
  );
}
const hip = [0.015, 0.042, 0.017, 0.023],
  aimed = [0.0011, 0.0003, 0.0022, 0.0007];
// Half angle of the shot cone in radians.
export function spread(key, { zoom, stance, speed, air, heat }) {
  const brace = stance === "prone" ? 0.55 : stance === "crouch" ? 0.78 : 1;
  return (
    (zoom ? aimed : hip)[key] *
    brace *
    (1 + (speed / 5) * (zoom ? 1.8 : 0.7)) *
    (1 + heat * 0.8) *
    (air ? 2.6 : 1)
  );
}
// The part of each kick that stays until the player pulls the aim back down.
export function climb(key, stance) {
  return (
    [0.0046, 0.018, 0.0031, 0.0105][key] *
    (stance === "prone" ? 0.45 : stance === "crouch" ? 0.75 : 1)
  );
}

// ---- Foliage ----
// Leaf cards share rounded normals, so a crown is lit as one volume.
export function crown(random, pine) {
  const position = [],
    normal = [],
    uv = [],
    color = [],
    index = [];
  const dummy = new T.Object3D(),
    v = new T.Vector3(),
    n = new T.Vector3();
  function card(w, h, depth) {
    dummy.updateMatrix();
    const start = position.length / 3;
    for (const [a, b] of [
      [-0.5, -0.5],
      [0.5, -0.5],
      [-0.5, 0.5],
      [0.5, 0.5],
    ]) {
      v.set(a * w, b * h, 0).applyMatrix4(dummy.matrix);
      position.push(v.x, v.y, v.z);
      n.set(v.x, v.y * 0.7 + 0.42, v.z).normalize();
      normal.push(n.x, n.y, n.z);
      uv.push(a + 0.5, b + 0.5);
      const light = Math.min(1, depth * (0.74 + v.y * 0.5));
      color.push(light, light, light);
    }
    index.push(start, start + 1, start + 2, start + 2, start + 1, start + 3);
  }
  if (pine)
    for (let level = 0; level < 7; level++) {
      const f = level / 6,
        reach = 0.56 * (1 - f) + 0.1;
      for (let k = 0; k < 6; k++) {
        const angle = (k * 2 * Math.PI) / 6 + level * 0.7;
        dummy.position.set(
          Math.sin(angle) * reach * 0.5,
          f - 0.5,
          Math.cos(angle) * reach * 0.5,
        );
        dummy.rotation.set(-1.02, angle + Math.PI, 0, "YXZ");
        card(reach * 1.5, reach * 1.35, 1.15);
      }
    }
  else
    for (let i = 0; i < 22; i++) {
      const y = 1 - (2 * (i + 0.5)) / 22,
        angle = i * 2.4,
        shell = i % 4 ? 0.3 : 0.13,
        r = Math.sqrt(1 - y * y) * shell;
      dummy.position.set(
        Math.sin(angle) * r,
        y * shell * 0.85,
        Math.cos(angle) * r,
      );
      dummy.rotation.set(random() * 1.4 - 0.7, angle + random(), random() * 6);
      const size = 0.42 + random() * 0.16;
      card(size, size, shell > 0.2 ? 1.1 : 0.7);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  geo.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute("color", new T.Float32BufferAttribute(color, 3));
  geo.setIndex(index);
  return geo;
}
// Light both faces of a card from its rounded normal.
export function softFoliage(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <normal_fragment_begin>",
    "vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;",
  );
}

// ---- Desert ground ----
// Broad color variation hides the repeated sand tile.
export function desert(material) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
      float patches=texture2D(map,vMapUv*.031).g+texture2D(map,vMapUv.yx*.083).g;
      diffuseColor.rgb*=clamp(.86+1.5*(patches-.72),.62,1.2);`,
    );
  };
}
export function pebbles(root, extent, skip) {
  let seed = 7717;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rock = new T.IcosahedronGeometry(1, 0),
    p = rock.attributes.position;
  for (let i = 0; i < p.count; i++) {
    // Derive the offset from the position so duplicated vertices stay welded.
    const k =
      0.82 +
      0.2 *
        Math.sin(p.getX(i) * 5 + p.getY(i) * 7) *
        Math.cos(p.getZ(i) * 6 - p.getX(i) * 3);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  rock.computeVertexNormals();
  const mesh = new T.InstancedMesh(
    rock,
    new T.MeshLambertMaterial({ flatShading: true }),
    900,
  );
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  const dummy = new T.Object3D(),
    color = new T.Color();
  for (let i = 0; i < 900; i++) {
    const x = (random() * 2 - 1) * extent,
      z = (random() * 2 - 1) * extent,
      size = 0.035 + random() ** 5 * 0.24;
    if (skip(x, z)) continue;
    dummy.position.set(x, size * 0.16, z);
    dummy.rotation.set(random() * 6, random() * 6, random() * 6);
    dummy.scale.set(
      size * (1 + random() * 0.6),
      size * 0.75,
      size * (0.8 + random() * 0.5),
    );
    dummy.updateMatrix();
    mesh.setMatrixAt(mesh.count, dummy.matrix);
    mesh.setColorAt(
      mesh.count++,
      color.setHex([0xa87350, 0x8e6248, 0xb98a62, 0x7c5a48][i % 4]),
    );
  }
  root.add(mesh);
}
