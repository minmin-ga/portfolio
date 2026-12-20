const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

const clocks = document.querySelectorAll('.clock');
const tick = () => {
  const t = new Date().toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false });
  clocks.forEach((c) => { c.textContent = t; });
};
tick();
setInterval(tick, 30000);

// ---------- data → DOM ----------
// Every value from projects.json goes in through textContent or a checked attribute, never as HTML.

const h = (tag, attrs, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false || kid === '') continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
};
const pad = (n) => String(n).padStart(2, '0');
const text = (v) => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v));

// Only images published into this repository are shown.
const SRC = /^assets\/projects\/[a-z0-9-]+\/[a-z0-9._-]+\.(jpe?g|png|webp|gif)$/i;
const imgSrc = (p) => (typeof p === 'string' && SRC.test(p) && !p.includes('..') ? p : '');
const safeLink = (u) => {
  try { const x = new URL(text(u)); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : ''; } catch { return ''; }
};
const projectUrl = (p) => 'project.html?id=' + encodeURIComponent(p.id);

function vimeoEmbed(raw) {
  try {
    const u = new URL(text(raw));
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return '';
    let m;
    if (u.hostname === 'vimeo.com' || u.hostname === 'www.vimeo.com') m = u.pathname.match(/^\/(\d+)(?:\/([a-zA-Z0-9]+))?\/?$/);
    else if (u.hostname === 'player.vimeo.com') m = u.pathname.match(/^\/video\/(\d+)\/?$/);
    if (!m) return '';
    const hash = m[2] || u.searchParams.get('h');
    if (hash && !/^[a-zA-Z0-9]+$/.test(hash)) return '';
    return 'https://player.vimeo.com/video/' + m[1] + (hash ? '?h=' + hash : '');
  } catch { return ''; }
}

async function loadProjects() {
  const res = await fetch('data/projects.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error('projects.json ' + res.status);
  const list = await res.json();
  return (Array.isArray(list) ? list : []).filter((p) => p && text(p.id) && text(p.title) && p.visibility !== 'private');
}

const images = (p) => (Array.isArray(p.images) ? p.images : []).filter((im) => im && imgSrc(im.src)).slice(0, 5);
const factsOf = (p) => {
  const tools = Array.isArray(p.tools) ? p.tools.map(text).filter(Boolean).join(' · ') : text(p.tools);
  const extra = (Array.isArray(p.facts) ? p.facts : []).map((f) => [text(f && f.label), text(f && f.value)]);
  return [['Role', text(p.role)], ['Duration', text(p.duration)], ['Engine', text(p.engine)], ['Tools', tools], ...extra]
    .filter(([k, v]) => k && v);
};

// ---------- home ----------

function renderHome(list) {
  const N = list.length;
  const root = document.querySelector('[data-projects]');
  document.querySelector('[data-count]').textContent = pad(N) + ' environments';

  const first = list[0];
  if (first) {
    const cap = document.querySelector('.hero-caption');
    const render = factsOf(first).find(([k]) => k === 'Render');
    cap.href = projectUrl(first);
    cap.querySelector('[data-featured-no]').textContent = `Featured · 01 / ${pad(N)}`;
    cap.querySelector('[data-featured-title]').textContent = text(first.title);
    cap.querySelector('[data-featured-meta]').textContent =
      [text(first.engine), render && render[1].split(' · ')[0], text(first.year)].filter(Boolean).join(' · ');
    cap.hidden = false;
  }

  list.forEach((p, i) => {
    const cover = imgSrc(p.cover && p.cover.src);
    const extra = (Array.isArray(p.facts) ? p.facts : [])[0];
    const lens = text(p.layout) === 'C' && images(p)[1];
    root.append(h('li', { class: 'project reveal', 'data-category': text(p.category) },
      h('a', { class: 'p-media', href: projectUrl(p), 'aria-label': text(p.title) + ' 케이스 스터디' },
        cover && h('img', { src: cover, alt: text(p.cover.alt), loading: i === 0 ? false : 'lazy' }),
        lens && h('img', { class: 'p-wire', src: imgSrc(lens.src), alt: '', loading: 'lazy' }),
        lens && h('span', { class: 'p-lens mono', 'aria-hidden': 'true' }, 'Wireframe')),
      h('div', { class: 'p-meta' },
        h('span', { class: 'p-no mono' }, pad(i + 1)),
        h('div', { class: 'p-head' },
          h('h3', {}, h('a', { href: projectUrl(p) }, text(p.title))),
          text(p.subtitle) && h('p', {}, text(p.subtitle))),
        h('dl', { class: 'p-facts' },
          text(p.category) && h('div', {}, h('dt', {}, 'Type'), h('dd', {}, text(p.category))),
          extra && text(extra.value) && h('div', {}, h('dt', {}, text(extra.label)), h('dd', {}, text(extra.value))),
          text(p.year) && h('div', {}, h('dt', {}, 'Year'), h('dd', {}, text(p.year)))),
        h('a', { class: 'p-link mono', href: projectUrl(p) }, 'Case study →'))));
  });

  // Category filter: one button per category that is actually used.
  const cats = [...new Set(list.map((p) => text(p.category)).filter(Boolean))];
  const bar = document.querySelector('.filters');
  if (cats.length > 1) {
    const buttons = ['All', ...cats].map((c) => h('button', { type: 'button', 'aria-pressed': c === 'All' ? 'true' : 'false', 'data-cat': c }, c));
    bar.append(...buttons);
    bar.hidden = false;
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const c = b.dataset.cat;
      buttons.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      let shown = 0;
      root.querySelectorAll('.project').forEach((li) => {
        li.hidden = c !== 'All' && li.dataset.category !== c;
        if (!li.hidden) shown++;
      });
      document.querySelector('[data-count]').textContent = pad(shown) + ' environments';
    });
  }
}

