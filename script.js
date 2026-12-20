const clock = document.getElementById('clock');
const tick = () => {
  clock.textContent = new Date().toLocaleTimeString('ko-KR', {
    timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false
  });
};
tick();
setInterval(tick, 30000);

document.querySelectorAll('.detail').forEach((d) => {
  const viewer = d.querySelector('.viewer');
  d.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-pass]');
    if (!btn) return;
    viewer.dataset.show = btn.dataset.pass;
    d.querySelectorAll('button[data-pass]').forEach((b) => b.setAttribute('aria-pressed', b === btn));
  });
});

const track = document.querySelector('.track');
const bar = document.querySelector('.progress');
const step = () => track.querySelector('li').offsetWidth + 18;

document.querySelector('.arrows .prev').addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
document.querySelector('.arrows .next').addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));

const updateBar = () => {
  const max = track.scrollWidth - track.clientWidth;
  const seen = track.clientWidth / track.scrollWidth;
  const p = max > 0 ? seen + (1 - seen) * (track.scrollLeft / max) : 1;
  bar.style.setProperty('--p', (p * 100).toFixed(1) + '%');
};
track.addEventListener('scroll', updateBar, { passive: true });
window.addEventListener('resize', updateBar);
updateBar();

track.addEventListener('wheel', (e) => {
  if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
  const max = track.scrollWidth - track.clientWidth;
  if ((track.scrollLeft <= 0 && e.deltaY < 0) || (track.scrollLeft >= max - 1 && e.deltaY > 0)) return;
  e.preventDefault();
  track.scrollBy({ left: e.deltaY });
}, { passive: false });

let down = null;
track.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse') return;
  down = { x: e.clientX, left: track.scrollLeft, moved: false };
});
window.addEventListener('pointermove', (e) => {
  if (!down) return;
  const dx = e.clientX - down.x;
  if (Math.abs(dx) > 5) { down.moved = true; track.classList.add('dragging'); }
  if (down.moved) track.scrollLeft = down.left - dx;
});
window.addEventListener('pointerup', () => {
  if (!down) return;
  down = null;
  requestAnimationFrame(() => track.classList.remove('dragging'));
});
track.addEventListener('dragstart', (e) => e.preventDefault());

document.addEventListener('keydown', (e) => {
  const open = document.querySelector('.detail:target');
  if (!open) return;
  if (e.key === 'Escape') location.hash = 'work';
  if (e.key === 'ArrowLeft') open.querySelector('.d-nav a:first-child').click();
  if (e.key === 'ArrowRight') open.querySelector('.d-nav a:last-child').click();
});
window.addEventListener('hashchange', () => {
  const open = document.querySelector('.detail:target');
  if (!open) return;
  const panel = open.querySelector('.d-panel');
  panel.scrollTop = 0;
  panel.style.translate = '';
  open.querySelector('.switch button[data-pass="final"]').click();
});

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('.viewer').forEach((v) => {
  let dragging = false;
  const cv = v.querySelector('.v-canvas');
  const move = (e) => {
    const r = cv.getBoundingClientRect();
    const x = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
    v.style.setProperty('--x', (x * 100).toFixed(2) + '%');
  };
  const stop = () => { dragging = false; v.classList.remove('splitting'); };
  cv.addEventListener('pointerdown', (e) => {
    if (v.dataset.show !== 'split' || e.button !== 0) return;
    e.preventDefault();
    dragging = true; v.classList.add('splitting');
    cv.setPointerCapture(e.pointerId); move(e);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) return stop();
    move(e);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => cv.addEventListener(t, stop));
});

if (!reduce && matchMedia('(hover: hover)').matches) {
  document.querySelectorAll('.card').forEach((c) => {
    c.addEventListener('pointermove', (e) => {
      if (track.classList.contains('dragging')) return;
      const r = c.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      c.classList.add('tilting');
      c.style.setProperty('--rx', (x * 8).toFixed(2) + 'deg');
      c.style.setProperty('--ry', (-y * 6).toFixed(2) + 'deg');
    });
    c.addEventListener('pointerleave', () => {
      c.classList.remove('tilting');
      c.style.setProperty('--rx', '0deg');
      c.style.setProperty('--ry', '0deg');
    });
  });
}

const io = new IntersectionObserver((entries) => {
  entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
}, { threshold: 0.12 });
document.querySelectorAll('.work-head, .track li, .about > *, .contact > *').forEach((el, i) => {
  el.classList.add('reveal');
  if (el.matches('.track li')) el.style.transitionDelay = (i % 6) * 70 + 'ms';
  io.observe(el);
});

document.querySelectorAll('.detail').forEach((d) => {
  const panel = d.querySelector('.d-panel');
  const bar = d.querySelector('.d-bar');
  let start = null;
  bar.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a, button')) return;
    e.preventDefault();
    const t = (panel.style.translate || '0px 0px').split(' ').map(parseFloat);
    start = { x: e.clientX, y: e.clientY, tx: t[0] || 0, ty: t[1] || 0, rect: panel.getBoundingClientRect() };
    bar.setPointerCapture(e.pointerId);
    panel.classList.add('moving');
  });
  bar.addEventListener('pointermove', (e) => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (innerWidth < 600) {
      panel.style.translate = `0px ${Math.max(0, dy)}px`;
      return;
    }
    const r = start.rect, m = 12;
    const nx = Math.min(Math.max(dx, m - r.left), innerWidth - m - r.right);
    const ny = Math.min(Math.max(dy, m - r.top), innerHeight - m - 48 - r.top);
    panel.style.translate = `${start.tx + nx}px ${start.ty + ny}px`;
  });
  const end = (e) => {
    if (!start) return;
    const dy = e.clientY - start.y;
    start = null;
    panel.classList.remove('moving');
    if (innerWidth < 600) {
      if (dy > 110) location.hash = 'work';
      else panel.style.translate = '';
    }
  };
  bar.addEventListener('pointerup', end);
  bar.addEventListener('pointercancel', end);
  bar.addEventListener('dblclick', () => { panel.style.translate = ''; });
});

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

    // one moonlit pool, upper right behind the key art; everything else falls off into night
    vec2 m = vec2(.74, .86 + scroll * .35);
    vec2 d = (uv - m) * vec2(res.x / res.y, 1.);
    float moon = exp(-dot(d, d) * 2.6);
    moon *= .92 + .08 * sin(t * .25);         // slow breathing
    float rim = exp(-dot(d, d) * 14.);        // brighter core

    float fog = smoothstep(.3, .9, v);
    vec3 night = vec3(.030, .033, .040);
    vec3 lit = vec3(.25, .27, .30);
    vec3 col = night + (lit - night) * fog * (moon * .85 + rim * .35);
    col += night * fog * .35;                 // barely-there fog in the dark

    // contour lines only where the moonlight reaches, like terrain read by moonlight
    float lv = v * 16.;
    float w = fwidth(lv);
    float line = 1. - smoothstep(0., w * 1.4, abs(fract(lv) - .5) - (.5 - w));
    col += line * vec3(.10, .11, .12) * smoothstep(.05, .7, moon) * (.4 + .6 * smoothstep(.35, .75, r.x));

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
