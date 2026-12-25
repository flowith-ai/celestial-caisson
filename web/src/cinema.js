// The film: one continuous take. The line underneath is divided by scene; a tap goes there, and "step inside" pauses and opens the matching view of the well
import { looker, LAP } from './look.js';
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
    soft = $('#soft'),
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
      if (mute && !look.on) {
        const k = t < mute - 5 ? 1 : Math.max(0, Math.min(1, (t - mute + 0.2) / 1.6));
        v.volume = k * k;
        if (k === 1) mute = 0;
      } else if (mute) v.volume = 0;
      const n = near(t);
      box.classList.toggle('near', !!n);
      ready(t);
      box.classList.toggle('ask', !!n && !v.paused && t > n.ask[0] && t < n.ask[1] && !look.on);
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
    },
    melt = () => {
      if (v.readyState < 2 || !v.videoWidth) return;
      soft.width = v.videoWidth;
      soft.height = v.videoHeight;
      soft.getContext('2d').drawImage(v, 0, 0);
      soft.className = 'on';
      soft.offsetWidth;
      soft.className = '';
    },
    leap = (t) => {
      if (Math.abs(t - v.currentTime) > 0.5) melt();
      seek(t);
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
    want++;
    aim = null;
    back = null;
    mute = 0;
    v.volume = 1;
    look.stop();
    word();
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
    if (location.hash.startsWith('#film')) history.replaceState(null, '', location.pathname + location.search);
  }
  // Seven places to look around: the film stops, the picture stays, and going back picks up from the same frame. t is the second the faces were shot at;
  // v is how fast the film's camera was moving there (yaw, pitch, roll, push, per second), so stopping and leaving both join on to it
  const SPOT = [
    { n: 'gold', t: 3.4, v: [-0.011, 0.087, 0, 0.12], near: [0, 5.2], ask: [2.4, 5.2], say: '金色的漩涡' },
    { n: 'gate', t: 7.3, v: [-0.014, 0.04, 0, 0.2], near: [5.2, 9.3], ask: [5.2, 8.8], say: '小楼阁门前' },
    { n: 'cloud', t: 45, v: [-0.018, 0, -0.01, 0.25], near: [41, 48], ask: [41.5, 46.5], say: '云海' },
    { n: 'hall', t: 57, v: [-0.015, -0.045, -0.05, 0.46], near: [52.5, 61.5], ask: [53.5, 59.5], say: '长殿' },
    { n: 'wheel', t: 86.6, v: [0.006, -0.015, -0.047, 0], near: [80, 95], ask: [82, 91], say: '圈轮里面' },
    { n: 'star', t: 113.5, v: [0.002, 0.088, -0.002, 0.19], near: [108.7, 118], ask: [109, 116], say: '星图上面' },
    { n: 'real', t: 123.4, v: [0, 0.004, 0, -0.49], near: [119, 128.5], ask: [120, 126], say: '真藻井里面' },
  ];
  const cv = $('#look'),
    near = (t) => SPOT.find((s) => t >= s.near[0] && t < s.near[1]),
    look = looker(cv, 'look/'),
    box2 = () => {
      const r = v.getBoundingClientRect(),
        a = v.videoWidth / v.videoHeight || 2.388,
        c = getComputedStyle(v).objectFit === 'cover',
        k = c ? Math.max(r.width / a, r.height) : Math.min(r.height, r.width / a);
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, k, h: c ? r.height : k };
    },
    word = () => {
      const a = look.on && !look.out;
      $('#walk b').textContent = a ? '回到影片' : '走进这里';
      document.body.classList.toggle('look', a);
    };
  const ahead = (t) => {
      for (let i = 0; i < v.buffered.length; i++)
        if (t >= v.buffered.start(i) - 0.1 && t <= v.buffered.end(i)) return v.buffered.end(i) - t;
      return 0;
    },
    ready = (t) => {
      if (look.on) return;
      const s = SPOT.find((s) => t > s.near[0] - 14 && t < s.near[1]);
      if (s && !look.ok(s.n) && (v.paused || ahead(t) > 5)) look.load(s.n).catch(() => {});
      if (s && look.ok(s.n) && ahead(t) > 5) {
        const m = SPOT[SPOT.indexOf(s) + 1];
        if (m && m.near[0] - t < 6) look.warm(m.n);
      }
    }; // fetched only when close, and after the film has enough to play
  let want = 0,
    back = null,
    mute = 0;
  /* the film stays silent until this second: that line has been spoken already */ const lookIn = async (then) => {
      const s = near(v.currentTime);
      if (look.on || !s) return;
      const w = ++want,
        ok = look.load(s.n).then(
          () => true,
          () => false,
        ),
        gap = s.t - v.currentTime,
        late = gap < -0.3 || gap > 2.2; /* far off: dissolve, never fast-forward */
      if (!late && v.currentTime < s.t) {
        /* not there yet: drift on at the film's own pace, a touch faster at most */ if (v.paused) await v.play().catch(() => {});
        while (w === want && on && !v.paused && v.currentTime < s.t) {
          v.playbackRate += (Math.max(1, Math.min(1.25, (s.t - v.currentTime) / 0.9)) - v.playbackRate) * 0.05;
          await new Promise(requestAnimationFrame);
        }
        v.playbackRate = 1;
      }
      if (w !== want || !on) return;
      if (!look.ok(s.n)) v.pause();
      if (!(await ok)) return false;
      if (w !== want || !on) return;
      cv.setAttribute('aria-label', s.say + '，拖动画面往四面看');
      look.hush(!snd.on);
      look.enter(s.n, box2, s.v, late);
      /* the film runs on underneath until the dissolve is over, then winds back to the frame they share */ back = () => {
        back = null;
        const c = v.currentTime,
          w = look.word(s.n);
        v.pause();
        if (w) {
          if (c < w[1]) look.speak(s.n, Math.max(0, c - w[0]));
          mute = w[1];
        }
        v.currentTime = s.t - LAP;
      };
      const h = back;
      setTimeout(
        () => {
          if (back === h) h();
        },
        late ? 1100 : LAP * 1000,
      );
      word();
      show();
      then?.();
      return true;
    },
    lookOut = (go) => {
      want++;
      if (!look.on) return;
      back?.();
      look.leave(
        () => {
          if (on && go) play();
        },
        mute ? mute - v.currentTime : 0,
      );
      word();
      show();
    };
  cv.addEventListener('touched', () => box.classList.add('seen'));
  const walk = async () => {
    if (look.on) return lookOut(true);
    if (near(v.currentTime) && (await lookIn()) !== false) return;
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
  /* HEVC where it plays, for the sharper file; otherwise, or on any error, the ordinary one */ const tall =
      matchMedia('(max-aspect-ratio:4/5)'),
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
  ); // at those places, dragging the picture stops the film and turns with the hand
  let pull = null,
    moved = 0;
  v.addEventListener('pointerdown', (e) => {
    pull = near(v.currentTime) ? { x: e.clientX, y: e.clientY } : null;
    moved = 0;
  });
  addEventListener('pointerup', () => {
    pull = null;
  });
  addEventListener('pointercancel', () => {
    pull = null;
  });
  v.addEventListener('pointermove', (e) => {
    if (!pull || Math.hypot(e.clientX - pull.x, e.clientY - pull.y) < 8) return;
    const p = pull;
    pull = null;
    moved = performance.now();
    let up = false;
    addEventListener(
      'pointerup',
      () => {
        up = true;
        moved = performance.now();
      },
      { once: true },
    );
    let l = e;
    const f = (e) => {
      l = e;
    };
    addEventListener('pointermove', f);
    lookIn(() => {
      if (!up) look.down(l);
    }).finally(() => removeEventListener('pointermove', f));
  });
  v.addEventListener('click', (e) => {
    if (moved && performance.now() - moved < 500) return;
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
  let aim = null,
    cur = 0;
  const chase = (l, go) => {
    let last = performance.now();
    const s = (ms) => {
      if (aim !== l || !on) return;
      const dt = Math.min(0.05, (ms - last) / 1000 || 0.016);
      last = ms;
      cur += (l.t - cur) * (1 - Math.exp(-5 * dt));
      const d = l.t - cur;
      if (!v.seeking || Math.abs(d) < 0.02) v.currentTime = cur;
      if (l.end && Math.abs(d) * 5 <= 1.02) {
        aim = null;
        if (l.go) play();
        return;
      }
      requestAnimationFrame(s);
    };
    requestAnimationFrame(s);
  };
  bar.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const t = tAt(e.clientX);
    if (Math.abs(e.clientX - drag.x) > 5 && !drag.far) {
      drag.far = true;
      v.pause();
      cur = v.currentTime;
      aim = drag.l = { t, go: drag.go };
      chase(aim);
    }
    if (drag.far) {
      drag.l.t = Math.min(DUR - 0.1, t);
      show();
    }
  });
  const up = (e) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.far) d.l.end = true;
    else if (e.type === 'pointerup') {
      const y = e.clientY - bar.getBoundingClientRect().bottom;
      aim = null;
      leap(y > -20 ? tAt(e.clientX) : d.b ? +d.b.dataset.t : tAt(e.clientX));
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
        leap(+b.dataset.t);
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
      if (look.on) {
        if (b && (k === 'Enter' || k === ' ')) return;
        const a = { ArrowLeft: [-0.7, 0], ArrowRight: [0.7, 0], ArrowUp: [0, 0.5], ArrowDown: [0, -0.5] }[k];
        if (a) {
          e.preventDefault();
          look.turn(...a);
        }
        if (k === 'Escape' || k === ' ') {
          e.preventDefault();
          k === 'Escape' && !$('#about').hidden ? $('#aboutBtn').click() : lookOut(true);
        }
        return;
      }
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
      if (/^[1-9]$/.test(k)) leap(at[k - 1]);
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
    look.hush(m);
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
  const h = /^#film(?:=(\d+))?$/.exec(location.hash);
  if (h) /* #film=41 starts at the 41st second */ open(+(h[1] || 0));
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
