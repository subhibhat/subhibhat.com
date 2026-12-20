// Draws Khai Tun by ray marching a signed distance field: every part (body, head, muzzle, legs, ears,
// tail) is a soft shape blended into the next with a smooth minimum, so he reads as one continuous,
// squishy cartoon body rather than pieces stuck together. Shading is a soft two-tone cartoon light
// with a thin dark outline. Rig values come from rig.js every frame.

export const vertexShader = /* glsl */ `
  varying vec2 vNdc;
  void main() {
    vNdc = position.xy;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const fragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vNdc;

  uniform mat4 uCameraWorld;
  uniform mat4 uProjectionInverse;
  uniform vec3 uCameraPosition;
  uniform float uPixelAngle;   // world size of one pixel at distance 1

  uniform vec3 uRoot;          // where he stands in the world
  uniform float uScale;        // world units per unit of his body
  uniform float uYaw;          // which way he faces

  uniform vec3 uBody;
  uniform mat3 uBodyInverse;
  uniform vec3 uBodySize;
  uniform vec3 uHead;
  uniform mat3 uHeadInverse;
  uniform vec3 uJoints[4];
  uniform vec3 uPaws[4];

  uniform float uOpen;         // eyes: 1 open, 0 shut
  uniform vec2 uEars;          // extra flick for each ear
  uniform float uWag;
  uniform float uPuff;
  uniform float uTongue;
  uniform vec3 uLight;         // in his own space

  uniform vec3 uFur;
  uniform vec3 uBelly;
  uniform vec3 uMask;
  uniform vec3 uEye;
  uniform vec3 uIris;
  uniform vec3 uSclera;
  uniform vec3 uTongueColor;
  uniform vec3 uInk;

  float sdEllipsoid(vec3 p, vec3 r) {
    float k0 = length(p / r);
    float k1 = length(p / (r * r));
    return k0 * (k0 - 1.0) / k1;
  }

  float sdLimb(vec3 p, vec3 a, vec3 b, float ra, float rb) {
    vec3 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h) - mix(ra, rb, h);
  }

  float sdTorus(vec3 p, vec2 t) {
    vec2 q = vec2(length(p.xz) - t.x, p.y);
    return length(q) - t.y;
  }

  float smin(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
  }

  mat2 rot(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c, -s, s, c);
  }

  // materials: 0 fur, 1 mask (muzzle, ears), 2 eyes, 3 nose, 4 tongue
  float map(vec3 p, out float material) {
    // body: a round barrel with a full chest
    vec3 bp = uBodyInverse * (p - uBody);
    float fur = sdEllipsoid(bp, uBodySize);
    fur = smin(fur, sdEllipsoid(bp - vec3(0.0, -0.04, uBodySize.z * 0.5), vec3(0.37, 0.35, 0.3)), 0.12);

    // legs and paws: joined to the body with only a small soft crease, so they stay legs as they move
    for (int i = 0; i < 4; i++) {
      float leg = sdLimb(p, uJoints[i], uPaws[i], 0.14, 0.12);
      leg = smin(leg, sdEllipsoid(p - uPaws[i] - vec3(0.0, -0.01, 0.035), vec3(0.125, 0.08, 0.15)), 0.03);
      fur = smin(fur, leg, 0.05);
    }

    // tail: a tight curl sitting on his back
    vec3 tp = bp - vec3(uWag * 0.05, uBodySize.y * 0.78, -uBodySize.z * 0.72);
    tp.xz = rot(uWag * 0.25) * tp.xz;
    fur = smin(fur, sdTorus(tp, vec2(0.075, 0.072)), 0.04);

    // head: big and round like a toy, with chubby cheeks, melted into the chest
    vec3 hp = uHeadInverse * (p - uHead);
    float head = sdEllipsoid(hp, vec3(0.5, 0.45, 0.44));
    head = smin(head, sdEllipsoid(hp - vec3(0.0, -0.14, 0.14), vec3(0.47, 0.3, 0.33)), 0.1);
    fur = smin(fur, head, 0.07);

    // the black mask: a puffy two-part muzzle and chin, and the folded ears
    vec3 mq = vec3(abs(hp.x), hp.y, hp.z);
    // the head never squashes: only the body breathes
    float puff = 1.0;
    float muzzle = sdEllipsoid(mq - vec3(0.09, -0.14, 0.37), vec3(0.15, 0.13, 0.11) * puff);
    muzzle = smin(muzzle, sdEllipsoid(hp - vec3(0.0, -0.25, 0.36), vec3(0.15, 0.08, 0.09)), 0.05);
    vec3 ep = mq - vec3(0.34, 0.3, 0.0);
    float flick = hp.x > 0.0 ? uEars.x : uEars.y;
    ep.xy = rot(1.15 + flick) * ep.xy;
    ep.yz = rot(-0.6) * ep.yz;
    ep.y += 0.09;
    float ears = sdEllipsoid(ep, vec3(0.13, 0.16, 0.04));
    float mask = min(muzzle, ears);

    float nose = sdEllipsoid(hp - vec3(0.0, -0.035, 0.47), vec3(0.1, 0.06, 0.05));
    vec3 eq = mq - vec3(0.19, 0.05, 0.37);
    // shut eyes are painted on (see furColor), so the eyeballs simply go away
    float eyes = uOpen > 0.12 ? sdEllipsoid(eq, vec3(0.105, 0.105 * uOpen, 0.08)) : 1e3;
    float tongue = uTongue > 0.02
      ? sdEllipsoid(hp - vec3(0.0, -0.28 - 0.03 * uTongue, 0.44), vec3(0.065, 0.08, 0.03) * uTongue)
      : 1e3;

    float d = smin(fur, mask, 0.035);
    d = min(d, min(eyes, min(nose, tongue)));

    material = 0.0;
    float best = fur;
    if (mask < best) { best = mask; material = 1.0; }
    if (eyes < best + 0.004) { best = eyes; material = 2.0; }
    if (nose < best + 0.004) { best = nose; material = 3.0; }
    if (tongue < best + 0.004) { material = 4.0; }
    return d;
  }

  float mapOnly(vec3 p) {
    float material;
    return map(p, material);
  }

  vec3 normalAt(vec3 p) {
    const vec2 k = vec2(1.0, -1.0);
    const float h = 0.002;
    return normalize(
      k.xyy * mapOnly(p + k.xyy * h) +
      k.yyx * mapOnly(p + k.yyx * h) +
      k.yxy * mapOnly(p + k.yxy * h) +
      k.xxx * mapOnly(p + k.xxx * h)
    );
  }

  // painted details: pinkish belly, dark patches round the eyes, forehead folds, closed-eye lines
  vec3 furColor(vec3 p) {
    vec3 bp = uBodyInverse * (p - uBody);
    float onBody = smoothstep(0.06, 0.0, sdEllipsoid(bp, uBodySize));
    // a warmer, slightly deeper tone along the top, a pale pink belly
    vec3 color = mix(uFur, uFur * vec3(0.97, 0.88, 0.74), smoothstep(0.55, 1.3, p.y) * 0.6);
    color = mix(color, uBelly, smoothstep(-0.2, -0.38, bp.y) * smoothstep(-0.3, 0.1, bp.z) * 0.7 * onBody);

    // little toe lines on the front of each paw
    for (int i = 0; i < 4; i++) {
      vec3 q = p - uPaws[i];
      float toes = smoothstep(0.012, 0.004, abs(abs(q.x) - 0.042)) * step(0.06, q.z) * step(q.y, 0.05) * step(length(q), 0.2);
      color = mix(color, uMask, toes * 0.7);
    }

    vec3 hp = uHeadInverse * (p - uHead);
    if (hp.z > 0.05) {
      vec3 eq = vec3(abs(hp.x), hp.y, hp.z) - vec3(0.19, 0.05, 0.37);

      // the mask spreads from the muzzle onto the face, and darkens round the eyes
      float muzzle = length((hp.xy - vec2(0.0, -0.15)) / vec2(0.3, 0.2));
      color = mix(color, uMask, smoothstep(1.02, 0.92, muzzle) * smoothstep(0.2, 0.28, hp.z));
      float eyePatch = smoothstep(0.17, 0.13, length(eq.xy * vec2(1.0, 1.1)));
      color = mix(color, uMask, eyePatch * mix(0.3, 0.6, uOpen));

      // pink cheeks
      float blush = smoothstep(0.1, 0.0, length(vec2(abs(hp.x) - 0.31, hp.y + 0.1)));
      color = mix(color, uTongueColor, blush * 0.35);

      // soft folds over the brow
      float brow = length(vec2(hp.x * 0.9, hp.y - 0.02));
      float folds = smoothstep(0.02, 0.006, abs(brow - 0.2)) + smoothstep(0.02, 0.006, abs(brow - 0.28));
      folds *= smoothstep(0.1, 0.16, hp.y) * smoothstep(0.2, 0.12, abs(hp.x));
      color = mix(color, mix(uFur, uMask, 0.35), clamp(folds, 0.0, 1.0));

      // shut eyes are a soft curved line
      if (uOpen < 0.3) {
        float lid = abs(length(eq.xy - vec2(0.0, 0.06)) - 0.09);
        color = mix(color, uEye, smoothstep(0.018, 0.008, lid) * step(eq.y, 0.03) * (1.0 - uOpen / 0.3));
      }
    }
    return color;
  }

  // a soft dark nose with two nostrils
  vec3 noseColor(vec3 p) {
    vec3 hp = uHeadInverse * (p - uHead);
    float nostrils = smoothstep(0.024, 0.014, length(vec2(abs(hp.x) - 0.042, (hp.y + 0.045) * 1.4)));
    return mix(uMask * 1.15, uEye * 0.6, nostrils);
  }

  // big glossy cartoon eyes: a rim of white, a warm brown iris, a dark pupil and a sparkle
  vec3 eyeColor(vec3 p) {
    vec3 hp = uHeadInverse * (p - uHead);
    vec2 e = (hp.xy - vec2(sign(hp.x) * 0.19, 0.05)) / 0.105;
    // they look a touch towards the middle, which reads as friendly
    e.x += sign(hp.x) * 0.12;
    float r = length(e);
    vec3 color = mix(uEye, uIris, smoothstep(0.5, 0.56, r));
    color = mix(color, uSclera, smoothstep(0.8, 0.86, r));
    float sparkle = smoothstep(0.2, 0.12, length(e - vec2(-0.22, 0.28)));
    sparkle += smoothstep(0.09, 0.05, length(e - vec2(0.2, -0.2)));
    return mix(color, vec3(1.0), clamp(sparkle, 0.0, 1.0));
  }

  mat3 yawMatrix(float a) {
    float c = cos(a), s = sin(a);
    return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  }

  void main() {
    // the camera ray for this pixel, moved into his own space
    vec4 view = uProjectionInverse * vec4(vNdc, 1.0, 1.0);
    view /= view.w;
    vec3 rayWorld = normalize((uCameraWorld * vec4(view.xyz, 0.0)).xyz);
    mat3 toLocal = yawMatrix(-uYaw);
    vec3 ro = toLocal * ((uCameraPosition - uRoot) / uScale);
    vec3 rd = toLocal * rayWorld;

    float pixel = uPixelAngle / uScale;
    vec4 result = vec4(0.0);

    // soft shadow on the floor (y = 0)
    if (rd.y < 0.0) {
      vec3 floorHit = ro + rd * (-ro.y / rd.y);
      vec2 offset = (floorHit.xz - vec2(uBody.x, uBody.z)) / vec2(uBodySize.x + 0.12, uBodySize.z + 0.3);
      result = vec4(uInk, 0.24 * (1.0 - smoothstep(0.35, 1.0, length(offset))));
    }

    // only march where he could be
    vec3 center = vec3(0.0, 0.7, 0.1);
    float radius = 1.3;
    vec3 oc = ro - center;
    float b = dot(oc, rd);
    float c = dot(oc, oc) - radius * radius;
    float disc = b * b - c;
    if (disc > 0.0) {
      float t = max(-b - sqrt(disc), 0.0);
      float tEnd = -b + sqrt(disc);
      float closest = 1e3;
      float closestT = t;
      float material = 0.0;
      bool hit = false;
      for (int i = 0; i < 90; i++) {
        vec3 p = ro + rd * t;
        float d = map(p, material);
        if (d < closest) { closest = d; closestT = t; }
        if (d < 0.0015 * t) { hit = true; break; }
        t += d * 0.9;
        if (t > tEnd) break;
      }

      if (hit) {
        vec3 p = ro + rd * t;
        vec3 n = normalAt(p);
        vec3 l = normalize(uLight);
        vec3 v = -rd;
        float ndl = dot(n, l);

        vec3 base = material < 0.5 ? furColor(p)
          : material < 1.5 ? uMask
          : material < 2.5 ? eyeColor(p)
          : material < 3.5 ? noseColor(p)
          : uTongueColor;

        // soft clay light: two gentle tones, a warm bounce, a sheen and a rim
        float light = mix(0.6, 1.02, smoothstep(-0.15, 0.35, ndl));
        float ao = clamp(mapOnly(p + n * 0.08) / 0.08, 0.0, 1.0);
        vec3 color = base * light * mix(0.72, 1.0, ao);
        color *= mix(0.8, 1.0, smoothstep(0.0, 0.18, p.y));
        color += base * 0.1 * clamp(-n.y, 0.0, 1.0);
        float sheen = pow(max(dot(reflect(-l, n), v), 0.0), 18.0);
        color += vec3(1.0, 0.98, 0.94) * sheen * (material < 0.5 ? 0.1 : 0.16);
        color += vec3(1.0, 0.95, 0.88) * pow(1.0 - max(dot(n, v), 0.0), 2.5) * 0.2 * (material < 0.5 ? 1.0 : 0.6);

        // shiny eyes and nose
        if (material > 1.5 && material < 3.5) {
          float shine = pow(max(dot(reflect(-l, n), v), 0.0), material < 2.5 ? 60.0 : 25.0);
          color += vec3(1.0) * shine * (material < 2.5 ? 0.5 : 0.35);
        }
        result = vec4(color, 1.0);
      } else {
        // thin outline just outside his silhouette
        float width = 1.6 * pixel * closestT;
        float outline = 1.0 - smoothstep(width * 0.5, width, closest);
        result = mix(result, vec4(uInk, 1.0), outline);
      }
    }

    gl_FragColor = result;
  }
`;
