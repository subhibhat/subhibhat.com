<script>
  import { onMount } from 'svelte';
  import * as THREE from 'three';
  import { buildPug } from './pug3d/model.js';
  import { playBoop, setSoundScene } from './sound/index.js';

  // Khai Tun as a soft, rounded 3D pug. He sits, breathes, blinks, flicks his ears and pants,
  // follows the cursor with his head, then lies down for a nap with a paw by his face and snores
  // for a while before sitting up again.
  // `stage()` returns { top, bottom } in pixels: the free space he should fit into on portrait screens
  let { stage = null } = $props();

  let canvas;
  let bubbles = $state([]);
  let snores = $state([]);

  const DAY = [
    { name: 'awake', seconds: 16, sound: { cue: 'yip' }, boops: ['ไข่ตุ๋น!', 'ปั๊กกันดุ่น', 'กันดุ่ย', 'ดุ่ยศักดิ์'] },
    { name: 'asleep', seconds: 11, sound: { cue: 'yawn', ambience: 'snore' }, boops: ['คร่อก…', 'ฝันถึงขนม', 'อย่าเพิ่งปลุก'] },
  ];

  const BUBBLE_MS = 1400;
  const SNORE_MS = 2600;
  const BLINK_SECONDS = 0.16;
  const SETTLE_SECONDS = 3;
  const BREATH_AWAKE = 1.8;
  const BREATH_ASLEEP = 1.05;
  // portrait layout: half the room he needs (pug-local units) and breathing space in px
  const SHAPE_HALF_HEIGHT = 1.15;
  const SHAPE_HALF_WIDTH = 1.15;
  const STAGE_PADDING = 16;
  const LANDSCAPE_ASPECT = 1.2;
  const WIDE_SCALE = 1.15;

  onMount(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(0, 0.15, 5);

    scene.add(new THREE.HemisphereLight('#fff3e2', '#7a5c44', 1.2));
    const sun = new THREE.DirectionalLight('#ffffff', 2);
    sun.position.set(-2.5, 3, 4);
    scene.add(sun);

    const pug = buildPug();
    scene.add(pug.root);
    // a slight three-quarter turn towards the name
    const TURN = -0.35;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const smoothPointer = new THREE.Vector2();
    let pointerInside = false;
    const origin = new THREE.Vector2();

    function onPointerMove(event) {
      pointer.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
      pointerInside = true;
      canvas.style.cursor = overPug() ? 'pointer' : '';
    }

    function overPug() {
      raycaster.setFromCamera(pointer, camera);
      return raycaster.intersectObjects(pug.hitMeshes, false).length > 0;
    }

    let stepIndex = 0;
    let stepStart = 0;
    let sleep = 0;
    let boop = 0;
    let blinkAt = 2;
    let flickAt = 3;
    let flickSide = 0;
    let flickStart = -10;
    let lastSnore = 0;
    let bubbleId = 0;
    const boopCounts = new Map();

    const now = () => (performance.now() - start) / 1000;

    function goTo(index, elapsed) {
      stepIndex = index;
      stepStart = elapsed;
      setSoundScene(DAY[index].sound);
    }

    function say(text, x, y, list = 'bubbles') {
      const item = { id: bubbleId++, x, y, text };
      if (list === 'bubbles') {
        bubbles = [...bubbles, item];
        setTimeout(() => (bubbles = bubbles.filter((other) => other.id !== item.id)), BUBBLE_MS);
      } else {
        snores = [...snores, item];
        setTimeout(() => (snores = snores.filter((other) => other.id !== item.id)), SNORE_MS);
      }
    }

    function toScreen(object, offset) {
      const point = object.localToWorld(offset.clone()).project(camera);
      return { x: ((point.x + 1) / 2) * window.innerWidth, y: ((1 - point.y) / 2) * window.innerHeight };
    }

    function onBoop(event) {
      pointer.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
      if (!overPug()) return;
      boop = 1;
      playBoop();
      const { boops } = DAY[stepIndex];
      const said = boopCounts.get(boops) ?? 0;
      boopCounts.set(boops, said + 1);
      say(boops[said % boops.length], event.clientX, event.clientY);
    }

    let baseX = 0;
    let baseY = 0;

    function resize() {
      const { innerWidth: width, innerHeight: height } = window;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      const aspect = width / height;
      const halfHeight = camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));

      // wide or landscape screens: Khai Tun sits to the right of the name
      if (width > 900 || aspect > LANDSCAPE_ASPECT) {
        baseX = Math.min(1.1 * aspect * 0.5, 1.7);
        baseY = camera.position.y - 0.1;
        pug.root.scale.setScalar(WIDE_SCALE * Math.max(0.65, Math.min(1, aspect / 1.4)));
        return;
      }

      // portrait: fit him into the free space between the header and the name below
      const area = stage?.() ?? { top: height * 0.08, bottom: height * 0.5 };
      const top = area.top + STAGE_PADDING;
      const bottom = area.bottom - STAGE_PADDING;
      const worldPerPixel = (2 * halfHeight) / height;
      const fit = Math.min((bottom - top) / 2 / SHAPE_HALF_HEIGHT, (width / 2 - STAGE_PADDING) / SHAPE_HALF_WIDTH) * worldPerPixel;
      baseX = 0;
      baseY = camera.position.y + halfHeight - ((top + bottom) / 2) * worldPerPixel;
      pug.root.scale.setScalar(Math.min(fit, WIDE_SCALE));
    }

    const start = performance.now();
    let previous = 0;
    let frame = 0;

    function render() {
      const elapsed = now();
      const delta = Math.min(0.1, elapsed - previous);
      previous = elapsed;
      const still = reducedMotion.matches;

      // his day: awake for a while, then a nap; with reduced motion he just sits there awake
      if (!still && elapsed - stepStart > DAY[stepIndex].seconds) goTo((stepIndex + 1) % DAY.length, elapsed);
      const sleepTarget = !still && DAY[stepIndex].name === 'asleep' ? 1 : 0;
      sleep += (sleepTarget - sleep) * Math.min(1, delta / (SETTLE_SECONDS / 4));
      const awake = 1 - sleep;
      // every part goes to its place for the pose first; the motion below is added on top
      pug.setPose(THREE.MathUtils.smoothstep(sleep, 0, 1));

      // blinking, with the odd double blink
      if (elapsed > blinkAt + BLINK_SECONDS) blinkAt = elapsed + (Math.random() < 0.2 ? 0.12 : 2.5 + Math.random() * 3);
      const blinkPhase = (elapsed - blinkAt) / BLINK_SECONDS;
      const blink = blinkPhase > 0 && blinkPhase < 1 ? 1 - Math.sin(blinkPhase * Math.PI) : 1;
      const open = THREE.MathUtils.lerp(still ? 1 : blink, 0.08, sleep);
      for (const eye of pug.eyes) eye.scale.y = Math.max(0.06, open);

      // breathing: quick and light awake, slow and deep asleep
      const breathRate = THREE.MathUtils.lerp(BREATH_AWAKE, BREATH_ASLEEP, sleep);
      const breath = still ? 0 : Math.sin(elapsed * breathRate * Math.PI * 0.5);
      const depth = THREE.MathUtils.lerp(0.018, 0.045, sleep);
      pug.torso.scale.multiply(new THREE.Vector3(1 + breath * depth * 0.6, 1 + breath * depth, 1 + breath * depth * 0.8));

      // snoring: the muzzle puffs out on each breath out, and a little "z" drifts up
      const puff = Math.max(0, -breath) * sleep;
      pug.muzzle.scale.set(1.35 * (1 + puff * 0.12), 0.95, 0.72 * (1 + puff * 0.2));
      if (!still && sleep > 0.9 && breath < -0.97 && elapsed - lastSnore > 2) {
        lastSnore = elapsed;
        const spot = toScreen(pug.head, new THREE.Vector3(-0.2, 0.5, 0.3));
        say('z', spot.x, spot.y, 'snores');
      }

      // panting tongue while awake
      const pant = still ? 0.5 : 0.5 + 0.5 * Math.sin(elapsed * 7);
      pug.tongue.visible = awake > 0.05;
      pug.tongue.scale.set(awake, 1.3 * awake * (0.85 + pant * 0.3), 0.45 * awake);
      pug.tongue.position.y = -0.3 - pant * 0.025 * awake;

      // now and then one ear flicks
      if (!still && elapsed > flickAt) {
        flickSide = Math.random() < 0.5 ? 0 : 1;
        flickStart = elapsed;
        flickAt = elapsed + 3 + Math.random() * 5;
      }
      const sinceFlick = elapsed - flickStart;
      const twitch = sinceFlick < 0.6 ? Math.sin(sinceFlick * 28) * Math.exp(-sinceFlick * 7) * 0.5 * awake : 0;
      pug.ears.forEach((ear, side) => {
        const direction = side === 0 ? -1 : 1;
        ear.rotation.z = ear.userData.rest + (side === flickSide ? twitch * direction : 0) + 0.15 * sleep * direction;
      });

      // tail wags while awake
      pug.tail.rotation.z += still ? 0 : Math.sin(elapsed * 9) * 0.25 * awake;

      // head: follows the cursor while awake, with a slow curious tilt
      smoothPointer.lerp(pointerInside ? pointer : origin, 0.06);
      const sway = still ? 0 : Math.sin(elapsed * 0.5) * 0.06;
      pug.head.rotation.y += (smoothPointer.x * 0.55 - TURN * 0.4) * awake;
      pug.head.rotation.x += -smoothPointer.y * 0.3 * awake;
      pug.head.rotation.z += sway * awake;

      // a boop squashes him for a moment
      boop *= Math.pow(0.02, delta);
      const squash = still ? 0 : Math.sin(boop * Math.PI) * boop * 0.12;

      pug.root.position.set(baseX, baseY, 0);
      pug.pug.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
      pug.pug.rotation.y = TURN;

      renderer.render(scene, camera);
      frame = requestAnimationFrame(render);
    }

    goTo(0, 0);
    resize();
    // measure again once the page around us has mounted, and when the web fonts change the text height
    requestAnimationFrame(resize);
    document.fonts?.ready.then(resize);
    render();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onBoop);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onBoop);
      pug.dispose();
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
