<script>
  import { onMount } from 'svelte';
  import * as THREE from 'three';
  import { createPug } from './pug/rig.js';
  import { fragmentShader, vertexShader } from './pug/shader.js';
  import { playBoop, setSoundScene } from './sound/index.js';

  // Khai Tun, living on the page: he wanders back and forth, sits, sniffs the floor and naps,
  // choosing what to do next by himself. He watches the cursor when he's not busy, and a click says hi.
  // `stage()` returns { top, bottom, textRight } in pixels: the free space above the name on portrait
  // screens, and where the name and works line end on wide ones, so he never wanders over the text
  let { stage = null } = $props();

  let canvas;
  let bubbles = $state([]);
  let snores = $state([]);

  const BUBBLE_MS = 1400;
  const SNORE_MS = 2600;
  const STAGE_PADDING = 16;
  // the least room between him and any text, in pixels
  const TEXT_GAP = 48;
  // he stops growing past this on very large screens, in pixels
  const MAX_HEIGHT = 380;
  // on portrait screens: room left above the name, and his biggest size
  const PORTRAIT_GAP = 48;
  const PORTRAIT_MAX_HEIGHT = 400;
  const LANDSCAPE_ASPECT = 1.2;
  // his height standing, in his own units, used to size him on screen
  const BODY_HEIGHT = 1.5;

  const COLORS = {
    uFur: '#ead3ae',
    uBelly: '#f3d8cf',
    uMask: '#2c2624',
    uEye: '#14100e',
    uIris: '#5b3522',
    uSclera: '#f6f1ea',
    uTongueColor: '#e27d84',
    uInk: '#2f2a28',
  };
  const hex = (value) => new THREE.Vector3(...[1, 3, 5].map((start) => parseInt(value.slice(start, start + 2), 16) / 255));
  const LIGHT = new THREE.Vector3(-0.45, 0.85, 0.65).normalize();

  onMount(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    camera.position.set(0, 2.2, 10);
    camera.lookAt(0, 0.6, 0);

    const uniforms = {
      uCameraWorld: { value: new THREE.Matrix4() },
      uProjectionInverse: { value: new THREE.Matrix4() },
      uCameraPosition: { value: new THREE.Vector3() },
      uPixelAngle: { value: 0.001 },
      uRoot: { value: new THREE.Vector3() },
      uScale: { value: 1 },
      uYaw: { value: 0 },
      uBody: { value: new THREE.Vector3() },
      uBodyInverse: { value: new THREE.Matrix3() },
      uBodySize: { value: new THREE.Vector3() },
      uHead: { value: new THREE.Vector3() },
      uHeadInverse: { value: new THREE.Matrix3() },
      uJoints: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
      uPaws: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
      uOpen: { value: 1 },
      uEars: { value: new THREE.Vector2() },
      uWag: { value: 0 },
      uPuff: { value: 0 },
      uTongue: { value: 0 },
      uLight: { value: new THREE.Vector3() },
      ...Object.fromEntries(Object.entries(COLORS).map(([name, value]) => [name, { value: hex(value) }])),
    };

    const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent: true, depthTest: false, depthWrite: false });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    screen.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(screen);

    const pug = createPug({
      onAction: (name, action) => setSoundScene(action.sound ?? null),
    });
    pug.setStill(reducedMotion.matches);

    // a handle for the screenshot script (npm run shots); only in dev and the "shots" build, never in production
    if (import.meta.env.DEV || import.meta.env.MODE === 'shots') {
      window.__khaiTun = { hold: (name) => pug.hold(name), get action() { return pug.action; } };
    }

    // where he lives on screen: a strip of floor, how big he is, and the left/right edges he may wander to
    let floorY = 0;
    let scale = 1;
    let frame = 0;

    function onPlane(px, py) {
      const ndc = new THREE.Vector3((px / window.innerWidth) * 2 - 1, -(py / window.innerHeight) * 2 + 1, 0.5).unproject(camera);
      const direction = ndc.sub(camera.position).normalize();
      return camera.position.clone().add(direction.multiplyScalar(-camera.position.z / direction.z));
    }

    function resize() {
      const { innerWidth: width, innerHeight: height } = window;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      const area = stage?.() ?? { top: height * 0.08, bottom: height * 0.5, textRight: width * 0.45 };
      let floor, tall, left, right;
      if (width > 900 || width / height > LANDSCAPE_ASPECT) {
        // wide screens: the right-hand side of the page, starting well clear of the name and works line
        floor = height * 0.8;
        left = Math.max(width * 0.5, area.textRight + TEXT_GAP);
        right = width * 0.95;
        tall = Math.min(height * 0.34, width * 0.2, (right - left) * 0.7, MAX_HEIGHT);
      } else {
        // portrait: standing a little above the name, a good size without filling the space
        floor = area.bottom - Math.max(PORTRAIT_GAP, height * 0.06);
        tall = Math.min((floor - area.top - STAGE_PADDING) * 0.62, width * 0.52, PORTRAIT_MAX_HEIGHT);
        left = width * 0.06;
        right = width * 0.94;
      }

      const ground = onPlane(width / 2, floor);
      const top = onPlane(width / 2, floor - tall);
      floorY = ground.y;
      scale = (top.y - ground.y) / BODY_HEIGHT;
      // keep his whole body (he's a little over one body length long) inside the strip,
      // or park him in the middle of it if it's too narrow to walk in
      const margin = scale * 0.7;
      const from = onPlane(left, floor).x + margin;
      const to = onPlane(right, floor).x - margin;
      if (from < to) pug.setRange(from, to);
      else pug.setRange((from + to) / 2, (from + to) / 2);

      uniforms.uProjectionInverse.value.copy(camera.projectionMatrixInverse);
      uniforms.uCameraWorld.value.copy(camera.matrixWorld);
      uniforms.uCameraPosition.value.copy(camera.position);
      uniforms.uPixelAngle.value = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / height;
    }

    // pointer, for looking and booping
    const pointer = new THREE.Vector2();
    const look = new THREE.Vector2();
    let pointerSeen = false;
    function onPointerMove(event) {
      pointer.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
      pointerSeen = true;
      canvas.style.cursor = overPug(event.clientX, event.clientY) ? 'pointer' : '';
    }

    let state = null;
    const toWorld = (local) =>
      local.clone().multiplyScalar(scale).applyAxisAngle(new THREE.Vector3(0, 1, 0), state?.yaw ?? 0).add(new THREE.Vector3(state?.x ?? 0, floorY, 0));

    function toScreen(world) {
      const point = world.clone().project(camera);
      return { x: ((point.x + 1) / 2) * window.innerWidth, y: ((1 - point.y) / 2) * window.innerHeight };
    }

    function overPug(px, py) {
      if (!state) return false;
      const middle = toScreen(toWorld(new THREE.Vector3(state.body.x, state.body.y + 0.15, state.body.z + 0.15)));
      const edge = toScreen(toWorld(new THREE.Vector3(state.body.x, state.body.y + 0.15, state.body.z + 0.15)).add(new THREE.Vector3(scale * 0.75, 0, 0)));
      const radius = Math.abs(edge.x - middle.x);
      return Math.hypot((px - middle.x) / radius, (py - middle.y) / (radius * 0.9)) < 1;
    }

    let bubbleId = 0;
    const boopCounts = new Map();
    function say(text, x, y, list) {
      const item = { id: bubbleId++, x, y, text };
      if (list === 'snores') {
        snores = [...snores, item];
        setTimeout(() => (snores = snores.filter((other) => other.id !== item.id)), SNORE_MS);
      } else {
        bubbles = [...bubbles, item];
        setTimeout(() => (bubbles = bubbles.filter((other) => other.id !== item.id)), BUBBLE_MS);
      }
    }

    function onBoop(event) {
      if (!overPug(event.clientX, event.clientY)) return;
      playBoop();
      const boops = pug.boop();
      const said = boopCounts.get(boops) ?? 0;
      boopCounts.set(boops, said + 1);
      say(boops[said % boops.length], event.clientX, event.clientY, 'bubbles');
    }

    const start = performance.now();
    let previous = 0;
    let lastSnore = 0;
    const yAxis = new THREE.Vector3(0, 1, 0);
    const inverse = new THREE.Matrix4();

    function render() {
      const now = (performance.now() - start) / 1000;
      const delta = Math.min(0.05, now - previous);
      previous = now;

      look.lerp(pointerSeen ? pointer : new THREE.Vector2(), 0.08);
      state = pug.update(now, delta, scale, look);

      uniforms.uRoot.value.set(state.x, floorY, 0);
      uniforms.uScale.value = scale;
      uniforms.uYaw.value = state.yaw;
      uniforms.uBody.value.copy(state.body);
      uniforms.uBodyInverse.value.setFromMatrix4(inverse.makeRotationFromQuaternion(state.bodyQuat.clone().invert()));
      uniforms.uBodySize.value.copy(state.bodySize);
      uniforms.uHead.value.copy(state.head);
      uniforms.uHeadInverse.value.setFromMatrix4(inverse.makeRotationFromQuaternion(state.headQuat.clone().invert()));
      state.joints.forEach((joint, index) => uniforms.uJoints.value[index].copy(joint));
      state.paws.forEach((paw, index) => uniforms.uPaws.value[index].copy(paw));
      uniforms.uOpen.value = state.open;
      uniforms.uEars.value.set(...state.ears);
      uniforms.uWag.value = state.wag;
      uniforms.uPuff.value = state.puff;
      uniforms.uTongue.value = state.tongue;
      uniforms.uLight.value.copy(LIGHT).applyAxisAngle(yAxis, -state.yaw);

      // a little "z" floats up on each snore
      if (state.asleep > 0.9 && state.breath < -0.97 && now - lastSnore > 2) {
        lastSnore = now;
        const spot = toScreen(toWorld(state.head.clone().add(new THREE.Vector3(0, 0.45, 0))));
        say('z', spot.x, spot.y, 'snores');
      }

      renderer.render(scene, camera);
      frame = requestAnimationFrame(render);
    }

    function onMotionChange() {
      pug.setStill(reducedMotion.matches);
    }

    resize();
    // measure again once the page around us has mounted, and when the web fonts change the text height
    requestAnimationFrame(resize);
    document.fonts?.ready.then(resize);
    // and once the name has finished typing and settled
    const settle = setTimeout(resize, 2000);
    render();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onBoop);
    reducedMotion.addEventListener('change', onMotionChange);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settle);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onBoop);
      reducedMotion.removeEventListener('change', onMotionChange);
      delete window.__khaiTun;
      screen.geometry.dispose();
      material.dispose();
      renderer.dispose();
    };
  });
