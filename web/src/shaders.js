// Mineral pigments and leaf; one lamp that follows the hand, one broad soft light, and an unseen ring of light so that the gold has something to reflect.
export const RING = `uniform vec4 uRing[11]; // how far along the axis, how far round, how bright, and the main light of this ring
vec3 turn(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x*c - p.y*s, p.x*s + p.y*c, p.z); }`;
// joinery taken apart: each member carries which way it moves and when; the amount is given per ring
const PULL = `in vec4 aX; uniform float uEx[11];
vec3 pull(vec3 p, int r){ float e = uEx[r]; return e > 0. ? p + aX.xyz*smoothstep(aX.w*.55, aX.w*.55 + .45, e) : p; }`;
export const VERT = `${RING}
#ifdef KIT
in vec2 aK; in vec4 aI, aE; out vec4 vE; out float vH; ${PULL}
#else
in vec4 aD;
#endif
#ifdef RELIEF
in vec2 aRel; out vec2 vRel;
#endif
out vec3 vP, vR, vN; out vec2 vUv; out float vAO; flat out vec4 vD;
void main(){
  vec4 p = vec4(position, 1.); vec3 n = normal;
  #ifdef KIT
    p.xyz = pull(p.xyz, int(aI.x + .5)); p = instanceMatrix*p; n = mat3(instanceMatrix)*n; vD = vec4(aI.xy, aK.x, aI.z); vH = position.z*aI.w; vAO = aK.y; vE = aE;
  #else
    vD = vec4(aD.xyz, 0.); vAO = aD.w;
  #endif
  #ifdef RELIEF
    vRel = aRel;
  #endif
  vec4 g = uRing[int(vD.x + .5)]; vR = p.xyz; vP = turn(p.xyz, g.y); vP.z += g.x; vN = turn(n, g.y); vUv = uv; gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); if (g.z <= 0.) gl_Position = vec4(2., 2., 2., 1.);
}`;
export const DEPTHV = `${RING}
#ifdef KIT
in vec2 aI; ${PULL}
#else
in vec4 aD;
#endif
void main(){ vec4 p = vec4(position, 1.);
  #ifdef KIT
    p.xyz = pull(p.xyz, int(aI.x + .5)); p = instanceMatrix*p; float r = aI.x;
  #else
    float r = aD.x;
  #endif
  vec4 g = uRing[int(r + .5)]; vec3 w = turn(p.xyz, g.y); w.z += g.x; gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.); if (g.z <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`;
export const DEPTHF = `precision highp float; out vec4 o; void main(){ o = vec4(0.); }`;

