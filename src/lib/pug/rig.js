import * as THREE from 'three';

// Khai Tun's body, poses and moods. Nothing here draws anything: it works out where his body,
// head, legs and paws are each frame (in his own space, standing on y = 0 and facing +z) and
// hands that to the shader in shader.js, which draws him as one smooth, continuous shape.

// Where things are in each pose. Paws are listed front-left, front-right, hind-left, hind-right.
export const POSES = {
  stand: {
    body: [0, 0.56, 0],
    bodyTilt: [0, 0, 0],
    bodySize: [0.43, 0.4, 0.5],
    head: [0, 1.02, 0.42],
    headTilt: [0, 0, 0],
    paws: [
      [0.2, 0.09, 0.32],
      [-0.2, 0.09, 0.32],
      [0.21, 0.09, -0.3],
      [-0.21, 0.09, -0.3],
    ],
    tongue: 1,
  },
  sit: {
    body: [0, 0.43, -0.1],
    bodyTilt: [-0.75, 0, 0],
    bodySize: [0.45, 0.41, 0.52],
    head: [0, 1.17, 0.2],
    headTilt: [0.05, 0, 0],
    paws: [
      [0.18, 0.09, 0.3],
      [-0.18, 0.09, 0.3],
      [0.46, 0.08, 0.12],
      [-0.46, 0.08, 0.12],
    ],
    tongue: 1,
  },
  sniff: {
    body: [0, 0.55, 0],
    bodyTilt: [0.14, 0, 0],
    bodySize: [0.43, 0.4, 0.5],
    head: [0, 0.64, 0.6],
    headTilt: [0.75, 0, 0],
    paws: [
      [0.2, 0.09, 0.34],
      [-0.2, 0.09, 0.34],
      [0.21, 0.09, -0.3],
      [-0.21, 0.09, -0.3],
    ],
    tongue: 0,
  },
  lie: {
    body: [0, 0.3, -0.08],
    bodyTilt: [0, 0, 0],
    bodySize: [0.48, 0.31, 0.55],
    head: [0, 0.55, 0.52],
    headTilt: [0.14, 0, 0.18],
    paws: [
      [0.2, 0.08, 0.66],
      [-0.2, 0.08, 0.66],
      [0.42, 0.08, -0.46],
      [-0.42, 0.08, -0.46],
    ],
    tongue: 0,
  },
};

// shoulders and hips, in the body's own frame
const JOINTS = [
  [0.19, -0.12, 0.3],
  [-0.19, -0.12, 0.3],
  [0.21, -0.12, -0.3],
  [-0.21, -0.12, -0.3],
];

// What he can get up to, how long each lasts (seconds), what usually comes next, and what a boop says
export const ACTIONS = {
  stand: { pose: 'stand', seconds: [1.5, 3.5], next: { walk: 5, sit: 2, sniff: 1, lie: 1 }, boops: ['ไข่ตุ๋น!', 'ปั๊กกันดุ่น', 'กันดุ่ย'] },
  walk: { pose: 'stand', next: { sniff: 3, sit: 3, stand: 2, walk: 1 }, boops: ['ไปไหนดี', 'ดุ่ยศักดิ์', 'ตึ๊ก ๆ'] },
  sniff: { pose: 'sniff', seconds: [2, 4], next: { walk: 3, stand: 1, sit: 1 }, boops: ['ฟุดฟิด', 'กลิ่นขนม?'] },
  sit: { pose: 'sit', seconds: [5, 9], next: { stand: 2, walk: 2, lie: 2 }, boops: ['ไข่ตุ๋น!', 'ว่าไง', 'ขอขนม'] },
  lie: { pose: 'lie', seconds: [9, 15], next: { stand: 1 }, boops: ['คร่อก…', 'ฝันถึงขนม', 'อย่าเพิ่งปลุก'], sound: { cue: 'yawn', ambience: 'snore' } },
};

const WALK_SPEED = 0.55; // his own body lengths-ish per second
const STRIDE = 0.13;
const LIFT = 0.07;
const TURN_SPEED = 3; // radians per second
const IDLE_YAW = -0.35; // when he isn't going anywhere he faces us, turned a little towards the name

function pick(weights) {
  const entries = Object.entries(weights);
  let roll = Math.random() * entries.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [name, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return name;
  }
  return entries[0][0];
}

const clone = (pose) => JSON.parse(JSON.stringify(pose));