</script>

<canvas bind:this={canvas} aria-hidden="true"></canvas>

{#each bubbles as bubble (bubble.id)}
  <p class="bubble" style:left="{bubble.x}px" style:top="{bubble.y}px" aria-live="polite">{bubble.text}</p>
{/each}

{#each snores as snore (snore.id)}
  <span class="snore" style:left="{snore.x}px" style:top="{snore.y}px" aria-hidden="true">{snore.text}</span>
{/each}

<style>
  canvas {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100vh;
    height: 100dvh;
    display: block;
  }

  .bubble {
    position: fixed;
    z-index: 2;
    pointer-events: none;
    white-space: nowrap;
    padding: 6px 12px;
    border-radius: 999px;
    background: var(--fg);
    color: var(--bg);
    font-size: 15px;
    animation: pop 1.4s cubic-bezier(0.2, 0.7, 0.1, 1) forwards;
  }

  .snore {
    position: fixed;
    z-index: 1;
    pointer-events: none;
    color: var(--muted);
    font-size: 22px;
    animation: drift 2.6s ease-out forwards;
  }

  @keyframes pop {
    0% {
      opacity: 0;
      transform: translate(-50%, -60%) scale(0.6);
    }
    15% {
      opacity: 1;
      transform: translate(-50%, -140%) scale(1.05);
    }
    70% {
      opacity: 1;
      transform: translate(-50%, -170%) scale(1);
    }
    100% {
      opacity: 0;
      transform: translate(-50%, -220%) scale(0.95);
    }
  }

  @keyframes drift {
    0% {
      opacity: 0;
      transform: translate(-50%, 0) scale(0.7);
    }
    20% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: translate(-10%, -70px) scale(1.2);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .bubble {
      animation-duration: 0.01s;
      animation-fill-mode: none;
      transform: translate(-50%, -150%);
    }
  }
</style>