// ---------- project ----------

const figure = (im, cls, alt, cap) => h('figure', { class: cls },
  h('img', { src: imgSrc(im.src), alt, loading: 'lazy', 'data-zoom': true }), cap);

const notesList = (p) => {
  const notes = (Array.isArray(p.process) ? p.process : []).filter((n) => n && (text(n.title) || text(n.text)));
  return notes.length ? h('ol', { class: 'notes' }, notes.map((n, j) =>
    h('li', { class: 'reveal' }, h('span', { class: 'mono' }, pad(j + 1)), text(n.title) && h('h3', {}, text(n.title)), text(n.text) && h('p', {}, text(n.text))))) : null;
};

function videoSection(p) {
  if (text(p.mediaType) !== 'video' && text(p.mediaType) !== 'mixed') return null;
  const url = vimeoEmbed(p.vimeoUrl);
  if (!url) return null;
  const ratio = ['16:9', '9:16', '1:1'].includes(text(p.videoRatio)) ? text(p.videoRatio) : '16:9';
  const frame = h('div', { class: 'video-frame reveal' + (ratio === '9:16' ? ' portrait' : ratio === '1:1' ? ' square' : '') },
    h('iframe', { src: url, title: text(p.title) + ' 영상', loading: 'lazy', allow: 'fullscreen; picture-in-picture', allowfullscreen: true }));
  frame.style.aspectRatio = ratio.replace(':', ' / ');
  return h('section', { class: 'cs-video' },
    h('div', { class: 'sec-head reveal' }, h('h2', {}, 'Video'), h('span', { class: 'mono' }, ratio)),
    frame,
    text(p.videoDescription) && h('p', { class: 'video-desc' }, text(p.videoDescription)));
}

