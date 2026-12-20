const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

const clocks = document.querySelectorAll('.clock');
const tick = () => {
  const t = new Date().toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false });
  clocks.forEach((c) => { c.textContent = t; });
};
tick();
setInterval(tick, 30000);

// Header turns solid once the full-bleed hero has scrolled away.
const bar = document.querySelector('.bar');
const hero = document.querySelector('.hero, .cs-hero');
const solid = () => bar.classList.toggle('solid', !hero || scrollY > hero.offsetHeight - 80);
addEventListener('scroll', solid, { passive: true });
solid();

const io = new IntersectionObserver((entries) => {
  entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
}, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

// Wireframe lens follows the cursor over each project image.
document.querySelectorAll('.p-media').forEach((m) => {
  m.addEventListener('pointermove', (e) => {
    const r = m.getBoundingClientRect();
    m.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    m.style.setProperty('--my', (e.clientY - r.top) + 'px');
  });
});

// Clay / final comparison.
document.querySelectorAll('.compare').forEach((c) => {
  const input = c.querySelector('input');
  input.addEventListener('input', () => c.style.setProperty('--x', input.value + '%'));
});

// Arrow keys move between case studies (not while a slider or field has focus, or the lightbox is open).
const prevLink = document.querySelector('.rail [rel="prev"]');
const nextLink = document.querySelector('.rail [rel="next"]');
if (prevLink && nextLink) {
  addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input, textarea, select') || document.querySelector('dialog[open]')) return;
    if (e.key === 'ArrowLeft') prevLink.click();
    if (e.key === 'ArrowRight') nextLink.click();
  });
}

// Lightbox for breakdown and detail shots.
const lb = document.querySelector('.lightbox');
if (lb) {
  const big = lb.querySelector('img');
  document.querySelectorAll('img[data-zoom]').forEach((im) => {
    im.addEventListener('click', () => { big.src = im.currentSrc || im.src; big.alt = im.alt; lb.showModal(); });
  });
  lb.addEventListener('click', () => lb.close());
}

(() => {
  // Background: drifting fog layers that settle into topographic contour lines, in monochrome.
  const cv = document.getElementById('atmos');
  const gl = cv && cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) { if (cv) cv.remove(); return; }

  const vs = `#version 300 es
  in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
  const fs = `#version 300 es
  precision highp float;
  uniform vec2 res; uniform float t; uniform float scroll;
  out vec4 o;
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0., a = .5;
    mat2 r = mat2(.8, .6, -.6, .8);
    for (int i = 0; i < 5; i++) { v += a * n(p); p = r * p * 2.03 + 11.7; a *= .5; }
    return v;
  }
  void main() {
    vec2 uv = gl_FragCoord.xy / res;
    vec2 p = (gl_FragCoord.xy - .5 * res) / res.y * 2.2;
    p.y -= scroll * .9;                       // fog drifts slower than the page: depth
    float s = t * .014;
    vec2 q = vec2(fbm(p + vec2(0., s)), fbm(p + vec2(5.2, 1.3) - s));
    vec2 r = vec2(fbm(p + 3.6 * q + vec2(1.7, 9.2) + s * 1.4), fbm(p + 3.6 * q + vec2(8.3, 2.8)));
    float v = fbm(p + 3.2 * r);

    // one moonlit pool on the right of the viewport; everything else falls off into night
    vec2 m = vec2(.8, .72);
    vec2 d = (uv - m) * vec2(res.x / res.y, 1.);
    float moon = exp(-dot(d, d) * 2.6);
    moon *= .92 + .08 * sin(t * .25);         // slow breathing
    float rim = exp(-dot(d, d) * 14.);        // brighter core

    float fog = smoothstep(.3, .9, v);
    vec3 night = vec3(.030, .033, .040);
    vec3 lit = vec3(.16, .17, .19);
    vec3 col = night + (lit - night) * fog * (moon * .85 + rim * .35);
    col += night * fog * .35;                 // barely-there fog in the dark

    // contour lines only where the moonlight reaches, like terrain read by moonlight
    float lv = v * 16.;
    float w = fwidth(lv);
    float line = 1. - smoothstep(0., w * 1.4, abs(fract(lv) - .5) - (.5 - w));
    col += line * vec3(.05, .055, .06) * smoothstep(.05, .7, moon) * (.4 + .6 * smoothstep(.35, .75, r.x));

    col *= mix(.65, 1., smoothstep(1.3, .3, length(uv - vec2(.6, .6))));
    o = vec4(col, 1.);
  }`;
  const sh = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); return x; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.remove(); return; }
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uRes = gl.getUniformLocation(pr, 'res'), uT = gl.getUniformLocation(pr, 't'), uS = gl.getUniformLocation(pr, 'scroll');

  const SCALE = 0.6;
  const size = () => {
    cv.width = Math.round(innerWidth * SCALE); cv.height = Math.round(innerHeight * SCALE);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform2f(uRes, cv.width, cv.height);
  };
  const t0 = performance.now() - 40000;
  const frame = (now) => {
    gl.uniform1f(uT, (now - t0) / 1000);
    gl.uniform1f(uS, scrollY / Math.max(innerHeight, 1));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  size();
  frame(performance.now());
  addEventListener('resize', () => { size(); frame(performance.now()); });
  if (reduce) { addEventListener('scroll', () => frame(performance.now()), { passive: true }); return; }
  let last = 0;
  const loop = (now) => {
    if (now - last > 1000 / 24) { frame(now); last = now; }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
})();
