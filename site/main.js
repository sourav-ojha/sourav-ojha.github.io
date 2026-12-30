{
const scenes = [...document.querySelectorAll('.scene')];
const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = v => Math.min(1, Math.max(0, v));
let starts = [];

/* Layout: natural start of every scene. Sticky elements report their stuck position, so add heights up instead. */
const measure = () => {
  let y = 0;
  starts = scenes.map(s => {
    const start = y;
    y += s.offsetHeight;
    s.style.setProperty('--top', Math.min(0, innerHeight - s.offsetHeight) + 'px');
    return start;
  });
  paint();
};

const paint = () => {
  const y = scrollY, vh = innerHeight;
  let bar = scenes[0];
  scenes.forEach((s, i) => {
    if (starts[i] <= y + 32) bar = s;
    if (y > starts[i] - vh * .55) s.classList.add('on-stage');
    if (!still && i + 1 < scenes.length) s.style.setProperty('--out', clamp((y - starts[i + 1]) / vh + 1));
  });
  root.style.setProperty('--bar', getComputedStyle(bar).getPropertyValue('--i'));
  if (!still) scenes[0].style.setProperty('--p', clamp(y / vh * 1.4));
};

const goTo = (i, smooth) => scrollTo({ top: starts[i], behavior: smooth && !still ? 'smooth' : 'instant' });
const sceneOf = hash => scenes.findIndex(s => '#' + s.id === hash);

document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  const i = a ? sceneOf(a.getAttribute('href')) : -1;
  if (i < 0) return;
  e.preventDefault();
  history.pushState(null, '', a.getAttribute('href'));
  goTo(i, true);
  scenes[i].tabIndex = -1;
  scenes[i].focus({ preventScroll: true });
});
addEventListener('popstate', () => goTo(Math.max(0, sceneOf(location.hash))));

/* A covered scene still counts as in view to the browser, so bring it back when keyboard focus lands in it. */
document.addEventListener('focusin', e => {
  const s = e.target.closest('.scene'), i = scenes.indexOf(s);
  if (i < 0 || e.target === s || !e.target.matches(':focus-visible')) return;
  const inside = e.target.getBoundingClientRect().top - s.getBoundingClientRect().top;
  const top = starts[i] + Math.max(0, Math.min(inside - innerHeight * .6, s.offsetHeight - innerHeight));
  if (scrollY < starts[i] - 40 || scrollY > starts[i] + Math.max(40, s.offsetHeight - innerHeight + 40)) scrollTo({ top, behavior: 'instant' });
});

if (!still) addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || scrollY > innerHeight) return;
  scenes[0].style.setProperty('--x', e.clientX / innerWidth * 2 - 1);
  scenes[0].style.setProperty('--y', e.clientY / innerHeight * 2 - 1);
});
addEventListener('scroll', paint, { passive: true });
new ResizeObserver(measure).observe(document.querySelector('main'));
addEventListener('resize', measure);
measure();
if (sceneOf(location.hash) > 0) goTo(sceneOf(location.hash));

/* SizeTune scene: really compresses a drawn picture to the chosen limit. A small illustration, not SizeTune's engine. */
const draw = () => {
  const c = document.createElement('canvas'), w = c.width = 1140, h = c.height = 600, g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#2b3f8f'); sky.addColorStop(.5, '#ff8f70'); sky.addColorStop(.75, '#ffd9a0');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff3d6'; g.beginPath(); g.arc(760, 330, 62, 0, 7); g.fill();
  ['#c76b7d', '#7d4a78', '#3e3164', '#17193d'].forEach((col, n) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w; x += 4) g.lineTo(x, 350 + n * 62 - Math.abs(Math.sin(x / (210 - n * 22) + n * 1.9)) * (120 - n * 18) - Math.sin(x / 23 + n) * 5);
    g.lineTo(w, h); g.fill();
  });
  const d = g.getImageData(0, 0, w, h);
  for (let i = 0; i < d.data.length; i += 4) { const n = (Math.random() - .5) * 20; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; }
  g.putImageData(d, 0, 0);
  return c;
};
const blob = (c, type, q) => new Promise(r => c.toBlob(r, type, q));
const kb = b => (b.size / 1000).toFixed(b.size < 1e5 ? 1 : 0) + ' KB';
const photo = document.getElementById('photo'), said = document.getElementById('kb');
let source, original, url, job = 0;

const squeeze = async limit => {
  source ||= draw();
  original ||= await blob(source, 'image/png');
  let smallest;
  for (const scale of [1, .7, .5, .35]) {
    const c = document.createElement('canvas');
    c.width = source.width * scale; c.height = source.height * scale;
    c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
    let lo = .3, hi = .92, best = await blob(c, 'image/jpeg', lo);
    smallest = best;
    if (best.size > limit) continue;
    for (let i = 0; i < 6; i++) {
      const q = (lo + hi) / 2, b = await blob(c, 'image/jpeg', q);
      if (b.size <= limit) { lo = q; best = b; } else hi = q;
    }
    return { b: best, c, ok: true };
  }
  return { b: smallest, ok: false };
};
for (const button of document.querySelectorAll('[data-kb]')) button.addEventListener('click', async () => {
  const mine = ++job, limit = +button.dataset.kb;
  for (const b of document.querySelectorAll('[data-kb]')) b.setAttribute('aria-pressed', b === button);
  said.textContent = 'Compressing…';
  const { b, c, ok } = await squeeze(limit * 1000);
  if (mine !== job) return;
  if (url) URL.revokeObjectURL(url);
  photo.src = url = URL.createObjectURL(b);
  photo.alt = `Drawn sunset over hills, compressed to ${kb(b)}`;
  said.textContent = ok
    ? `${kb(original)} down to ${kb(b)}, at ${c.width} × ${c.height} pixels. Compressed just now, on your device.`
    : `${limit} KB can't be reached without ruining the picture. ${kb(b)} is as low as it should go.`;
});

/* Step-by-step runs */
const wait = ms => new Promise(r => setTimeout(r, still ? 0 : ms));
for (const run of document.querySelectorAll('.run')) {
  const steps = [...run.querySelectorAll('li')], out = run.querySelector('.said'), buttons = [...run.querySelectorAll('button')];
  let turn = 0;
  for (const button of buttons) button.addEventListener('click', async () => {
    const mine = ++turn, stop = button.dataset.stop ?? steps.length;
    for (const b of buttons) b.setAttribute('aria-pressed', b === button);
    for (const s of steps) { s.className = ''; delete s.dataset.s; }
    run.className = 'run busy'; out.textContent = 'Running…';
    for (let i = 0; i < steps.length; i++) {
      await wait(420);
      if (mine !== turn) return;
      if (i == stop) { steps[i].className = 'no'; steps[i].dataset.s = 'Stopped'; break; }
      steps[i].className = 'yes'; steps[i].dataset.s = 'Done';
    }
    run.className = 'run done'; out.textContent = button.dataset.ok;
  });
}
}
