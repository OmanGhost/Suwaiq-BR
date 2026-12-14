import * as T from "./three.js";

// Keep the player's input separate from the temporary camera offset.
export function createRecoil() {
  const profiles = [
    [0.017, 0.004, 6.2],
    [0.059, 0.008, 4.4],
    [0.01, 0.003, 7.5],
    [0.032, 0.005, 5.2],
  ];
  let rise, drift, impulse, side, speed;
  const state = {
    reset() {
      state.x = state.y = state.view = rise = drift = impulse = side = 0;
      speed = 6;
    },
    kick(key) {
      const [up, lateral, recovery] = profiles[key];
      speed = recovery;
      impulse += up;
      side += lateral * (Math.random() * 2 - 1);
      state.view = Math.min(1.4, state.view + up * 31);
    },
    step(dt, magnification) {
      // Difference of exponentials gives a quick rise and a soft return.
      const decay = Math.exp(-speed * dt),
        snap = Math.exp(-62 * dt);
      rise = rise * decay + impulse * (decay - snap);
      drift = drift * decay + side * (decay - snap);
      impulse *= snap;
      side *= snap;
      state.view *= Math.exp(-15 * dt);
      const scale = magnification ** -0.8;
      state.x = drift * scale;
      state.y = rise * scale;
    },
  };
  state.reset();
  return state;
}

const palettes = {
  player: [0xffffff, 0xff502d, 0xff3516],
  armor: [0xffffff, 0x94f6ff, 0x48baff],
  solid: [0xfffbd2, 0xffb536, 0xff7526],
  dust: [0xffe5b6, 0xd99353, 0xb77242],
};

export function createImpacts(
  scene,
  world,
  ground,
  supplies,
  sceneCamera,
  vapor,
) {
  const dummy = new T.Object3D(),
    color = new T.Color();
  const cast = new T.Raycaster();
  const directionUnit = new T.Vector3();
  const forward = new T.Vector3(0, 0, 1);
  function pool(geometry, size) {
    const mesh = new T.InstancedMesh(
      geometry,
      new T.MeshBasicMaterial({ fog: false }),
      size,
    );
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  }
  const sparks = pool(new T.OctahedronGeometry(1), 256);
  const marks = pool(new T.CircleGeometry(1, 9), 48);
  const particles = [],
    spots = [];
  // Reuse a small sprite pool for short-lived surface dust.
  let nextPuff = 0;
  const puffs = Array.from({ length: 14 }, () => {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: vapor,
        depthWrite: false,
        transparent: true,
      }),
    );
    sprite.visible = false;
    scene.add(sprite);
    return sprite;
  });
  function reset() {
    for (const puff of puffs) puff.visible = false;
    sparks.count = marks.count = particles.length = spots.length = 0;
  }
  function burst(point, normal, kind) {
    const style = palettes[kind],
      dust = kind === "dust";
    // Scale distant bursts to remain readable on smaller displays.
    const size = T.MathUtils.clamp(
      point.distanceTo(sceneCamera.position) *
        Math.tan(T.MathUtils.degToRad(sceneCamera.fov / 2)) *
        0.19,
      0.72,
      5,
    );
    if (dust || kind === "solid") {
      const puff = puffs[nextPuff++ % puffs.length];
      puff.visible = true;
      puff.position.copy(point).addScaledVector(normal, 0.11);
      puff.material.color.setHex(dust ? 0xd2ac79 : 0xc9bda8);
      puff.material.rotation = Math.random() * 6;
      puff.userData.age = 0;
      puff.userData.size = dust ? 1.05 : 0.72;
    }
    for (let i = 0; i < 14; i++) {
      const v = new T.Vector3().randomDirection();
      if (v.dot(normal) < 0) v.negate();
      v.addScaledVector(normal, 0.15).multiplyScalar(
        (dust ? 2.2 : 4.5) * Math.sqrt(size) * (0.4 + Math.random()),
      );
      if (particles.length === sparks.instanceMatrix.count) particles.shift();
      particles.push({
        p: point.clone().addScaledVector(v, 0.025),
        v,
        life: 0.16 + Math.random() * 0.19,
        size: size * (dust ? 0.044 : 0.031),
        dust,
        shade: style[i % 3],
      });
    }
  }
  function trace(origin, direction, range, kind) {
    if (kind) {
      const point = origin.clone().addScaledVector(direction, range);
      burst(point, direction.clone().negate(), kind);
      return point;
    }
    // Sample the visible surface, including trim and props outside collision boxes.
    cast.set(origin, direction);
    cast.far = range + 0.55;
    const hits = cast.intersectObjects([world, ground], true);
    for (const item of supplies)
      if (item.mesh.visible)
        for (const part of item.mesh.children)
          if (!part.material.isMeshBasicMaterial)
            cast.intersectObject(part, false, hits);
    const surface = hits[0];
    if (!surface) return origin.clone().addScaledVector(direction, range);
    const { point, face, object } = surface;
    const normal = face.normal.clone().transformDirection(object.matrixWorld);
    const soil = object === ground;
    burst(point, normal, soil ? "dust" : "solid");
    if (soil || object.parent === world) {
      if (spots.length === marks.instanceMatrix.count) spots.shift();
      spots.push({
        p: point.clone().addScaledVector(normal, 0.009),
        q: new T.Quaternion().setFromUnitVectors(forward, normal),
        life: 5,
        shade: soil ? 0x864726 : 0x2c201b,
      });
    }
    return point;
  }
  function draw(mesh, list, dt, particle) {
    mesh.count = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i];
      e.life -= dt;
      if (e.life <= 0) {
        list.splice(i, 1);
        continue;
      }
      if (particle) {
        e.v.y -= dt * 6;
        e.p.addScaledVector(e.v, dt);
        dummy.quaternion.setFromUnitVectors(
          forward,
          directionUnit.copy(e.v).normalize(),
        );
        const s = e.size * Math.min(1, e.life * 7);
        dummy.scale.set(s, s, e.dust ? s : s * 4);
      } else {
        dummy.quaternion.copy(e.q);
        dummy.scale.setScalar(0.052 * Math.min(1, e.life * 3));
      }
      dummy.position.copy(e.p);
      dummy.updateMatrix();
      mesh.setMatrixAt(mesh.count, dummy.matrix);
      mesh.setColorAt(mesh.count++, color.setHex(e.shade));
    }
    if (mesh.count) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }
  return {
    trace,
    reset,
    step(dt) {
      for (const puff of puffs) {
        if (!puff.visible) continue;
        const age = (puff.userData.age += dt);
        puff.visible = age < 0.62;
        puff.material.opacity = 0.46 * Math.max(0, 1 - age / 0.62) ** 2;
        puff.scale.setScalar((0.25 + age * 2.6) * puff.userData.size);
        puff.position.y += dt * 0.42;
        puff.position.x += dt * 0.16;
      }
      draw(sparks, particles, dt, true);
      draw(marks, spots, dt, false);
    },
  };
}