function renderProject(list) {
  const main = document.querySelector('[data-project]');
  const id = new URLSearchParams(location.search).get('id');
  const i = list.findIndex((p) => p.id === id);
  if (i < 0) {
    main.append(h('section', { class: 'statement not-found' },
      h('p', { class: 'label mono' }, 'Not found'),
      h('p', { class: 'statement-text' }, '작품을 찾을 수 없습니다.'),
      h('a', { class: 'p-link mono', href: 'index.html#work' }, '← All work')));
    return;
  }
  const N = list.length;
  const p = list[i];
  const nxt = list[(i + 1) % N];
  const prv = list[(i - 1 + N) % N];
  const ims = images(p);
  const layout = ['A', 'B', 'C'].includes(text(p.layout)) ? text(p.layout) : 'C';
  const title = text(p.title);

  document.title = `${title} — Minji Kim`;
  if (text(p.subtitle)) document.querySelector('meta[name="description"]').setAttribute('content', text(p.subtitle));
  document.body.dataset.layout = layout;

  const cover = imgSrc(p.cover && p.cover.src);
  const link = safeLink(p.link);
  const sections = [];

  sections.push(h('section', { class: 'cs-hero' },
    cover && h('img', { class: 'hero-img', src: cover, alt: text(p.cover.alt), fetchpriority: 'high' }),
    h('div', { class: 'hero-shade', 'aria-hidden': 'true' }),
    h('div', { class: 'cs-title' },
      h('p', { class: 'eyebrow mono' }, `${pad(i + 1)} / ${pad(N)} — ` + [text(p.category), text(p.year)].filter(Boolean).join(' · ')),
      h('h1', {}, title),
      text(p.subtitle) && h('p', { class: 'cs-story' }, text(p.subtitle)))));

  const facts = factsOf(p);
  const brief = [text(p.description), text(p.concept)].filter(Boolean);
  if (brief.length || facts.length || link) {
    sections.push(h('section', { class: 'cs-overview' },
      brief.length ? h('div', { class: 'cs-brief reveal' }, h('p', { class: 'label mono' }, 'Brief'), brief.map((t) => h('p', {}, t))) : h('div'),
      h('dl', { class: 'cs-facts reveal' },
        facts.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))),
        link && h('div', {}, h('dt', {}, 'Link'), h('dd', {}, h('a', { href: link, target: '_blank', rel: 'noopener' }, new URL(link).hostname + ' ↗'))))));
  }

  sections.push(videoSection(p));

  if (layout === 'C') {
    // Project write-up: detail 1 = clay (compared with the cover), detail 2 = wireframe, details 3–5 = detail shots.
    const [clay, wire, ...rest] = ims;
    const notes = notesList(p);
    if (clay || wire || notes) {
      const compare = clay && cover && h('div', { class: 'compare reveal', style: '--x: 50%' },
        h('img', { src: cover, alt: `${title} 최종 렌더` }),
        h('img', { class: 'c-clay', src: imgSrc(clay.src), alt: `${title} ${text(clay.caption) || '클레이 렌더'}`, loading: 'lazy' }),
        h('span', { class: 'c-tag mono c-l' }, 'Clay'), h('span', { class: 'c-tag mono c-r' }, 'Final'),
        h('span', { class: 'c-handle', 'aria-hidden': 'true' }),
        h('input', { type: 'range', min: 0, max: 100, value: 50, 'aria-label': '클레이와 최종 렌더 비교' }));
      sections.push(h('section', { class: 'cs-break' },
        h('div', { class: 'sec-head reveal' }, h('h2', {}, 'Breakdown'), compare && h('span', { class: 'mono' }, 'Clay → Final')),
        compare,
        wire && figure(wire, 'shot reveal', `${title} 와이어프레임`, text(wire.caption) && h('figcaption', { class: 'mono' }, text(wire.caption))),
        notes));
    }
    if (rest.length) sections.push(detailsSection(rest, 'Details'));
  } else if (layout === 'A') {
    // Visual gallery: every image full width, notes after.
    if (ims.length) sections.push(detailsSection(ims, 'Gallery', true));
    const notes = notesList(p);
    if (notes) sections.push(h('section', { class: 'cs-break' }, h('div', { class: 'sec-head reveal' }, h('h2', {}, 'Process')), notes));
  } else {
    // Editorial: image and caption side by side, alternating.
    if (ims.length) {
      sections.push(h('section', { class: 'cs-details cs-editorial' },
        h('div', { class: 'sec-head reveal' }, h('h2', {}, 'Story'), h('span', { class: 'mono' }, pad(ims.length) + ' shots')),
        ims.map((im, j) => h('div', { class: 'ed-row reveal' },
          figure(im, 'shot', text(im.caption) || `${title} ${j + 1}`, null),
          h('div', { class: 'ed-copy' }, h('span', { class: 'mono' }, 'D' + (j + 1)), text(im.caption) && h('p', {}, text(im.caption)))))));
    }
    const notes = notesList(p);
    if (notes) sections.push(h('section', { class: 'cs-break' }, h('div', { class: 'sec-head reveal' }, h('h2', {}, 'Process')), notes));
  }

  if (N > 1) {
    const nc = imgSrc(nxt.cover && nxt.cover.src);
    sections.push(h('a', { class: 'cs-next', href: projectUrl(nxt) },
      nc && h('img', { src: nc, alt: '', loading: 'lazy' }),
      h('span', { class: 'cs-next-copy' },
        h('span', { class: 'mono' }, `Next project — ${pad((i + 1) % N + 1)} / ${pad(N)}`),
        h('strong', {}, text(nxt.title)))));
  }
  main.append(...sections.filter(Boolean));

  if (N > 1) {
    main.after(h('nav', { class: 'rail', 'aria-label': '작업 이동' },
      h('a', { class: 'rail-step', href: projectUrl(prv), rel: 'prev', 'aria-label': '이전 작업: ' + text(prv.title) }, '←'),
      h('ol', {}, list.map((w, j) => h('li', {},
        h('a', { class: 'rail-item', href: projectUrl(w), 'aria-current': j === i ? 'page' : false, 'data-title': text(w.title) },
          h('img', { src: imgSrc(w.thumb) || imgSrc(w.cover && w.cover.src), alt: '' }),
          h('span', { class: 'rail-no mono' }, pad(j + 1)), h('span', { class: 'rail-title' }, text(w.title)))))),
      h('a', { class: 'rail-step', href: projectUrl(nxt), rel: 'next', 'aria-label': '다음 작업: ' + text(nxt.title) }, '→'),
      h('a', { class: 'rail-all mono', href: 'index.html#work' }, 'All')));
  }
}

