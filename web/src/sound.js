// Sound: the score underneath, light knocks of wood, and a long tone near the star chart
export class Sound {
  constructor(get) {
    this.get = get;
    this.buf = {};
    this.on = true;
  }
  async start(first) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    if (this.c) return this.resume();
    const c = (this.c = new A());
    this.out = c.createGain();
    this.out.gain.value = this.on && !this.low ? 0.9 : 0;
    const k = c.createDynamicsCompressor();
    k.threshold.value = -14;
    k.ratio.value = 3;
    this.out.connect(k).connect(c.destination);
    c.resume?.();
    document.addEventListener('visibilitychange', () => (document.hidden ? c.suspend() : c.resume()));
    await first; // picture first, sound after
    const one = (u) =>
      this.get(u)
        .then((b) => c.decodeAudioData(b))
        .catch(() => null);
    this.buf.joint = (await Promise.all([1, 2, 3, 4, 5, 6].map((i) => one(`audio/joint_${i}.m4a`)))).filter(Boolean);
    const [m, st, ro, cr] = await Promise.all([
      one('audio/music.m4a'),
      one('audio/stars_loop.m4a'),
      one('audio/hall_loop.m4a'),
      Promise.all([1, 2, 3].map((i) => one(`audio/creak_${i}.m4a`))),
    ]);
    this.buf.creak = cr.filter(Boolean);
    this.room = this.loop(ro, 0.5, 4, 0.25, 30.25);
    this.star = this.loop(st, 0, 0.1, 0.25, 24.25, 1.0595);
    this.m = m;
    if (m) this.music();
  }
  loop(b, g, t, a, z, rate = 1) {
    if (!b) return null;
    const c = this.c,
      s = c.createBufferSource(),
      v = c.createGain();
    s.buffer = b;
    s.loop = true;
    s.playbackRate.value = rate;
    s.loopStart = a;
    s.loopEnd = min(z, b.duration);
    v.gain.setValueAtTime(0, c.currentTime);
    v.gain.linearRampToValueAtTime(g, c.currentTime + t);
    s.connect(v).connect(this.out);
    s.start(0, a);
    return v.gain;
  }
  music() {
    const c = this.c,
      s = c.createBufferSource(),
      v = c.createGain();
    s.buffer = this.m;
    v.gain.setValueAtTime(0, c.currentTime);
    v.gain.linearRampToValueAtTime(0.5, c.currentTime + 3);
    s.connect(v).connect(this.out);
    s.start();
    s.onended = () => setTimeout(() => this.music(), 5000);
  }
  sky(k, u) {
    if (this.sk === k) return;
    this.sk = k;
    this.star?.setTargetAtTime(k * (0.06 + 0.16 * u), this.c.currentTime, k ? 0.8 : 1.6);
  }
  play(k, g = 0.2, pan = 0, rate = 1) {
    const l = this.buf[k];
    if (!this.c || !l?.length || !this.on) return;
    const c = this.c,
      s = c.createBufferSource(),
      v = c.createGain();
    s.buffer = l[(Math.random() * l.length) | 0];
    s.playbackRate.value = rate;
    v.gain.value = g;
    let o = s.connect(v);
    if (c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = pan;
      o = v.connect(p);
    }
    o.connect(this.out);
    s.start();
  }
  resume() {
    if (this.c?.state === 'suspended') this.c.resume();
  }
  // a chime: a few inharmonic partials falling away at different lengths, with a little of the hall's echo
  hall() {
    const c = this.c,
      n = (c.sampleRate * 3.2) | 0,
      b = c.createBuffer(2, n, c.sampleRate);
    for (let k = 0; k < 2; k++) {
      const d = b.getChannelData(k);
      let l = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        l += (Math.random() * 2 - 1 - l) * (0.55 - 0.45 * t);
        d[i] = l * (1 - t) ** 3.2;
      }
    }
    const v = (this.conv = c.createConvolver()),
      g = c.createGain();
    v.buffer = b;
    g.gain.value = 0.55;
    v.connect(g).connect(this.out);
    return v;
  }
  chime(f, g = 0.1, pan = 0, dur = 3) {
    const c = this.c;
    if (!c || !this.on || c.state !== 'running' || (this.n || 0) > 26) return;
    this.n = (this.n || 0) + 1;
    const t = c.currentTime + 0.005,
      o = c.createGain(),
      p = c.createStereoPanner?.();
    o.gain.value = g;
    const to = p ? ((p.pan.value = pan), o.connect(p), p) : o;
    to.connect(this.out);
    to.connect(this.conv || this.hall());
    [
      [1, 1, 1],
      [2.003, 0.34, 0.62],
      [2.76, 0.2, 0.38],
      [5.41, 0.07, 0.16],
    ].forEach(([m, a, d], i) => {
      const s = c.createOscillator(),
        e = c.createGain();
      s.frequency.value = f * m;
      e.gain.setValueAtTime(0, t);
      e.gain.linearRampToValueAtTime(a, t + 0.004);
      e.gain.exponentialRampToValueAtTime(1e-4, t + dur * d);
      s.connect(e).connect(o);
      s.start(t);
      s.stop(t + dur * d + 0.05);
      if (!i)
        s.onended = () => {
          this.n--;
          setTimeout(() => to.disconnect(), 100);
        };
    });
  }
  whoosh() {
    this.play('creak', 0.1, 0, 0.7);
  }
  duck(v) {
    this.low = v;
    this.set(0.35);
  } // while the film plays, the sounds of the well step aside
  set(k = 0.15) {
    this.out?.gain.setTargetAtTime(this.on && !this.low ? 0.9 : 0, this.c.currentTime, k);
  }
  toggle() {
    this.on = !this.on;
    this.set();
    this.film?.(!this.on);
    return this.on;
  }
}
const { min } = Math;
