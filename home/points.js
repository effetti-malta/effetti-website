/* Homepage points of light: hand-written WebGL2, no libraries. Thousands of points form speakers, moving heads and DJ players around the headline.
   Usage: EffettiPoints(heroElement, canvasElement) */
function EffettiPoints(section, canvas) {
  const FX = {
    still: matchMedia('(prefers-reduced-motion: reduce)').matches,
    gl(canvas) { return canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); },
    program(gl, vs, fs) {
      const p = gl.createProgram();
      for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); }
      return { p, u };
    },
    dpr: () => Math.min(devicePixelRatio || 1, innerWidth <= 768 ? 3 : 2),      // phones: full screen sharpness
    QUAD: `#version 300 es
    void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,1.,1.); }`,
    clamp: (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
    smooth(a, b, x) { x = FX.clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); },
    // where the words sit, in canvas pixels, so the scene can be built around them
    words(section, what = '.hero-tagline,.hero-sub,.hero-cta') {
      const s = section.getBoundingClientRect(); let l = 1e9, r = 0, t = 1e9, b = 0;
      for (const e of section.querySelectorAll(what)) {
        const boxes = []; if (e.classList.contains('hero-cta')) boxes.push(e.getBoundingClientRect());
        else { const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); while (walk.nextNode()) { const g = document.createRange(); g.selectNodeContents(walk.currentNode); boxes.push(...g.getClientRects()); } }
        for (const q of boxes) { if (!q.width) continue; l = Math.min(l, q.left); r = Math.max(r, q.right); t = Math.min(t, q.top); b = Math.max(b, q.bottom); }
      }
      return { l: l - s.left, r: r - s.left, t: t - s.top, b: b - s.top };
    },
    /* Runs a scene: pauses off screen, follows the pointer, lowers detail only when that really helps. */
    run(section, canvas, gl, scene) {
      const ptr = { x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, on: 0, want: 0, tx: 0, ty: 0 }, on = { passive: true };
      let W = 1, H = 1, q = 1, t = 0, last = 0, raf = 0, vis = true, sum = 0, n = 0, before = 0, locked = false;
      const set = e => { const r = canvas.getBoundingClientRect(); ptr.tx = (e.clientX - r.left) / r.width * 2 - 1; ptr.ty = 1 - (e.clientY - r.top) / r.height * 2; ptr.want = 1; ptr.at = performance.now(); if (ptr.on < .02) { ptr.x = ptr.tx; ptr.y = ptr.ty; } };
      section.addEventListener('pointermove', set, on); section.addEventListener('pointerdown', set, on);
      section.addEventListener('pointerleave', () => ptr.want = 0, on);
      section.addEventListener('click', e => { if (!e.target.closest('a,button')) { set(e); if (!FX.still && scene.click) scene.click({ ...ptr, px: (ptr.tx * .5 + .5) * W, py: (.5 - ptr.ty * .5) * H }); } }, on);
      function resize() {
        const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return;
        W = r.width; H = r.height; const d = FX.dpr() * q;
        const w = Math.round(W * d), h = Math.round(H * d), same = canvas.width === w && canvas.height === h; if (!same) { canvas.width = w; canvas.height = h; }
        scene.resize(W, H, d); if (FX.still || !same && raf) draw(0);
      }
      function draw(dt) {
        if (ptr.want && performance.now() - ptr.at > 3500) ptr.want = 0;
        const k = 1 - Math.exp(-dt * 7); ptr.x += (ptr.tx - ptr.x) * k; ptr.y += (ptr.ty - ptr.y) * k; ptr.on += (ptr.want - ptr.on) * (1 - Math.exp(-dt * (ptr.want ? 6 : 1.5)));
        const ox = ptr.px, oy = ptr.py; ptr.px = (ptr.x * .5 + .5) * W; ptr.py = (.5 - ptr.y * .5) * H;
        if (dt) { const g = 1 - Math.exp(-dt * 7), on = ptr.on > .15 ? 1 : 0; ptr.vx += (on * (ptr.px - ox) / dt - ptr.vx) * g; ptr.vy += (on * (ptr.py - oy) / dt - ptr.vy) * g; }      // how fast the pointer is moving
        t += dt; scene.frame(t, dt, ptr);
      }
      function pace(ms) {
        if (locked || t < 1.5) return; sum += ms; if (++n < 45) return; const avg = sum / n; sum = n = 0;
        if (before && avg > before * .88) { q = Math.min(1, q / .75); locked = true; resize(); return; }   // it did not help (battery saver): put the detail back
        before = 0; if (avg > 22 && q > .8) { before = avg; q *= .75; resize(); }
      }
      function tick(now) { raf = 0; if (!vis || document.hidden) return; const ms = Math.max(0, now - last); last = now; if (ms < 200) pace(ms); draw(Math.min(ms, 50) / 1000); raf = requestAnimationFrame(tick); }
      const wake = () => { if (!raf && !FX.still && vis && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); } };
      const io = new IntersectionObserver(e => { vis = e[0].isIntersecting; wake(); }); io.observe(canvas);
      document.addEventListener('visibilitychange', wake, on);
      const ro = new ResizeObserver(resize); ro.observe(section); resize();
      let settle = 0; section.addEventListener('animationend', () => { clearTimeout(settle); settle = setTimeout(resize, 60); }); if (document.fonts) document.fonts.addEventListener('loadingdone', resize);                                        // measure the words again once they have slid into place and the web font has arrived
      if (FX.still) { t = 60; draw(0); } else wake();
      return {
        redraw() { if (FX.still) draw(0); }, get time() { return t; },
      };
    },
  };
  const gl = FX.gl(canvas); if (!gl) return null;
  const { clamp } = FX, TAU = Math.PI * 2, r = Math.random, STAY = 7.5, MORPH = 3.2, PIVOT = '(-.02)';
  const BG = `#version 300 es
  precision highp float; uniform vec2 res, c; out vec4 o;
  void main(){ vec2 uv=gl_FragCoord.xy/res, d=(uv-c)*vec2(res.x/res.y,1.); vec3 n=vec3(.051,.102,.227), k=mix(vec3(.026,.050,.122),n,smoothstep(.2,1.3,length(d)));
    k+=vec3(.035,.085,.18)*exp(-dot(d,d)*5.)+vec3(.09,.022,.032)*exp(-dot(d-vec2(.22,-.16),d-vec2(.22,-.16))*7.);
    o=vec4(mix(n,k,smoothstep(0.,.12,uv.y))+(fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.,1); }`;
  const VS = `#version 300 es
  precision highp float; layout(location=0) in vec3 a; layout(location=1) in vec3 ia; layout(location=2) in vec3 na; layout(location=3) in vec3 b; layout(location=4) in vec3 ib; layout(location=5) in vec3 nb; layout(location=6) in vec4 rnd;   // from, to (place; colour, size, behaviour; which way the surface faces)
  uniform vec2 res, wind, tilt, aimL, aimR, mixer, jog; uniform vec3 turnA, turnB; uniform vec4 ptr, hit, words, title, para, ca, cb; uniform float fade, crisp; uniform float u, time, kick, dpr, orbit, intro; out vec4 c;       // ca, cb: distance from the middle, height, size, which way round
  float zz, ww, bb;
  mat2 rot(float t){ return mat2(cos(t),sin(t),-sin(t),cos(t)); }
  vec2 place(vec3 p,vec3 i,vec3 n,vec4 q,vec3 tn,float side){
    side*=q.w; if(q.x<=1.) side=1.; float k=i.z, sc=q.z, mid=side*q.x, y0=q.y; bb=1.;
    if(k>.5&&k<1.5) p.z+=kick*.09;
    else if(k>3.5&&k<4.5){                                     // bass: round wavefronts leaving the woofer, one on every beat
      float id=floor(p.z), j=fract(p.z), f=fract(time*2.0667/3.+id/3.), e=1.-pow(1.-f,1.2), R=.36+e*1.75, al=.62*pow(j,.36); vec2 d=p.xy; R+=.05*sin(atan(d.y,d.x)*3.+time*2.)*f;
      p=vec3(d*sin(al)*R*1.12+vec2(0.,-.40),.30+cos(al)*R); p.y+=.21*(p.z-.46); bb=pow(1.-f,.95)*smoothstep(0.,.05,f)*(.35+1.3*j*j)*1.6; n=vec3(0); }
    else if(k>2.5&&k<7.5){                                     // moving head: the yoke pans, the head tilts in it
      vec2 aim=side>0.?aimR:aimL; float ct=cos(aim.y), st=sin(aim.y), cp=cos(aim.x), sp=sin(aim.x); p.y-=${PIVOT};
      if(k<4.5||k>5.5){ p.yz=vec2(p.y*ct+p.z*st,-p.y*st+p.z*ct); n.yz=vec2(n.y*ct+n.z*st,-n.y*st+n.z*ct); }
      p.xz=vec2(p.x*cp-p.z*sp,p.x*sp+p.z*cp); n.xz=vec2(n.x*cp-n.z*sp,n.x*sp+n.z*cp); p.y+=${PIVOT}; }
    else if(k>8.5){ vec2 o=vec2(p.x<0.?-jog.x:jog.x,jog.y); p.xz=rot(time*2.2)*(p.xz-o)+o; }
    if(k>7.5&&k<8.5&&mixer.y>0.){ side=1.; mid=0.; y0=mixer.x; sc=mixer.y; }
    if(tn.z>.5){ p.x*=side; n.x*=side; } p+=vec3(sin(time*.9+rnd.x*40.),cos(time*.8+rnd.y*40.),sin(time*.7+rnd.z*40.))*mix(.0035,.0012,crisp);
    mat2 Y=rot(k>7.5&&k<8.5&&mixer.y>0.?0.:tn.x*side+tilt.x), X=rot(tn.y+tilt.y-(k>7.5&&k<8.5?.14:0.)); p.xz=Y*p.xz; n.xz=Y*n.xz; p.yz=X*p.yz; n.yz=X*n.yz;
    if(dot(n,n)>.2) bb*=mix(.035,1.,smoothstep(-.10,.16,n.z+p.z*.06))*(.50+.62*max(dot(normalize(n),vec3(-.28,.62,.73)),0.));           // hide what faces away, shade the rest
    float w=5./(5.-p.z); zz=p.z; ww=w; return vec2(res.x*.5+mid,y0)+vec2(p.x,-p.y)*sc*w; }
  void main(){
    float side=float(gl_VertexID&1)*2.-1., d=rnd.x*.36, e=clamp((u-d)/.62,0.,1.); e=e*e*e*(e*(e*6.-15.)+10.); float fly=sin(e*3.14159);
    vec2 A=place(a,ia,na,ca,turnA,side); float z0=zz,w0=ww,b0=bb; vec2 B=place(b,ib,nb,cb,turnB,side), s; float z=mix(z0,zz,e), w=mix(w0,ww,e), bq=mix(mix(b0,bb,e),.8,fly); vec3 i=mix(ia,ib,step(.5,e));
    if(orbit>.5){                                              // laptop: travel around the headline, never across it
      vec2 o=(words.xy+words.zw)*.5, R=(words.zw-words.xy)*vec2(.66,.72), qa=(A-o)/R, qb=(B-o)/R; float ra=length(qa), rb=length(qb), ta=atan(qa.y,qa.x), dt=mod(atan(qb.y,qb.x)-ta,6.28319);
      float th=ta+dt*e, rr=mix(mix(ra,rb,e),1.02+.75*rnd.z*rnd.z+.10*sin(rnd.w*50.+time*2.),pow(fly,.7)*.94); s=o+R*rr*vec2(cos(th),sin(th)); s=mix(mix(A,B,e),s,smoothstep(0.,.12,fly));
    } else { s=mix(A,B,e); vec2 o=mix(ca.xy,cb.xy,e); o.x=res.x*.5; float an=fly*(1.4+rnd.y*1.6); s=o+mat2(cos(an),sin(an),-sin(an),cos(an))*(s-o)*(1.+fly*(.1+.5*rnd.z)); }
    vec2 m=s-ptr.xy; float f=exp(-dot(m,m)/(ptr.w*ptr.w))*ptr.z, sp=length(wind)+1e-3; vec2 push=wind/sp*min(sp*.06,38.);                             // the pointer is a light: it brightens, and only a quick move brushes points along
    s+=(push*(.05+1.1*pow(rnd.y,6.))+vec2(-push.y,push.x)*(rnd.z-.5)*.7*pow(rnd.y,6.))*f;
    vec2 h=s-hit.xy; float hl=length(h)+1e-3, wave=exp(-pow((hl-hit.z*620.)/80.,2.))*exp(-hit.z*1.7)*hit.w; s+=h/hl*wave*80.*(.4+rnd.z);
    float beam=1.; if(i.z>2.5&&i.z<3.5) beam=.30+.70*pow(.5+.5*sin(rnd.w*22.-time*3.2),2.);
    float depth=clamp(.80+z*.30,.35,1.2), tw=.84+.16*sin(time*(1.+rnd.x*3.)+rnd.y*50.);
    vec2 g1=max(max(title.xy-s,s-title.zw),0.)/fade, g2=max(max(para.xy-s,s-para.zw),0.)/fade; float quiet=mix(mix(.13,.05,crisp),1.,min(1.-exp(-dot(g1,g1)),1.-exp(-dot(g2,g2))));                          // dim behind the words
    vec3 col=i.x<0.?mix(vec3(.22,.56,1.),vec3(.86,.94,1.),-i.x):i.x<=1.?mix(vec3(.22,.56,1.),vec3(1.,.34,.38),i.x):mix(vec3(1.,.34,.38),vec3(1.),clamp(i.x-1.,0.,1.));
    vec3 trail=mix(vec3(.25,.60,1.),vec3(1.,.36,.42),smoothstep(.35,.65,rnd.y)); col=mix(col,trail,fly*.6); col=mix(col,vec3(.90,.96,1.),clamp(f*.42+wave*.6,0.,1.));
    float br=1.7*bq*depth*tw*beam*quiet*(1.+f*1.5+wave*1.2)*intro; if(i.z>.5&&i.z<1.5) br*=1.+kick*.8;
    br*=mix(1.,i.y<1.65?.42:1.35,crisp*(1.-fly)); c=vec4(col*br,1.); gl_PointSize=clamp(mix(1.,.60,crisp)*i.y*w*dpr*(1.+.5*fly*rnd.z+wave*.6+f*.30),1.,14.*dpr); gl_Position=vec4(s/res*vec2(2.,-2.)+vec2(-1.,1.),0,1); }`;
  const FS = `#version 300 es
  precision highp float; in vec4 c; uniform float crisp; out vec4 o; void main(){ vec2 d=gl_PointCoord*2.-1.; float r=dot(d,d); if(r>1.) discard; o=vec4(c.rgb*mix(exp(-r*4.5)*1.05+.18*(1.-r),smoothstep(1.,.45,r)*1.05,crisp),1); }`;
  const SEA_VS = `#version 300 es
  precision highp float; uniform vec2 res, mid; uniform vec4 ptr, hit; uniform vec3 grid; uniform vec2 sea; uniform float time, kick, dpr, intro, beat, edge; out vec4 c;
  void main(){ vec2 g=vec2(mod(float(gl_VertexID),grid.x),floor(float(gl_VertexID)/grid.x)); g.x+=.5*mod(g.y,2.); float z=1.+g.y*.085+g.y*g.y*.0016; vec2 w=vec2((g.x/grid.x-.5)*grid.z*z,z);
    float x0=(mid.x/res.x-.5)*grid.z*2.2, r=length(vec2(w.x-x0,(z-2.2)*1.3));
    float y=sin(w.x*1.1+time*.6)*.05+sin(w.y*2.3-time*.8+w.x*.6)*.05+.16*exp(-pow((r-beat*3.4)/.35,2.))*exp(-beat*1.1);
    vec2 s=vec2(res.x*.5+w.x/z*res.x/grid.z*1.0,res.y*(sea.x+sea.y/z)-y/z*res.y*1.845*sea.y); vec2 m=s-ptr.xy; float f=exp(-dot(m,m)/(ptr.w*ptr.w*1.6))*ptr.z; s.y-=f*12.;
    float e=clamp(y*4.+.35,0.,1.); vec3 col=mix(vec3(.13,.34,.66),vec3(1.,.36,.40),smoothstep(.55,.95,e)); float k=(.16+.9*e*e+f*.7)*smoothstep(${(1 + 46 * .085 + 46 * 46 * .0016).toFixed(1)},2.5,z)*intro*smoothstep(res.y,res.y*.95,s.y)*mix(1.,.50+.50*smoothstep(.10,.42,abs(s.x/res.x-.5)),edge);
    c=vec4(col*k,1.); gl_PointSize=clamp(4.4/z+1.2,1.4,5.)*dpr; gl_Position=vec4(s/res*vec2(2.,-2.)+vec2(-1.,1.),0,1); }`;
  const pBg = FX.program(gl, FX.QUAD, BG), pPt = FX.program(gl, VS, FS), pSea = FX.program(gl, SEA_VS, FS);

  /* ── The shapes ── each part is a small recipe, weighted by how many points it gets */
  const BLUE = 0, CORAL = 1, WHITE = 2, PALE = -.75, mixv = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), O = [0, 0, 0], UP = [0, 1, 0], FRONT = [0, 0, 1];
  // a point is: place, colour, size, behaviour, facing.  Behaviours: 1 pumps, 3 beam, 4 bass wave, 5 yoke, 6 and 7 head, 8 centre piece, 9 spins
  function maker() {
    const parts = [], add = (w, f) => parts.push({ w, f }), nrm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
    const k = {
      add, parts, seg: (a, b, w, c = BLUE, z = 2, kind = 0, n = O) => add(w, () => [...mixv(a, b, r()), c, z, kind, ...n]),
      // ring in the plane given by two directions
      loop: (p, U, V, ru, rv, w, c, z, kind, n = O, sq = 1, steps = 0) => add(w, () => { const t = (steps ? Math.floor(r() * steps) / steps : r()) * TAU, f = v => Math.sign(v) * Math.pow(Math.abs(v), sq), a = f(Math.cos(t)) * ru, b = f(Math.sin(t)) * rv; return [...p.map((v, i) => v + U[i] * a + V[i] * b), c, z, kind, ...n]; }),
      ring: (p, rad, w, c = BLUE, z = 2, kind = 0, ry = rad, sq = 1, n = FRONT) => k.loop(p, [1, 0, 0], [0, 1, 0], rad, ry, w, c, z, kind, n, sq),
      flat: (p, rad, w, c = BLUE, z = 2, kind = 0, steps = 0, rz = rad, sq = 1) => k.loop(p, [1, 0, 0], [0, 0, 1], rad, rz, w, c, z, kind, UP, sq, steps),        // ring lying on a top surface
      disc: (p, rad, w, c = BLUE, z = 1.6, kind = 0) => add(w, () => { const t = r() * TAU, q = Math.sqrt(r()) * rad; return [p[0] + Math.cos(t) * q, p[1], p[2] + Math.sin(t) * q, c, z, kind, ...UP]; }),
      rect: (x, y, z0, hx, hz, w, c = BLUE, s = 2, kind = 0) => { const L = hx + hz; for (const q of [-1, 1]) { k.seg([x - hx, y, z0 + q * hz], [x + hx, y, z0 + q * hz], w * hx / L / 2, c, s, kind, UP); k.seg([x + q * hx, y, z0 - hz], [x + q * hx, y, z0 + hz], w * hz / L / 2, c, s, kind, UP); } },
      pad: (x, y, z0, hx, hz, w, c = BLUE, s = 1.6, kind = 0) => add(w, () => [x + (r() * 2 - 1) * hx, y, z0 + (r() * 2 - 1) * hz, c, s, kind, ...UP]),
      // solid box: taper narrows the top
      box(p, h, w, c = BLUE, z = 2, face = .35, kind = 0, taper = 1) {
        const L = h[0] + h[1] + h[2], at = s => { const t = s[1] > 0 ? taper : 1; return [p[0] + s[0] * h[0] * t, p[1] + s[1] * h[1], p[2] + s[2] * h[2] * t]; };
        for (let a = 0; a < 3; a++) for (const m of [-1, 1]) for (const n of [-1, 1]) { const s = [0, 0, 0]; s[(a + 1) % 3] = m; s[(a + 2) % 3] = n; const e = [...s], f = [...s]; e[a] = -1; f[a] = 1; k.seg(at(e), at(f), w * h[a] / L / 4, c, z, kind, nrm(s)); }
        const A = [h[1] * h[2], h[0] * h[2], h[0] * h[1]], S = A[0] + A[1] + A[2]; if (face) for (let a = 0; a < 3; a++) for (const m of [-1, 1]) add(w * face * A[a] / S / 2, () => { const s = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1], n = [0, 0, 0]; s[a] = m; n[a] = m; const t = 1 + (taper - 1) * (s[1] + 1) / 2; return [p[0] + s[0] * h[0] * t, p[1] + s[1] * h[1], p[2] + s[2] * h[2] * t, c, 1.5, kind, ...n]; });
      },
    };
    return k;
  }
  // rounded shapes: rr gives a point on a rounded rectangle, path a point on any polygon with rounded corners; both also give the outward direction
  const rr = (hx, hy, q) => path([[hx, hy], [-hx, hy], [-hx, -hy], [hx, -hy]], q);
  function path(pts, q) {
    const n = pts.length, seg = [], cor = []; let L = 0;
    const cut = pts.map((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), U = u.map(x => x / lu), V = v.map(x => x / lv), th = Math.acos(clamp(U[0] * V[0] + U[1] * V[1], -1, 1)), d = q / Math.tan(th / 2), m = [U[0] + V[0], U[1] + V[1]], ml = Math.hypot(...m), h = q / Math.sin(th / 2);
      return { A: [p[0] + U[0] * d, p[1] + U[1] * d], B: [p[0] + V[0] * d, p[1] + V[1] * d], C: [p[0] + m[0] / ml * h, p[1] + m[1] / ml * h] }; });
    cut.forEach((c, i) => { const d = cut[(i + 1) % n], a0 = Math.atan2(c.A[1] - c.C[1], c.A[0] - c.C[0]); let da = Math.atan2(c.B[1] - c.C[1], c.B[0] - c.C[0]) - a0; da = ((da + Math.PI) % TAU + TAU) % TAU - Math.PI; seg.push({ l: Math.abs(da) * q, f: t => { const a = a0 + da * t; return [c.C[0] + Math.cos(a) * q, c.C[1] + Math.sin(a) * q, Math.cos(a), Math.sin(a), 1]; } });
      const e = [d.A[0] - c.B[0], d.A[1] - c.B[1]], l = Math.hypot(...e), sg = Math.sign(da) || 1; seg.push({ l, f: t => [c.B[0] + e[0] * t, c.B[1] + e[1] * t, e[1] / l * sg, -e[0] / l * sg, 0] }); }); seg.forEach(x => { L += x.l; });
    return t => { let d = t * L; for (const x of seg) { if (d <= x.l) return x.f(x.l ? d / x.l : 0); d -= x.l; } return seg[0].f(0); };
  }
  function speaker() {                                           // a modern powered cabinet: rounded, narrower at the back, clean grille front
    const k = maker(), F = .46, HX = .60, BX = .40, wy = -.40, hy = .57, body = path([[HX, F], [BX, -F], [-BX, -F], [-HX, F]], .085), top = path([[HX - .035, F - .035], [BX - .035, -F + .035], [-BX + .035, -F + .035], [-HX + .035, F - .035]], .06);
    for (const s of [-1, 1]) { k.add(1.5, () => { const p = body(r()); return [p[0], s * 1.02, p[1], PALE, 2.2, 0, p[2] * .8, s * .5, p[3] * .8]; }); k.add(1.1, () => { const p = top(r()); return [p[0], s * 1.06, p[1], BLUE, 2, 0, p[2] * .5, s * .85, p[3] * .5]; }); k.add(.5, () => { const p = top(r()), q = Math.sqrt(r()); return [p[0] * q, s * 1.06, p[1] * q, BLUE, 1.4, 0, 0, s, 0]; }); }
    k.add(5.2, () => { const p = body(r()); return [p[0], (r() * 2 - 1) * 1.02, p[1], BLUE, 1.5, 0, p[2], 0, p[3]]; });                                         // body
    k.add(2.6, () => { for (;;) { const p = body(r()); if (p[4]) return [p[0], (r() * 2 - 1) * 1.02, p[1], p[1] > 0 ? -.35 : BLUE, 1.8, 0, p[2], 0, p[3]]; } });     // light catching the rounded edges
    const face = rr(.545, .985, .075), Z = F + .008; k.add(2.4, () => { const p = face(r()); return [p[0], p[1], Z, PALE, 2.2, 0, ...FRONT]; });
    k.add(3.4, () => { for (;;) { const row = Math.floor(r() * 64), x = (Math.floor(r() * 36) + (row % 2) * .5 + .25) / 36 * 2 - 1, X = x * .525, Y = ((row + .5) / 64 * 2 - 1) * .965; if (Math.hypot(X, Y - wy) > .525 && !(Math.abs(X) < .495 && Math.abs(Y - hy) < .30) && Math.hypot(Math.max(Math.abs(X) - .46, 0), Math.max(Math.abs(Y) - .90, 0)) < .075) return [X, Y, Z, BLUE, 1.5, 0, ...FRONT]; } });
    // wide horn that narrows to a slot
    for (let i = 0; i < 6; i++) { const q = i / 5, e = Math.pow(q, .8), f = rr(.475 - .43 * e, .27 - .14 * e, .13 - .105 * e); k.add(1.25 - q * .7, () => { const p = f(r()); return [p[0], hy + p[1], F - .24 * q, i === 0 ? PALE : i === 5 ? WHITE : BLUE, i ? 1.9 : 2.4, 0, ...FRONT]; }); }
    for (const s of [-1, 1]) for (const v of [-1, 1]) k.seg([s * .42, hy + v * .23, F - .02], [s * .05, hy + v * .12, F - .24], .28, BLUE, 1.6, 0, FRONT);
    // woofer
    for (let i = 0; i <= 8; i++) { const q = i / 8, rad = .13 + .32 * q; k.ring([0, wy, F - .20 * (1 - q) + .01], rad, .30 + q * .9, i > 6 ? CORAL : .85, i > 6 ? 2.6 : 1.9, 1); }
    k.ring([0, wy, F + .025], .475, 1.7, CORAL, 2.7, 1); k.ring([0, wy, F + .01], .51, 1.1, PALE, 2);
    k.add(1.3, () => { const t = r() * TAU, q = Math.sqrt(r()) * .45; return [Math.cos(t) * q, wy + Math.sin(t) * q, F - .20 * (1 - q / .45), .9, 1.5, 1, ...FRONT]; }); k.add(.8, () => { const t = r() * TAU, q = Math.sqrt(r()) * .13; return [Math.cos(t) * q, wy + Math.sin(t) * q, F - .15 + .10 * Math.sqrt(1 - q * q / .0169), 1.6, 2, 1, ...FRONT]; });
    k.seg([-.10, .245, Z], [.10, .245, Z], .32, WHITE, 2.4, 0, FRONT);                                                                                        // status light
    // handles: a rounded pocket sunk into each side, with a grip bar across it
    const slope = (HX - BX) / (2 * F), nl = Math.hypot(1, slope), slot = rr(.125, .235, .10), hollow = rr(.095, .195, .08), hyy = .12;
    for (const s of [-1, 1]) { const N = [s / nl, 0, -slope / nl], at = (z, y, d) => [s * (HX - slope * (F - z)) - N[0] * d, hyy + y, z - N[2] * d];
      k.add(.95, () => { const p = slot(r()); return [...at(p[0], p[1], -.006), PALE, 2.3, 0, ...N]; }); k.add(.45, () => { const p = hollow(r()); return [...at(p[0], p[1], .07), BLUE, 1.8, 0, ...N]; });
      k.add(.45, () => { const t = r(), p = slot(t), q = hollow(t), e = r(); return [...at(p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e, e * .07), BLUE, 1.4, 0, ...N]; });
      for (const w of [-.024, .024]) k.add(.26, () => [...at(w, (r() * 2 - 1) * .215, -.004), PALE, 2.1, 0, ...N]); k.add(.26, () => [...at((r() * 2 - 1) * .022, (r() * 2 - 1) * .215, -.008), -.4, 1.7, 0, ...N]); }
    k.add(13, () => { const t = r() * TAU; return [Math.cos(t), Math.sin(t), Math.floor(r() * 3) + r() * .999, r() < .78 ? .80 + r() * .3 : .15, 2.2, 4, 0, 0, 0]; });
    return { k, turn: small ? .62 : .74, tip: .05, mirror: 1, sway: .5 };
  }
  function movingHead() {
    const k = maker(), PY = -.02, X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
    // base: a wide, low block on feet, with a screen and buttons
    k.box([0, -.98, 0], [.56, .15, .42], 6.2, BLUE, 2.2, 1.0, 0, .86); for (const s of [-1, 1]) for (const v of [-1, 1]) k.box([s * .44, -1.155, v * .32], [.06, .025, .05], .20, BLUE, 1.7, 0);
    const fz = .392; for (const [x0, x1, y0, y1] of [[-.22, .10, -1.04, -.92]]) { k.seg([x0, y0, fz], [x1, y0, fz], .20, PALE, 2, 0, FRONT); k.seg([x0, y1, fz], [x1, y1, fz], .20, PALE, 2, 0, FRONT); k.seg([x0, y0, fz], [x0, y1, fz], .09, PALE, 2, 0, FRONT); k.seg([x1, y0, fz], [x1, y1, fz], .09, PALE, 2, 0, FRONT); k.add(.32, () => [x0 + .03 + r() * (x1 - x0 - .06), y0 + .03 + Math.floor(r() * 3) * .03, fz, .1, 1.8, 0, ...FRONT]); }
    for (let i = 0; i < 4; i++) k.ring([.19 + i * .062, -.98, fz], .018, .06, i ? PALE : CORAL, 2);
    k.flat([0, -.825, 0], .30, .7, PALE, 2.1); k.flat([0, -.79, 0], .30, .7, BLUE, 2);
    // yoke: a thick U, arms rounded at the pivot
    k.box([0, -.72, 0], [.60, .065, .20], 2.6, BLUE, 2.1, .9, 5);
    const arm = t => { const R = .20, y0 = -.66, L = PY - y0; const per = 2 * L + Math.PI * R; let d = t * per; if (d < L) return [y0 + d, .20 - .0 * d, 0, 1]; d -= L; if (d < Math.PI * R) { const q = d / R; return [PY + Math.sin(q) * R, Math.cos(q) * R, Math.sin(q), Math.cos(q)]; } d -= Math.PI * R; return [PY - d, -.20, 0, -1]; };
    for (const s of [-1, 1]) {
      const xi = s * .47, xo = s * .60; for (const [x, n, w, c] of [[xo, [s, 0, 0], 1.7, PALE], [xi, [-s, 0, 0], 1.0, BLUE]]) k.add(w, () => { const q = arm(r()); return [x, q[0], q[1], c, 2.2, 5, n[0] * .7, q[2] * .7, q[3] * .7]; });
      k.add(1.5, () => { const q = arm(r()); return [xi + (xo - xi) * r(), q[0], q[1], BLUE, 1.5, 5, 0, q[2], q[3]]; });
      for (const [x, m] of [[xo, s], [xi, -s]]) k.add(1.5, () => { for (;;) { const y = -.66 + r() * .84, z = (r() * 2 - 1) * .20; if (y < PY || Math.hypot(y - PY, z) < .20) return [x, y, z, BLUE, 1.4, 5, m, 0, 0]; } });
      k.loop([xo + s * .012, PY, 0], Y, Z, .105, .105, .55, PALE, 2.1, 5, [s, 0, 0]); k.loop([xo + s * .012, PY, 0], Y, Z, .05, .05, .22, CORAL, 2.2, 5, [s, 0, 0]);
      for (let i = 0; i < 4; i++) k.seg([xo + s * .005, -.52 + i * .06, -.10], [xo + s * .005, -.52 + i * .06, .10], .10, BLUE, 1.7, 5, [s, 0, 0]);
      k.loop([s * .43, PY, 0], Y, Z, .09, .09, .35, BLUE, 1.9, 5, O);
    }
    // head: round front barrel, squarer cooled back, along its own axis
    const prof = [[.24, -.56, .75], [.33, -.52, .75], [.37, -.44, .75], [.38, -.12, .8], [.385, -.02, .9], [.34, .02, 1], [.335, .26, 1], [.375, .30, 1], [.385, .34, 1], [.385, .50, 1], [.36, .53, 1]], sup = (t, q) => [Math.sign(Math.cos(t)) * Math.pow(Math.abs(Math.cos(t)), q), Math.sign(Math.sin(t)) * Math.pow(Math.abs(Math.sin(t)), q)];
    prof.forEach(([rad, z, q], i) => k.add(i === 9 ? 1.6 : i === 10 ? 1.3 : i === 0 ? .4 : .75, () => { const t = r() * TAU, v = sup(t, q); return [v[0] * rad, PY + v[1] * rad, z, i > 7 ? PALE : BLUE, i > 7 ? 2.4 : 2, 6, Math.cos(t), Math.sin(t), i === 0 ? -.8 : i > 8 ? .7 : 0]; }));
    k.add(6.0, () => { const u = r() * (prof.length - 1.001), i = Math.floor(u), f = u - i, a = prof[i], b = prof[i + 1], t = r() * TAU, v = sup(t, a[2] + (b[2] - a[2]) * f), rad = a[0] + (b[0] - a[0]) * f; return [v[0] * rad, PY + v[1] * rad, a[1] + (b[1] - a[1]) * f, BLUE, 1.5, 6, Math.cos(t), Math.sin(t), 0]; });
    for (let i = 0; i < 6; i++) k.add(.42, () => { const t = r() * TAU, v = sup(t, .75); return [v[0] * .376, PY + v[1] * .376, -.42 + i * .05, .0, 1.7, 6, Math.cos(t), Math.sin(t), 0]; });                          // cooling fins
    for (const [q, w, c, z] of [[.33, 1.1, WHITE, 2.6], [.29, .6, CORAL, 2.2], [.20, .45, 1.4, 2], [.10, .25, 1.6, 2]]) k.loop([0, PY, .50 + .05 * (1 - q / .33)], X, Y, q, q, w, c, z, 7, Z);
    k.add(2.0, () => { const t = r() * TAU, q = Math.sqrt(r()) * .32; return [Math.cos(t) * q, PY + Math.sin(t) * q, .50 + .05 * (1 - q / .33), 1.55, 2.4, 7, 0, 0, 1]; });
    k.add(small ? 9 : 13, () => { const h = Math.pow(r(), .72) * (small ? 3.0 : 3.9), q = Math.pow(r(), .60) * (.31 + h * (small ? .11 : .10)), t = r() * TAU; return [Math.cos(t) * q, PY + Math.sin(t) * q, .56 + h, .92 + .25 * r(), 2.9 - h * (small ? .4 : .28), 3, 0, 0, 0]; });
    return { k, turn: .10, tip: .16, mirror: 1, sway: .5 };
  }
  // club-standard player: large screen, hot-cue row, big jog wheel, tempo slider.  Lies flat, seen from above
  function player(k, X, W) {
    const top = .115, y = top + .004, A = (w, f) => k.add(w * W, () => { const v = f(); v[0] += X; return v; }), mark = k.parts.length, b0 = k;
    b0.box([X, 0, 0], [.44, .11, .60], 5.4 * W, BLUE, 2.2, .7); b0.rect(X, y, 0, .415, .575, 1.4 * W, BLUE, 1.6);
    // screen, raised at the back, showing a track
    b0.rect(X, .20, -.375, .345, .185, 1.9 * W, PALE, 2.3); b0.rect(X, .20, -.375, .315, .158, .9 * W, BLUE, 1.7); for (const s of [-1, 1]) b0.seg([X + s * .345, .20, -.56], [X + s * .345, top, -.56], .12 * W, BLUE, 1.8); b0.seg([X - .345, top, -.18], [X + .345, top, -.18], .35 * W, BLUE, 1.6, 0, UP);
    const wav = u => .16 + .84 * Math.abs(Math.sin(u * 23) * Math.cos(u * 9.1) * Math.sin(u * 51 + 1)); A(2.6, () => { const u = Math.floor(r() * 62) / 62, v = r() * 2 - 1; return [-.30 + u * .60, .205, -.40 + v * .085 * wav(u), Math.abs(v) < .45 ? 1.1 : .05, 1.8, 0, ...UP]; });
    A(.7, () => { const u = Math.floor(r() * 80) / 80; return [-.30 + u * .60, .205, -.255 + (r() * 2 - 1) * .022 * wav(u * 1.7), u < .38 ? PALE : BLUE, 1.6, 0, ...UP]; }); b0.seg([X, .208, -.50], [X, .208, -.30], .32 * W, WHITE, 2.2, 0, UP); for (let i = 0; i < 3; i++) b0.seg([X - .30, .205, -.525 + i * .0], [X - .30 + .18, .205, -.525], .07 * W, PALE, 1.7, 0, UP);
    for (let i = 0; i < 8; i++) { const x = X - .315 + i * .09; b0.rect(x, y + .012, -.125, .034, .020, .26 * W, i % 4 === 0 ? CORAL : i % 4 === 1 ? 1.5 : i % 4 === 2 ? PALE : BLUE, 2.1); b0.pad(x, y + .012, -.125, .030, .016, .10 * W, i % 2 ? BLUE : CORAL, 1.7); }
    // jog wheel
    const cz = .235, R = .285; for (const [q, h, w, c, z] of [[R + .025, 0, .8, BLUE, 1.9], [R, .05, 1.6, PALE, 2.3], [R - .045, .055, 1.1, BLUE, 1.9], [.135, .055, .9, CORAL, 2.4], [.115, .055, .4, BLUE, 1.7]]) b0.flat([X, y + h, cz], q, w * W, c, z); b0.flat([X, y + .056, cz], R - .022, 1.2 * W, WHITE, 2.1, 9, 44);
    A(1.0, () => { const t = r() * TAU, q = .145 + Math.pow(r(), .8) * .088; return [Math.cos(t) * q, y + .054, cz + Math.sin(t) * q, BLUE, 1.4, 9, ...UP]; }); A(.35, () => { const t = r() * TAU, h = r() * .05; return [Math.cos(t) * R, y + h, cz + Math.sin(t) * R, BLUE, 1.6, 0, Math.cos(t), .2, Math.sin(t)]; });
    A(.22, () => { const q = .02 + r() * .085; return [Math.cos(.6) * q, y + .058, cz + Math.sin(.6) * q, WHITE, 2.4, 9, ...UP]; }); b0.disc([X, y + .055, cz], .10, .35 * W, .9, 1.5);
    // play and cue, loop and small buttons, tempo slider
    b0.flat([X - .365, y + .01, .52], .040, .34 * W, 1.5, 2.3); b0.disc([X - .365, y + .01, .52], .030, .16 * W, PALE, 1.7); b0.flat([X - .365, y + .01, .415], .040, .34 * W, CORAL, 2.3); b0.disc([X - .365, y + .01, .415], .030, .16 * W, CORAL, 1.7);
    for (let i = 0; i < 3; i++) b0.rect(X - .375, y + .008, -.04 + i * .062, .028, .017, .15 * W, i ? BLUE : PALE, 1.8); for (let i = 0; i < 2; i++) b0.flat([X + .375, y + .008, -.05 + i * .065], .021, .13 * W, i ? PALE : CORAL, 1.9);
    b0.rect(X + .372, y, .33, .020, .195, .50 * W, BLUE, 1.7); for (let i = 0; i < 9; i++) b0.seg([X + .398, y, .15 + i * .045], [X + .412, y, .15 + i * .045], .035 * W, PALE, 1.5, 0, UP); b0.rect(X + .372, y + .03, .30, .034, .022, .32 * W, WHITE, 2.4);
  }
  // four-channel club mixer
  function mixerDesk(k, W, kind) {
    const y = .119, hx = .43, hz = .52; k.box([0, 0, 0], [hx, .11, hz], 5.2 * W, BLUE, 2.2, .7, kind); k.rect(0, y, 0, hx - .025, hz - .025, 1.2 * W, BLUE, 1.6, kind);
    const knob = (x, z, q, c, w) => { k.flat([x, y + .035, z], q, w * W, c, 2.1, kind); k.flat([x, y, z], q * 1.25, w * .4 * W, BLUE, 1.5, kind); const t = r() * 4 + 2.6; k.seg([x, y + .037, z], [x + Math.cos(t) * q, y + .037, z + Math.sin(t) * q], w * .30 * W, WHITE, 2, kind, UP); };
    for (let c = 0; c < 4; c++) { const x = -.205 + c * .118; for (let i = 0; i < 5; i++) knob(x, -.435 + i * .092, .024, i === 4 ? CORAL : i ? PALE : BLUE, .34);
      k.add(.42 * W, () => { const n = Math.floor(r() * 10); return [x + .048, y, -.02 - n * .038, n > 7 ? CORAL : n > 5 ? 1.5 : PALE, 2.2, kind, ...UP]; });                                                                        // level lights
      k.rect(x, y + .006, .045, .028, .016, .16 * W, c % 3 ? PALE : CORAL, 1.9, kind); k.seg([x, y, .11], [x, y, .355], .42 * W, BLUE, 1.9, kind, UP); for (let i = 0; i < 6; i++) k.seg([x + .022, y, .115 + i * .047], [x + .034, y, .115 + i * .047], .03 * W, BLUE, 1.4, kind, UP); const f = .15 + [.02, .13, .08, .17][c]; k.rect(x, y + .035, f, .032, .018, .30 * W, WHITE, 2.3, kind); k.pad(x, y + .035, f, .028, .014, .10 * W, PALE, 1.7, kind); }
    for (const s of [-1, 1]) k.seg([-.205 + (s + 1) * .177 - .059 * s * 0, y, .40], [-.205 + (s + 1) * .177, y, .40], .01 * W, BLUE, 1.5, kind, UP); k.rect(-.03, y, .445, .13, .016, .5 * W, BLUE, 1.8, kind); k.rect(.0, y + .035, .445, .020, .034, .30 * W, WHITE, 2.4, kind);          // crossfader
    for (let i = 0; i < 3; i++) knob(-.355, -.42 + i * .10, .026, BLUE, .30); for (let i = 0; i < 3; i++) k.rect(-.355, y + .006, -.08 + i * .07, .030, .018, .15 * W, i === 1 ? CORAL : BLUE, 1.8, kind); knob(-.355, .20, .028, PALE, .32); knob(-.355, .31, .028, PALE, .32);
    knob(.325, -.42, .038, PALE, .48); k.rect(.325, y + .01, -.29, .062, .040, .34 * W, PALE, 2, kind); k.pad(.325, y + .01, -.29, .052, .030, .22 * W, .1, 1.7, kind); knob(.325, -.15, .030, BLUE, .32); knob(.325, -.04, .046, CORAL, .55); knob(.325, .10, .030, BLUE, .32);
    k.flat([.325, y + .012, .29], .055, .5 * W, CORAL, 2.4, kind); k.disc([.325, y + .012, .29], .042, .34 * W, CORAL, 1.9, kind);
  }
  function decks() { const k = maker(); player(k, 0, 1); if (!small) mixerDesk(k, .56, 8); return { k, turn: small ? -.12 : -.20, tip: small ? 1.0 : .86, mirror: 0, sway: .30 }; }
  const SHAPES = [['Audio', speaker], ['Lighting', movingHead], ['DJ', decks]];
  let W = 1, H = 1, dpr = 1, small = false, N = 0, from, to, turn = [0, 0, 1, 1], tl = [0, 0, 1, 1], desk = [0, 0], sea = [.70, .336], aim = [[.75, .75], [.75, .75]], cur = -1, prev = -1, par = 1, parA = 1, start = 0, words = { l: 0, r: 1, t: 0, b: 1 }, title = words, para = words, spots = [], hit = [0, 0, 99, 0], vao, run;
  function build(n) { const s = SHAPES[n][1](), parts = s.k.parts, sum = parts.reduce((a, p) => a + p.w, 0), out = new Float32Array(N * 9); let i = 0, acc = 0; parts.forEach((p, q) => { acc += p.w; const e = q === parts.length - 1 ? N : Math.round(acc / sum * N); for (; i < e; i++) out.set(p.f(), i * 9); }); return { b: store(out), turn: [s.turn, s.tip, s.mirror, s.sway] }; }
  const store = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; };
  const point = (b, l) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [j, o] of [[0, 0], [1, 12], [2, 24]]) { gl.enableVertexAttribArray(l + j); gl.vertexAttribPointer(l + j, 3, gl.FLOAT, false, 36, o); } };
  let made = [], soon = 0;                                       // every shape is worked out once, one at a time, and then kept
  const later = () => { clearTimeout(soon); soon = setTimeout(() => { const n = SHAPES.findIndex((_, i) => !made[i]); if (n >= 0 && !gl.isContextLost()) { made[n] = build(n); later(); } }, 900); };
  function go(n) {
    if (n === cur || !N) return; const nxt = made[n] || (made[n] = build(n));
    from = to; prev = cur; parA = par; par = -par; tl = turn; to = nxt.b; turn = nxt.turn; gl.bindVertexArray(vao); point(from, 0); point(to, 3); gl.bindVertexArray(null); start = run ? run.time : 0; cur = n; run && run.redraw();
  }
  function init() {
    N = small ? 34000 : 76000; made = []; cur = prev = -1; vao = vao || gl.createVertexArray(); const d = new Float32Array(N * 9);
    for (let i = 0; i < N; i++) { const t = r() * TAU, q = 1.2 + r() * 2.6; d.set([Math.cos(t) * q * (small ? .8 : 1.5), Math.sin(t) * q * .8, (r() - .5) * 1.5, r(), 1.6, 0, 0, 0, 0], i * 9); }
    to = store(d); gl.bindVertexArray(vao); store(new Float32Array(N * 4).map(() => r())); gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); go(0); later();
  }
  const empty = gl.createVertexArray();
  const scene = {
    resize(w, h, d) {
      W = w; H = h; dpr = d; const was = small; small = W <= 768; words = FX.words(section); title = FX.words(section, '.hero-tagline'); para = FX.words(section, '.hero-sub,.hero-cta');
      if (small) {                                               // phones: whole pieces of gear, each fitted into the gap between the border and the headline
        const y = (title.t + title.b) / 2, gap = title.l - 1, put = (half, dy, most, out = 0) => { const f = Math.min(gap / 2 / half, (para.t - 74) / most), k = f * .9; return [W / 2 - 3 - half * f + out * k, y + dy * k, k]; };   // .9: a little smaller than the gap, centred in it
        spots = [put(.80, -.30, 2.3, .10), put(.70, -.42, 2.0), put(.56, -.10, 1.5)]; desk = [0, 0];
        const hz = words.b + 20; sea = [1.036 - (1.036 * H - hz) / .88 / H, (1.036 * H - hz) / .88 / H];
      }
      else {
        sea = [.70, .336]; const room = W / 2 - (words.r - words.l) / 2, off = W / 2 - room * .50, y = (words.t + words.b) / 2 + 6, gap = Math.max(24, words.t - 100), low = H - 22 - words.b - gap;
        spots = [[off + room * .04, y, Math.min(room * .46, H * .22) * .85], [off + room * .05, y + H * .14, Math.min(room * .43, H * .22) * .9], [off + room * .02, y + 4, Math.min(room * .72, H * .39)]]; desk = [words.b + gap + low / 2, Math.min(low / .98, W * .22)];
      }
      if (!N || was !== small) init(); },
    click(p) { hit = [p.px, p.py, 0, 1]; },
    step(t, dt) { hit[2] += dt; if (t - start > STAY) go((cur + 1) % SHAPES.length); },
    frame(t, dt, ptr) {
      if (dt) scene.step(t, dt); const u = FX.still ? 1 : clamp((t - start) / MORPH), beat = (t * 124 / 60) % 1, kick = Math.exp(-beat * 5), cw = canvas.width, ch = canvas.height, k = cw / W, intro = FX.still ? 1 : FX.smooth(0, 1, t);
      const sway = Math.sin(t * .45) * .20, ty = ptr.x * .20 * ptr.on, tx = ptr.y * -.14 * ptr.on + Math.sin(t * .37) * .05, A = prev < 0 ? [0, (words.t + words.b) / 2, small ? W * .3 : H * .28] : spots[prev], B = spots[cur];
      [-1, 1].forEach((side, n) => {                            // the heads sweep on their own, and turn to follow the pointer
        const at = spots[1], hx = W / 2 + side * at[0], hy = at[1], rest = [.78 + .30 * Math.sin(t * .8), .80 + .16 * Math.sin(t * .63 + 1)], dx = (ptr.px - hx) / at[2] * side, dy = (hy - ptr.py) / at[2], z = .55 + .25 * Math.hypot(dx, dy);
        const want = [FX.clamp(Math.atan2(-dx, z), -1.4, 1.4), FX.clamp(Math.atan2(dy, Math.hypot(dx, z)), -.25, 1.45)], k = dt ? 1 - Math.exp(-dt * 5) : 1; for (const j of [0, 1]) aim[n][j] += (rest[j] + (want[j] - rest[j]) * ptr.on - aim[n][j]) * k; });
      gl.viewport(0, 0, cw, ch); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(empty); gl.useProgram(pBg.p); gl.uniform2f(pBg.u.res, cw, ch); gl.uniform2f(pBg.u.c, .5, small ? .3 : .5); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      const set = p => { gl.useProgram(p.p); const q = p.u; gl.uniform2f(q.res, W, H); gl.uniform2f(q.mid || null, W / 2, H / 2); gl.uniform4f(q.ptr, ptr.px, ptr.py, ptr.on, small ? 80 : 135); q.hit && gl.uniform4fv(q.hit, hit); q.wind && gl.uniform2f(q.wind, ptr.vx, ptr.vy); gl.uniform1f(q.time, t); gl.uniform1f(q.kick || null, kick); gl.uniform1f(q.dpr, dpr); gl.uniform1f(q.intro, intro); return q; };
      let q = set(pSea); const gx = small ? 90 : 190, gy = 46; gl.uniform3f(q.grid, gx, gy, small ? 4.2 : 8); gl.uniform1f(q.beat, (t * 124 / 60 / 4) % 1 * 2.2); gl.uniform1f(q.edge, small ? 0 : 1); gl.uniform2fv(q.sea, sea); gl.drawArrays(gl.POINTS, 0, gx * gy);
      q = set(pPt); gl.uniform1f(q.u, u); gl.uniform4f(q.ca, ...A, parA); gl.uniform4f(q.cb, ...B, par); for (const [k, w] of [['words', words], ['title', title], ['para', para]]) gl.uniform4f(q[k], w.l, w.t, w.r, w.b); gl.uniform1f(q.fade, small ? 14 : 46); gl.uniform1f(q.crisp, small ? 1 : 0); gl.uniform3f(q.turnA, tl[0] + sway * tl[3], tl[1], tl[2]); gl.uniform3f(q.turnB, turn[0] + sway * turn[3], turn[1], turn[2]); gl.uniform2fv(q.mixer, desk); gl.uniform2f(q.jog, 0, .235); gl.uniform2fv(q.aimL, aim[0]); gl.uniform2fv(q.aimR, aim[1]); gl.uniform1f(q.orbit, 1); gl.uniform2f(q.tilt, ty, tx); gl.bindVertexArray(vao); gl.drawArrays(gl.POINTS, 0, N); gl.bindVertexArray(null);
    },
  };
  run = FX.run(section, canvas, gl, scene); return run;
}