function approach(current, target, rate) {
  if (Array.isArray(current)) {
    for (let index = 0; index < current.length; index++) {
      if (Array.isArray(current[index])) approach(current[index], target[index], rate);
      else current[index] += (target[index] - current[index]) * rate;
    }
  }
}

function shortestAngle(from, to) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

// `onAction(name)` is called whenever he starts something new
export function createPug({ onAction = () => {} } = {}) {
  const pose = clone(POSES.sit);
  let tongue = 1;
  let action = 'sit';
  let actionEnds = 4;
  let x = 0;
  let targetX = 0;
  let yaw = IDLE_YAW;
  let phase = 0;
  let range = [-1, 1];
  let still = false;
  // set by hold(): keep doing this one thing (for screenshots)
  let held = null;
  let lastNow = 0;

  // blinking and ear flicks
  let blinkAt = 2;
  let flickAt = 3;
  let flickStart = -10;
  let flickSide = 0;
  let hop = 0;
  let crouch = 0;

  function start(name, now) {
    action = name;
    const { seconds } = ACTIONS[name];
    actionEnds = seconds ? now + seconds[0] + Math.random() * (seconds[1] - seconds[0]) : Infinity;
    if (name === 'walk') {
      // somewhere noticeably different, inside his patch of the page
      const [left, right] = range;
      const span = right - left;
      let next = x;
      for (let tries = 0; tries < 6 && Math.abs(next - x) < span * 0.25; tries++) next = left + Math.random() * span;
      targetX = next;
      // a little crouch before he sets off
      crouch = 1;
    }
    onAction(name, ACTIONS[name]);
  }

  // the left and right edges he may wander between, in world units
  function setRange(left, right) {
    range = [Math.min(left, right), Math.max(left, right)];
    x = THREE.MathUtils.clamp(x, range[0], range[1]);
    targetX = THREE.MathUtils.clamp(targetX, range[0], range[1]);
  }

  // with reduced motion he just sits still where he is
  function setStill(value) {
    still = value;
    if (still) {
      action = 'sit';
      Object.assign(pose, clone(POSES.sit));
      yaw = IDLE_YAW;
    }
  }

  // do this one thing until released with hold(null); for screenshots and checks
  function hold(name) {
    held = name && ACTIONS[name] ? name : null;
    if (held) {
      start(held, lastNow);
      if (held !== 'walk') actionEnds = Infinity;
    }
  }

  function boop() {
    hop = 1;
    return ACTIONS[action].boops;
  }

  // `scale` converts his body lengths to world units; `look` is the pointer in -1..1 screen space
  function update(now, delta, scale, look) {
    const result = {};
    lastNow = now;

    if (!still) {
      if (action !== 'walk' && now > actionEnds) start(held ?? pick(ACTIONS[action].next), now);

      // walking: turn to face where he's going, then trot there
      let moving = 0;
      let wantYaw = IDLE_YAW;
      if (action === 'walk') {
        const distance = targetX - x;
        wantYaw = Math.sign(distance || 1) * (Math.PI / 2);
        if (Math.abs(shortestAngle(yaw, wantYaw)) < 0.5 && crouch < 0.25) {
          const step = Math.sign(distance) * Math.min(Math.abs(distance), WALK_SPEED * scale * delta);
          x += step;
          moving = Math.abs(step) / (scale * delta || 1);
          phase += (moving / STRIDE) * delta * 1.4;
        }
        if (Math.abs(distance) < 0.01 * scale) start(held === 'walk' ? 'walk' : pick(ACTIONS.walk.next), now);
      }
      const turn = shortestAngle(yaw, wantYaw);
      yaw += Math.sign(turn) * Math.min(Math.abs(turn), TURN_SPEED * delta);

      // ease into the pose for what he's doing; lying down and getting up take a little longer
      const target = POSES[ACTIONS[action].pose];
      const rate = 1 - Math.exp(-delta / (action === 'lie' || pose.body[1] < 0.42 ? 0.3 : 0.16));
      approach(pose.body, target.body, rate);
      approach(pose.bodyTilt, target.bodyTilt, rate);
      approach(pose.bodySize, target.bodySize, rate);
      approach(pose.head, target.head, rate);
      approach(pose.headTilt, target.headTilt, rate);
      approach(pose.paws, target.paws, rate);
      tongue += (target.tongue - tongue) * rate;

      result.moving = moving;
    }

    const asleep = action === 'lie' ? THREE.MathUtils.clamp((0.48 - pose.body[1]) / 0.17, 0, 1) : 0;
    const awake = 1 - asleep;

    // body, with breathing and a bob while walking
    const breath = still ? 0 : Math.sin(now * THREE.MathUtils.lerp(2.8, 1.65, asleep));
    const walking = still ? 0 : Math.min(1, (result.moving ?? 0) * 4);
    hop *= Math.exp(-delta * 6);
    crouch *= Math.exp(-delta * 5);
    const bob = Math.abs(Math.sin(phase)) * 0.03 * walking + Math.sin(hop * Math.PI) * hop * 0.12 - Math.sin(crouch * Math.PI) * 0.045;
    const body = new THREE.Vector3(...pose.body).add(new THREE.Vector3(0, bob, 0));
    const bodyQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(pose.bodyTilt[0] + Math.sin(phase * 2) * 0.025 * walking, 0, pose.bodyTilt[2] + Math.sin(phase) * 0.04 * walking));
    const breathe = 1 + breath * THREE.MathUtils.lerp(0.012, 0.03, asleep);
    const bodySize = new THREE.Vector3(...pose.bodySize).multiply(new THREE.Vector3(breathe, breathe, 1 + (breathe - 1) * 0.5));

    // legs: shoulders and hips ride on the body; paws swing in diagonal pairs while walking
    const joints = JOINTS.map((joint) => new THREE.Vector3(...joint).applyQuaternion(bodyQuat).add(body));
    const paws = pose.paws.map((paw, index) => {
      const offset = index === 0 || index === 3 ? 0 : Math.PI;
      const swing = Math.sin(phase + offset);
      return new THREE.Vector3(paw[0], paw[1] + Math.max(0, Math.cos(phase + offset)) * LIFT * walking, paw[2] + swing * STRIDE * walking);
    });

    // head: looks towards the pointer while awake, nods a little while walking
    const lookYaw = still ? look.x * 0.45 : THREE.MathUtils.clamp(look.x * 0.5 - (yaw - IDLE_YAW) * 0.35, -0.6, 0.6) * awake * (1 - walking * 0.7);
    const lookPitch = -look.y * 0.25 * awake * (1 - walking);
    const head = new THREE.Vector3(...pose.head).add(new THREE.Vector3(0, bob * 0.6 + Math.sin(phase * 2) * 0.015 * walking, 0));
    const headQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(pose.headTilt[0] + lookPitch, lookYaw, pose.headTilt[2] + (still ? 0 : Math.sin(now * 0.6) * 0.05 * awake), 'YXZ')
    );

    // eyes: blink now and then, the odd double blink, shut while asleep
    if (!still && now > blinkAt + 0.16) blinkAt = now + (Math.random() < 0.2 ? 0.12 : 2.5 + Math.random() * 3.5);
    const blinkPhase = (now - blinkAt) / 0.16;
    const blink = !still && blinkPhase > 0 && blinkPhase < 1 ? 1 - Math.sin(blinkPhase * Math.PI) : 1;
    const open = Math.max(0.05, blink * (1 - asleep) * (action === 'sniff' ? 0.7 : 1));

    // ears flick now and then
    if (!still && now > flickAt) {
      flickSide = Math.random() < 0.5 ? 0 : 1;
      flickStart = now;
      flickAt = now + 3 + Math.random() * 5;
    }
    const sinceFlick = now - flickStart;
    const twitch = sinceFlick < 0.6 ? Math.sin(sinceFlick * 26) * Math.exp(-sinceFlick * 7) * 0.45 * awake : 0;
    const ears = [flickSide === 0 ? twitch : 0, flickSide === 1 ? twitch : 0];

    // tail wags while he's up and about, faster after a boop
    const wag = still ? 0 : Math.sin(now * (9 + hop * 10)) * awake * (0.6 + hop);
    // snoring puffs the muzzle on each breath out
    const puff = Math.max(0, -breath) * asleep;
    const pant = still ? 1 : 0.85 + 0.15 * Math.sin(now * 7);

    return {
      x,
      yaw,
      asleep,
      breath,
      body,
      bodyQuat,
      bodySize,
      head,
      headQuat,
      joints,
      paws,
      open,
      ears,
      wag,
      puff,
      tongue: tongue * awake * pant,
    };
  }

  return { update, setRange, setStill, boop, start, hold, get action() { return action; } };
}
