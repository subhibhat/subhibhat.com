import * as THREE from 'three';

// Khai Tun as a soft, toy-like figure, modelled on the real one: pale cream coat, a round barrel of a
// body with a big chest, a small head sitting low with no neck to speak of, a black mask and small
// black folded ears, short legs that splay out when he sits, and a tail curled up on his back.
// Everything is built here from three.js primitives, so there is no model file to load.
//
// He has two poses, sitting and asleep (flat on his belly with a paw by his face). Every part knows
// where it goes in each, and `setPose(t)` blends between them (0 = sitting, 1 = asleep).

export const PUG_COLORS = {
  fur: '#ecdcc2',
  belly: '#f0d6cb',
  fold: '#a8957d',
  mask: '#2f2a28',
  eye: '#120e0c',
  shine: '#fff7ec',
  tongue: '#df7f83',
};

// a few gentle bands of light instead of a smooth falloff
function toonRamp() {
  const ramp = new THREE.DataTexture(new Uint8Array([150, 195, 230, 255]), 4, 1, THREE.RedFormat);
  ramp.minFilter = THREE.NearestFilter;
  ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;
  return ramp;
}

const pose = (position, rotation = [0, 0, 0], scale = [1, 1, 1]) => ({ position, rotation, scale });

export function buildPug() {
  const ramp = toonRamp();
  const toon = (color) => new THREE.MeshToonMaterial({ color, gradientMap: ramp });
  const materials = {
    fur: toon(PUG_COLORS.fur),
    belly: toon(PUG_COLORS.belly),
    fold: toon(PUG_COLORS.fold),
    mask: toon(PUG_COLORS.mask),
    eye: new THREE.MeshBasicMaterial({ color: PUG_COLORS.eye }),
    shine: new THREE.MeshBasicMaterial({ color: PUG_COLORS.shine }),
    tongue: toon(PUG_COLORS.tongue),
    outline: new THREE.MeshBasicMaterial({ color: PUG_COLORS.mask, side: THREE.BackSide }),
    shadow: new THREE.MeshBasicMaterial({ color: PUG_COLORS.mask, transparent: true, opacity: 0.16, depthWrite: false }),
  };

  // the meshes a click can land on
  const hitMeshes = [];
  // everything that moves between the two poses
  const posed = [];

  function apply(object, { position, rotation, scale }) {
    object.position.set(...position);
    object.rotation.set(...rotation);
    object.scale.set(...scale);
  }

  // `sleeping` defaults to the sitting pose, for parts that stay put
  function place(object, sitting, sleeping = sitting) {
    posed.push({ object, sitting, sleeping });
    apply(object, sitting);
    return object;
  }

  function mesh(geometry, material, { at = [0, 0, 0], scale = [1, 1, 1], rotation = [0, 0, 0], outline = 0.04, hit = true } = {}) {
    const result = new THREE.Mesh(geometry, material);
    apply(result, pose(at, rotation, scale));
    if (outline) {
      // inverted hull: a slightly larger copy that only shows its back faces
      const hull = new THREE.Mesh(geometry, materials.outline);
      hull.scale.setScalar(1 + outline);
      result.add(hull);
    }
    if (hit) hitMeshes.push(result);
    return result;
  }

  // detail 3 reads as round; small parts get away with less
  const ball = (radius, detail = 3) => new THREE.IcosahedronGeometry(radius, detail);

  const pug = new THREE.Group();

  // the barrel: body, big chest and a pinkish belly
  const torso = place(new THREE.Group(), pose([0, -0.45, -0.05]), pose([0, -0.74, -0.25], [0, 0, 0], [1.05, 0.62, 1.3]));
  pug.add(torso);
  torso.add(mesh(ball(0.7), materials.fur, { scale: [1.05, 1, 1] }));
  torso.add(mesh(ball(0.5), materials.fur, { at: [0, 0.15, 0.35], scale: [1, 1, 0.8] }));
  torso.add(mesh(ball(0.32), materials.belly, { at: [0, -0.27, 0.54], scale: [0.85, 0.7, 0.35], outline: 0 }));

  for (const side of [-1, 1]) {
    // front legs: straight down when sitting; asleep, one reaches up by his face and the other tucks in
    const reach = side === 1;
    pug.add(
      place(
        mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.48, 16), materials.fur),
        pose([side * 0.2, -0.93, 0.5]),
        reach ? pose([0.18, -0.86, 0.82], [Math.PI / 2 - 0.25, 0, 0.35]) : pose([-0.32, -0.99, 0.48], [Math.PI / 2, 0, 0])
      )
    );
    pug.add(
      place(
        mesh(ball(0.115, 2), materials.fur),
        pose([side * 0.21, -1.15, 0.58], [0, 0, 0], [1.05, 0.5, 1.3]),
        reach ? pose([0.1, -0.7, 1.06], [0.3, 0, 0.35], [1.05, 0.55, 1.25]) : pose([-0.32, -1.04, 0.76], [0, 0, 0], [1.05, 0.5, 1.3])
      )
    );

    // hind legs: thighs out to the side and feet splayed forward when sitting; tucked behind when asleep
    pug.add(
      place(
        mesh(ball(0.3), materials.fur),
        pose([side * 0.52, -0.9, 0], [0, 0, 0], [1.05, 0.8, 1.15]),
        pose([side * 0.5, -0.95, -0.6], [0, 0, 0], [1, 0.6, 1.2])
      )
    );
    pug.add(
      place(
        mesh(ball(0.13, 2), materials.fur),
        pose([side * 0.82, -1.1, 0.32], [0, side * -0.6, 0], [1.7, 0.5, 0.95]),
        pose([side * 0.55, -1.08, -1.02], [0, 0, 0], [1, 0.5, 1.5])
      )
    );
  }

  // the tail curls up on his back, a loop with a tight middle
  const tail = place(new THREE.Group(), pose([0, 0.18, -0.5], [-1.1, 0, 0]), pose([0, -0.42, -1.05], [-0.6, 0, 0]));
  pug.add(tail);
  tail.add(mesh(new THREE.TorusGeometry(0.15, 0.075, 10, 24, Math.PI * 1.8), materials.fur));
  tail.add(mesh(ball(0.08, 2), materials.fur, { outline: 0.06 }));

  // the head sits low on the chest; asleep it rests on the floor, tipped to one side
  const head = place(new THREE.Group(), pose([0, 0.3, 0.25]), pose([0.05, -0.52, 0.6], [0.25, 0, 0.45]));
  pug.add(head);
  head.add(mesh(ball(0.5), materials.fur, { scale: [1.1, 0.95, 0.92] }));
  for (const side of [-1, 1]) {
    head.add(mesh(ball(0.2), materials.fur, { at: [side * 0.22, -0.17, 0.3], scale: [1, 0.9, 0.8], outline: 0 }));
  }

  // the black mask: muzzle, chin and a patch round each eye
  const muzzle = mesh(ball(0.25), materials.mask, { at: [0, -0.1, 0.4], scale: [1.35, 0.95, 0.72], outline: 0.03 });
  head.add(muzzle);
  head.add(mesh(ball(0.12, 2), materials.mask, { at: [0, -0.26, 0.45], scale: [1.3, 0.7, 0.8], outline: 0 }));
  head.add(mesh(ball(0.07, 2), materials.eye, { at: [0, 0, 0.57], scale: [1.4, 0.8, 0.7], outline: 0 }));

  // the roll of skin over the nose and a fold on the forehead
  head.add(mesh(ball(0.1, 2), materials.fold, { at: [0, 0.1, 0.46], scale: [1.6, 0.45, 0.6], outline: 0 }));
  head.add(mesh(new THREE.TorusGeometry(0.11, 0.016, 8, 16, Math.PI), materials.fold, { at: [0, 0.2, 0.41], rotation: [-0.5, 0, 0], outline: 0 }));

  // tongue, just peeking out while he's awake
  const tongue = mesh(ball(0.07, 2), materials.tongue, { at: [0, -0.3, 0.5], scale: [1, 1.3, 0.45], outline: 0.08 });
  head.add(tongue);

  // round dark eyes, a little heavy-lidded, each with a spot of light
  const eyes = [];
  for (const side of [-1, 1]) {
    head.add(mesh(ball(0.13, 2), materials.mask, { at: [side * 0.2, 0.06, 0.39], scale: [1.05, 0.95, 0.5], outline: 0 }));
    const eye = new THREE.Group();
    eye.position.set(side * 0.2, 0.05, 0.42);
    eye.add(mesh(ball(0.085), materials.eye, { scale: [1, 0.85, 0.75], outline: 0 }));
    eye.add(mesh(ball(0.022, 1), materials.shine, { at: [0.02 - side * 0.02, 0.03, 0.06], outline: 0, hit: false }));
    head.add(eye);
    eyes.push(eye);
  }

  // small folded ears flop forward from a hinge, so they can flick
  const ears = [];
  for (const side of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.position.set(side * 0.4, 0.3, 0.12);
    hinge.rotation.set(-0.5, 0, side * 0.95);
    hinge.userData.rest = hinge.rotation.z;
    hinge.add(mesh(ball(0.13, 2), materials.mask, { at: [0, -0.11, 0], scale: [1, 1.15, 0.32], outline: 0.05 }));
    head.add(hinge);
    ears.push(hinge);
  }

  // a soft shadow on the floor
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.8, 40), materials.shadow);
  place(shadow, pose([0, -1.17, 0.1], [-Math.PI / 2, 0, 0], [1.3, 0.8, 1]), pose([0, -1.17, -0.05], [-Math.PI / 2, 0, 0], [1.15, 1.35, 1]));
  pug.add(shadow);

  // lift him so the middle of the figure sits at the group's origin
  const root = new THREE.Group();
  pug.position.y = 0.2;
  root.add(pug);

  const lerp = THREE.MathUtils.lerp;
  function setPose(t) {
    for (const { object, sitting, sleeping } of posed) {
      for (const key of ['position', 'rotation', 'scale']) {
        const [x, y, z] = sitting[key].map((value, index) => lerp(value, sleeping[key][index], t));
        object[key].set(x, y, z);
      }
    }
  }

  function dispose() {
    root.traverse((object) => object.geometry?.dispose());
    for (const material of Object.values(materials)) material.dispose();
    ramp.dispose();
  }

  return { root, pug, torso, head, muzzle, tongue, eyes, ears, tail, hitMeshes, setPose, dispose };
}
