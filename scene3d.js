/**
 * Real-time 3D Pixel-Dithered Sculpture + Courier Particle Stream
 * Renders a 3D classical/modern thinker bust & open ledger via WebGL SDF
 * with 4x4 Bayer 1-bit ordered dithering, plus a Canvas 2D ASCII/pixel stream.
 * Automatically falls back to a 3D projected wireframe/voxel bust if WebGL is unavailable.
 */

const VERTEX_SHADER = `
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

uniform vec2 uRes;
uniform float uTime;
uniform vec2 uRot;
uniform float uDisintegrate;
uniform float uMobile;

// Hash & 3D noise helpers for marble cracks & crown erosion
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  float nxy0 = mix(nx00, nx10, f.y);
  float nxy1 = mix(nx01, nx11, f.y);
  return mix(nxy0, nxy1, f.z);
}

mat2 rot2(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float sdEllipsoid(vec3 p, vec3 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 0.0001);
}

// Returns vec2(distance, materialId: 1=bust, 2=book, 3=orbiting voxel)
vec2 mapScene(vec3 p) {
  // Interactive rotation around figure center
  vec3 q = p;
  q.xz *= rot2(uRot.x);
  q.yz *= rot2(uRot.y);

  // Subtle classical head tilt looking down-left toward the open book
  vec3 headP = q - vec3(0.05, 0.56, 0.0);
  headP.xy *= rot2(0.18);
  headP.yz *= rot2(0.28);
  headP.xz *= rot2(0.36);

  // Cranium + jaw + brow + nose + curls
  float cranium = sdEllipsoid(headP - vec3(0.0, 0.06, 0.0), vec3(0.27, 0.32, 0.30));
  float jaw = sdEllipsoid(headP - vec3(0.0, -0.14, 0.07), vec3(0.19, 0.21, 0.22));
  float brow = sdBox(headP - vec3(0.0, 0.06, 0.24), vec3(0.15, 0.032, 0.06)) - 0.025;
  float nose = sdCapsule(headP, vec3(0.0, 0.05, 0.27), vec3(0.0, -0.09, 0.33), 0.036);
  float chin = length(headP - vec3(0.0, -0.27, 0.20)) - 0.075;

  // Sculpted curls around crown
  float curlField = sin(headP.x * 22.0) * cos(headP.y * 20.0) * sin(headP.z * 22.0);
  float crownMask = smoothstep(0.02, 0.22, headP.y - headP.z * 0.35);
  float head = smin(cranium, jaw, 0.08);
  head = smin(head, brow, 0.04);
  head = smin(head, nose, 0.03);
  head = smin(head, chin, 0.045);
  head -= curlField * 0.024 * crownMask;

  // Eye socket indentations for dramatic chiaroscuro shadow
  vec3 eyeSym = vec3(abs(headP.x) - 0.082, headP.y - 0.015, headP.z - 0.27);
  float eyeSockets = length(eyeSym) - 0.042;
  head = max(head, -eyeSockets * 0.45);

  // Neck & broad classical shoulders / torso
  float neck = sdCapsule(q, vec3(0.03, 0.16, -0.02), vec3(0.05, 0.36, -0.01), 0.125);
  float chest = sdEllipsoid(q - vec3(0.0, -0.26, 0.0), vec3(0.56, 0.48, 0.32));
  float shoulderL = sdEllipsoid(q - vec3(-0.46, -0.04, 0.02), vec3(0.24, 0.19, 0.22));
  float shoulderR = sdEllipsoid(q - vec3(0.46, -0.08, -0.02), vec3(0.24, 0.19, 0.22));
  float torso = smin(chest, shoulderL, 0.12);
  torso = smin(torso, shoulderR, 0.12);
  torso = smin(torso, neck, 0.09);

  // Forearms reaching forward to hold the open book/ledger
  float armL = sdCapsule(q, vec3(-0.50, -0.14, 0.04), vec3(-0.26, -0.28, 0.44), 0.095);
  float armR = sdCapsule(q, vec3(0.48, -0.16, 0.0), vec3(0.24, -0.26, 0.44), 0.095);
  torso = smin(torso, armL, 0.06);
  torso = smin(torso, armR, 0.06);

  float bust = smin(head, torso, 0.07);

  // Subtle marble surface fissures
  float cracks = abs(noise3(q * 6.5) - 0.5);
  bust += smoothstep(0.022, 0.0, cracks) * 0.012;

  // Dynamic crown disintegration zone on upper-right side of head
  float disZone = smoothstep(0.25, 0.85, headP.y + headP.x * 0.65 - headP.z * 0.25);
  float erode = noise3(q * 11.0 + vec3(-uTime * 0.55, -uTime * 0.4, 0.0));
  float threshold = mix(0.95, 0.36, uDisintegrate);
  if (disZone > 0.05 && erode > threshold - disZone * 0.38) {
    bust += 0.14 * disZone;
  }

  // Open hardcover book / ledger in front of chest
  vec3 bp = q - vec3(-0.22, -0.08, 0.56);
  bp.xz *= rot2(-0.42);
  bp.yz *= rot2(0.55);
  float leftPage = sdBox(bp - vec3(-0.19, 0.0, 0.0), vec3(0.19, 0.016, 0.25)) - 0.008;
  float rightPage = sdBox(bp - vec3(0.19, 0.0, 0.0), vec3(0.19, 0.016, 0.25)) - 0.008;
  // Slight page curvature
  leftPage += sin(clamp(-bp.x * 6.0, 0.0, 3.14)) * 0.018;
  rightPage += sin(clamp(bp.x * 6.0, 0.0, 3.14)) * 0.018;
  float spine = sdCapsule(bp, vec3(0.0, -0.01, -0.25), vec3(0.0, -0.01, 0.25), 0.022);
  float book = min(min(leftPage, rightPage), spine);

  // Orbiting 3D pixel cubes (symbolizing AI / structured metrics)
  float voxels = 10.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float ang = uTime * (0.45 + fi * 0.11) + fi * 1.57;
    vec3 vp = q - vec3(cos(ang) * (0.68 + fi * 0.06), 0.36 + sin(uTime * 0.9 + fi) * 0.18, sin(ang) * 0.52);
    vp.xy *= rot2(uTime * 0.7 + fi);
    vp.xz *= rot2(uTime * 0.5);
    voxels = min(voxels, sdBox(vp, vec3(0.036)));
  }

  float d = bust;
  float mat = 1.0;
  if (book < d) { d = book; mat = 2.0; }
  if (voxels < d) { d = voxels; mat = 3.0; }
  return vec2(d, mat);
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.0025, 0.0);
  return normalize(vec3(
    mapScene(p + e.xyy).x - mapScene(p - e.xyy).x,
    mapScene(p + e.yxy).x - mapScene(p - e.yxy).x,
    mapScene(p + e.yyx).x - mapScene(p - e.yyx).x
  ));
}

// 4x4 Bayer ordered dithering threshold in [0, 1]
float bayer4(vec2 coord) {
  float x = mod(floor(coord.x), 4.0);
  float y = mod(floor(coord.y), 4.0);
  float idx = 0.0;
  if (y < 0.5) {
    idx = (x < 0.5) ? 0.0 : (x < 1.5) ? 8.0 : (x < 2.5) ? 2.0 : 10.0;
  } else if (y < 1.5) {
    idx = (x < 0.5) ? 12.0 : (x < 1.5) ? 4.0 : (x < 2.5) ? 14.0 : 6.0;
  } else if (y < 2.5) {
    idx = (x < 0.5) ? 3.0 : (x < 1.5) ? 11.0 : (x < 2.5) ? 1.0 : 9.0;
  } else {
    idx = (x < 0.5) ? 15.0 : (x < 1.5) ? 7.0 : (x < 2.5) ? 13.0 : 5.0;
  }
  return (idx + 0.5) / 16.0;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;

  // Position figure on the right half (like Lacuna) on desktop, lower-right on mobile
  vec2 offset = mix(vec2(0.42, -0.15), vec2(0.18, -0.24), uMobile);
  uv -= offset;

  vec3 ro = vec3(0.0, 0.15, 2.58);
  vec3 rd = normalize(vec3(uv, -1.55));

  float t = 0.0;
  float mat = 0.0;
  bool hit = false;
  for (int i = 0; i < 68; i++) {
    vec2 res = mapScene(ro + rd * t);
    if (res.x < 0.0025) {
      hit = true;
      mat = res.y;
      break;
    }
    if (t > 4.5) break;
    t += res.x * 0.85;
  }

  float lum = 0.0;
  if (hit) {
    vec3 p = ro + rd * t;
    vec3 n = calcNormal(p);

    // Dramatic top-left key light + crisp rim light
    vec3 keyDir = normalize(vec3(-0.65, 0.82, 0.62));
    vec3 rimDir = normalize(vec3(0.85, 0.45, -0.45));

    float diff = max(dot(n, keyDir), 0.0);
    float rim = pow(1.0 - max(dot(n, -rd), 0.0), 2.4) * max(dot(n, rimDir) * 0.5 + 0.5, 0.0);
    float bounce = max(dot(n, vec3(0.0, -1.0, 0.4)), 0.0) * 0.12;

    if (mat > 2.5) {
      // Orbiting 3D AI voxel cubes glow brighter
      lum = 0.55 + diff * 0.45;
    } else if (mat > 1.5) {
      // Open book pages catch bright key light
      lum = 0.14 + diff * 0.86 + rim * 0.35;
    } else {
      // Classical marble bust shading + fissure darkening
      float fissure = smoothstep(0.03, 0.0, abs(noise3(p * 6.5) - 0.5));
      lum = 0.06 + pow(diff, 0.92) * 0.86 + rim * 0.58 + bounce - fissure * 0.48;
    }

    // Subtle scanline / pixel-step modulation
    lum = clamp(lum, 0.0, 1.0);
  } else {
    // Faint atmospheric pixel dust halo around the figure
    float halo = exp(-length(uv) * 2.6) * 0.055;
    lum = halo;
  }

  // Mobile dim factor so headline remains crisp
  lum *= mix(1.0, 0.58, uMobile);

  // 1-bit Bayer dithering output (#030303 vs #EDEDED)
  float dither = bayer4(gl_FragCoord.xy);
  float bit = step(dither, lum);
  vec3 col = mix(vec3(0.012), vec3(0.929), bit);
  gl_FragColor = vec4(col, 1.0);
}
`;

