/* Effetti mixing desk: hand-written WebGL2, no libraries. Six channels, one for each principle.
   Usage: EffettiDesk(canvas, spotElement, names) -> { set(values, active), hit(x, y) } or null when 3D is not available */
function EffettiDesk(canvas, spot, names) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const N = names.length, HALF = N / 2, TAU = Math.PI * 2, DIST = 17, TOP = 2.30, LOW = .72, still = matchMedia('(prefers-reduced-motion: reduce)').matches;   // the fader runs from z = TOP (down) to z = LOW (up)
  const V = `#version 300 es
  precision highp float; precision highp int;`;
  const VS = V + `
  layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; uniform mat4 VP, M; out vec3 vp, vn, vl; out float ln;
  void main(){ vec4 w=M*vec4(pos,1); vp=w.xyz; vn=mat3(M)*nor; vl=pos; ln=nor.y; gl_Position=VP*w; }`;
  const FS = V + `
  in vec3 vp, vn, vl; in float ln; uniform mediump sampler2DShadow sm; uniform sampler2D text; uniform mat4 SM; uniform vec3 cam, base; uniform float metal, rough, time, me; uniform int kind; uniform float val[${N}], lev[${N}], act[${N}]; out vec4 o;
  const vec3 KEY=normalize(vec3(-.62,1.,-.30)), BLUE=vec3(.16,.50,1.), CORAL=vec3(1.,.26,.27);
  float bx(float d,float w,float s){ return smoothstep(w+s,w-s,abs(d)); }
  vec3 env(vec3 r,float ro){ float s=.05+ro*.9, a=atan(r.x,r.z); vec3 c=mix(vec3(.014,.022,.050),vec3(.055,.085,.165),smoothstep(-.5,1.,r.y)); vec2 p=r.xz/max(r.y,.08);
    c+=vec3(1.9,2.0,2.25)*bx(p.x+.95,.42,s)*bx(p.y+.75,.9,s)*smoothstep(0.,.25,r.y); c+=vec3(.36,.66,1.25)*1.1*bx(a+1.75,.35,s)*bx(r.y-.25,.5,s); c+=vec3(1.4,.40,.43)*1.1*bx(a-1.75,.35,s)*bx(r.y-.25,.5,s); c+=vec3(.6,.75,1.)*.5*bx(p.x-1.5,.16,s)*bx(p.y+.6,1.2,s)*smoothstep(0.,.25,r.y); return c/(1.+ro*1.1); }
  float shade(vec3 p){ vec3 q=(SM*vec4(p,1)).xyz*.5+.5; if(any(greaterThan(abs(q-.5),vec3(.499)))) return 1.; float s=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s+=texture(sm,vec3(q.xy+vec2(x,y)*.0016,q.z-.0022)); return s/9.; }
  float box(vec2 p,vec2 b,float r){ vec2 d=abs(p)-b+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
  float hash(float n){ return fract(sin(n*12.9898)*43758.5453); }
  vec3 ledc(float t){ return mix(BLUE,CORAL,smoothstep(.58,.86,t)); }
  void main(){
    vec3 v=normalize(cam-vp), n=normalize(vn), b=base, glow=vec3(0); if(dot(n,v)<0.) n=-n; float ro=rough, mt=metal, ao=1.;
    float px=length(vec2(dFdx(vl.x),dFdy(vl.x)))+1e-4;
    if(kind==1){                                                   // the top plate: slots, scales, level lights, rings round the knobs, buttons
      float X=vl.x+${HALF.toFixed(1)}; int c=clamp(int(floor(X)),0,${N - 1}); vec2 p=vec2(X-float(c)-.5,vl.z); float A=act[c], vv=val[c];
      float edge=exp(-(.5-abs(p.x))*16.); b*=1.+A*.55; glow+=BLUE*A*(edge*.16+.030*smoothstep(3.,-2.,vl.z));
      float seam=smoothstep(.012+px,.012,.5-abs(p.x)); if(X>.05&&X<${(N - .05).toFixed(2)}) b=mix(b,vec3(.0015),seam*.9);
      vec2 q=p-vec2(-.10,${((TOP + LOW) / 2).toFixed(3)}); float len=${((TOP - LOW) / 2 + .20).toFixed(3)};
      float sl=box(q,vec2(.032,len),.03); b=mix(b,vec3(.0008),smoothstep(px,-px,sl)); ao*=mix(1.,.55,exp(-max(sl,0.)*22.)); if(sl<0.) { ro=.8; }
      float zt=(q.y+${((TOP - LOW) / 2).toFixed(3)})/${(TOP - LOW).toFixed(3)}; float tk=abs(fract(zt*10.+.5)-.5)/10.*${(TOP - LOW).toFixed(3)}; if(zt>-.03&&zt<1.03){ float w=step(abs(q.x+.215),abs(fract(zt*5.+.5)-.5)<.12?.06:.036); b=mix(b,vec3(.34,.42,.56),w*smoothstep(.006+px,.006,tk)*.75); }
      vec2 m=p-vec2(.29,${((TOP + LOW) / 2).toFixed(3)}); float mh=${((TOP - LOW) / 2 + .16).toFixed(3)}, t=(mh-m.y)/(2.*mh); float well=box(m,vec2(.075,mh+.04),.03); b=mix(b,vec3(.001),smoothstep(px,-px,well));
      if(t>0.&&t<1.){ float k=t*20., f=fract(k), i=(floor(k)+.5)/20.; float seg=smoothstep(.05+px,.05,abs(m.x))*smoothstep(.40,.34,abs(f-.5)); float lit=smoothstep(-.012,.012,lev[c]-i); glow+=ledc(i)*seg*(lit*(.78+.25*step(.8,i))+.022); }
      glow+=ledc(clamp(1.-(vl.z-${(LOW - .16).toFixed(2)})/${(TOP - LOW + .32).toFixed(2)},0.,1.))*exp(-abs(m.x)*11.)*.13*smoothstep(-.05,.05,lev[c]-t)*step(0.,t)*step(t,1.);
      for(int i=0;i<3;i++){ vec2 k=p-vec2(0.,-1.42+float(i)*.62); float r=length(k), an=atan(k.x,-k.y); ao*=mix(1.,.5,exp(-max(r-.2,0.)*16.)); float s=(an+2.36)/4.72; if(s>0.&&s<1.){ float d=fract(s*11.); vec2 kk=vec2((d-.5)*4.72/11.*.285,r-.285); float dt=smoothstep(.018+px,.016,length(kk)); float on=step((floor(s*11.)+.5)/11.,.12+vv*(.62+.12*float(i))); glow+=(i==1?CORAL:BLUE)*dt*(on*.95+.03); } }
      for(int i=0;i<2;i++){ vec2 k=p-vec2(i==0?-.17:.17,.40); float d=box(k,vec2(.115,.062),.025); float in_=smoothstep(px,-px,d); b=mix(b,vec3(.02,.03,.05),in_); ro=mix(ro,.5,in_); glow+=(i==0?vec3(.30,.60,1.):CORAL)*in_*(i==0?smoothstep(.3,.7,vv)*.65:A*1.0); glow+=(i==0?BLUE*smoothstep(.3,.7,vv):CORAL*A)*exp(-max(d,0.)*20.)*.10; }
    }
    if(kind==2){                                                   // little screens on the bridge: the name, and a moving spectrum
      float X=vl.x+${HALF.toFixed(1)}; int c=clamp(int(floor(X)),0,${N - 1}); vec2 p=vec2(X-float(c)-.5,vl.z); float A=act[c], vv=val[c], d=box(p,vec2(.43,.47),.04), in_=smoothstep(px,-px,d); b=mix(b,vec3(.002,.004,.012),in_); ro=mix(ro,.10,in_);
      vec2 uv=(p+vec2(.43,.47))/vec2(.86,.94); vec3 s=mix(vec3(.004,.012,.034),vec3(.010,.050,.130),A)*(.5+.5*uv.y);
      if(uv.y<.60){ vec2 q=vec2((float(c)+uv.x)/${N}.,uv.y/.60), a=dFdx(q), b=dFdy(q); float w=0.;      // words: four fine samples per pixel, so the edges are crisp and smooth
        for(int i=0;i<4;i++){ vec2 k=i==0?vec2(.125,.375):i==1?vec2(-.375,.125):i==2?vec2(.375,-.125):vec2(-.125,-.375); w+=textureGrad(text,q+a*k.x+b*k.y,a*.45,b*.45).r; }
        w=smoothstep(.14,.80,w*.25); s=mix(s*(1.-.6*w),s,A)+mix(vec3(.90,.95,1.),vec3(1.),A)*w*mix(1.7,2.4,A); }
      else { float k=uv.x*13.-.5, i=floor(k), h=(1.-uv.y)/.36; if(i>=0.&&i<12.&&abs(fract(k)-.5)<.32){ float e=.25+.75*exp(-abs(i-4.)*.20), w=e*(.45+.55*abs(sin(time*(2.1+hash(i+float(c)*7.)*3.)+hash(i*3.+float(c))*6.28)))*smoothstep(.1,.9,lev[c]+.05); s+=mix(BLUE,CORAL,smoothstep(.4,.85,h))*(step(h,w+.05)*smoothstep(-.02,.02,h)*mix(.55,1.25,A)); } }
      glow+=s*in_; float ed=smoothstep(.02,.0,abs(d)); glow+=mix(BLUE*.10,vec3(1.,.34,.36)*.9,A)*ed; }
    if(kind==3){ float l=smoothstep(.020+px,.018,abs(vl.z)); b=mix(b,vec3(.72,.155,.155),l); mt=mix(mt,0.,l); glow+=CORAL*l*me*1.6; ao*=smoothstep(-.12,.10,vl.y)*.6+.4; b*=1.-.35*smoothstep(.5,-.5,ln)*step(abs(vl.z),.21); }
    if(kind==4){ float a=atan(vl.x,vl.z), r=length(vl.xz); if(abs(ln)<.6) n=normalize(n+vec3(cos(a*26.),0.,-sin(a*26.))*.0+normalize(vec3(-vl.z,0.,vl.x)+1e-5)*sin(a*30.)*.28); float l=smoothstep(.016+px,.014,abs(vl.x))*step(vl.z,-.05)*smoothstep(.4,.6,ln); b=mix(b,vec3(.95),l); mt*=1.-l; glow+=vec3(.8,.9,1.)*l*.25; ao*=smoothstep(-.04,.14,vl.y)*.5+.5; }
    vec3 ks=mix(vec3(.045),b,mt), kd=b*(1.-mt); float sh=shade(vp+n*.012), nl=max(dot(n,KEY),0.), nv=max(dot(n,v),.02); vec3 r=reflect(-v,n), h=normalize(v+KEY); float nh=max(dot(n,h),0.), al=ro*ro, dd=nh*nh*(al*al-1.)+1.; vec3 fr=ks+(max(vec3(1.-ro),ks)-ks)*pow(1.-nv,5.);
    vec3 dif=mix(vec3(.055,.062,.092),vec3(.17,.20,.30),n.y*.5+.5)+vec3(1.45,1.47,1.56)*nl*sh+vec3(.16,.32,.60)*.7*max(dot(n,normalize(vec3(-1.,.15,.2))),0.)+vec3(.62,.24,.26)*.7*max(dot(n,normalize(vec3(1.,.1,.2))),0.);
    vec3 c=kd*dif*ao+env(r,ro)*fr*mix(ao,1.,.25)*(.5+.5*sh)+fr*nl*sh*min(al*al/(3.14*dd*dd),16.)*.45+glow;
    c*=1.25; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); o=vec4(pow(clamp(c,0.,1.),vec3(1./1.9)),1.); }`;
  const program = (vs, fs) => { const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); } gl.linkProgram(p);
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const P = program(VS, FS), D = program(VS, V + 'void main(){}');

  /* ── Shapes ── */
  const norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
  const upload = m => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW); [[0, 0], [1, 12]].forEach(([l, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 24, o); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.i), gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, n: m.i.length }; };
  function rounded(hx, hy, hz, r, bend) {                         // a box with soft edges
    const H = [hx, hy, hz], v = [], idx = [], ax = h => { const a = []; for (let k = 0; k <= 5; k++) a.push(-h + r - r * Math.tan(Math.PI / 4 * (1 - k / 5))); for (let k = 1; k < 8; k++) a.push((-h + r) + (2 * h - 2 * r) * k / 8); for (let k = 0; k <= 5; k++) a.push(h - r + r * Math.tan(Math.PI / 4 * k / 5)); return a; };
    for (let f = 0; f < 3; f++) for (const s of [-1, 1]) { const a = (f + 1) % 3, b = (f + 2) % 3, A = ax(H[a]), B = ax(H[b]), o = v.length / 6;
      for (const x of A) for (const y of B) { const q = [0, 0, 0]; q[f] = s * H[f]; q[a] = x; q[b] = y; const c = q.map((t, i) => Math.max(-H[i] + r, Math.min(H[i] - r, t))); let n = norm(q.map((t, i) => t - c[i])), p = c.map((t, i) => t + n[i] * r); if (bend) [p, n] = bend(p, n); v.push(...p, ...n); }
      for (let i = 0; i < A.length - 1; i++) for (let j = 0; j < B.length - 1; j++) { const k = o + i * B.length + j; idx.push(k, k + 1, k + B.length, k + 1, k + B.length + 1, k + B.length); } }
    return { v, i: idx }; }
  function lathe(prof, seg = 44) { const v = [], idx = [], m = prof.length; for (let s = 0; s <= seg; s++) { const a = s / seg * TAU; for (const [r, y, nr, ny] of prof) v.push(Math.sin(a) * r, y, Math.cos(a) * r, Math.sin(a) * nr, ny, Math.cos(a) * nr); } for (let s = 0; s < seg; s++) for (let i = 0; i < m - 1; i++) { const k = s * m + i; idx.push(k, k + 1, k + m, k + 1, k + m + 1, k + m); } return { v, i: idx }; }
  const sheet = (hx, z0, z1) => ({ v: [-hx, 0, z0, 0, 1, 0, hx, 0, z0, 0, 1, 0, -hx, 0, z1, 0, 1, 0, hx, 0, z1, 0, 1, 0], i: [0, 1, 2, 1, 3, 2] });
  const dish = (p, n) => { const k = p[2] / .23; if (n[1] > .2) { p = [p[0], p[1] - .085 * (1 - k * k) * n[1], p[2]]; n = norm([n[0], n[1], n[2] - .085 * 2 * k / .23 * n[1]]); } return [p, n]; };
  const knob = lathe([[.205, 0, 1, 0], [.200, .05, 1, .1], [.180, .06, .3, 1], [.168, .075, 1, .1], [.158, .235, 1, .1], [.150, .256, .7, .7], [.132, .266, .1, 1], [0, .262, 0, 1]]);
  const NAVY = { base: [.0055, .0110, .038], rough: .13 }, STEEL = { base: [.40, .44, .52], metal: 0, rough: .22 }, CO = { base: [.47, .088, .080], rough: .18 };
  const mesh = { body: upload(rounded(HALF + .16, .26, 3.02, .10)), bridge: upload(rounded(HALF + .16, .16, .66, .09)), cheek: upload(rounded(.085, .40, 3.10, .075)), plate: upload(sheet(HALF, -1.86, 2.76)), screen: upload(sheet(HALF, -.54, .54)), cap: upload(rounded(.155, .125, .23, .035, dish)), stem: upload(rounded(.022, .08, .07, .015)), knob: upload(knob) };
  const move = (x, y, z, a = 0, b = 0) => { const c = Math.cos(a), s = Math.sin(a), C = Math.cos(b), S = Math.sin(b); return [C, S * s, -S * c, 0, 0, c, s, 0, S, -C * s, C * c, 0, x, y, z, 1]; };   // a tips it, b spins it
  const TILT = .62, BY = .40, BZ = -2.42;

  /* ── Names on the screens ── */
  const pic = document.createElement('canvas'); pic.width = N * 512; pic.height = 330; const ttex = gl.createTexture();
  function write() { const g = pic.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, pic.width, 330); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';   // a plain bold screen font, as large as the longest word allows
    let size = 118; const font = () => { g.font = `700 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`; }; font(); size = Math.floor(size * Math.min(1, 482 / Math.max(...names.flatMap(t => t.split('|')).map(w => g.measureText(w).width)))); font();
    names.forEach((t, i) => { const w = t.split('|'); w.forEach((x, k) => { g.setTransform(1, 0, 0, 1.16, i * 512 + 256, 176 + (k - (w.length - 1) / 2) * size * 1.24); g.fillText(x, 0, 0); }); }); g.setTransform(1, 0, 0, 1, 0, 0);      // a little taller: the screens lean back
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ttex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const a = gl.getExtension('EXT_texture_filter_anisotropic'); if (a) gl.texParameterf(gl.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, 8); gl.activeTexture(gl.TEXTURE0); }
  write();

  const SZ = 1536, smTex = gl.createTexture(), fbo = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, smTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SZ, SZ);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, smTex, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  function look(pos, F) { const R = norm(cross(F, [0, 1, 0])), U = cross(R, F), d = a => -(a[0] * pos[0] + a[1] * pos[1] + a[2] * pos[2]); return [R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, d(R), d(U), -d(F), 1]; }
  const SM = (() => { const L = norm([-.62, 1, -.30]), s = 1 / 5.0, n = 3, f = 23; return mul([s, 0, 0, 0, 0, s, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1], look(L.map(v => v * 13), L.map(v => -v))); })();

  /* ── State ── */
  let W = 1, H = 1, S = null, small = false, q = 1, time = 0, active = 0, focus = 0, VP = null; const want = names.map(() => 0), val = names.map(() => 0), lev = new Float32Array(N), act = names.map(() => 0);
  function resize() { const r = canvas.getBoundingClientRect(), s = spot.getBoundingClientRect(); if (!r.width || !r.height) return; W = r.width; H = r.height; small = innerWidth <= 768; const d = (small ? Math.min(devicePixelRatio || 1, 3) : Math.min(Math.max(devicePixelRatio || 1, 1.5), 2)) * q, w = Math.round(W * d), h = Math.round(H * d); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } S = { x: s.left - r.left + s.width / 2, y: s.top - r.top + s.height / 2, w: s.width, h: s.height }; }
  function step(dt) { time += dt; const k = 1 - Math.exp(-dt * 10); for (let i = 0; i < N; i++) { val[i] += (want[i] - val[i]) * k; act[i] += ((i === active ? 1 : 0) - act[i]) * (1 - Math.exp(-dt * 7));
      const beat = Math.exp(-((time * 2.05 + i * .13) % 1) * 3.2), wob = still ? .9 : .70 + .20 * beat + .10 * Math.sin(time * (5.3 + i) + i * 2); lev[i] += (val[i] * wob - lev[i]) * (1 - Math.exp(-dt * (val[i] * wob > lev[i] ? 30 : 7))); }
    focus += (active - focus) * (1 - Math.exp(-dt * 4)); }
  function draw() {
    if (!S) return; const mid = focus - (N - 1) / 2, k = mid / HALF;
    const yaw = small ? -k * .08 : -.36 + k * .05, pitch = small ? .80 : .80, tgt = small ? [Math.max(-HALF + 2.0, Math.min(HALF - 2.0, mid)), 0, -.20] : [.05, 0, -.10], scale = small ? Math.min(S.w / 4.6, S.h / 4.45) : Math.min(S.w / 9.5, S.h / 6.9);
    const F = [-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)], cam = tgt.map((v, i) => v - F[i] * DIST), f = scale * DIST, n = 4, far = 40, cx = S.x / W * 2 - 1, cy = 1 - S.y / H * 2;
    VP = mul([2 * f / W, 0, 0, 0, 0, 2 * f / H, 0, 0, -cx, -cy, -(far + n) / (far - n), -1, 0, 0, -2 * far * n / (far - n), 0], look(cam, F));
    const list = [[mesh.body, move(0, -.265, -.10), NAVY], [mesh.bridge, move(0, BY, BZ, TILT), NAVY], [mesh.cheek, move(-HALF - .245, -.16, -.10), CO], [mesh.cheek, move(HALF + .245, -.16, -.10), CO], [mesh.plate, move(0, .001, 0), { base: [.0045, .0085, .027], rough: .20, kind: 1 }], [mesh.screen, move(0, BY + .161 * Math.cos(TILT), BZ + .161 * Math.sin(TILT), TILT), { base: [.004, .008, .026], rough: .22, kind: 2 }]];
    for (let i = 0; i < N; i++) { const x = i - HALF + .5, z = TOP + (LOW - TOP) * val[i]; list.push([mesh.stem, move(x - .10, .06, z), { base: [.3, .32, .36], metal: 1, rough: .4 }], [mesh.cap, move(x - .10, .20, z), { ...STEEL, kind: 3, me: act[i] }]);
      for (let j = 0; j < 3; j++) list.push([mesh.knob, move(x, .002, -1.42 + j * .62, 0, 2.30 - (.12 + val[i] * (.62 + .12 * j)) * 4.72 + .06), { base: j === 1 ? [.56, .118, .100] : [.028, .040, .085], metal: j === 1 ? 0 : .35, rough: .26, kind: 4 }]); }
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, SZ, SZ); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(D.p); gl.uniformMatrix4fv(D.u.VP, false, SM);
    for (const [m, M] of list) { gl.uniformMatrix4fv(D.u.M, false, M); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.bindTexture(gl.TEXTURE_2D, smTex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ttex); gl.activeTexture(gl.TEXTURE0);
    const u = P.u; gl.useProgram(P.p); gl.uniformMatrix4fv(u.VP, false, VP); gl.uniformMatrix4fv(u.SM, false, SM); gl.uniform1i(u.sm, 0); gl.uniform1i(u.text, 1); gl.uniform3fv(u.cam, cam); gl.uniform1f(u.time, still ? 1 : time); gl.uniform1fv(u.val, val); gl.uniform1fv(u.lev, lev); gl.uniform1fv(u.act, act);
    for (const [m, M, l] of list) { gl.uniformMatrix4fv(u.M, false, M); gl.uniform3fv(u.base, l.base); gl.uniform1f(u.metal, l.metal || 0); gl.uniform1f(u.rough, l.rough); gl.uniform1i(u.kind, l.kind || 0); gl.uniform1f(u.me, l.me || 0); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); }
    gl.bindVertexArray(null);
  }

  /* ── Loop: only while visible, and lighter if the device struggles ── */
  let running = false, visible = false, prev = 0, sum = 0, cnt = 0, before = 0, locked = false;
  function frame(now) { if (!visible || document.hidden) { running = false; return; } const ms = Math.max(0, now - prev); prev = now; step(Math.min(ms, 60) / 1000); draw();
    if (!locked && ms < 200) { sum += ms; if (++cnt >= 45) { const a = sum / cnt; sum = cnt = 0; if (before) { if (a > before * .88) { q = Math.min(1, q / .8); resize(); } locked = true; } else if (a > 24) { before = a; q *= .8; resize(); } } }
    requestAnimationFrame(frame); }
  function wake() { if (visible && !document.hidden && !running) { running = true; prev = performance.now(); requestAnimationFrame(frame); } }
  new IntersectionObserver(e => { visible = e[e.length - 1].isIntersecting; wake(); }).observe(canvas); document.addEventListener('visibilitychange', wake);
  const ro = new ResizeObserver(() => { resize(); if (!running) draw(); }); ro.observe(canvas); ro.observe(spot); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); visible = false; });
  resize(); draw();
  return {
    set(v, a) { v.forEach((x, i) => { want[i] = x; }); active = a; },
    hit(x, y) { if (!VP) return -1; let best = -1, d = 1e9; for (let i = 0; i < N; i++) for (const z of [-2, -.8, .4, 1.5, 2.4]) { const p = [i - HALF + .5, 0, z], c = [0, 1, 3].map(r => VP[r] * p[0] + VP[4 + r] * p[1] + VP[8 + r] * p[2] + VP[12 + r]), e = Math.hypot((c[0] / c[2] * .5 + .5) * W - x, (.5 - c[1] / c[2] * .5) * H - y); if (e < d) { d = e; best = i; } } return d < W * .13 ? best : -1; },
  };
}