export const FRAG = `precision highp float; precision highp int; precision highp sampler2DShadow;
${RING}
uniform vec3 uKey, uCam, uFillD; uniform float uKeyI, uFall, uFillI, uRide, uWell, uGlow, uSh, uTime, uSoft, uBnc, uDif, uEnv, uShT, uOpen, uLift; uniform vec4 uPool; uniform vec2 uVp; uniform mat4 uShM; uniform sampler2DShadow tSh; uniform sampler2D tMisc, tGrain, tGlow; uniform float uSky, uEx[11];
in vec3 vP, vR, vN; in vec2 vUv; in float vAO; flat in vec4 vD; out vec4 o;
#ifdef RELIEF
in vec2 vRel; uniform sampler2D tN;
#endif
#ifdef KIT
in vec4 vE; in float vH;
#endif
uniform sampler2D tOw, tNw, tWr, tOld; uniform float uNow;
#if defined(SDF) || defined(COLOR) || defined(PANEL)
uniform sampler2D tC;
#endif
#if defined(LEAF) || defined(COLOR) || defined(PANEL)
uniform sampler2D tL;
#endif
#ifdef PANEL
uniform vec2 uGrid; uniform float uWall; uniform sampler2D tQ;
#endif
#ifdef SKY
uniform sampler2D tC, tG, tHeat;
#endif
const vec3 WARM = vec3(1.,.80,.60), NEUT = vec3(1.,.92,.83), SOFT = vec3(1.,.95,.89), FLAME = vec3(1.,.47,.165);
const vec3 PIG[10] = vec3[10](vec3(.300,.034,.017), vec3(.022,.066,.200), vec3(.030,.125,.082), vec3(.93,.57,.185), vec3(.014,.012,.012), vec3(.60,.55,.45), vec3(.24,.105,.042), vec3(.10,.045,.022), vec3(.34,.21,.075), vec3(.030,.125,.082));
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x+q.y)*q.z); }
float ss(float a, float b, float x){ return smoothstep(a, b, x); }
float cov(float x, float a, float b, float w){ return clamp((x - a)/w + .5, 0., 1.) - clamp((x - b)/w + .5, 0., 1.); }
float shadow(vec3 P, vec3 N, float d){ // hard shadows from what touches, soft ones from what is far
  vec4 s = uShM*vec4(P + N*(.0006 + .0040*d), 1.); if (s.w <= 0.) return 1.; vec3 c = s.xyz/s.w; vec2 e = abs(c.xy - .5); float ed = ss(.5, .44, max(e.x, e.y)); if (ed <= 0.) return 1.;
  float k0 = .0502/(s.w*s.w), z0 = c.z - k0*(.0006 + .0030*s.w), z1 = c.z - k0*(.0050 + .0150*s.w), a = 6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), nr = 0., fr = 0.; mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  for (int i = 0; i < TAPS; i++) { float t = float(i)*2.39996; vec2 u = c.xy + R*vec2(cos(t), sin(t))*sqrt((float(i) + .5)/float(TAPS))*uShT*1.8; nr += texture(tSh, vec3(u, z1)) - texture(tSh, vec3(u, z0)); }
  for (int i = 0; i < TAPF; i++) { float t = float(i)*2.39996; fr += texture(tSh, vec3(c.xy + R*vec2(cos(t), sin(t))*sqrt((float(i) + .5)/float(TAPF))*uSoft, z1)); }
  return mix(1., clamp(1. - nr/float(TAPS), 0., 1.)*fr/float(TAPF), ed*uSh);
}
vec3 tilt(vec3 N, vec2 uv, vec3 m){ // tangents from screen derivatives, each direction normalised by itself
  vec3 q1 = dFdx(vP), q2 = dFdy(vP); vec2 s1 = dFdx(uv), s2 = dFdy(uv); vec3 a = cross(q2, N), b = cross(N, q1), T = a*s1.x + b*s2.x, B = a*s1.y + b*s2.y;
  return normalize(T*m.x*inversesqrt(max(dot(T,T), 1e-24)) + B*m.y*inversesqrt(max(dot(B,B), 1e-24)) + N*max(m.z, .12)); }
float ggx(vec3 N, vec3 V, vec3 L, float a){ float nl = clamp(dot(N,L), 0., 1.); if (nl <= 0.) return 0.; vec3 H = normalize(V+L); float nv = clamp(dot(N,V), .05, 1.), nh = clamp(dot(N,H), 0., 1.), a2 = a*a, d = nh*nh*(a2-1.)+1.; return min(a2/(3.1416*d*d)*.5/(nl*sqrt(nv*nv*(1.-a2)+a2) + nv*sqrt(nl*nl*(1.-a2)+a2)), 30.)*nl; }
vec3 env(vec3 R, float ro, vec3 L){ // an unseen studio: one broad soft light, a warm patch that follows the lamp, a ring of light outside the well, black elsewhere, so that gold has both light and dark
  float w = .12 + .55*ro, soft = ss(.70 - w, 1.02, dot(R, normalize(uFillD + vec3(-.42,-.30,.10)))), key = ss(.86 - w, 1.02, dot(R, L)), h = (R.z + .56)/(.06 + .24*ro), a = atan(R.y, R.x);
  float halo = exp(-h*h)*(.55 + .45*cos(a*2. - uTime*.16)); return SOFT*soft*uFillI*.50 + WARM*(key*uKeyI*.30 + halo*.34*uFillI) + SOFT*uRide*.12*ss(-.2, 1., -R.z); }
// ============ today: where the lamp falls, paint peels to the wood of our time. Old wood, scraps of colour, lime ground and new timber are mixed as they are for the real caisson at the end of the film
float rm(float x, float a, float b, float c, float d){ return c + (d - c)*clamp((x - a)/(b - a), 0., 1.); }
float left(float pt, float k, float w){ float a = mix(.69, .33, k); return smoothstep(a, a + w, pt); }                 // how much is left: a larger k keeps more
vec2 disc(vec3 p){ float r = length(p.xy); return .5 + .5*atan(r, p.z + .35)*.6741*p.xy/max(r, 1e-4); }                  // the whole well laid flat as a disc
float gap(float a, float b){ return abs(mod(a - b + 3.14159, 6.28318) - 3.14159); }
const vec3 LEFT[7] = vec3[7](vec3(.150,.034,.026), vec3(.040,.056,.074), vec3(.030,.046,.036), vec3(.150,.105,.045), vec3(.018,.017,.016), vec3(.27,.245,.20), vec3(.12,.092,.068));
// Which parts are repairs, inferred from reports and photographs, never checked piece by piece: a patch here and there in the carved clouds, one eighth of the moulding, one spoke of four, the curved beams and most posts. Pavilions, railings and brackets carry their own
float newer(int ring, int pg, float th, vec3 p){
  if (ring == 0) return step(gap(th, 4.4454), .1309); if (ring == 3) { float a = min(min(gap(th, 2.525), gap(th, 3.438)), gap(th, 6.026)); return step(a, .085)*step(.955, p.z - a*.35); }
  if (ring == 5) return step(gap(th, 2.3562), .3927); if (ring == 6) { float a = min(min(gap(th, 1.1275), gap(th, 4.154)), gap(th, 5.213)); return step(a, .10)*step(1.60, p.z - a*.5); }
  if (ring == 9 && pg == 3) return 1.; if (ring == 9 && pg == 9) { float k = floor(mod(th/.785398, 8.)); return k == 1. || k == 4. || k == 6. ? 0. : 1.; }
  if (ring == 10) return step(p.x, -.50)*step(abs(p.y), .06)*step(p.z, 2.1); if (ring == 1) return step(.92, gap(th, 3.35)); return 0.; }
void today(inout vec3 alb, inout float met, inout float rough, inout float ao, inout vec3 N, vec3 c0, float gold, int ring, int pg, float seed, float th, float cav, float q, vec2 gx, vec2 gy){
  vec3 wr = textureGrad(tWr, vUv*.24 + seed*vec2(5.3, 9.1), gx*.24, gy*.24).rgb; float pt = wr.r, thr = clamp(.40 + (pt - .5)*1.25, .10, .80), k = ss(thr - .02, thr + .02, q), rim = ss(thr - .055, thr - .025, q)*(1. - k); if (k + rim <= 0.) return;
  vec3 oc = textureGrad(tOw, vUv*.34 + seed*vec2(37.1, 91.7), gx*.34, gy*.34).rgb; const vec3 LW = vec3(.30,.59,.11); float ol = dot(oc, LW), ck = 1. - ss(.012, .055, ol), age = 0., dk = 0.; bool cloud = false;
  vec3 tone = vec3(.80,.79,.77), lk = vec3(.40,.18,.10);
  #if defined(RELIEF)
    cloud = true; tone = ring == 0 ? vec3(.54,.54,.52) : ring == 3 ? vec3(.40,.40,.34) : ring == 6 ? (mod(floor(th/.785398 + .5), 2.) < .5 ? vec3(.36,.33,.25) : vec3(.64,.64,.61)) : ring == 8 ? vec3(.34,.34,.30) : vec3(.40,.41,.34);
    lk = ring == 0 ? vec3(.10,.06,.90) : ring == 3 ? vec3(.20,.12,.70) : ring == 6 ? (tone.r < .5 ? vec3(.20,.84,.45) : vec3(.14,.24,.88)) : ring == 8 ? vec3(.66,.42,.42) : vec3(.20,.36,.62);
  #elif defined(KIT)
    tone = vec3(.22,.19,.15)*(.75 + .5*fract(seed*7.7)); lk = ring == 1 ? vec3(.22,.10,.66) : vec3(.46,.14,.02); if (ring == 1) tone = vec3(.83,.80,.74); dk = ring == 1 ? 0. : pg == 0 || pg == 6 ? .75 : pg == 3 ? .53 : pg == 5 ? .12 : .32; { float b = vD.w; age = mod(floor(b/(vH < .150 ? 1. : vH < .214 ? 2. : 4.)), 2.); if (b > 7.5) { dk = 0.; tone = vec3(.78,.77,.75); lk = vec3(.4,.18,.10); } }
  #elif defined(WOOD)
    if (ring == 5) { tone = vec3(.62,.68,.58); lk = vec3(.97,.22,.20); } else if (ring == 9) { tone = vec3(.62,.62,.60); lk = vec3(.50,.2,.2); } if (ring == 9 && pg == 3) dk = .5;
  #endif
  #ifndef KIT
    age = newer(ring, pg, th, vR);
  #endif
  float hh = 1. - ss(.42, .96, cav), edge = ss(.90, 1., cav);
  vec3 w = oc*vec3(1.05,1.,.95)*(cloud ? mix(tone, vec3(1.), .35) : tone); w = mix(w, vec3(.135,.095,.062)*tone, (1. - ss(.012, .10, ol))*.16); if (cloud) w = mix(w, vec3(rm(ol, .02, .34, .16, .46))*tone, .62);
  vec3 pl = vec3(.52,.47,.37)*wr.g*tone*rm(ol, .04, .28, .80, 1.10); w = mix(w, pl, left(pt, lk.z, .07)*(1. - ck*.85)*.92);
  bool isg = gold > .5 || pg == 3; vec3 rem = LEFT[min(pg, 6)];
  #if defined(SDF) || defined(COLOR)
    rem = mix(c0, vec3(dot(c0, LW)), .34)*vec3(.60,.55,.46);
  #endif
  rem *= rm(ol, .04, .30, .62, 1.30); float kg = isg ? left(pt, lk.y, .045)*(1. - ck) : 0., kp = isg ? 0. : left(pt, lk.x, .045)*(1. - ck); if (isg) rem = vec3(.150,.105,.045)*rm(ol, .04, .30, .62, 1.30); w = mix(w, rem, max(kg, kp)*.88);
  if (cloud) { w *= mix(vec3(1.), vec3(.23,.205,.175), hh); w = mix(w, mix(tone, vec3(1.), .4)*vec3(.60,.55,.45), edge*.22); }
  w = mix(w, vec3(.215,.185,.150), ss(.20, .88, N.z)*ss(.35, .62, pt)*.60);
  float og = clamp(kg*rm(ol, .04, .20, .30, .97)*(cloud ? 1. - hh : 1.), 0., 1.); w = mix(w, mix(vec3(.72,.385,.105), vec3(1.,.660,.255), ss(.4, .6, pt))*vec3(.58,.56,.50), og*.88);
  w *= vec3(.76,.655,.505); float mt = ss(.05, .5, og)*.9, ro = .84 - .22*og;
  #ifdef PANEL
    #ifdef SCROLL
      w = vec3(.020,.060,.105)*rm(ol, .04, .30, .5, 1.1)*(.6 + .5*pt)*.45;
    #else
      { float cell = floor(vUv.x); vec2 g = (vec2(mod(cell, uGrid.x), uGrid.y - 1. - floor(cell/uGrid.x)) + vec2(fract(vUv.x), clamp(vUv.y, .004, .996)))/uGrid; w = textureGrad(tQ, g, gx/uGrid, gy/uGrid).rgb*rm(ol, .05, .30, .82, 1.08); if (ring < 9) w *= uWall; }
    #endif
    mt = 0.; ro = .8; age = 0.;
  #endif
  #ifdef SKY // the star chart today: a blue-black board, its gold lines still there but dim
    w = mix(alb*vec3(.55,.60,.66), vec3(.030,.040,.055)*rm(ol, .04, .30, .5, 1.3), .55*(1. - gold)); mt = met*.55; ro = mix(rough, .7, .5); age = 0.;
  #endif
  if (age > .5) { float r = fract(seed*13.7); vec3 nc = textureGrad(tNw, vUv*.52 + seed*vec2(23.3, 57.9), gx*.52, gy*.52).rgb, tn = mix(vec3(.46,.66,.42), vec3(.86,1.46,1.0), r); nc = mix(nc, nc*vec3(.33,.27,.33)*1.44, dk)*mix(tn, vec3(.62,.86,.58), .35)*rm(pt, .35, .65, .88, 1.08); nc *= mix(.80, 1.14, wr.b); if (cloud) nc *= mix(vec3(.84,.84,.86), vec3(.34,.25,.22), hh); w = nc; mt = 0.; ro = .46; }
  alb = mix(alb, w, k); met = mix(met, mt, k); rough = mix(rough, ro, k); 
  #ifndef PANEL
    alb = mix(alb, vec3(.42,.37,.28)*wr.g, rim*.8); met *= 1. - rim*.8;
  #endif
  }
void main(){
  int ring = int(vD.x + .5), pg = int(vD.z + .5); float seed = vD.y, ao = vAO, cav = 1.; vec4 rg = uRing[ring];
  float th = atan(vR.y, vR.x), on = rg.z; { float a = abs(mod(th - 2.2 + 3.14159, 6.28318) - 3.14159)/3.14159; on = ss(0., 1., clamp(on*1.7 - a*.7, 0., 1.)); } if (on <= .0005) { o = vec4(0.,0.,0.,1.); return; }
  vec3 Ng = normalize(vN); vec3 N, V = normalize(uCam - vP);
  #if defined(PANEL) || defined(SKY) || defined(BOARD)
    if (dot(Ng, V) < 0.) Ng = -Ng;
  #else
    if (!gl_FrontFacing) Ng = -Ng;
  #endif
  bool back = false;
  #if defined(PANEL) || (defined(RELIEF) && !defined(BOARD))
    back = dot(normalize(vN), V) < 0.;
  #endif
  N = Ng;
  vec2 wuv = vUv + vec2(seed*7.31, seed*3.77); vec3 misc = texture(tMisc, wuv*.9).rgb, big = texture(tMisc, wuv*.31 + .13).rgb; vec2 leaf = texture(tMisc, wuv*.42).rg, gn = texture(tGrain, wuv*.52).rg*2. - 1.;
  float px = length(fwidth(vUv))*.07, gold = 0., spec = 1.; vec3 c = PIG[min(pg, 9)]; if (pg == 3 || pg == 8) gold = 1.;
  #ifdef RELIEF
    bool cut = vD.z > 6.5; vec3 nt = texture(tN, vRel).rgb; if (cut) nt = vec3(.5,.5,1.); cav = cut ? .35 : nt.b; { vec2 m = nt.rg*2. - 1.; m *= RELK; N = cut ? Ng : tilt(Ng, vRel, vec3(m, sqrt(max(1. - dot(m, m), .04)))); }
    #ifdef SDF // pigment by distance to the edge of a colour, not by face: outlines, graded bands and gilding are smooth curves and never blur, however close
      { vec3 s = (texture(tC, vRel).rgb - .5)*.016; float dc = s.r, db = s.g, dg = s.b, w = max(px, .00006), inc = ss(-w, w, dc), bl = ss(-w, w, db), pd = min(dc, abs(db));
        c = mix(PIG[2], PIG[1], bl); vec3 lt = mix(vec3(.13,.33,.225), vec3(.13,.25,.44), bl); c = mix(mix(c, lt, .38), c, ss(.0062 - w, .0066 + w, pd)); c = mix(lt, c, ss(.0029 - w, .0032 + w, pd));
        float gl = ss(-w, w, dg)*(1.-inc); c = mix(PIG[5], c, inc); float ln = (1.-ss(.0004 - w*.5, .0006 + w, abs(dc)))*min(1., .0010/w*.6), l2 = inc*(1.-ss(.0003 - w*.5, .0005 + w, abs(db)))*min(1., .0008/w*.6);
        #ifdef CAPV
          ln *= 1. - ss(1.93, 1.97, vUv.y);
        #endif
        gold = max(gl, max(ln, l2)); if (cut) { gold = 0.; c = PIG[6]*.4; } }
      c = mix(c*vec3(.50,.46,.42), c, ss(.35, .95, cav));
    #elif defined(COLOR)
      c = texture(tC, vRel).rgb; { float L = dot(c, vec3(.3,.59,.11)); c = max(mix(vec3(L), c, 1.12), 0.); } gold = cut ? 1. : texture(tL, vRel).r; c *= mix(.45, 1., ss(.3, .95, cav));
    #elif defined(LEAF)
      gold = cut ? .0 : ss(.3, .7, texture(tL, vRel).r); c = PIG[0]*(cut ? .4 : 1.);
    #else
      gold = 1.;
    #endif
    ao *= mix(.42, 1., ss(.15, .95, cav));
  #endif
  #ifdef KIT
    ao = mix(.18, 1., ao); if (ring == 1 && pg == 6) c = PIG[0]; if (pg == 6) c *= .7; // brackets are cinnabar all over
    { float z0 = ring == 2 ? .34 : ring == 4 ? 1.045 : ring == 7 ? 1.665 : ring == 10 ? 2.075 : -9.; if (Ng.z < -.85 && abs(vR.z - z0) < .016) { c = vec3(.004,.0035,.003); gold = 0.; spec = .1; ao *= .35; } } // the undersides of the pavilions are black
  #endif
  #ifdef KIT // blue and green faces get a white line and an ink line along the edge; when a pixel cannot hold them they fade by coverage
    { float ed = min(min(vE.x, vE.y), min(vE.z, vE.w)), w = max(length(fwidth(vP))*.62, 1e-6); if (ed < 1.) { float q0 = cov(ed, -.001, .0006, w), q1 = cov(ed, .00120, .00152, w), q2 = cov(ed, .00062, .00110, w); c = mix(c, c*vec3(.55,.55,.58), q0*.35); c = mix(c, vec3(.016,.014,.014), q1*.85); c = mix(c, vec3(.56,.52,.44), q2*.90); } }
  #endif
  #ifdef WOOD
    if (pg == 9) c = PIG[2]*.8;
    if (pg == 8) ao *= .8;
  #endif
  #ifdef PANEL
    { vec2 q = vec2(fract(vUv.x), clamp(vUv.y, .004, .996)); float cell = floor(vUv.x);
      #ifdef SCROLL
        vec3 pp = texture(tC, vUv).rgb; c = mix(PIG[1]*.60, pp*vec3(.30,.42,.60), .10); spec = .4; ao *= .75;
      #else
        vec2 g = (vec2(mod(cell, uGrid.x), uGrid.y - 1. - floor(cell/uGrid.x)) + q)/uGrid, gx = dFdx(vUv)/uGrid, gy = dFdy(vUv)/uGrid; c = textureGrad(tC, g, gx, gy).rgb; gold = textureGrad(tL, g, gx, gy).r; spec = .6;
      #endif
      if (ring < 9) c *= uWall;
      float e = min(min(q.x, 1.-q.x)*uAsp, min(q.y, 1.-q.y)); ao *= mix(.45, 1., ss(0., .16, e)); }
  #endif
  #ifdef SKY
    vec3 sg = texture(tG, vUv).rgb; gold = sg.r; c = texture(tC, vUv).rgb*vec3(.080,.232,.33); { vec2 m = (sg.gb*2. - 1.)*mix(.8, 2.2, gold); N = normalize(vec3(turn(vec3((m.y - m.x)*.7071, -(m.x + m.y)*.7071, 0.), rg.y).xy, 0.) + Ng*sqrt(max(1. - dot(m,m)*.5, .1))); } spec = .35;
    { vec2 e = min(vUv, 1.-vUv); ao *= mix(.5, 1., ss(0., .10, min(e.x, e.y))); }
  #endif
  #ifdef PANEL
    if (uOpen > .02 && dot(normalize(vN), V) < .22) discard; // taken apart: the outer face of the back board is not drawn, so the pavilions inside can be seen
  #endif
  if (back) { float g0 = texture(tGrain, vec2(wuv.x*.16, wuv.y*.9)).r; c = PIG[7]*(.5 + .9*misc.b)*(.7 + .6*g0); gold = 0.; spec = .5; N = Ng; ao = .8; cav = 1.; }
  // ---- pigment is ground coarse and brushed unevenly; leaf is laid sheet by sheet, and the red bole shows where it has worn
  float fine = ss(.004, .0006, px); c *= (.86 + .27*mix(.5, misc.b, fine*.6 + .4))*(.94 + .12*big.b);
  float rough = .80, worn = (1.-ss(.0, .35, leaf.y))*ss(.35, .75, big.b)*.8;
  #ifdef KIT
    worn *= .25;
  #endif
  #ifdef SKY
    worn = 0.;
  #endif
  vec3 gc = mix(vec3(.74,.360,.085), vec3(1.,.605,.200), ss(.62, .84, leaf.x))*(.86 + .22*big.b); if (pg == 8) gc = mix(gc, PIG[0], .55)*.30; gc = mix(gc, vec3(.150,.036,.016), worn*.85); float met = gold*(1. - worn);
  #ifdef RELIEF
    gc *= mix(vec3(.42,.26,.16), vec3(1.), ss(.25, .95, cav));
  #endif
  vec3 alb = mix(c, gc, gold); rough = mix(rough, mix(.50, .33, leaf.x) + .10*(misc.b - .5), gold);
  vec2 dgx = dFdx(vUv), dgy = dFdy(vUv); if (uNow > .001 && !back) { float q = texture(tOld, disc(vR)).r*uNow; if (q > .02) today(alb, met, rough, ao, N, c, gold, ring, pg, seed, th, cav, q, dgx, dgy); }
  N = normalize(N + (abs(Ng.z) > .9 ? vec3(gn, 0.) : vec3(-gn.x*Ng.y, gn.x*Ng.x, gn.y))*mix(.10, .16, gold)*fine);
  // ---- light
  vec3 F0 = mix(vec3(.028*spec), alb, met), dif = alb*(1.-met), L = uKey - vP; float d2 = dot(L,L), d = sqrt(d2); L /= d; vec2 pq = gl_FragCoord.xy*uVp.x - vec2(uVp.y, 1.) - uPool.xy; float pool = mix(1., .42 + 1.30*exp(-dot(pq, pq)*uPool.w), uPool.z), sh = shadow(vP, Ng, d), kI = uKeyI*rg.w/(1. + uFall*d2)*sh*pool, a = rough*rough, aw = clamp(a + .14/(d + .3), 0., 1.);
  vec3 col = NEUT*kI*(dif*max(dot(N,L), 0.)*uDif + F0*ggx(N, V, L, aw)*3.1416*(a/aw)*1.25)*mix(1., ao, .5);
  vec3 ind = vec3(1.,.70,.46)*uBnc*uKeyI*rg.w/(1. + uFall*d2)*pool*(dif + F0*.45*met)*ao*(.70 + .30*dot(N, L)); // the lamp lights its surroundings and they send warm light back
  float f = .5 + .5*dot(N, uFillD); ind += SOFT*uFillI*rg.w*dif*f*f*f*ao*.36;
  { vec3 l = uCam + vec3(0.,0.,-.15) - vP; float e2 = dot(l,l); l /= sqrt(e2); float r = uRide/(1. + 1.1*e2); ind += WARM*r*(dif*(.3 + .7*max(dot(N,l), 0.)) + F0*ggx(N, V, l, clamp(a + .3, 0., 1.))*3.1416*.6)*ao; }
  vec3 R = reflect(-V, N); float nv = clamp(dot(N,V), 0., 1.); vec3 Fr = F0 + (max(vec3(1.-rough), F0) - F0)*pow(1.-nv, 5.)*.6; ind += uEnv*mix(vec3(1.), vec3(1.10,.92,.72), met)*Fr*env(R, rough, L)*mix(ao*ao, 1., .12)*mix(1., sh, .35)*mix(rg.w, .62, met);
  if (ring >= 9) { vec3 l = vec3(.12, .05, 1.55 + uRing[10].x) - vP; float e2 = dot(l,l); l /= sqrt(e2); float w = uWell/(1. + 7.*e2); col += WARM*w*(dif*max(dot(N,l), 0.)*.9 + F0*ggx(N, V, l, clamp(a + .12, 0., 1.))*2.2)*ao; }
  #ifdef KIT // lamps inside the pavilions: a ring of warm light behind each ring
    if (uGlow > 0. && (ring == 2 || ring == 4 || ring == 7 || ring == 10)) { float gw = texture(tGlow, vec2(atan(vR.y, vR.x)/6.2831853, ring == 2 ? .125 : ring == 4 ? .375 : ring == 7 ? .625 : .875)).r*2.; vec2 q = ring == 2 ? vec2(1.585, .405) : ring == 4 ? vec2(1.402, 1.10) : ring == 7 ? vec2(1.045, 1.705) : vec2(.40, 2.105); vec3 l = vec3(vR.xy/max(length(vR.xy), .01)*q.x, q.y) - vR; float e2 = dot(l,l); l /= sqrt(e2); vec3 n0 = turn(N, -rg.y);
      col += FLAME*alb*uGlow*gw*(ss(-.15, 1., dot(n0, l))*.0125/(e2 + .0042))*mix(.3, 1., ao)*(1. - uEx[ring]); }
  #endif
  #ifdef SKY // where a finger has passed, the gold keeps glowing for a while
    float ht = texture(tHeat, vUv).r; col += vec3(1.,.58,.20)*gold*ht*ht*1.7 + vec3(.03,.08,.22)*ht*.10;
  #endif
  #ifdef KIT // the railing on the last ring is too close to the lamp; hold it back
    if (ring == 10) { col *= mix(1., .34, uOpen); ind *= mix(1., .34, uOpen); }
  #endif
  const vec3 LW = vec3(.3,.59,.11); 
  #ifdef SKY
    col *= uSky; ind *= uSky;
  #endif
  float tot = dot(col + ind, LW); o = vec4(clamp((col + ind)*on*uLift, 0., 200.), mix(.35, 1., tot > 1e-6 ? dot(ind, LW)/tot : 1.));
}`;