window.Lacuna3DScene = class Lacuna3DScene {
  constructor(ditherCanvas, particleCanvas) {
    this.ditherCanvas = ditherCanvas;
    this.particleCanvas = particleCanvas;
    this.pCtx = particleCanvas.getContext('2d');

    // Modes: 2px sharp 1-bit dither (default), 3px classic, 5px retro pixel
    this.pixelModes = [
      { label: '1-BIT', scale: 2 },
      { label: 'CLASSIC', scale: 3 },
      { label: 'RETRO', scale: 5 },
    ];
    this.modeIndex = 0;

    this.mouse = { x: 0, y: 0, targetX: 0, targetY: 0, px: -999, py: -999 };
    this.dragging = false;
    this.dragOffset = { x: 0, y: 0 };
    this.lastPointer = { x: 0, y: 0 };

    this.particles = [];
    this.glyphs = ['A', 'I', 'C', 'R', 'M', 'K', 'P', 'I', '/', '-', '+', '0', '1', '·'];
    this.startTime = performance.now();
    this.rafId = null;

    this.initWebGL();
    this.resize();
    this.seedParticles();
    this.bindEvents();
  }

  initWebGL() {
    const gl =
      this.ditherCanvas.getContext('webgl', { antialias: false, powerPreference: 'high-performance' }) ||
      this.ditherCanvas.getContext('experimental-webgl');
    this.gl = gl;

    if (!gl) {
      this.fallbackCtx = this.ditherCanvas.getContext('2d');
      return;
    }

    const vs = this.compileShader(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = this.compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      this.gl = null;
      this.fallbackCtx = this.ditherCanvas.getContext('2d');
      return;
    }

    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      this.gl = null;
      this.fallbackCtx = this.ditherCanvas.getContext('2d');
      return;
    }

    this.program = program;
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const posLoc = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    this.uniforms = {
      uRes: gl.getUniformLocation(program, 'uRes'),
      uTime: gl.getUniformLocation(program, 'uTime'),
      uRot: gl.getUniformLocation(program, 'uRot'),
      uDisintegrate: gl.getUniformLocation(program, 'uDisintegrate'),
      uMobile: gl.getUniformLocation(program, 'uMobile'),
    };
  }

  compileShader(type, src) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  cyclePixelMode() {
    this.modeIndex = (this.modeIndex + 1) % this.pixelModes.length;
    this.resize();
    return this.pixelModes[this.modeIndex].label;
  }

  resize() {
    const rect = this.ditherCanvas.parentElement.getBoundingClientRect();
    this.width = Math.max(320, Math.floor(rect.width));
    this.height = Math.max(420, Math.floor(rect.height));

    const pixelScale = this.pixelModes[this.modeIndex].scale;
    this.renderW = Math.max(120, Math.floor(this.width / pixelScale));
    this.renderH = Math.max(120, Math.floor(this.height / pixelScale));

    this.ditherCanvas.width = this.renderW;
    this.ditherCanvas.height = this.renderH;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.particleCanvas.width = Math.floor(this.width * dpr);
    this.particleCanvas.height = Math.floor(this.height * dpr);
    this.pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (this.gl) {
      this.gl.viewport(0, 0, this.renderW, this.renderH);
    }
  }

  seedParticles() {
    this.particles = [];
    const count = 130;
    for (let i = 0; i < count; i++) {
      this.particles.push(this.createParticle(true));
    }
  }

  createParticle(randomProgress = false) {
    const isBook = Math.random() < 0.28;
    const w = this.width || 1200;
    const h = this.height || 800;
    const mobile = w < 900;

    // Origin either from the open book or from the upper-right crown
    const originX = isBook
      ? w * (mobile ? 0.48 : 0.58) + (Math.random() - 0.5) * 90
      : w * (mobile ? 0.66 : 0.72) + (Math.random() - 0.5) * 65;
    const originY = isBook
      ? h * (mobile ? 0.72 : 0.63) + (Math.random() - 0.5) * 40
      : h * (mobile ? 0.34 : 0.32) + (Math.random() - 0.5) * 50;

    const life = 2.6 + Math.random() * 2.8;
    const age = randomProgress ? Math.random() * life : 0;

    const typeRand = Math.random();
    const kind = typeRand < 0.42 ? 'pixel' : typeRand < 0.72 ? 'dash' : 'char';

    return {
      x: originX,
      y: originY,
      vx: isBook ? (Math.random() - 0.3) * 18 : 26 + Math.random() * 68,
      vy: isBook ? -(24 + Math.random() * 34) : -(22 + Math.random() * 58),
      size: 2 + Math.floor(Math.random() * 4),
      char: this.glyphs[Math.floor(Math.random() * this.glyphs.length)],
      angle: -0.45 + (Math.random() - 0.5) * 0.45,
      kind,
      age,
      life,
      isBook,
    };
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resize());

    window.addEventListener('pointermove', (e) => {
      const rect = this.ditherCanvas.getBoundingClientRect();
      this.mouse.px = e.clientX - rect.left;
      this.mouse.py = e.clientY - rect.top;

      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      this.mouse.targetX = nx * 0.32;
      this.mouse.targetY = ny * 0.2;

      if (this.dragging) {
        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        this.dragOffset.x += dx * 0.008;
        this.dragOffset.y = Math.max(-0.45, Math.min(0.45, this.dragOffset.y + dy * 0.006));
        this.lastPointer = { x: e.clientX, y: e.clientY };
      }
    });

    this.ditherCanvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.lastPointer = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('pointerup', () => {
      this.dragging = false;
    });
  }

  renderFallback2D(elapsed) {
    const ctx = this.fallbackCtx;
    if (!ctx) return;
    const w = this.renderW;
    const h = this.renderH;
    ctx.fillStyle = '#030303';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.72;
    const cy = h * 0.54;
    const r = Math.min(w, h) * 0.24;

    ctx.strokeStyle = '#ededed';
    ctx.lineWidth = 1;
    // Rotating 3D wireframe octahedron + rings fallback
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + elapsed * 0.45 + this.mouse.x;
      const x1 = cx + Math.cos(a) * r;
      const y1 = cy + Math.sin(a) * r * 0.42;
      ctx.fillStyle = i % 2 === 0 ? '#ededed' : '#7a808a';
      ctx.fillRect(Math.round(x1), Math.round(y1), 2, 2);
    }
  }

  updateParticles(dt, disintegrateFactor) {
    const ctx = this.pCtx;
    ctx.clearRect(0, 0, this.width, this.height);

    const activeBoost = 0.45 + disintegrateFactor * 0.85;

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.age += dt * (p.isBook ? 0.9 : 0.75 + activeBoost * 0.5);
      if (p.age >= p.life) {
        this.particles[i] = this.createParticle(false);
        continue;
      }

      // Gentle upward/rightward drift + cursor wind repulsion
      p.x += p.vx * dt * activeBoost;
      p.y += p.vy * dt * activeBoost;

      const dx = p.x - this.mouse.px;
      const dy = p.y - this.mouse.py;
      const dist = Math.hypot(dx, dy);
      if (dist < 110 && dist > 1) {
        const push = ((110 - dist) / 110) * 90 * dt;
        p.x += (dx / dist) * push;
        p.y += (dy / dist) * push;
      }

      const t = p.age / p.life;
      const alpha = Math.sin(t * Math.PI) * (p.isBook ? 0.88 : 0.92 * activeBoost);
      if (alpha <= 0.04) continue;

      ctx.save();
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.fillStyle = '#ededed';
      ctx.strokeStyle = '#ededed';

      if (p.kind === 'pixel') {
        const s = Math.max(2, Math.round(p.size));
        ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s);
      } else if (p.kind === 'dash') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.lineTo(6, 0);
        ctx.stroke();
      } else {
        ctx.font = `700 ${10 + p.size}px "Space Mono", "Courier New", monospace`;
        ctx.fillText(p.char, Math.round(p.x), Math.round(p.y));
      }
      ctx.restore();
    }
  }

  start() {
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const elapsed = (now - this.startTime) / 1000;

      // Smooth mouse follow
      this.mouse.x += (this.mouse.targetX - this.mouse.x) * 0.07;
      this.mouse.y += (this.mouse.targetY - this.mouse.y) * 0.07;

      // Cyclic Lacuna disintegration wave (peaks smoothly like the preview video)
      const disintegrate = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(elapsed * 0.65 - 0.4));

      if (this.gl) {
        const gl = this.gl;
        const rotX = Math.sin(elapsed * 0.35) * 0.14 + this.mouse.x + this.dragOffset.x;
        const rotY = Math.cos(elapsed * 0.25) * 0.05 + this.mouse.y + this.dragOffset.y;
        const mobile = this.width < 900 ? 1.0 : 0.0;

        gl.uniform2f(this.uniforms.uRes, this.renderW, this.renderH);
        gl.uniform1f(this.uniforms.uTime, elapsed);
        gl.uniform2f(this.uniforms.uRot, rotX, rotY);
        gl.uniform1f(this.uniforms.uDisintegrate, disintegrate);
        gl.uniform1f(this.uniforms.uMobile, mobile);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } else {
        this.renderFallback2D(elapsed);
      }

      this.updateParticles(dt, disintegrate);
      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }
}
