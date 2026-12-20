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
    fur = smin(fur, sdEllipsoid(bp - vec3(0.0, -0.04, uBodySize.z * 0.5), vec3(0.37, 0.35, 0.3)), 0.16);

    // legs and paws, melted into the body
    for (int i = 0; i < 4; i++) {
      fur = smin(fur, sdLimb(p, uJoints[i], uPaws[i], 0.13, 0.105), 0.12);
      fur = smin(fur, sdEllipsoid(p - uPaws[i] - vec3(0.0, -0.01, 0.035), vec3(0.11, 0.075, 0.14)), 0.06);
    }

    // tail: a tight curl sitting on his back
    vec3 tp = bp - vec3(uWag * 0.05, uBodySize.y * 0.78, -uBodySize.z * 0.72);
    tp.xz = rot(uWag * 0.25) * tp.xz;
    fur = smin(fur, sdTorus(tp, vec2(0.075, 0.072)), 0.07);

    // head: big and round, with chubby cheeks, melted into the chest
    vec3 hp = uHeadInverse * (p - uHead);
    float head = sdEllipsoid(hp, vec3(0.42, 0.37, 0.37));
    head = smin(head, sdEllipsoid(hp - vec3(0.0, -0.12, 0.12), vec3(0.4, 0.26, 0.3)), 0.1);
    fur = smin(fur, head, 0.2);

    // muzzle and ears are the black mask
    float muzzle = sdEllipsoid(hp - vec3(0.0, -0.11, 0.33), vec3(0.23 * (1.0 + uPuff * 0.08), 0.16, 0.13 * (1.0 + uPuff * 0.15)));
    vec3 ep = vec3(abs(hp.x), hp.y, hp.z) - vec3(0.29, 0.26, 0.04);
    float flick = hp.x > 0.0 ? uEars.x : uEars.y;
    ep.xy = rot(1.05 + flick) * ep.xy;
    ep.yz = rot(-0.7) * ep.yz;
    ep.y += 0.07;
    float ears = sdEllipsoid(ep, vec3(0.095, 0.11, 0.035));
    float mask = min(muzzle, ears);

    float nose = sdEllipsoid(hp - vec3(0.0, -0.04, 0.455), vec3(0.075, 0.05, 0.045));
    vec3 eq = vec3(abs(hp.x), hp.y, hp.z) - vec3(0.17, 0.05, 0.295);
    float eyes = sdEllipsoid(eq, vec3(0.082, 0.082 * max(uOpen, 0.08), 0.07));
    float tongue = uTongue > 0.02
      ? sdEllipsoid(hp - vec3(0.0, -0.26 - 0.03 * uTongue, 0.39), vec3(0.055, 0.07, 0.03) * uTongue)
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
    vec3 color = mix(uFur, uBelly, smoothstep(-0.2, -0.38, bp.y) * smoothstep(-0.3, 0.1, bp.z) * 0.7 * onBody);

    vec3 hp = uHeadInverse * (p - uHead);
    if (hp.z > 0.05) {
      vec3 eq = vec3(abs(hp.x), hp.y, hp.z) - vec3(0.17, 0.05, 0.295);
      // the black mask spreads from the muzzle over the cheeks, with a soft edge
      float muzzle = length((hp.xy - vec2(0.0, -0.1)) / vec2(0.27, 0.2));
      color = mix(color, uMask, smoothstep(1.02, 0.94, muzzle) * smoothstep(0.18, 0.26, hp.z));
      float eyePatch = smoothstep(0.13, 0.1, length(eq.xy * vec2(1.0, 1.2)));
      color = mix(color, uMask, eyePatch * 0.4);

      // a soft fold over the nose
      float fold = abs(length(vec2(hp.x * 1.3, hp.y + 0.02)) - 0.13);
      float folds = smoothstep(0.02, 0.008, fold) * smoothstep(0.08, 0.11, hp.y) * smoothstep(0.1, 0.06, abs(hp.x));
      color = mix(color, mix(uFur, uMask, 0.4), folds);

      // shut eyes are a soft curved line
      if (uOpen < 0.3) {
        float lid = abs(length(eq.xy - vec2(0.0, 0.06)) - 0.085);
        color = mix(color, uInk, smoothstep(0.014, 0.006, lid) * step(eq.y, 0.0) * (1.0 - uOpen / 0.3));
      }
    }
    return color;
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
      result = vec4(uInk, 0.16 * (1.0 - smoothstep(0.55, 1.0, length(offset))));
    }

    // only march where he could be
    vec3 center = vec3(0.0, 0.62, 0.15);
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
          : material < 2.5 ? uEye
          : material < 3.5 ? uEye * 1.4
          : uTongueColor;

        // two soft tones of light, a little warm bounce from below and a rim
        float light = mix(0.7, 1.0, smoothstep(-0.05, 0.2, ndl));
        float ao = clamp(mapOnly(p + n * 0.08) / 0.08, 0.0, 1.0);
        vec3 color = base * light * mix(0.82, 1.0, ao);
        color += base * 0.08 * clamp(-n.y, 0.0, 1.0);
        color += vec3(1.0, 0.96, 0.9) * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.12 * (material < 0.5 ? 1.0 : 0.5);

        // shiny eyes and nose
        if (material > 1.5 && material < 3.5) {
          float shine = pow(max(dot(reflect(-l, n), v), 0.0), material < 2.5 ? 60.0 : 25.0);
          color += vec3(1.0) * shine * (material < 2.5 ? 0.9 : 0.35);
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
