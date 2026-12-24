// The film: one continuous take. The line underneath is divided by scene; a tap goes there, and "step inside" pauses and opens the matching view of the well
const $ = (s) => document.querySelector(s),
  TO = [
    [0, 5],
    [10, 0],
    [24, 1],
    [40.8, 1, 2],
    [52, 1],
    [64, 2],
    [74, 3],
    [104, 4],
    [119, 0],
    [135, 3],
  ];
export function cinema({ S, snd, enter, wake }) {
  const box = $('#cine'),
    v = $('#cine video'),
    bar = $('#chap'),
    seg = [...bar.children],
    btn = $('#filmBtn'),
    DUR = 160,
    FIN = 156.7,
    STAY = 158.25,
    last = $('#last'),
    fin = $('#fin'),
    at = seg.map((b) => +b.dataset.t),
    end = at.map((_, i) => at[i + 1] ?? DUR);
  let on = false,
    idle = 0,
    raf = 0,
    drag = null,
    was = 0;
  seg.forEach((b, i) => {
    b.style.flexGrow = end[i] - at[i];
  });
  const show = () => {
    if (!on) return;
    box.classList.add('ui');
    document.body.classList.add('cui');
    clearTimeout(idle);
    idle = setTimeout(() => {
      if (!v.paused && !drag && $('#about').hidden) {
        box.classList.remove('ui');
        document.body.classList.remove('cui');
      }
    }, 2800);
  };
  // The ending: once the gold letters are lit they are the link; the picture then holds on that moment while the sound finishes by itself
  let still = false;
  const place = (t) => {
    const r = v.getBoundingClientRect(),
      a = v.videoWidth / v.videoHeight || 2.388,
      T = a < 1.6,
      w = Math.min(r.width, r.height * a),
      h = w / a,
      cover = getComputedStyle(v).objectFit === 'cover',
      k = cover ? Math.max(r.width / a, r.height) : h,
      d = t - 157.4,
      X = (0.735 - 0.5 - 0.00225 * d) * 2.388 - (T ? 0.545 : 0),
      Y = 0.0085 * d;
    fin.style.cssText = `left:${(r.left + r.width / 2 + X * k).toFixed(1)}px;top:${(r.top + r.height / 2 + Y * k).toFixed(1)}px;--k:${k.toFixed(1)}px`;
  };
  const finale = (t) => {
    const f = t >= FIN;
    if (f && !still) place(Math.min(t, STAY));
    fin.classList.toggle('in', f);
    if (t >= STAY && !still && v.readyState > 1) {
      last.width = v.videoWidth;
      last.height = v.videoHeight;
      last.getContext('2d').drawImage(v, 0, 0);
      last.className = 'in';
      still = true;
      place(t);
    } else if (t < STAY - 0.2 && still) {
      last.className = '';
      still = false;
    }
  };
  addEventListener('resize', () => {
    if (on && v.currentTime >= FIN) place(STAY);
  });
  v.addEventListener('ended', () => {
    box.classList.remove('stop');
    show();
  });
  const paint = () => {
      const t = v.currentTime;
      finale(t);
      seg.forEach((b, i) => {
        b.style.setProperty('--p', Math.max(0, Math.min(1, (t - at[i]) / (end[i] - at[i]))).toFixed(4));
        b.setAttribute('aria-current', t >= at[i] && t < end[i]);
      });
    },
    tick = () => {
      if (!on) return;
      paint();
      raf = requestAnimationFrame(tick);
    };
  const held = () => {
      if (!v.paused || v.ended) return;
      box.classList.add('stop');
      $('#play').textContent = '播放';
      show();
    },
    play = () => v.play().catch(held),
    toggle = () => {
      v.paused ? play() : v.pause();
      show();
    },
    seek = (t) => {
      v.currentTime = Math.max(0, Math.min(DUR - 0.1, t));
      paint();
      show();
    };
  function open(t) {
    if (on) return;
    on = true;
    S.off = true;
    was = snd.on;
    snd.duck(true);
    v.muted = !snd.on;
    box.hidden = false;
    box.offsetWidth;
    document.body.classList.add('film');
    btn.textContent = '回去';
    btn.setAttribute('aria-pressed', true);
    if (t !== undefined) v.currentTime = t;
    show();
    play();
    tick();
  }
  function close() {
    if (!on) return;
    on = false;
    cancelAnimationFrame(raf);
    v.pause();
    S.off = false;
    snd.duck(false);
    document.body.classList.remove('film', 'cui');
    btn.textContent = '影片';
    btn.setAttribute('aria-pressed', false);
    setTimeout(() => {
      if (!on) box.hidden = true;
    }, 900);
    wake();
    if (location.hash === '#film') history.replaceState(null, '', location.pathname + location.search);
  }
  const walk = () => {
    const t = v.currentTime,
      [, view, fl] = TO.findLast((k) => t >= k[0] - 0.01) || TO[0];
    close();
    enter(view, fl);
  };
  btn.addEventListener('click', () => (on ? close() : open()));
  $('#watch').addEventListener('click', () => open(0));
  $('#walk').addEventListener('click', walk);
  $('#play').addEventListener('click', toggle);
  // Held upright, a phone gets the portrait cut (the middle of the frame, type reset); turning it carries on from the same second
  let hd = !!v.canPlayType('video/mp4; codecs="hvc1.1.6.L123.B0"');
  /* HEVC where it plays, for the sharper file; otherwise, or on any error, the ordinary one */ const tall = matchMedia('(max-aspect-ratio:4/5)'),
    pick = () => {
      const f = tall.matches ? 'film/tall.mp4' : hd ? 'film/hd.mp4' : 'film/film.mp4';
      if (v.getAttribute('src') === f) return;
      const t = v.currentTime,
        go = on && !v.paused;
      v.src = f;
      if (t) v.currentTime = t;
      if (go) play();
    };
  tall.addEventListener('change', pick);
  pick();
  let hid = false;
  box.addEventListener('pointerdown', (e) => {
    hid = !box.classList.contains('ui');
    show();
  });
  box.addEventListener('pointermove', show);
  box.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
    },
    { passive: false },
  );
  v.addEventListener('click', (e) => {
    if (hid && matchMedia('(pointer:coarse)').matches) return;
    toggle();
  });
  // drag along the line to scrub
  const tAt = (x) => {
    for (let i = 0; i < seg.length; i++) {
      const r = seg[i].getBoundingClientRect();
      if (x < r.right || i === seg.length - 1) return at[i] + Math.max(0, Math.min(1, (x - r.left) / r.width)) * (end[i] - at[i]);
    }
  };
  bar.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, far: false, go: !v.paused, b: e.target.closest('button') };
    bar.setPointerCapture(e.pointerId);
  });
  bar.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (Math.abs(e.clientX - drag.x) > 5 && !drag.far) {
      drag.far = true;
      v.pause();
    }
    if (drag.far) seek(tAt(e.clientX));
  });
  const up = (e) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.far) {
      if (d.go) play();
    } else if (e.type === 'pointerup') {
      const y = e.clientY - bar.getBoundingClientRect().bottom;
      seek(y > -20 ? tAt(e.clientX) : d.b ? +d.b.dataset.t : tAt(e.clientX));
      play();
    }
    show();
  };
  bar.addEventListener('pointerup', up);
  bar.addEventListener('pointercancel', up);
  bar.addEventListener('click', (e) => {
    if (e.detail === 0) {
      const b = e.target.closest('button');
      if (b) {
        seek(+b.dataset.t);
        play();
      }
    }
  });
  addEventListener(
    'keydown',
    (e) => {
      if (!on || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key,
        b = e.target.closest?.('button,a');
      if (k === 'Tab') return show();
      e.stopImmediatePropagation();
      if (b && (k === 'Enter' || k === ' ')) return show();
      if (k === 'Escape') return $('#about').hidden ? close() : $('#aboutBtn').click();
      const d = { ArrowLeft: -5, ArrowRight: 5 }[k];
      if (d) {
        e.preventDefault();
        seek(v.currentTime + d);
      }
      if (k === ' ') {
        e.preventDefault();
        toggle();
      }
      if (/^[1-9]$/.test(k)) seek(at[k - 1]);
    },
    true,
  );
  v.addEventListener('pause', held);
  v.addEventListener('playing', () => {
    box.classList.remove('stop');
    $('#play').textContent = '停';
  });
  snd.film = (m) => {
    v.muted = m;
  };
  v.addEventListener('error', () => {
    if (hd && !tall.matches) {
      hd = false;
      pick();
      if (on) play();
    } else box.classList.add('bad');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && on) v.pause();
  });
  if (location.hash === '#film') open(0);
  return {
    open,
    close,
    seek,
    walk,
    v,
    get on() {
      return on;
    },
  };
}