export const QUADV = `out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
export const DOWN = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tS; uniform vec2 uT; uniform float uFirst;
void main(){ vec3 a = texture(tS, vUv + uT*vec2(-1.,-1.)).rgb, b = texture(tS, vUv + uT*vec2(1.,-1.)).rgb, c = texture(tS, vUv + uT*vec2(-1.,1.)).rgb, d = texture(tS, vUv + uT*vec2(1.,1.)).rgb;
  if (uFirst > .5) { vec4 w = 1./(1. + vec4(max(a.r,a.g), max(b.r,b.g), max(c.r,c.g), max(d.r,d.g))); vec3 s = (a*w.x + b*w.y + c*w.z + d*w.w)/dot(w, vec4(1.)); float l = max(s.r, max(s.g, s.b)); o = vec4(min(s, 12.)*smoothstep(.55, 1.8, l), 1.); } else o = vec4((a+b+c+d)*.25, 1.); }`;
export const UP = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tS; uniform vec2 uT; uniform float uK;
void main(){ vec3 s = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture(tS, vUv + uT*vec2(x,y)).rgb*float((2-abs(x))*(2-abs(y))); o = vec4(s/16.*uK, 1.); }`;
// shade in the crevices: look around by depth for what blocks the light, at half size, then smooth
const PZ = `uniform sampler2D tZ; uniform vec4 uPj; float lz(vec2 u){ float d = texture(tZ, u).r; return uPj.z*uPj.w/(uPj.w - d*(uPj.w - uPj.z)); }`;
export const AO = `precision highp float; in vec2 vUv; out vec4 o; uniform vec2 uT; uniform vec3 uAo; uniform float uAsp, uAoK; ${PZ}
vec3 pos(vec2 u){ float z = lz(u); return vec3((u*2. - 1.)*uPj.xy*z, z); }
void main(){ if (texture(tZ, vUv).r > .99999) { o = vec4(1., 60., 0., 1.); return; } vec3 P = pos(vUv), l = P - pos(vUv - vec2(uT.x, 0.)), r = pos(vUv + vec2(uT.x, 0.)) - P, d = P - pos(vUv - vec2(0., uT.y)), u = pos(vUv + vec2(0., uT.y)) - P;
  vec3 N = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u)); if (dot(N, P) > 0.) N = -N;
  float k = P.z*uPj.y*2., rad = clamp(uAo.x/k, uT.y*3., uAo.z), R2 = rad*k; R2 *= R2; ivec2 q = ivec2(gl_FragCoord.xy) & 3; float a0 = float((q.x*5 + q.y*7 + (q.x ^ q.y)*3) & 15)/16., occ = 0.;
  for (int i = 0; i < NAO; i++) { float t = (float(i) + .35 + a0*.65)/float(NAO), a = a0*6.2832 + float(i)*2.39996; vec3 v = pos(vUv + vec2(cos(a)/uAsp, sin(a))*rad*pow(t, 1.4)) - P; float vv = dot(v, v); occ += max(0., dot(v, N)*inversesqrt(vv + 1e-10) - .10)*max(0., 1. - vv/R2); }
  o = vec4(mix(1., clamp(1. - occ/float(NAO)*uAo.y, 0., 1.), uAoK), P.z, 0., 1.); }`;
export const AOB = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tS; uniform vec2 uT;
void main(){ vec2 c = texture(tS, vUv).rg; float s = 0., w = 0.; for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec2 v = texture(tS, vUv + uT*(vec2(x, y) - 1.5)).rg; float k = exp(-abs(v.g - c.g)*60./c.g); s += v.r*k; w += k; } o = vec4(s/max(w, 1e-4), c.g, 0., 1.); }`;
// blur up close: sampled from the half-size picture, near and far kept apart, so sharp things never pick up the blur
export const HALFD = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tS, tA; uniform vec2 uT; vec3 g(vec2 u){ vec4 h = texture(tS, u); return min(h.rgb, 9.)*mix(1., texture(tA, u).r, min(h.a, 1.)); } void main(){ o = vec4((g(vUv + uT*vec2(-1.,-1.)) + g(vUv + uT*vec2(1.,-1.)) + g(vUv + uT*vec2(-1.,1.)) + g(vUv + uT))*.25, 1.); }`;
export const DOF = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tS, tA, tH; uniform vec3 uDof; uniform float uAsp, uSt; ${PZ}
float zf; float coc(float z){ return min(uDof.y*abs(z - zf)/z, uDof.z); }
void main(){ zf = clamp((lz(vec2(.5)) + lz(vec2(.47,.5)) + lz(vec2(.53,.5)) + lz(vec2(.5,.45)) + lz(vec2(.5,.55)))*.2, uDof.x*.62, uDof.x*1.15); vec4 h = texture(tS, vUv); vec3 c = h.rgb*mix(1., texture(tA, vUv).r, min(h.a, 1.)); float z0 = lz(vUv), c0 = coc(z0), n = 1., a0 = 6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  for (int i = 0; i < NDF; i++) { float r = uDof.z*sqrt((float(i) + .5)/float(NDF)), a = a0 + float(i)*2.39996; vec2 u = vUv + vec2(cos(a)/uAsp, sin(a))*r; float z = lz(u), k = coc(z); if (z > z0) k = min(k, c0*2.); c += mix(c/n, texture(tH, u).rgb, smoothstep(r - uSt, r + uSt, k)); n += 1.; } o = vec4(c/n, 0.); }`;
export const FINAL = `precision highp float; precision highp sampler3D; in vec2 vUv; out vec4 o; uniform sampler2D tS, tB, tA, tV; uniform sampler3D tLut; uniform vec2 uT; uniform float uExpo, uTime, uBloom, uVig, uSharp;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x+q.y)*q.z); }
// AgX, medium high contrast
vec3 agx(vec3 c){ return texture(tLut, clamp((log2(max(c, 1e-6)) + 11.)/16., 0., 1.)*(47./48.) + .5/48.).rgb; }
vec3 at(vec2 u){ vec4 h = texture(tS, u); return agx((h.rgb*mix(1., texture(tA, u).r, min(h.a, 1.)) + texture(tB, u).rgb*uBloom + texture(tV, u).rgb)*uExpo); }
void main(){ vec3 c = at(vUv); vec2 q = vUv - .5;
  if (uSharp > 0.) { vec3 a = at(vUv + vec2(uT.x,0.)), b = at(vUv - vec2(uT.x,0.)), d = at(vUv + vec2(0.,uT.y)), e = at(vUv - vec2(0.,uT.y)); vec3 mn = min(c, min(min(a,b), min(d,e))), mx = max(c, max(max(a,b), max(d,e))); c = clamp(c + (c*4. - a - b - d - e)*uSharp, mn*.92, mx*1.08); }
  c *= 1. - uVig*smoothstep(.25, .80, dot(q,q)*2.); float n = hash(gl_FragCoord.xy + fract(uTime)*61.) + hash(gl_FragCoord.yx*1.7 + fract(uTime)*37.) - 1.; c += n*(.0045 + .008*c.g*(1.-c.g))*step(.004, c.r + c.g + c.b); o = vec4(c, 1.); }`;

