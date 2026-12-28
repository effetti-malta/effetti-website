/* Homepage gear out of the dark: hand-written WebGL2, no libraries. Real 3D moving heads, DJ players and speakers either side of the headline, shown by the light that passes over them.
   Usage: EffettiGear(heroElement, canvasElement) -> object, or null when 3D is not available. Order: see GEAR */
function EffettiGear(section, canvas) {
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
      const s = section.getBoundingClientRect(); let l = 1e9, r = -1e9, t = 1e9, b = -1e9;   /* not 0: when scrolled past, these are all negative */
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
      let dead = false, W = 1, H = 1, q = 1, t = 0, last = 0, raf = 0, vis = true, sum = 0, n = 0, before = 0, locked = false;
      const set = e => { const r = canvas.getBoundingClientRect(); ptr.tx = (e.clientX - r.left) / r.width * 2 - 1; ptr.ty = 1 - (e.clientY - r.top) / r.height * 2; ptr.want = 1; ptr.at = performance.now(); if (ptr.on < .02) { ptr.x = ptr.tx; ptr.y = ptr.ty; } };
      section.addEventListener('pointermove', set, on); section.addEventListener('pointerdown', set, on);
      section.addEventListener('pointerleave', () => ptr.want = 0, on);
      section.addEventListener('click', e => { if (!e.target.closest('a,button')) { set(e); if (!FX.still && scene.click) scene.click({ ...ptr, px: (ptr.tx * .5 + .5) * W, py: (.5 - ptr.ty * .5) * H }); } }, on);
      function resize() {
        if (dead) return;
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
      function tick(now) { raf = 0; if (dead || !vis || document.hidden) return; const ms = Math.max(0, now - last); last = now; if (ms < 200) pace(ms); draw(Math.min(ms, 50) / 1000); raf = requestAnimationFrame(tick); }
      const wake = () => { if (!dead && !raf && !FX.still && vis && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); } };
      const io = new IntersectionObserver(e => { vis = e[0].isIntersecting; wake(); }); io.observe(canvas);
      document.addEventListener('visibilitychange', wake, on);
      const ro = new ResizeObserver(resize); ro.observe(section); resize();
      let settle = 0; section.addEventListener('animationend', () => { clearTimeout(settle); settle = setTimeout(resize, 60); }); if (document.fonts) document.fonts.addEventListener('loadingdone', resize);                                        // measure the words again once they have slid into place and the web font has arrived
      if (FX.still) { t = 60; draw(0); } else wake();
      return {
        redraw() { if (FX.still) draw(0); }, stop() { dead = true; io.disconnect(); ro.disconnect(); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }, get time() { return t; },
      };
    },
  };
  const gl = FX.gl(canvas); if (!gl) return null; const { clamp } = FX, TAU = Math.PI * 2, ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  let W = 1, H = 1, dpr = 1, small = false, words, title, para, run; const empty = gl.createVertexArray();
  const measure = (w, h, d) => { W = w; H = h; dpr = d; small = W <= 768; words = FX.words(section); title = FX.words(section, '.hero-tagline'); para = FX.words(section, '.hero-sub,.hero-cta'); };
  const HEAD = `#version 300 es
  precision highp float; precision highp int;`, NAVY = `vec3 room(vec2 uv,float asp,vec2 px){ vec2 d=(uv-.5)*vec2(asp,1.); vec3 n=vec3(.051,.102,.227), k=mix(vec3(.026,.050,.122),n,smoothstep(.25,1.35,length(d))); k+=vec3(.028,.066,.145)*exp(-dot(d,d)*4.5); return mix(n,k,smoothstep(0.,.14,uv.y)); }
  float grain(vec2 p){ return (fract(52.9829*fract(dot(p,vec2(.06711,.00584))))-.5)/255.; }`;
  const quad = p => { gl.bindVertexArray(empty); gl.useProgram(p.p); };
  const scene = DARK(); run = FX.run(section, canvas, gl, scene); return run;

  function DARK() {
    const DIST = 15, VS = HEAD + `layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; uniform mat4 VP, M; uniform float mir; out vec3 vp, vn, vl, ol; void main(){ vec4 w=M*vec4(pos,1.); vp=w.xyz; vn=mat3(M)*nor; vl=pos; ol=nor; gl_Position=VP*vec4(w.x,w.y*mir,w.z,1.); }`;
    const FS = HEAD + `in vec3 vp, vn, vl, ol; uniform vec3 cam, base, tint; uniform float metal, rough, time, me, show, sweep, mir, floorAt, kick; uniform int kind; out vec4 o;
      float bx(float d,float w,float s){ return smoothstep(w+s,w-s,abs(d)); } float az(float a){ return mod(a+3.14159,6.28319)-3.14159; }
      float box(vec2 p,vec2 b,float r){ vec2 d=abs(p)-b+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
      vec3 env(vec3 r,float ro){ vec3 lb=vp-vec3(-1.35,.95,-1.0), lc=vp-vec3(1.5,.8,-1.0); float fb=2.5/(.55+dot(lb,lb)*.95), fc=2.3/(.55+dot(lc,lc)*.75); float s=.06+ro*.95, a=atan(r.x,r.z), h=smoothstep(-.9,.2,r.y); vec3 c=mix(vec3(.004,.007,.018),vec3(.014,.026,.062),smoothstep(-.6,1.,r.y));
        c+=vec3(.22,.54,1.35)*fb*bx(az(a+2.05),.34,s)*h; c+=vec3(1.5,.46,.50)*fc*bx(az(a-2.45),.26,s)*h; c+=vec3(.62,.74,1.)*.60*bx(r.x+.15,.55,s)*bx(r.y-.93,.10,s*.6);
        c+=vec3(1.05,1.12,1.3)*1.25*bx(az(a-sweep+vp.y*.55-vp.z*.5),.15,s*.6+.10)*smoothstep(-.7,.1,r.y)*smoothstep(1.,.6,r.y); return c/(1.+ro*1.3); }
      void main(){
        vec3 v=normalize(cam-vp), n=normalize(vn), b=base, glow=vec3(0); if(dot(n,v)<0.) n=-n; float ro=rough, mt=metal, ao=1., px=length(fwidth(vl))*.7+1e-4; const vec3 BLUE=vec3(.16,.50,1.), CORAL=vec3(1.,.30,.32);
        if(kind==9){ float a=clamp(vl.z,0.,1.), f=pow(1.-a,1.7)*smoothstep(0.,.03,a), rim=pow(abs(dot(normalize(vn),v)),1.35); o=vec4(tint*f*rim*me*show*(.86+.14*sin(atan(vl.x,vl.y)*6.+time*.4)),0.); return; }
        if(kind==1){ if(ol.z>.92&&vl.z>.40){ if(length(vl.xy-vec2(0.,-.40))<.468||box(vl.xy-vec2(0.,.57),vec2(.462,.262),.12)<0.) discard; ao*=mix(.45,1.,smoothstep(0.,.10,length(vl.xy-vec2(0.,-.40))-.468)); float l=box(vl.xy-vec2(0.,.245),vec2(.06,.007),.006); glow+=vec3(.55,.80,1.)*(smoothstep(px,-px,l)*1.3+exp(-max(l,0.)*60.)*.10); }
          float g=1.-smoothstep(.3,1.1,px*80.); n=normalize(n+vec3(sin(vl.x*83.)*cos(vl.y*71.),cos(vl.y*79.+vl.z*31.),0.)*.05*g); }
        if(kind==2){ float r=length(vl.xz); n=normalize(n+vec3(vl.x,0.,vl.z)/max(r,.01)*sin(r*210.)*.10*(1.-smoothstep(.3,1.,px*210.))); }       // cone: fine moulded rings
        if(kind==3){ float r=length(vl.xz)/.328, k=1.-smoothstep(.4,1.4,px*150.), f=fract(r*9.), a=atan(vl.x,vl.z); vec3 L=mix(vec3(1.,.93,.92),tint,smoothstep(.12,.62,r)); glow+=L*(.26+1.9*exp(-r*r*7.)+.55*smoothstep(.55,.0,abs(f-.2))*k*(1.-r*.45))*(.90+.10*sin(a*24.)*k)*me*smoothstep(1.02,.97,r); }
        if(kind==4){ float a=atan(vl.x,vl.z); if(abs(ol.y)<.5) n=normalize(n+normalize(vec3(-vl.z,0.,vl.x)+1e-5)*sin(a*70.)*.35*(1.-smoothstep(.3,1.,px*70.*3.))); }
        if(kind==5){ vec2 p=vl.xz; vec2 j=p-vec2(0.,.235); float r=length(j); ao*=mix(.4,1.,smoothstep(.30,.42,r)); glow+=BLUE*exp(-abs(r-.322)*70.)*.75+BLUE*exp(-max(r-.322,0.)*16.)*.07;       // player top: light round the wheel, pads, buttons
          for(int i=0;i<8;i++){ float d=box(p-vec2(-.315+.09*float(i),-.125),vec2(.034,.020),.007); vec3 h=(i&3)==0?CORAL:BLUE; float on=(i&3)==int(mod(floor(time*1.033),4.))?1.5:.62; glow+=h*(smoothstep(px,-px,d)*on+exp(-max(d,0.)*38.)*.09); }
          for(int i=0;i<2;i++){ float d=abs(length(p-vec2(-.365,i==0?.52:.415))-.034)-.005; vec3 h=i==0?vec3(.35,1.,.62)*.0+vec3(.75,.88,1.):CORAL; glow+=h*(smoothstep(px,-px,d)*1.05+exp(-max(d,0.)*45.)*.07); }
          float sl=box(p-vec2(.372,.33),vec2(.008,.20),.006); b=mix(b,vec3(.0005),smoothstep(px,-px,sl)); for(int i=0;i<3;i++){ float d=box(p-vec2(-.375,-.04+.062*float(i)),vec2(.026,.014),.005); glow+=BLUE*smoothstep(px,-px,d)*.40; } }
        if(kind==6){ vec2 p=vl.xz/vec2(.318,.158); ro=.08; b=vec3(.002); float x=p.x*2.6+time*.30, i=floor(x*22.), f=abs(fract(x*22.)-.5); float a=.16+.84*abs(sin(i*.143)*cos(i*.057)*sin(i*.39+1.)); float w=smoothstep(.36,.26,f)*smoothstep(.03,-.03,abs(p.y+.12)-a*.55); vec3 h=mix(BLUE,CORAL,smoothstep(-.1,.9,sin(i*.043))); float in_=step(max(abs(p.x),abs(p.y)),.96);
          glow+=in_*(vec3(.008,.020,.052)+h*w*1.05+vec3(.92,.96,1.)*smoothstep(.012,.006,abs(p.x))*1.2+BLUE*smoothstep(.03,.0,abs(p.y-.74))*step(p.x,-.2+.02*sin(time))*.6); }
        if(kind==7){ glow+=tint*me; }
        vec3 ks=mix(vec3(.05),b,mt), kd=b*(1.-mt), r=reflect(-v,n); float nv=max(dot(n,v),.02); vec3 fr=ks+(max(vec3(1.-ro),ks)-ks)*pow(1.-nv,5.);
        vec3 dif=vec3(.10,.12,.17)*(n.y*.5+.6)+vec3(.20,.50,1.2)*max(dot(n,normalize(vec3(-1.,.35,-.35))),0.)*2.2/(.7+dot(vp-vec3(-1.35,.95,-1.),vp-vec3(-1.35,.95,-1.)))+vec3(1.2,.40,.43)*max(dot(n,normalize(vec3(.9,.25,-.5))),0.)*1.2+vec3(.55,.62,.8)*max(dot(n,normalize(vec3(sin(sweep*.5),.45,cos(sweep*.5)))),0.);
        vec3 c=(kd*dif*ao+env(r,ro)*fr*mix(ao,1.,.3)*1.5)*show+glow*smoothstep(.25,1.,show); c*=1.3; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./1.9)); float al=smoothstep(0.,.35,show);
        if(mir<0.){ float d=vp.y-floorAt; al*=.30*exp(-d*1.7); } o=vec4(c*al,al); }`;
    const P = FX.program(gl, VS, FS), pBg = FX.program(gl, FX.QUAD, HEAD + NAVY + `uniform vec2 res, size; uniform vec4 spot; uniform float show, two; out vec4 o; void main(){ vec2 uv=gl_FragCoord.xy/res, p=vec2(uv.x,1.-uv.y)*size; vec3 c=room(uv,size.x/size.y,gl_FragCoord.xy)*mix(vec3(1.),vec3(.80,.80,.86),smoothstep(0.,.2,uv.y)); for(int i=0;i<2;i++){ float s=float(i)*2.-1.; vec2 q=(p-vec2(size.x*.5+s*spot.x,spot.y))/spot.z; float f=exp(-dot(q*vec2(.62,3.4),q*vec2(.62,3.4))); vec2 g=q+vec2(s*.55,1.2); vec2 h=q+vec2(-s*.6,1.0); c=mix(c,c*.42,exp(-dot(q*vec2(1.05,6.5),q*vec2(1.05,6.5)))*.8*show); c+=(vec3(.05,.12,.26)*exp(-dot(h,h)*.62)*.55+vec3(.20,.06,.075)*exp(-dot(g,g)*.75)*.30+vec3(.05,.09,.17)*f*.5)*show*smoothstep(0.,.12,uv.y); } o=vec4(c+grain(gl_FragCoord.xy),1.); }`);
    /* shapes */
    const norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
    const T = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], RX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; }, RY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; }, RZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }, SC = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1], I = T(0, 0, 0);
    const upload = m => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW); [[0, 0], [1, 12]].forEach(([l, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 24, o); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.i), gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, n: m.i.length }; };
    const join = list => { const v = [], idx = []; for (const [m, M] of list) { const o = v.length / 6; for (let k = 0; k < m.v.length; k += 6) { const [x, y, z, a, b, c] = m.v.slice(k, k + 6); v.push(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14], M[0] * a + M[4] * b + M[8] * c, M[1] * a + M[5] * b + M[9] * c, M[2] * a + M[6] * b + M[10] * c); } for (const k of m.i) idx.push(k + o); } return { v, i: idx }; };
    function rounded(hx, hy, hz, r, bend) { const H = [hx, hy, hz], v = [], idx = [], ax = h => { const a = []; for (let k = 0; k <= 5; k++) a.push(-h + r - r * Math.tan(Math.PI / 4 * (1 - k / 5))); for (let k = 0; k <= 5; k++) a.push(h - r + r * Math.tan(Math.PI / 4 * k / 5)); return a; }; for (let f = 0; f < 3; f++) for (const s of [-1, 1]) { const a = (f + 1) % 3, b = (f + 2) % 3, A = ax(H[a]), B = ax(H[b]), o = v.length / 6; for (const x of A) for (const y of B) { const q = [0, 0, 0]; q[f] = s * H[f]; q[a] = x; q[b] = y; const c = q.map((t, i) => clamp(t, -H[i] + r, H[i] - r)); let n = norm(q.map((t, i) => t - c[i])), p = c.map((t, i) => t + n[i] * r); if (bend) [p, n] = bend(p, n); v.push(...p, ...n); } for (let i = 0; i < A.length - 1; i++) for (let j = 0; j < B.length - 1; j++) { const k = o + i * B.length + j; idx.push(k, k + 1, k + B.length, k + 1, k + B.length + 1, k + B.length); } } return { v, i: idx }; }
    // turned shapes: a profile of [radius, height] with smooth shading, sharp where a point is given twice
    function turned(pts, seg = 72) { const v = [], idx = [], n = pts.length, nr = pts.map((p, i) => { const a = i && Math.hypot(pts[i - 1][0] - p[0], pts[i - 1][1] - p[1]) > 1e-5 ? [p[1] - pts[i - 1][1], pts[i - 1][0] - p[0]] : null, b = i < n - 1 && Math.hypot(pts[i + 1][0] - p[0], pts[i + 1][1] - p[1]) > 1e-5 ? [pts[i + 1][1] - p[1], p[0] - pts[i + 1][0]] : null, A = a ? norm([...a, 0]) : [0, 0], B = b ? norm([...b, 0]) : [0, 0]; return norm([A[0] + B[0], A[1] + B[1], 0]); }); for (let s = 0; s <= seg; s++) { const a = s / seg * TAU; pts.forEach(([r, y], i) => v.push(Math.sin(a) * r, y, Math.cos(a) * r, Math.sin(a) * nr[i][0], nr[i][1], Math.cos(a) * nr[i][0])); } for (let s = 0; s < seg; s++) for (let i = 0; i < n - 1; i++) { const k = s * n + i; idx.push(k, k + 1, k + n, k + 1, k + n + 1, k + n); } return { v, i: idx }; }
    // a skin stretched over a row of outlines
    function skin(loops) { const v = [], idx = [], m = loops[0].length, at = (i, j) => loops[clamp(i, 0, loops.length - 1)][(j + m) % m]; loops.forEach((l, i) => { for (let j = 0; j <= m; j++) { const p = at(i, j), a = at(i, j + 1), b = at(i, j - 1), c = at(i + 1, j), d = at(i - 1, j), U = a.map((x, k) => x - b[k]), Q = c.map((x, k) => x - d[k]); v.push(...p, ...norm([U[1] * Q[2] - U[2] * Q[1], U[2] * Q[0] - U[0] * Q[2], U[0] * Q[1] - U[1] * Q[0]])); } }); for (let i = 0; i < loops.length - 1; i++) for (let j = 0; j < m; j++) { const k = i * (m + 1) + j; idx.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1); } return { v, i: idx }; }
    const rr = (hx, hy, q, z, n = 10) => { const o = []; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= n; i++) { const a = (a0 + i / n) * Math.PI / 2; o.push([sx * (hx - q) + Math.cos(a) * q, sy * (hy - q) + Math.sin(a) * q, z]); } return o; };
    const sheet = (hx, hz) => ({ v: [-hx, 0, -hz, 0, 1, 0, hx, 0, -hz, 0, 1, 0, -hx, 0, hz, 0, 1, 0, hx, 0, hz, 0, 1, 0], i: [0, 1, 2, 1, 3, 2] });
    const BLACK = { base: [.0075, .0105, .021], rough: .30 }, GLOSS = { base: [.004, .006, .013], rough: .13 }, METAL = { base: [.55, .59, .67], metal: 1, rough: .24 }, RUBBER = { base: [.006, .007, .011], rough: .42 }, FRONT = RX(Math.PI / 2), FLOOR = -1.10;
    let aim = [.55, .8];
    const speaker = (() => {
      const F = .46, slope = .20 / (2 * F), shell = upload(rounded(.60, 1.03, F, .07, (p, n) => [[p[0] * (1 - slope / .60 * (F - p[2])), p[1], p[2]], norm([n[0], n[1], n[2] - Math.abs(n[0]) * slope])])), S = m => mul(T(0, -.40, F), FRONT);
      const surround = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI; surround.push([.405 - Math.cos(a) * .040, .012 + Math.sin(a) * .036]); }
      const ring = upload(turned([[.468, -.02], [.468, .012], [.468, .012], [.462, .018], [.448, .018], [.443, .010]])), sur = upload(turned(surround.reverse())), cone = upload(turned([[.365, .012], [.30, -.055], [.22, -.115], [.135, -.150]])), cap = upload(turned(Array.from({ length: 12 }, (_, i) => { const a = i / 11 * Math.PI / 2; return [.135 * Math.cos(a) + .0, -.150 + .070 * Math.sin(a)]; }))), glowRing = upload(turned([[.449, .018], [.444, .026], [.436, .024], [.431, .012]]));
      const horn = upload(skin(Array.from({ length: 12 }, (_, i) => { const q = i / 11, e = Math.pow(q, .55); return rr(.462 - .40 * e, .262 - .145 * e, .12 - .095 * e, -.30 * q); }))), lip = upload(skin([rr(.462, .262, .12, .0), rr(.468, .268, .125, .012), rr(.480, .280, .135, .012), rr(.486, .286, .14, .0)])), throat = upload(rounded(.066, .122, .01, .009)), feet = upload(join([-1, 1].flatMap(x => [-1, 1].map(z => [rounded(.05, .035, .05, .015), T(x * .42 * (z < 0 ? .72 : 1), -1.06, z * .34)])))), grip = upload(join([-1, 1].flatMap(s => [[rounded(.012, .19, .095, .011), mul(T(s * .505, .12, 0), RY(-s * .0 + s * -.21))]])));
      return { h: 2.2, turn: .60, list: (t, on, kick) => { const J = S(), Q = mul(T(0, 0, kick * .020), J), h = T(0, .57, F + .002); return [[shell, I, { ...BLACK, kind: 1 }], [feet, I, RUBBER], [grip, I, GLOSS], [horn, h, { ...GLOSS, rough: .22 }], [lip, h, GLOSS], [throat, mul(h, T(0, 0, -.30)), { base: [.001, .001, .002], rough: .6 }], [ring, J, METAL], [sur, Q, { ...RUBBER, rough: .26 }], [cone, Q, { base: [.012, .015, .026], rough: .34, kind: 2 }], [cap, Q, { ...GLOSS, rough: .16 }], [glowRing, J, { ...GLOSS, kind: 7, tint: [1, .24, .27], me: (.75 + kick * .9) }]]; } };
    })();
    const head = (() => {
      const PY = .06, base = upload(join([[rounded(.52, .15, .40, .05, (p, n) => { const k = 1 - .10 * (p[1] / .15 * .5 + .5); return [[p[0] * k, p[1], p[2] * k], n]; }), T(0, -.93, 0)], ...[-1, 1].flatMap(x => [-1, 1].map(z => [rounded(.055, .03, .055, .014), T(x * .40, -1.07, z * .29)]))])), disc = upload(turned([[.30, -.785], [.30, -.745], [.30, -.745], [.28, -.735], [0, -.735]])), screen = upload(rounded(.13, .045, .006, .005));
      const stad = (x, k) => { const o = [], R = .20 * k, L = .80; for (let i = 0; i <= 20; i++) { const a = -.0 + i / 20 * Math.PI; o.push([x, PY + Math.sin(a) * R, Math.cos(a) * R]); } for (const z of [-1, 1]) o.push([x, PY - L + (1 - k) * .3, z * R * .96]); return o; };
      const arm = s => { const a = [stad(s * .475, .0), stad(s * .475, .93), stad(s * .485, .985), stad(s * .505, 1), stad(s * .585, 1), stad(s * .605, .985), stad(s * .615, .93), stad(s * .615, .0)]; return skin(a); }, yoke = upload(join([[arm(1), I], [arm(-1), I], [rounded(.60, .075, .19, .05), T(0, PY - .74, 0)]]));
      const caps = upload(join([-1, 1].map(s => [turned([[.10, 0], [.10, .015], [.10, .015], [.09, .022], [0, .022]], 40), mul(T(s * .614, PY, 0), RZ(-s * Math.PI / 2))]))), barrel = upload(turned([[0, -.56], [.21, -.56], [.21, -.56], [.30, -.53], [.345, -.45], [.35, -.40], [.35, -.40], [.335, -.395], [.335, -.375], [.335, -.375], [.352, -.37], [.352, -.33], [.352, -.33], [.335, -.325], [.335, -.305], [.335, -.305], [.352, -.30], [.352, -.26], [.352, -.26], [.335, -.255], [.335, -.235], [.335, -.235], [.355, -.23], [.36, -.10], [.345, .0], [.325, .04], [.325, .24], [.345, .27], [.375, .30], [.38, .33], [.38, .50], [.38, .50], [.372, .52], [.35, .525], [.35, .525], [.335, .50], [.33, .47]])), band = upload(turned([[.383, .335], [.387, .345], [.387, .365], [.383, .375]])), lens = upload(turned(Array.from({ length: 12 }, (_, i) => [.328 * (1 - i / 11), .47 + .045 * Math.sin(i / 11 * Math.PI / 2)]))), beam = upload((() => { const v = [], idx = [], n = 48, m = 20; for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) { const a = j / n * TAU, h = i / m, r = .30 + h * .62; v.push(Math.sin(a) * r, Math.cos(a) * r, h, Math.sin(a), Math.cos(a), 0); } for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const k = i * (n + 1) + j; idx.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); } return { v, i: idx }; })());
      return { h: 2.2, turn: .22, list: (t, on, kick) => { const y = mul(T(0, 0, 0), RY(aim[0])), hd = mul(y, mul(T(0, PY, 0), RX(-aim[1]))), b = mul(hd, FRONT), hue = [1, .34, .38]; return [[base, I, { ...BLACK, rough: .24 }], [disc, I, GLOSS], [screen, T(-.10, -.93, .392), { ...GLOSS, kind: 7, tint: [.10, .34, .80], me: .30 }], [yoke, y, { ...BLACK, rough: .22 }], [caps, y, METAL], [barrel, b, { ...BLACK, rough: .20 }], [band, b, METAL], [lens, b, { ...GLOSS, kind: 3, tint: [1, .30, .33], me: .80 * on }], [beam, mul(hd, mul(T(0, 0, .52), SC(1, 1, small ? 2.1 : 3.6))), { kind: 9, tint: hue, me: .62 * on, add: 1 }]]; } };
    })();
    const deck = (() => {
      const body = upload(rounded(.44, .105, .60, .028)), top = upload(sheet(.425, .585)), hump = upload(rounded(.36, .055, .20, .025)), scr = upload(sheet(.318, .158)), jog = upload(turned([[.300, 0], [.300, .012], [.300, .012], [.290, .020], [.290, .020], [.286, .050], [.286, .050], [.276, .060], [.262, .060], [.262, .060], [.255, .054], [.140, .054], [.140, .054], [.134, .060], [.120, .060], [.120, .060], [.114, .054], [0, .054]], 96)), dot = upload(rounded(.007, .003, .042, .0028)), knob = upload(rounded(.034, .016, .021, .008)), foot = upload(join([-1, 1].flatMap(x => [-1, 1].map(z => [rounded(.05, .03, .05, .014), T(x * .34, -.125, z * .48)])))), glowRing = upload(turned([[.128, .0605], [.126, .063], [.122, .0605]], 60));
      return { h: 1.0, deck: 1, turn: .26, list: (t) => { const y = .106, J = T(0, y, .235); return [[body, I, { ...BLACK, rough: .22 }], [foot, I, RUBBER], [top, T(0, y + .0006, 0), { ...GLOSS, rough: .24, kind: 5 }], [hump, mul(T(0, y + .030, -.375), RX(.10)), { ...BLACK, rough: .20 }], [scr, mul(T(0, y + .0862, -.375), RX(.10)), { ...GLOSS, kind: 6 }], [jog, J, { base: [.10, .115, .15], metal: .85, rough: .26, kind: 4 }], [glowRing, J, { ...GLOSS, kind: 7, tint: [1, .26, .29], me: 1.1 }], [dot, mul(J, mul(RY(-t * 1.6), T(0, .062, .19))), { ...GLOSS, kind: 7, tint: [.9, .95, 1], me: 1 }], [knob, T(.372, y + .018, .30), { ...METAL, rough: .3 }]]; } };
    })();
    const GEAR = [head, deck, speaker], STAY = 8.5, FADE = 1.5; let spots = []; const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const look = (pos, F) => { const R = norm(cross(F, [0, 1, 0])), U = cross(R, F), d = a => -(a[0] * pos[0] + a[1] * pos[1] + a[2] * pos[2]); return [R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, d(R), d(U), -d(F), 1]; };
    return { resize(w, h, d) { measure(w, h, d); const room = small ? W / 2 : (W - (words.r - words.l)) / 2, fy = small ? H - 44 : H - Math.max(92, H * .155), free = fy - words.b - 10;
        spots = small ? [[W * .27, fy, Math.min(free / 2.3, W * .155)], [W * .27, fy, W * .225], [W * .27, fy, Math.min(free / 2.3, W * .155)]] : [[W / 2 - room * .50, fy, Math.min(room * .36, H * .215)], [W / 2 - room * .51, fy, Math.min(room * .60, H * .34)], [W / 2 - room * .50, fy, Math.min(room * .36, H * .215)]]; },
      frame(t, dt, ptr) {
        const c = FX.still ? 0 : Math.floor(t / STAY) % 3, at = t % STAY, show = FX.still ? 1 : ease(at / FADE) * ease((STAY - at) / FADE), g = GEAR[c], sp = spots[c], beat = (t * 124 / 60) % 1, kick = FX.still ? 0 : Math.exp(-beat * 6), sweep = FX.still ? .9 : -2.3 + 5.0 * ease(at / (STAY * .86));
        const rest = [.62 + .22 * Math.sin(t * .5), .74 + .10 * Math.sin(t * .41 + 1)]; for (const j of [0, 1]) aim[j] += (rest[j] - aim[j]) * (dt ? 1 - Math.exp(-dt * 4) : 1);
        gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); quad(pBg); let u = pBg.u; gl.uniform2f(u.res, canvas.width, canvas.height); gl.uniform2f(u.size, W, H); gl.uniform4f(u.spot, sp[0], sp[1], sp[2], 0); gl.uniform1f(u.show, show); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.useProgram(P.p); u = P.u; gl.uniform1f(u.time, t); gl.uniform1f(u.show, show); gl.uniform1f(u.sweep, sweep); gl.uniform1f(u.kick || null, kick);
        const pitch = g.deck ? (small ? .62 : .66) : .10, F = [0, -Math.sin(pitch), -Math.cos(pitch)], foot = g.deck ? -.155 : FLOOR, sc = sp[2], f = sc * DIST, tgt = [0, 0, 0], cam = F.map(v => -v * DIST), n = 5, far = 40; gl.uniform3fv(u.cam, cam); gl.uniform1f(u.floorAt, foot);
        for (const side of [-1, 1]) { const cx = (W / 2 + side * sp[0]) / W * 2 - 1, cy = 1 - (sp[1] + (g.deck ? -sc * .56 : foot * sc * 1.03)) / H * 2, m = g.deck ? 1 : -side, V = mul([2 * f / W * m, 0, 0, 0, 0, 2 * f / H, 0, 0, -cx, -cy, -(far + n) / (far - n), -1, 0, 0, -2 * far * n / (far - n), 0], look(cam, F));
          const yaw = (g.turn + Math.sin(t * .35) * .07) * (g.deck ? -side : 1) + ptr.x * .16 * ptr.on * m, B = mul(RX(ptr.y * -.06 * ptr.on), RY(yaw)), list = g.list(t, show, kick);
          for (const mir of g.deck ? [1] : [-1, 1]) { const VP = mir < 0 ? mul(V, T(0, 2 * foot, 0)) : V; gl.uniformMatrix4fv(u.VP, false, VP); gl.uniform1f(u.mir, mir); if (mir > 0) gl.clear(gl.DEPTH_BUFFER_BIT);
            for (const [s, M, l] of list) { if (l.add) { if (mir < 0) continue; gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); } else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniformMatrix4fv(u.M, false, mul(B, M)); gl.uniform3fv(u.base, l.base || [0, 0, 0]); gl.uniform3fv(u.tint, l.tint || [0, 0, 0]); gl.uniform1f(u.metal, l.metal || 0); gl.uniform1f(u.rough, l.rough || .5); gl.uniform1f(u.me, l.me || 0); gl.uniform1i(u.kind, l.kind || 0); gl.bindVertexArray(s.vao); gl.drawElements(gl.TRIANGLES, s.n, gl.UNSIGNED_INT, 0); if (l.add) gl.depthMask(true); } } }
        gl.bindVertexArray(null); gl.disable(gl.DEPTH_TEST);
      } };
  }
}
