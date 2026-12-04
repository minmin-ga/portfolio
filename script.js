const clock = document.getElementById('clock');
const tick = () => {
  clock.textContent = new Date().toLocaleTimeString('ko-KR', {
    timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false
  });
};
tick();
setInterval(tick, 30000);

document.querySelectorAll('.switch').forEach((sw) => {
  const viewer = sw.closest('.viewer');
  sw.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    viewer.dataset.show = btn.dataset.pass;
    sw.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === btn));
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
  const cv = document.getElementById('terrain');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const box = cv.parentElement;
  const COLS = 40, ROWS = 36, DZ = 1, FAR = ROWS * DZ, HALF = 24;
  let w = 0, h = 0, dpr = 1;
  const off = 6;

  const sstep = (a, b, v) => { const t = Math.min(Math.max((v - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
  const hills = (x, z) =>
      0.55 + 0.30 * Math.sin(x * 0.21 + 0.8) * Math.cos(z * 0.16 + 0.3)
    + 0.18 * Math.sin(x * 0.47 - z * 0.23 + 1.9)
    + 0.08 * Math.sin(x * 0.9 + z * 0.41);
  const height = (x, zw, zr) => {
    const side = sstep(4, 17, Math.abs(x));
    const far = sstep(FAR * 0.4, FAR * 0.9, zr);
    const plain = 0.08 * Math.sin(x * 0.45 + zw * 0.35) * Math.sin(zw * 0.2);
    return plain + (side * 7.5 + far * 7) * Math.max(0, hills(x, zw)) ** 1.6;
  };

  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = box.clientWidth; h = box.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  };

  const camY = 2.2, f = () => w * 0.85, horizon = () => h * 0.42;
  const project = (x, y, z) => {
    const zc = z + 0.6;
    return [w / 2 + x / zc * f(), horizon() - (y - camY) / zc * f()];
  };

  const BG = '#121314';
  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    const pts = [];
    for (let r = 0; r <= ROWS; r++) {
      const zr = r * DZ + 0.0001, zw = zr + off, row = [];
      for (let c = 0; c <= COLS; c++) {
        const x = (c - COLS / 2) * (2 * HALF / COLS);
        row.push(project(x, height(x, zw, zr), zr));
      }
      pts.push({ zr, row });
    }
    ctx.lineWidth = 1;
    ctx.lineJoin = 'round';

    for (let r = ROWS; r >= 1; r--) {
      const a = pts[r].row, b = pts[r - 1].row;
      const fog = Math.pow(1 - pts[r].zr / FAR, 1.25);
      ctx.strokeStyle = `rgba(214, 212, 207, ${0.2 + 0.6 * fog})`;
      for (let c = 0; c < COLS; c++) {
        ctx.beginPath();
        ctx.moveTo(a[c][0], a[c][1]); ctx.lineTo(a[c + 1][0], a[c + 1][1]);
        ctx.lineTo(b[c + 1][0], b[c + 1][1]); ctx.lineTo(b[c][0], b[c][1]);
        ctx.closePath();
        ctx.fillStyle = BG; ctx.fill();
        ctx.stroke();
      }
    }

    ctx.strokeStyle = 'rgba(126, 186, 72, .6)';
    ctx.beginPath();
    pts.forEach(({ row }, r) => { const [x, y] = row[COLS / 2]; r ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.stroke();
  };

  new ResizeObserver(resize).observe(box);
})();