function detailsSection(ims, name, allWide) {
  const fig = (im, j, wide) => figure(im, 'shot reveal' + (wide ? ' wide' : ''), text(im.caption) || `Detail ${j + 1}`,
    h('figcaption', {}, h('span', { class: 'mono' }, 'D' + (j + 1)), text(im.caption)));
  const [first, ...rest] = ims;
  const pairs = [];
  for (let k = 0; k < rest.length; k += 2) pairs.push(rest.slice(k, k + 2));
  return h('section', { class: 'cs-details' },
    h('div', { class: 'sec-head reveal' }, h('h2', {}, name), h('span', { class: 'mono' }, pad(ims.length) + ' shots')),
    allWide ? ims.map((im, j) => fig(im, j, true)) : [
      fig(first, 0, true),
      pairs.map((pr, k) => pr.length === 2
        ? h('div', { class: 'pair' }, pr.map((im, m) => fig(im, 1 + k * 2 + m, false)))
        : fig(pr[0], 1 + k * 2, true)),
    ]);
}

// ---------- interactions (run after the page content exists) ----------

function initInteractions() {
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
}

(async () => {
  const page = document.body.classList;
  if (page.contains('home') || page.contains('case')) {
    try {
      const list = await loadProjects();
      if (page.contains('home')) renderHome(list); else renderProject(list);
    } catch (err) {
      console.error(err);
      const msg = document.querySelector('.load-error');
      if (msg) msg.hidden = false;
      else document.querySelector('[data-project]').append(h('section', { class: 'statement' }, h('p', { class: 'statement-text' }, '작품 정보를 불러오지 못했습니다.')));
    }
    // A #hash link (e.g. index.html#work) points into content that only exists now.
    if (location.hash) { const t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
  }
  initInteractions();
})();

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