// light in the air: sampled along the ray by the angle of the lamp, which cancels the inverse square; where timber is in the way there is none, and the gaps let shafts through
export const VOL = `precision highp float; precision highp sampler2DShadow; in vec2 vUv; out vec4 o; uniform sampler2D tMisc; uniform sampler2DShadow tSh; uniform mat4 uShM; uniform mat3 uCb; uniform vec3 uCam, uKey; uniform vec4 uFog, uMist; uniform float uTime, uKeyI; ${PZ}
float dens(vec3 p){ float n = texture(tMisc, p.xy*.21 + vec2(uTime*.006, p.z*.17)).b*texture(tMisc, p.yx*.13 + vec2(p.z*.11, -uTime*.004)).b*4.; return .35 + .65*n + uMist.x*n*n*exp(-abs(p.z - uMist.y)*uMist.z); }
void main(){ vec3 r = uCb*vec3((vUv*2. - 1.)*uPj.xy, -1.); float len = length(r), L = min(lz(vUv), uFog.w)*len; vec3 d = r/len, k = uKey - uCam; float tp = dot(k, d), D = sqrt(max(dot(k, k) - tp*tp, uFog.y*uFog.y)), a0 = atan(-tp/D), a1 = atan((L - tp)/D), s = 0.; ivec2 q = ivec2(gl_FragCoord.xy) & 3; float j = (float((q.x*5 + q.y*7 + (q.x ^ q.y)*3) & 15) + .5)/16.;
  for (int i = 0; i < NV; i++) { float t = tp + D*tan(mix(a0, a1, (float(i) + j)/float(NV))); vec3 p = uCam + d*t; vec4 h = uShM*vec4(p, 1.); float v = 1.; if (h.w > .02) { vec3 c = h.xyz/h.w; vec2 e = abs(c.xy - .5); if (max(e.x, e.y) < .5) v = texture(tSh, vec3(c.xy, c.z)); } s += v*dens(p); }
  o = vec4(vec3(1.,.66,.36)*uKeyI*uFog.x*(a1 - a0)/D*s/float(NV)*(.75 + .45*exp(-D*2.)), L/len); }`;
export const VOLB = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tS; uniform vec2 uT;
void main(){ float c = texture(tS, vUv).a, w = 0.; vec3 s = vec3(0.); for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec4 v = texture(tS, vUv + uT*(vec2(x, y) - 1.5)); float k = exp(-abs(v.a - c)*6./c) + 1e-3; s += v.rgb*k; w += k; } o = vec4(s/w, 1.); }`;
