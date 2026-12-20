import * as THREE from 'three';

// Khai Tun as a small low-poly figure: faceted shapes, three flat tones of light and a dark outline.
// Everything is built here from three.js primitives, so there is no model file to load.

export const PUG_COLORS = {
  fur: '#c99a6b',
  belly: '#dcb68f',
  mask: '#2b2522',
  eye: '#17120f',
  shine: '#fff7ec',
  tongue: '#e07a7f',
};

// three bands of light instead of a smooth falloff
function toonRamp() {
  const ramp = new THREE.DataTexture(new Uint8Array([110, 185, 255]), 3, 1, THREE.RedFormat);
  ramp.minFilter = THREE.NearestFilter;
  ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;
  return ramp;
}

// one normal per face, which is what makes the shapes read as faceted
function faceted(geometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.computeVertexNormals();
  return flat;
}

export function buildPug() {
  const ramp = toonRamp();
  const toon = (color) => new THREE.MeshToonMaterial({ color, gradientMap: ramp });
  const materials = {
    fur: toon(PUG_COLORS.fur),
    belly: toon(PUG_COLORS.belly),
    mask: toon(PUG_COLORS.mask),
    eye: new THREE.MeshBasicMaterial({ color: PUG_COLORS.eye }),
    shine: new THREE.MeshBasicMaterial({ color: PUG_COLORS.shine }),
    tongue: toon(PUG_COLORS.tongue),
    outline: new THREE.MeshBasicMaterial({ color: PUG_COLORS.mask, side: THREE.BackSide }),
    shadow: new THREE.MeshBasicMaterial({ color: PUG_COLORS.mask, transparent: true, opacity: 0.16, depthWrite: false }),
  };

  // the meshes a click can land on
  const hitMeshes = [];

  function part(geometry, material, { position = [0, 0, 0], scale = [1, 1, 1], rotation = [0, 0, 0], outline = 0.06, hit = true } = {}) {
    const mesh = new THREE.Mesh(faceted(geometry), material);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    mesh.rotation.set(...rotation);
    if (outline) {
      // inverted hull: a slightly larger copy that only shows its back faces
      const hull = new THREE.Mesh(mesh.geometry, materials.outline);
      hull.scale.setScalar(1 + outline);
      mesh.add(hull);
    }
    if (hit) hitMeshes.push(mesh);
    return mesh;
  }

  const blob = (radius, detail = 1) => new THREE.IcosahedronGeometry(radius, detail);

  const pug = new THREE.Group();

  // body, sitting up
  const body = new THREE.Group();
  body.position.set(0, -0.35, -0.1);
  pug.add(body);
  body.add(part(blob(0.62), materials.fur, { scale: [1, 1.05, 0.95] }));
  body.add(part(blob(0.4), materials.belly, { position: [0, -0.02, 0.4], scale: [0.95, 1.15, 0.5], outline: 0 }));

  // haunches and front legs
  for (const side of [-1, 1]) {
    pug.add(part(blob(0.3), materials.fur, { position: [side * 0.42, -0.86, 0.02], scale: [1, 0.8, 1.25] }));
    pug.add(part(new THREE.CylinderGeometry(0.11, 0.13, 0.56, 6), materials.fur, { position: [side * 0.2, -0.74, 0.34] }));
    pug.add(part(blob(0.13, 0), materials.fur, { position: [side * 0.2, -1.02, 0.4], scale: [1.05, 0.6, 1.25] }));
  }

  // the curly tail sits on his back
  const tail = new THREE.Group();
  tail.position.set(0, -0.08, -0.68);
  pug.add(tail);
  tail.add(part(new THREE.TorusGeometry(0.11, 0.055, 4, 8, Math.PI * 1.6), materials.fur, { rotation: [0, Math.PI / 2, 0.4] }));

  // head turns on the neck
  const head = new THREE.Group();
  head.position.set(0, 0.38, 0.12);
  pug.add(head);
  head.add(part(blob(0.55), materials.fur, { scale: [1.08, 0.92, 0.9] }));

  // the black mask around the muzzle, a wrinkle and the nose
  const muzzle = part(blob(0.28), materials.mask, { position: [0, -0.14, 0.43], scale: [1.25, 0.85, 0.6], outline: 0.03 });
  head.add(muzzle);
  head.add(part(new THREE.TorusGeometry(0.12, 0.02, 3, 7, Math.PI), materials.mask, { position: [0, 0.17, 0.45], rotation: [-0.25, 0, 0], outline: 0 }));
  head.add(part(blob(0.065, 0), materials.eye, { position: [0, -0.05, 0.6], scale: [1.5, 0.9, 0.8], outline: 0 }));

  // tongue, out while he's awake
  const tongue = part(blob(0.08, 0), materials.tongue, { position: [0, -0.36, 0.5], scale: [0.95, 1.3, 0.45], outline: 0.08 });
  head.add(tongue);

  // big round eyes, each with a spot of light
  const eyes = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(side * 0.21, 0.04, 0.43);
    eye.add(part(blob(0.1), materials.eye, { scale: [1, 1, 0.8], outline: 0 }));
    eye.add(part(blob(0.024, 0), materials.shine, { position: [side * -0.03 + 0.02, 0.035, 0.075], outline: 0, hit: false }));
    head.add(eye);
    eyes.push(eye);
  }

  // folded ears hang from a hinge so they can flick
  const ears = [];
  for (const side of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.position.set(side * 0.46, 0.36, 0.0);
    hinge.rotation.set(-0.25, 0, side * 0.8);
    hinge.userData.rest = hinge.rotation.z;
    const ear = part(new THREE.ConeGeometry(0.17, 0.3, 3), materials.mask, { position: [0, -0.13, 0], scale: [1, 1, 0.35], rotation: [0, 0, Math.PI], outline: 0.04 });
    hinge.add(ear);
    head.add(hinge);
    ears.push(hinge);
  }

  // a soft shadow on the floor
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20), materials.shadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, -1.1, 0.05);
  shadow.scale.set(1.1, 0.7, 1);
  pug.add(shadow);

  // lift him so the middle of the figure sits at the group's origin
  const root = new THREE.Group();
  pug.position.y = 0.08;
  root.add(pug);

  function dispose() {
    root.traverse((object) => object.geometry?.dispose());
    for (const material of Object.values(materials)) material.dispose();
    ramp.dispose();
  }

  return { root, pug, body, head, muzzle, tongue, eyes, ears, tail, hitMeshes, dispose };
}
