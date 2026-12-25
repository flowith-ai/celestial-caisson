// Then and now. One line crosses the screen: 1452 on its left, today on its right.
// "Then" parks it past the right edge, "now" past the left edge, "both" leaves it in the middle, where it can be dragged.
const REST = [1, -1, 0],
  PAD = 0.2,
  NOTE = [
    ['1452 年，刚造好的样子', '颜色按明代常用的矿物颜料推想'],
    ['今天的样子', '<b>灰</b>的是明代旧木，<i>橙</i>的是后来补的', '哪块补过，是照修复报道和今天的照片推的'],
    ['左边 1452 年，右边今天', '拖动中间的线，比一比'],
    ['上面 1452 年，下面今天', '拖动中间的线，比一比'],
  ];
const { PI, abs, cos, sin, exp, min, max } = Math,
  cl = (x, a = 0, b = 1) => min(b, max(a, x)),
  sm = (x) => x * x * (3 - 2 * x);

export function era({ S, U, snd, wake, asp, calm }) {
  const $ = (s) => document.querySelector(s),
    tabs = [...document.querySelectorAll('#era button')],
    seam = $('#seam'),
    grip = $('#grip'),
    note = $('#age');
  let mode = 0,
    cut = 1, // where the line is, from -1 to 1 across the screen
    from = 1,
    k = 1, // how far a sweep has got
    turn = 0, // the opened view lies on its side, so there the line lies down as well
    low = 0, // under the stars only the rooftops have two eras, so only the foot of the line stays
    grab = null,
    timer = 0;

  const flat = () => S.view === 3 && !S.nr && asp() >= 1,
    reach = () => abs(cos(turn)) * asp() + abs(sin(turn)) + PAD,
    along = (e) => ((e.clientX / innerWidth) * 2 - 1) * asp() * cos(turn) + (1 - (e.clientY / innerHeight) * 2) * sin(turn);

  function set(i, quiet) {
    mode = i;
    from = cut;
    k = 0;
    tabs.forEach((b, j) => b.setAttribute('aria-pressed', i === j));
    if (!quiet) snd.play(i ? 'creak' : 'joint', 0.14, 0);
    const lines = NOTE[i === 2 && flat() ? 3 : i];
    note.innerHTML = lines.map((l, j) => (j && j === lines.length - 1 ? `<small>${l}</small>` : `<span>${l}</span>`)).join('');
    note.classList.add('in');
    clearTimeout(timer);
    timer = setTimeout(() => note.classList.remove('in'), i === 1 ? 10000 : 6500);
  }

  function step(dt) {
    turn += ((flat() ? -PI / 2 : 0) - turn) * (1 - exp(-dt * 2.2));
    low += ((S.view === 4 ? 1 : 0) - low) * (1 - exp(-dt * 2.2));
    if (k < 1) {
      if (S.now) k = min(1, k + dt / (calm ? 0.3 : 0.9 + 0.45 * abs(REST[mode] - from)));
      cut = from + (REST[mode] - from) * sm(k);
    } else if (mode === 2 && S.demo && !grab) cut += (0.42 * sin(S.t * 0.22) - cut) * (1 - exp(-dt * 0.8));
    const c = cos(turn),
      s = sin(turn),
      d = cut * reach(),
      on = cut < 0.999;
    U.uNow.value = on ? 1 : 0;
    U.uCut.value.set(c, s, d, 0.03 + 0.13 * sin(PI * k)); // the paint flakes off over a wider band while the line is on the move
    const show = on && cut > -0.97 && S.lit;
    seam.classList.toggle('in', show);
    grip.classList.toggle('in', show && mode === 2);
    if (!show) return;
    const h = innerHeight / 2,
      half = abs(s) * asp() + abs(c),
      g = half * (innerHeight < 520 && !flat() ? 0.16 + 0.3 * low : 0.5),
      tall = asp() < 1 ? 1 / h : 0, // where the line starts and ends; on a tall screen it clears the switch above and the hint below
      top = low * 1.4 - 1 + 150 * tall * (1 - low),
      foot = 1 - 125 * tall,
      mid = (half * (top + foot)) / 2,
      x = innerWidth / 2 + d * c * h,
      y = h - d * s * h;
    seam.style.height = `${(half * (foot - top) * h).toFixed(0)}px`;
    seam.style.transform = `translate(${(x + mid * s * h).toFixed(1)}px,${(y + mid * c * h).toFixed(1)}px) rotate(${(-turn).toFixed(4)}rad) translate(-50%,-50%)`;
    grip.style.transform = `translate(${(x + g * s * h).toFixed(1)}px,${(y + g * c * h).toFixed(1)}px)`;
    grip.style.setProperty('--x', c.toFixed(3));
    grip.style.setProperty('--y', (-s).toFixed(3));
    grip.style.setProperty('--r', `${(-turn).toFixed(4)}rad`);
    grip.setAttribute('aria-valuenow', Math.round((1 - cut) * 50));
  }

  // dragged all the way to one side, the line leaves that side's era on its own
  const settle = () => mode === 2 && (abs(cut) * reach()) / (reach() - PAD) > 0.88 && set(cut > 0 ? 0 : 1);
  for (const el of [seam, grip]) {
    el.addEventListener('pointerdown', (e) => {
      if (mode !== 2) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      wake();
      k = 1;
      grab = { id: e.pointerId, off: along(e) - cut * reach() };
      document.body.classList.add('drag');
    });
    el.addEventListener('pointermove', (e) => {
      if (grab?.id !== e.pointerId) return;
      wake();
      cut = cl((along(e) - grab.off) / reach(), -1, 1);
    });
    for (const n of ['pointerup', 'pointercancel'])
      el.addEventListener(n, (e) => {
        if (grab?.id !== e.pointerId) return;
        grab = null;
        document.body.classList.remove('drag');
        settle();
      });
  }
  grip.addEventListener('keydown', (e) => {
    const v = { ArrowLeft: -0.06, ArrowUp: 0.06, ArrowRight: 0.06, ArrowDown: -0.06 }[e.key];
    if (!v) return;
    e.preventDefault();
    e.stopPropagation();
    wake();
    k = 1;
    cut = cl(cut + v, -1, 1);
    settle();
  });
  tabs.forEach((b, i) =>
    b.addEventListener('click', () => {
      wake();
      set(i);
    }),
  );
  return {
    step,
    set,
    get at() {
      return { mode, cut, turn, k };
    },
  };
}
