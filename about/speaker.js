/* Effetti speaker: hand-written WebGL2, no libraries. Apart = the craft, together = the sound. */
function EffettiSpeaker(section, canvas, spot, player, labelsEl) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) { section.classList.add('no-webgl'); return null; }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WY = 1.06, HY = 2.64, B = .80, DIST = 13, PITCH = .20;   // woofer and horn heights, baffle depth, camera
  const HIST = 256;
  // EFFETTI LOGO B&W_vector format.svg, shrunk: red = lettering, green = the silver shape, blue = its shading
  const LOGO = 'data:image/webp;base64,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';

  /* ── Shaders ── */
  const LIGHT = `
  const vec3 KEY=normalize(vec3(-.50,1.,.80));
  float box(float d,float w,float s){ return smoothstep(w+s,w-s,abs(d)); }
  vec3 env(vec3 r,float ro,float beat){
    float s=.03+ro*.75, a=atan(r.x,r.z);
    vec3 c=mix(vec3(.012,.020,.045),vec3(.055,.085,.16),smoothstep(-.5,1.,r.y));
    vec2 p=r.xz/max(r.y,.08);
    c+=vec3(1.9,2.05,2.3)*box(p.x+.45,.75,s*1.4)*box(p.y-.55,.42,s*1.4)*smoothstep(.0,.25,r.y);
    c+=vec3(.42,.72,1.25)*(.75+.8*beat)*box(a+1.75,.24,s)*box(r.y-.15,.55,s);
    c+=vec3(1.45,.44,.46)*(.7+1.1*beat)*box(a-1.72,.26,s)*box(r.y-.10,.6,s);
    c+=vec3(.7,.8,1.)*box(a+.55,.07,s)*box(r.y-.25,.5,s)*.8;
    return c/(1.+ro*1.1);
  }`;
  const BG = `
  uniform vec4 view;                               // canvas size, speaker centre (0..1)
  uniform float bass;
  vec3 back(vec2 px){
    vec2 uv=px/view.xy, d=(uv-view.zw)*vec2(view.x/view.y,1.);
    vec3 navy=vec3(.051,.102,.227), c=mix(vec3(.022,.042,.105),navy,smoothstep(.25,1.5,length(d)));
    c+=vec3(.045,.085,.17)*(1.+.7*bass)*exp(-dot(d,d)*4.5)+vec3(.09,.022,.03)*(.35+bass)*exp(-dot(d-vec2(.32,-.05),d-vec2(.32,-.05))*7.);
    return mix(navy,c,smoothstep(0.,.14,uv.y));
  }
  float dz(vec2 p){ return (fract(52.9829*fract(dot(p,vec2(.06711,.00584))))-.5)/255.; }`;
  const SHADOW = `
  uniform mediump sampler2DShadow sm; uniform mat4 SM;
  float shade(vec3 p){ vec3 q=(SM*vec4(p,1)).xyz*.5+.5; if(any(greaterThan(abs(q-.5),vec3(.499)))) return 1.;
    float s=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s+=texture(sm,vec3(q.xy+vec2(x,y)*.0022,q.z-.0022)); return s/9.; }`;
  const V = `#version 300 es
  precision highp float;`, FS = `#version 300 es
  precision highp float; precision highp int;`;
  const MESH_VS = V + `
  layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec2 ex;   // ex: ambient shade, how much it pumps
  uniform mat4 VP, M; uniform float pump, flip; out vec3 vp, vn, vl; out float ao; out vec2 ve;
  void main(){ ve=ex; vec3 q=pos; q.z+=pump*ex.y; vl=pos; ao=ex.x; vec4 w=M*vec4(q,1); vn=mat3(M)*nor; w.y*=flip; vn.y*=flip; vp=w.xyz; gl_Position=VP*w; }`;
  const MESH_FS = FS + LIGHT + SHADOW + `
  in vec3 vp, vn, vl; in float ao; in vec2 ve; uniform sampler2D logo; uniform vec3 cam, base, glow; uniform float metal, rough, beat, treble, flip, joined; uniform int kind, lite; out vec4 o;
  float h3(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float ns(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  void main(){
    if(flip<0.&&vp.y>.001) discard;
    vec3 v=normalize(cam-vp), n=normalize(vn), b=base; if(dot(n,v)<0.) n=-n; float ro=rough, a=ao, op=1., lift=0.;
    if(kind==6){                                    // perforated steel: hexagonal holes, averaged when too small to resolve
      a=1.; float s=.058, w=max(fwidth(vl.x),fwidth(vl.y))*.75; vec2 k=vec2(1.,1.7320508), q=vl.xy/s, h1=mod(q,k)-k*.5, h2=mod(q-k*.5,k)-k*.5, h=dot(h1,h1)<dot(h2,h2)?h1:h2;
      float d=length(h), hole=smoothstep(.36+w/s*.5,.36-w/s*.5,d); op=1.-mix(hole,.42,smoothstep(.30,.75,w/s)); op=mix(op,1.,smoothstep(.955,.975,ve.x)); }
    if(kind==7){ vec3 t=texture(logo,ve).rgb; op=max(t.r,t.g*.94); if(op<.01) discard; float si=t.b/max(t.g,.05); b=mix(vec3(.045,.048,.056)+vec3(.30,.31,.335)*si*si,vec3(1.),t.r); a=1.; lift=.55; }
    if(kind==5){ o=vec4(1.-exp(-(glow+glow*glow*.4)),1); return; }
    if(kind==1&&lite==0){ vec3 q=vl*78.; float e=.35, c=ns(q); vec3 g=vec3(ns(q+vec3(e,0,0))-c,ns(q+vec3(0,e,0))-c,ns(q+vec3(0,0,e))-c); n=normalize(n-g*.13); b*=.9+.2*c; }
    if(kind==2){ vec2 q=vl.xy-vec2(0,${WY.toFixed(2)}); float t=atan(q.y,q.x), r=length(q); float f=ns(vec3(t*30.,r*5.,1.))*.6+ns(vec3(q*42.,3.))*.4; b*=.62+.7*f; ro=.62+.2*f; n=normalize(n+vec3(0,0,.05)*sin(r*95.)); }
    if(kind==3){ float w=sin(vl.z*260.); n=normalize(n+vec3(0,0,1)*w*.35); a*=.75+.25*w; }
    vec3 ks=mix(vec3(.045),b,metal), kd=b*(1.-metal);
    float sh=flip>0.?shade(vp+n*.012):1., nl=max(dot(n,KEY),0.), nv=max(dot(n,v),.02);
    vec3 r=reflect(-v,n), h=normalize(v+KEY); float nh=max(dot(n,h),0.), al=ro*ro, dd=nh*nh*(al*al-1.)+1.;
    vec3 fr=ks+(max(vec3(1.-ro),ks)-ks)*pow(1.-nv,5.);
    vec3 dif=mix(vec3(.05,.058,.085),vec3(.22,.25,.33),n.y*.5+.5)
      + vec3(1.45,1.5,1.6)*nl*sh
      + vec3(.16,.32,.60)*(.38+.6*beat)*max(dot(n,normalize(vec3(-1.,.15,.10))),0.)
      + vec3(.62,.17,.20)*(.32+.85*beat)*max(dot(n,normalize(vec3(1.,.10,.05))),0.);
    vec3 c=kd*dif*a + env(r,ro,beat)*fr*mix(a,1.,.25)*(.55+.45*sh) + fr*nl*sh*min(al*al/(3.14*dd*dd),14.)*.5;
    c+=b*lift;
    if(joined>.01&&kind!=7){                                 // light spilling from the ring and horn once it is playing
      float d=abs(length(vl.xy-vec2(0.,${WY.toFixed(2)}))-.86);
      c+=(b+.05)*vec3(1.,.20,.24)*(.15+3.0*beat)*exp(-d*7.)*smoothstep(${(B - .5).toFixed(2)},${B.toFixed(2)},vl.z)*joined;
      vec2 e=(vl.xy-vec2(0.,${HY.toFixed(2)}))/vec2(.9,.36); c+=(b+.06)*vec3(.10,.48,1.)*(.12+3.2*treble)*exp(-dot(e,e)*1.6)*smoothstep(${(B - .75).toFixed(2)},${B.toFixed(2)},vl.z)*joined;
    }
    c=c*1.25; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); o=vec4(pow(clamp(c,0.,1.),vec3(1./1.9)),op);
  }`;
  const DEPTH_FS = FS + `void main(){}`;
  const QUAD_VS = V + `void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,1.,1.); }`;
  const BG_FS = FS + BG + `out vec4 o; void main(){ o=vec4(back(gl_FragCoord.xy)+dz(gl_FragCoord.xy),1); }`;
  const FLOOR_VS = V + `uniform mat4 VP; out vec3 p; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; p=vec3(c.x*40.,0.,c.y*30.-14.); gl_Position=VP*vec4(p,1); }`;
  const FLOOR_FS = FS + BG + SHADOW + `in vec3 p; uniform float joined, treble; uniform vec3 front; out vec4 o;
  void main(){ float sh=shade(p), r=length(p.xz); vec3 c=back(gl_FragCoord.xy)*mix(.42,1.,sh);
    c*=1.-.6*joined*exp(-max(max(abs(p.x)-1.,abs(p.z)-1.),0.)*5.);
    float f=length(p.xz-front.xz*1.5); c+=(vec3(.62,.10,.13)*bass+vec3(.03,.13,.30)*treble)*joined*exp(-f*f*.42)*.55;
    o=vec4(c+dz(gl_FragCoord.xy),max(mix(.72,1.,smoothstep(2.,7.,r)),smoothstep(.17,.02,gl_FragCoord.y/view.y))); }`;
  // the floor of light: every bass hit in the last few seconds is still travelling outwards
  const DOT_VS = V + `uniform mat4 VP; uniform vec3 grid; uniform float px, time, treble, amp, joined; uniform highp sampler2D hist; uniform vec4 view; out vec4 c;
  float at(float t){ float x=clamp(t*60.,0.,${HIST - 2}.); int i=int(x); return mix(texelFetch(hist,ivec2(i,0),0).r,texelFetch(hist,ivec2(i+1,0),0).r,fract(x)); }
  void main(){
    float nx=grid.x; vec2 g=vec2(mod(float(gl_VertexID),nx),floor(float(gl_VertexID)/nx)); g.x+=.5*mod(g.y,2.);
    vec3 p=vec3((g.x-nx*.5)*grid.z,0.,(grid.y*.30-g.y)*grid.z*.92); float r=length(p.xz);
    float w=at(max(r-1.,0.)/5.2)/(1.+r*.10), calm=.5+.5*sin(r*1.7-time*1.1), n=fract(sin(dot(g,vec2(12.9,78.2)))*43758.5);
    float tw=treble*step(.86,fract(n+floor(time*14.)*.37));
    p.y=.02+w*.62*smoothstep(.9,2.2,r)+calm*.045*amp; vec4 q=VP*vec4(p,1); gl_Position=q;
    float e=clamp(w*1.25,0.,1.); vec3 col=mix(vec3(.16,.36,.62),vec3(1.,.36,.40),smoothstep(.12,.62,e));
    vec2 uv=q.xy/q.w*.5+.5; float k=(.16+.20*calm*amp+1.5*e+1.3*tw)*smoothstep(17.,5.,r)*smoothstep(.02,.16,uv.y)*(view.x>view.y?smoothstep(view.z-.36,view.z-.16,uv.x):mix(.35,1.,smoothstep(.30,.50,uv.x)));
    c=vec4(col+tw*vec3(.4,.6,.8),k); gl_PointSize=min(px*(1.+1.1*e+.8*tw)/q.w,26.);
  }`;
  const DOT_FS = FS + `in vec4 c; out vec4 o; void main(){ vec2 d=gl_PointCoord*2.-1.; float r=dot(d,d); if(r>1.) discard; o=vec4(c.rgb*c.a*(exp(-r*5.)*1.15+.22*(1.-r)),1); }`;
  const RING_FS = FS + `in vec3 vl; in vec3 vp, vn; in float ao; uniform vec3 glow; out vec4 o; void main(){ o=vec4(glow*ao,1); }`;

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  }
  let P;
  try {
    P = { mesh: program(MESH_VS, MESH_FS), depth: program(MESH_VS, DEPTH_FS), bg: program(QUAD_VS, BG_FS), floor: program(FLOOR_VS, FLOOR_FS), dots: program(DOT_VS, DOT_FS), ring: program(MESH_VS, RING_FS) };
  } catch (e) { console.error(e); section.classList.add('no-webgl'); return null; }

  /* ── Modelling tools ── */
  const TAU = Math.PI * 2, range = n => Array.from({ length: n + 1 }, (_, i) => i / n);
  const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const pow = (x, p) => Math.sign(x) * Math.pow(Math.abs(x), p);
  // surface from a function (u,v) -> point; info gives [ambient shade, pump]
  function surf(us, vs, fn, info = () => [1, 0]) {
    const v = [], idx = [], e = 4e-4, w = us.length, sub = (a, b) => a.map((x, i) => x - b[i]);
    for (const b of vs) for (const a of us) {
      const p = fn(a, b), du = sub(fn(a + e, b), fn(a - e, b)), dv = sub(fn(a, Math.min(b + e, 1)), fn(a, Math.max(b - e, 0)));
      let n = cross(du, dv); if (Math.hypot(...n) < 1e-11) { const c = b < .5 ? b + .02 : b - .02; n = cross(sub(fn(a + e, c), fn(a - e, c)), sub(fn(a, c + e), fn(a, c - e))); if (Math.hypot(...n) < 1e-12) n = [0, 0, 1]; }
      v.push(...p, ...norm(n), ...info(a, b, p));
    }
    for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < w - 1; i++) { const k = j * w + i; idx.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); }
    return { v, idx };
  }
  function merge(list) { const v = [], idx = []; for (const m of list) { const o = v.length / 8; for (const x of m.v) v.push(x); for (const i of m.idx) idx.push(i + o); } return { v, idx }; }
  // profile with softened corners: points [radius, z]
  function soften(pts, r = .012) {
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), ra = Math.min(r, la * .45), rc = Math.min(r, lc * .45);
      const s = [b[0] + (a[0] - b[0]) * ra / la, b[1] + (a[1] - b[1]) * ra / la], t = [b[0] + (c[0] - b[0]) * rc / lc, b[1] + (c[1] - b[1]) * rc / lc];
      for (const k of [0, .33, .67, 1]) out.push([0, 1].map(j => (1 - k) * (1 - k) * s[j] + 2 * k * (1 - k) * b[j] + k * k * t[j]));
    }
    out.push(pts[pts.length - 1]); return out;
  }
  function follow(pts) { const n = pts.length - 1; return b => { const x = Math.min(Math.max(b, 0), 1) * n, i = Math.min(Math.floor(x), n - 1), f = x - i; return [pts[i][0] * (1 - f) + pts[i + 1][0] * f, pts[i][1] * (1 - f) + pts[i + 1][1] * f]; }; }
  function lathe(pts, cy, o = {}) {
    const p = o.raw ? pts : soften(pts, o.r), f = follow(p), k = o.n || 72;
    return surf(range(k), range(p.length - 1), (a, b) => { const [r, z] = f(b); return [r * Math.cos(a * TAU) + (o.x || 0), cy + r * Math.sin(a * TAU), z]; }, o.info);
  }
  function rod(a, b, r, n = 8) {
    const d = norm(b.map((x, i) => x - a[i])), x = norm(cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), y = cross(d, x);
    return surf(range(n), [0, 1], (u, v) => { const c = Math.cos(u * TAU) * r, s = Math.sin(u * TAU) * r; return [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * v + x[i] * c + y[i] * s); });
  }
  // rounded rectangle, exact arcs and straights
  function rrect(hw, hh, r) { return a => { a = ((a % 1) + 1) % 1 * 8; const i = Math.floor(a), f = a - i, q = i >> 1, cx = [1, -1, -1, 1][q] * (hw - r), cy = [1, 1, -1, -1][q] * (hh - r);
    if (i % 2 === 0) { const t = (q + f) * Math.PI / 2; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; }
    const t = (q + 1) * Math.PI / 2, nx = [1, -1, -1, 1][(q + 1) % 4] * (hw - r), ny = [1, 1, -1, -1][(q + 1) % 4] * (hh - r), c = [r * Math.cos(t), r * Math.sin(t)]; return [cx + c[0] + (nx - cx) * f, cy + c[1] + (ny - cy) * f]; }; }
  const arcs = []; for (let q = 0; q < 4; q++) { for (let k = 0; k <= 7; k++) arcs.push((q * 2 + k / 7) / 8); } arcs.push(1);

  /* ── The speaker, part by part ── */
  const CW = 1.10, CH = 1.75;                                    // cabinet half width and half height
  function cabinet() {
    const prof = soften([[.30, -1.0], [.0, -1.0], [.0, -.12], [.0, 1.0], [.052, 1.0], [.052, B - .01]], .06), f = follow(prof);
    const shell = surf(arcs, range(prof.length - 1), (a, b) => { const [ins, z] = f(b), t = Math.max(0, -.12 - z) * .30, p = rrect(CW - ins - t, CH - ins, Math.max(.20 - ins * .7, .03))(a); return [p[0], CH + p[1], z]; });
    const backp = surf([0, 1], [0, 1], (a, b) => [(a * 2 - 1) * -.62, CH + (b * 2 - 1) * 1.5, -1.0]);
    const plate = (cy, hh, hole) => surf(range(96), [0, 1], (a, b) => {
      const t = a * TAU, c = Math.cos(t), s = Math.sin(t), k = Math.min(1.06 / Math.max(Math.abs(c), 1e-4), hh / Math.max(Math.abs(s), 1e-4)), h = hole(t);
      return [h[0] + (c * k - h[0]) * b, cy + h[1] + (s * k - h[1]) * b, B]; });
    const mid = 2.12, low = plate((mid + .05) / 2, (mid - .05) / 2, t => [.86 * Math.cos(t), WY - (mid + .05) / 2 + .86 * Math.sin(t)]);
    const top = plate((3.45 + mid) / 2, (3.45 - mid) / 2, t => { const q = [.84 * pow(Math.cos(t), .45), .33 * pow(Math.sin(t), .45)]; return [q[0], HY - (3.45 + mid) / 2 + q[1]]; });
    const feet = [-1, 1].flatMap(x => [-1, 1].map(z => { const m = lathe([[0, 0], [.10, 0], [.10, .06], [0, .06]], 0, { n: 20 }); for (let i = 0; i < m.v.length; i += 8) { const [a, b, c, d, e, g] = m.v.slice(i, i + 6); m.v.splice(i, 6, a + x * .85, c - .055, b + z * .8, d, g, e); } return m; }));
    return merge([shell, backp, low, top, ...feet]);
  }
  const inside = () => merge([
    lathe([[.86, B], [.86, -.6], [0, -.6]], WY, { raw: 1, info: (a, b) => [.5 * (1 - b), 0] }),
    surf(range(48), [0, 1], (a, b) => [.84 * pow(Math.cos(a * TAU), .45) * (1 - b * .4), HY + .33 * pow(Math.sin(a * TAU), .45) * (1 - b * .4), B - b * 1.1], (a, b) => [.5 * (1 - b), 0]),
    surf([0, 1], [0, 1], (a, b) => [(a - .5) * 1.1, HY + (b - .5) * .5, B - 1.1], () => [0, 0])]);
  const HZ = .36, HH = 2.72;                                     // side handle position
  const handle = () => surf(range(48), [0, .5, .8, 1], (a, b) => [CW + .004, HH + .13 * pow(Math.sin(a * TAU), .4) * b, HZ + .34 * pow(Math.cos(a * TAU), .4) * b], (a, b) => [.12 + .5 * b, 0]);
  const bar = () => surf(range(24), range(20), (a, b) => { const q = a * TAU, z = (b * 2 - 1) * .27, e = Math.pow(Math.abs(b * 2 - 1), 6); return [CW + .028 * (1 - e) + .022 * Math.cos(q), HH + .036 * Math.sin(q), HZ + z]; });
  const Z = d => B + d;
  const horn = () => {
    const sec = (a, b) => { const e = Math.pow(b, 1.9), t = a * TAU, k = 1 - .60 * Math.min(1, b * 1.6), x = .13 + (.80 - .13) * (Math.pow(b, 1.45) * .75 + e * .25), y = .13 + (.30 - .13) * e; return [x * pow(Math.cos(t), k), HY + y * pow(Math.sin(t), k), Z(-.62 + .67 * b)]; };
    const flare = surf(range(96), range(18), sec, (a, b) => [.12 + .88 * Math.pow(b, .8), 0]);
    const lip = surf(range(96), range(8), (a, b) => { const g = [[0, .05], [.02, .058], [.10, .058], [.118, .052], [.125, .035], [.125, 0], [.10, -.005], [.02, -.02], [0, -.05]], f = follow(g)(b), t = a * TAU; return [(.80 + f[0]) * pow(Math.cos(t), .40), HY + (.30 + f[0]) * pow(Math.sin(t), .40), Z(f[1])]; });
    const skin = surf(range(64), range(12), (a, b) => { const p = sec(a, 1 - b); return [p[0] * 1.05, HY + (p[1] - HY) * 1.08, p[2] - .02]; }, () => [.8, 0]);
    return merge([flare, lip, skin]);
  };
  const driver = () => lathe([[0, Z(-.60)], [.16, Z(-.60)], [.16, Z(-.66)], [.33, Z(-.66)], [.33, Z(-.74)], [.36, Z(-.74)], [.36, Z(-.90)], [.33, Z(-.90)], [.33, Z(-.98)], [.12, Z(-.98)], [0, Z(-.98)]], HY, { r: .02 });
  const magnet = () => lathe([[.10, Z(-.70)], [.10, Z(-.555)], [.155, Z(-.555)], [.155, Z(-.70)], [.185, Z(-.70)], [.185, Z(-.56)], [.60, Z(-.56)], [.60, Z(-.87)], [.0, Z(-.87)]], WY, { r: .03 });
  const plates = () => merge([lathe([[.185, Z(-.545)], [.50, Z(-.545)], [.50, Z(-.575)]], WY, { r: .008 }), lathe([[.52, Z(-.86)], [.52, Z(-.92)], [.10, Z(-.92)], [.10, Z(-.80)]], WY, { r: .01 })]);
  function basket() {
    const ribs = [
      lathe([[.80, Z(-.03)], [.80, Z(.035)], [.965, Z(.035)], [.965, Z(-.005)], [.86, Z(-.03)], [.80, Z(-.03)]], WY, { r: .008 }),
      lathe([[.44, Z(-.46)], [.50, Z(-.46)], [.52, Z(-.54)], [.20, Z(-.54)], [.20, Z(-.51)], [.42, Z(-.51)], [.44, Z(-.46)]], WY, { r: .01 })];
    for (let i = 0; i < 6; i++) {
      const c = (i + .5) / 6 * TAU, path = follow([[.835, Z(-.02)], [.80, Z(-.16)], [.66, Z(-.33)], [.49, Z(-.48)]]);
      ribs.push(surf([0, .2, .4, .6, .8, 1], range(12), (a, b) => { const [r, z] = path(b), w = .17 - .05 * Math.sin(b * Math.PI), q = a * TAU, y = Math.cos(q) * w, d = Math.sin(q) * .028, R = r + d; return [Math.cos(c) * R - Math.sin(c) * y * r / .7, WY + Math.sin(c) * R + Math.cos(c) * y * r / .7, z + d * .4]; }));
    }
    return merge(ribs);
  }
  const former = () => lathe([[.168, Z(-.28)], [.172, Z(-.28)], [.172, Z(-.45)], [.168, Z(-.45)], [.168, Z(-.28)]], WY, { raw: 1, info: () => [1, 1] });
  const coil = () => lathe([[.166, Z(-.45)], [.184, Z(-.45)], [.184, Z(-.64)], [.166, Z(-.64)], [.166, Z(-.45)]], WY, { raw: 1, info: () => [1, 1] });
  const spider = () => { const pts = []; for (let i = 0; i <= 70; i++) { const k = i / 70; pts.push([.172 + .268 * k, Z(-.43) + Math.sin(k * TAU * 6) * .016 * Math.sin(k * Math.PI)]); } return lathe(pts, WY, { raw: 1, info: (a, b) => [1, 1 - b] }); };
  const cone = () => { const pts = []; for (let i = 0; i <= 26; i++) { const k = i / 26; pts.push([.172 + .488 * k, Z(-.33 + .325 * Math.pow(k, .74))]); } return lathe(pts, WY, { raw: 1, info: (a, b) => [.45 + .55 * b, 1] }); };
  const surround = () => { const pts = [[.655, Z(-.008)]]; for (let i = 0; i <= 16; i++) { const t = Math.PI * (1 - i / 16); pts.push([.74 + .07 * Math.cos(t), Z(.0 + .068 * Math.sin(t))]); } pts.push([.835, Z(.0)]); return lathe(pts, WY, { raw: 1, info: (a, b) => [1, 1 - b] }); };
  const cap = () => { const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14 * 1.15; pts.push([.235 * Math.sin(t) / Math.sin(1.15), Z(-.255 + .16 * (Math.cos(t) - Math.cos(1.15)) / (1 - Math.cos(1.15)))]); } return lathe(pts, WY, { raw: 1, info: () => [1, 1] }); };
  const trim = () => lathe([[.835, Z(.035)], [.835, Z(.085)], [.850, Z(.085)], [.850, Z(.066)], [.872, Z(.066)], [.872, Z(.095)], [.985, Z(.085)], [.985, Z(.035)]], WY, { r: .008 });
  const led = () => lathe([[.850, Z(.069)], [.872, Z(.069)]], WY, { raw: 1 });
  const bolts = () => merge(Array.from({ length: 8 }, (_, i) => { const t = (i + .5) / 8 * TAU, x = .928 * Math.cos(t), y = WY + .928 * Math.sin(t);
    return merge([lathe([[0, Z(.128)], [.018, Z(.128)], [.018, Z(.112)], [.022, Z(.128)], [.034, Z(.128)], [.036, Z(.09)], [.0, Z(.09)]], y, { x, n: 6, raw: 1 }), lathe([[.013, Z(.09)], [.013, Z(-.10)]], y, { x, n: 8, raw: 1 })]); }));
  const bow = x => .985 + .10 * (1 - (x / CW) * (x / CW));
  const face = rrect(CW - .070, CH - .070, .15);
  const grille = () => merge([
    surf(arcs, [0, .25, .5, .7, .85, .94, .975, 1], (a, b) => { const p = face(a); return [p[0] * b, CH + p[1] * b, bow(p[0] * b)]; }, (a, b) => [b, 0]),
    surf(arcs, [0, .3, 1], (a, b) => { const p = face(a); return [p[0], CH + p[1], bow(p[0]) - .10 * b]; }, () => [1, 0])]);
  const seam = () => { const g = rrect(CW - .050, CH - .050, .165), h = rrect(CW - .068, CH - .068, .152); return surf(arcs, [0, 1], (a, b) => { const p = b ? h(a) : g(a); return [p[0], CH + p[1], .992]; }); };
  function amplifier() {                                         // kept simple: a finned aluminium module in the back
    const f = follow(soften([[.64, -1.02], [0, -1.02], [0, -.62], [.64, -.62]], .02)), list = [surf(arcs, range(14), (a, b) => { const [ins, z] = f(b), k = 1 - ins / .66, p = rrect(.66 * k, 1.15 * k, .08 * k)(a); return [p[0], CH + p[1], z]; })];
    for (let i = 0; i < 9; i++) { const x = (i - 4) * .125, path = follow([[-1, 0], [-1, 1], [1, 1], [1, 0]]); list.push(surf([0, .33, .34, .66, .67, 1], [0, 1], (a, b) => { const q = path(a); return [x + q[0] * .022, CH + (b * 2 - 1) * .92, -1.0 - q[1] * .16]; }), surf([0, 1], [0, 1], (a, b) => [x + (a * 2 - 1) * .022, CH + .92, -1.0 - b * .16])); }
    return merge(list);
  }
  const ASPECT = 256 / 299;                                      // logo width / height
  const logoSide = () => surf([0, 1], [0, 1], (a, b) => [CW + .006, 1.62 + (.5 - b) * .92, HZ + (.5 - a) * .92 * ASPECT], (a, b) => [a, b]);

  function upload(m) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 32, o); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.idx), gl.STATIC_DRAW);
    gl.bindVertexArray(null); return { vao, count: m.idx.length };
  }
  // where each part flies to (out = forwards, up), and the order it snaps home (0 first)
  const part = (mesh, look, out, up, order) => ({ ...upload(mesh), metal: 0, rough: .5, kind: 0, glow: [0, 0, 0], out, up, order, e: 1, ...look });
  const BLACK = { base: [.018, .019, .024], rough: .42, kind: 1 }, STEEL = { base: [.62, .65, .70], metal: 1, rough: .26 }, CAST = { base: [.20, .215, .25], metal: 1, rough: .42 };
  const parts = [
    part(cabinet(), BLACK, -1.15, 0, 0), part(inside(), { base: [.015, .017, .022], rough: .9 }, -1.15, 0, 0), part(handle(), { base: [.008, .009, .012], rough: .7 }, -1.15, 0, 0), part(bar(), { base: [.05, .055, .065], rough: .35 }, -1.15, 0, 0),
    part(amplifier(), { base: [.17, .18, .21], metal: 1, rough: .42 }, -2.15, 0, 1),
    part(driver(), { ...CAST, base: [.30, .32, .37] }, 1.10, .10, 1), part(horn(), { base: [.030, .033, .042], rough: .25 }, 1.85, .10, 2),
    part(magnet(), { base: [.045, .046, .052], metal: .2, rough: .42 }, 1.05, 0, 1), part(plates(), STEEL, 1.05, 0, 1),
    part(basket(), CAST, 1.42, 0, 2),
    part(former(), { base: [.62, .30, .07], rough: .30 }, 2.16, 0, 3), part(coil(), { base: [.95, .42, .20], metal: 1, rough: .28, kind: 3 }, 2.16, 0, 3),
    part(spider(), { base: [.55, .34, .10], rough: .75 }, 2.36, 0, 4),
    part(cone(), { base: [.085, .092, .110], rough: .6, kind: 2 }, 2.54, 0, 5), part(surround(), { base: [.020, .021, .026], rough: .38 }, 2.54, 0, 5),
    part(cap(), { base: [.045, .048, .058], rough: .25 }, 2.92, 0, 6),
    part(trim(), { base: [.10, .108, .13], metal: 1, rough: .30 }, 2.86, 0, 7), part(led(), { kind: 5, led: .55 }, 2.86, 0, 7), part(bolts(), STEEL, 3.02, 0, 8),
    part(seam(), { kind: 5, led: 1 }, -1.15, 0, 0),
    part(logoSide(), { kind: 7, base: [1, 1, 1], rough: .45, clear: 1 }, -1.15, 0, 0),
    part(grille(), { kind: 6, base: [.055, .060, .072], metal: .85, rough: .34, clear: 1 }, 3.42, 0, 9)];
  const ringMesh = upload(surf(range(96), [0, .5, 1], (a, b) => [(1 + (b - .5) * .10) * Math.cos(a * TAU), (1 + (b - .5) * .10) * Math.sin(a * TAU), 0], (a, b) => [b === .5 ? 1 : 0, 0]));
  const LABELS = [['Amplifier', [0, 2.9, -.9], 4, -1], ['Cabinet', [-.3, 3.5, .3], 0, -1], ['Horn', [0, HY + .40, B], 6, -1], ['Magnet', [0, WY - .60, B - .72], 7, 1], ['Woofer', [0, WY - .82, B], 13, 1], ['Grille', [0, 3.44, 1.0], 21, -1]]
    .map(([text, at, i, dir]) => { const el = document.createElement('span'); el.textContent = text; el.className = dir < 0 ? 'up' : 'down'; labelsEl.append(el); return { el, at, p: parts[i] }; });

  /* ── Shadow map and wave history ── */
  const SZ = 1024, smTex = gl.createTexture(), smFbo = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, smTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SZ, SZ);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, smFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, smTex, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const hist = new Float32Array(HIST), histTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, histTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, HIST, 1);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  const logoTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, logoTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  const logoImg = new Image(); logoImg.onload = () => { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, logoTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, logoImg); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const a = gl.getExtension('EXT_texture_filter_anisotropic'); if (a) gl.texParameterf(gl.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, 8); gl.activeTexture(gl.TEXTURE0); if (!running) draw(); };
  const emptyVao = gl.createVertexArray();

  /* ── Matrices (column major) ── */
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  function look(pos, F, U0) { const R = norm(cross(F, U0)), U = cross(R, F), d = a => -(a[0] * pos[0] + a[1] * pos[1] + a[2] * pos[2]); return [R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, d(R), d(U), -d(F), 1]; }
  const SM = (() => { const L = norm([-.5, 1, .8]), pos = L.map(v => v * 12); pos[1] += 1.2; const s = 1 / 5.4, n = 3, f = 22; return mul([s, 0, 0, 0, 0, s, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1], look(pos, L.map(v => -v), [0, 1, 0])); })();

  /* ── State ── */
  let W = 1, H = 1, dpr = 1, S = null, clock = 0, on = false, since = 0, bass = 0, treble = 0, last = 0, acc = 0, kickHold = 0, rings = [], small = false, quality = 1;
  const ptr = { x: 0, sx: 0, y: 0, sy: 0, over: false };
  const ASSEMBLE = 1.25, ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * t * (t * (6 * t - 15) + 10), mix = (a, b, t) => a + (b - a) * t;
  const snapAt = o => .22 + (o / 9) * (ASSEMBLE - .27);           // moment each part lands
  function spread(p) {
    if (on) { const land = snapAt(p.order), t = (since - (land - .42)) / .42; return t <= 0 ? 1 : t >= 1 ? 0 : 1 - t * t * t; }
    const t = (since - (9 - p.order) * .035) / .9; if (t <= 0) return 0; if (t >= 1) return 1; const u = t - 1; return 1 + 2.1 * u * u * u + 1.1 * u * u;
  }
  function resize() {
    const r = canvas.getBoundingClientRect(), s = spot.getBoundingClientRect(); if (!r.width) return;
    W = r.width; H = r.height; small = W <= 768; dpr = Math.min(devicePixelRatio || 1, small ? 3 : 2) * quality;
    const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    S = { x: s.left - r.left + s.width / 2, y: s.top - r.top + s.height / 2, w: s.width, h: s.height };
  }

  function step(dt) {
    clock += dt; since += dt;
    for (const p of parts) p.e = spread(p);
    let [l, t] = player.levels(); if (on && since < ASSEMBLE - .05) l = 0;
    bass = Math.max(l, bass * Math.exp(-dt * 9)); treble = Math.max(t, treble * Math.exp(-dt * 14));
    if (bass > .50 && last <= .50 && clock > kickHold) { kickHold = clock + .22; rings.push(clock); if (rings.length > 5) rings.shift(); }
    last = bass; acc += dt;
    while (acc >= 1 / 60) { acc -= 1 / 60; hist.copyWithin(1, 0); hist[0] = still ? 0 : bass; }
    const k = 1 - Math.exp(-dt * 4); ptr.sx += ((ptr.over ? ptr.x : 0) - ptr.sx) * k; ptr.sy += ((ptr.over ? ptr.y : 0) - ptr.sy) * k;
  }

  function draw() {
    if (!S) return;
    const e = parts.reduce((s, p) => s + p.e, 0) / parts.length, joined = Math.max(0, 1 - e * 6), apart = Math.min(1, Math.max(0, e));
    // the turntable only moves while the speaker is apart; once it lands it stands still
    const yaw = -(mix(.56, .84, apart) + apart * ((still ? 0 : Math.sin(clock * .35) * .07) + ptr.sx * .22)), cy = Math.cos(yaw), sy = Math.sin(yaw), zc = (small ? .50 : .70) * apart, lift = apart * (.42 + (still ? 0 : Math.sin(clock * .9) * .035));
    const scale = Math.min(S.w / mix(3.5, small ? 5.9 : 6.5, apart), S.h / mix(4.15, 4.9, apart)), f = scale * DIST;
    const F = [0, -Math.sin(PITCH), -Math.cos(PITCH)], tgt = [0, mix(1.62, 1.95, apart), 0], cam = tgt.map((v, i) => v - F[i] * DIST);
    const n = 2, far = 60, cx = S.x / W * 2 - 1, cyy = 1 - S.y / H * 2;
    const VP = mul([2 * f / W, 0, 0, 0, 0, 2 * f / H, 0, 0, -cx, -cyy, -(far + n) / (far - n), -1, 0, 0, -2 * far * n / (far - n), 0], look(cam, F, [0, 1, 0]));
    const at = (p, x, y, z) => { y += p.up * p.e + lift; z += p.out * p.e * (small ? .60 : 1) - zc; return [cy * x + sy * z, y, -sy * x + cy * z]; };
    const matrix = p => { const o = at(p, 0, 0, 0); return [cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, ...o, 1]; };
    for (const p of parts) p.M = matrix(p);
    const pump = bass * .115 + Math.sin(clock * 74) * bass * .018, view = [canvas.width, canvas.height, S.x / W, 1 - S.y / H], front = [sy, 0, cy];
    const meshes = (pr, extra) => { gl.uniform1f(pr.u.pump, pump); for (const p of parts) { if (p.clear) { if (!extra) continue; gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); if (p.kind === 7) gl.uniform1f(pr.u.pump, 0); } gl.uniformMatrix4fv(pr.u.M, false, p.M); extra && extra(p); gl.bindVertexArray(p.vao); gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_INT, 0); if (p.clear) { gl.disable(gl.BLEND); gl.uniform1f(pr.u.pump, pump); } } };

    // shadow
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.bindFramebuffer(gl.FRAMEBUFFER, smFbo); gl.viewport(0, 0, SZ, SZ); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(P.depth.p); gl.uniformMatrix4fv(P.depth.u.VP, false, SM); gl.uniform1f(P.depth.u.flip, 1); meshes(P.depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT); gl.bindTexture(gl.TEXTURE_2D, smTex);

    // backdrop
    gl.depthMask(false); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(emptyVao);
    gl.useProgram(P.bg.p); gl.uniform4fv(P.bg.u.view, view); gl.uniform1f(P.bg.u.bass, bass); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true); gl.enable(gl.DEPTH_TEST);

    // reflection in the floor, the floor over it, then the real thing
    const u = P.mesh.u, body = flip => { gl.useProgram(P.mesh.p); gl.uniformMatrix4fv(u.VP, false, VP); gl.uniformMatrix4fv(u.SM, false, SM); gl.uniform1i(u.sm, 0); gl.uniform1i(u.logo, 2); gl.uniform1i(u.lite, small ? 1 : 0); gl.uniform3fv(u.cam, cam); gl.uniform1f(u.flip, flip); gl.uniform1f(u.beat, bass); gl.uniform1f(u.treble, treble); gl.uniform1f(u.joined, joined);
      meshes(P.mesh, p => { gl.uniform3fv(u.base, p.base || [0, 0, 0]); gl.uniform1f(u.metal, p.metal); gl.uniform1f(u.rough, p.rough); gl.uniform1i(u.kind, p.kind);
        const g = (.45 + joined * .55 + bass * 3.2) * (p.led || 1); gl.uniform3f(u.glow, 1.0 * g, .24 * g, .28 * g); }); };
    body(-1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.bindVertexArray(emptyVao);
    const q = P.floor.u; gl.useProgram(P.floor.p); gl.uniformMatrix4fv(q.VP, false, VP); gl.uniformMatrix4fv(q.SM, false, SM); gl.uniform1i(q.sm, 0); gl.uniform4fv(q.view, view); gl.uniform1f(q.bass, bass); gl.uniform1f(q.treble, treble); gl.uniform1f(q.joined, joined); gl.uniform3fv(q.front, front); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    body(1);

    // light: dots and air rings
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, histTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, HIST, 1, gl.RED, gl.FLOAT, hist);
    const d = P.dots.u, gap = small ? .30 : .20, nx = small ? 72 : 170, nz = small ? 56 : 92; gl.bindVertexArray(emptyVao); gl.useProgram(P.dots.p);
    gl.uniformMatrix4fv(d.VP, false, VP); gl.uniform3f(d.grid, nx, nz, gap); gl.uniform1f(d.px, f * dpr * (small ? .12 : .085)); gl.uniform1f(d.time, still ? 0 : clock); gl.uniform1f(d.treble, treble * .8); gl.uniform1f(d.amp, 1); gl.uniform1i(d.hist, 1); gl.uniform4fv(d.view, view); gl.drawArrays(gl.POINTS, 0, nx * nz);
    gl.useProgram(P.ring.p); gl.uniformMatrix4fv(P.ring.u.VP, false, VP); gl.uniform1f(P.ring.u.flip, 1); gl.uniform1f(P.ring.u.pump, 0); gl.bindVertexArray(ringMesh.vao);
    for (const t0 of rings) { const t = (clock - t0) / .75; if (t >= 1 || still) continue; const z = B + .2 + t * 2.7, s = .80 + t * .75, k = (1 - t) * (1 - t) * .42 * joined;
      gl.uniformMatrix4fv(P.ring.u.M, false, [cy * s, 0, -sy * s, 0, 0, s, 0, 0, sy, 0, cy, 0, sy * z, WY, cy * z, 1]); gl.uniform3f(P.ring.u.glow, k * mix(1, .35, t), k * mix(.42, .62, t), k * mix(.48, 1, t)); gl.drawElements(gl.TRIANGLES, ringMesh.count, gl.UNSIGNED_INT, 0); }
    gl.depthMask(true); gl.disable(gl.BLEND);

    // part names while it is apart
    const show = small || apart < .97 ? 0 : 1; labelsEl.style.opacity = show;
    if (show) for (const l of LABELS) { const w = at(l.p, ...l.at), c = [0, 1, 3].map(r => VP[r] * w[0] + VP[4 + r] * w[1] + VP[8 + r] * w[2] + VP[12 + r]); l.el.style.transform = `translate(${((c[0] / c[2] * .5 + .5) * W).toFixed(1)}px,${((.5 - c[1] / c[2] * .5) * H).toFixed(1)}px)`; }
  }

  /* ── Input ── */
  section.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); ptr.x = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1)); ptr.y = (e.clientY - r.top) / r.height * 2 - 1; ptr.over = true; if (on) player.tone(ptr.x); }, { passive: true });
  const leave = () => { ptr.over = false; player.tone(0); };
  section.addEventListener('pointerleave', leave); section.addEventListener('pointercancel', leave); section.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') leave(); });
  let lastHit = 0;
  section.addEventListener('click', e => { if (!on || since < ASSEMBLE || e.target.closest('a,button') || performance.now() - lastHit < 350) return; lastHit = performance.now(); player.hit(); });

  /* ── Loop: only while visible ── */
  let running = false, visible = false, prev = 0, slow = 0, frames = 0, tried = 0, settled = false;
  let waited = 0, chase = false;                                     // the parts follow the sound: they wait for the audio to start, then keep to its clock
  function sync(dt) {
    if (!on || !chase) return; const h = player.heard();
    if (h === null || h < 0) { since -= dt; waited += dt; if (waited > 1.5) chase = false; return; }     // no audio at all: carry on without it
    const off = h - (since + dt); since = Math.max(since - dt, since + (Math.abs(off) > .12 ? off : off * .35)); if (since > ASSEMBLE + 1) chase = false;
  }
  function frame(now) {
    if (!visible || document.hidden) { running = false; return; }
    const ms = now - prev; prev = now; sync(Math.min(ms / 1000, .1)); for (let left = Math.min(ms / 1000, .1); left > 0; left -= .0167) step(Math.min(left, .0167)); draw();
    if (ms < 200 && ++frames > 30) { slow = frames < 32 ? ms : slow * .95 + ms * .05; if (frames > 60 && !settled) {
        if (tried && slow > tried * .85) { quality = Math.min(1, quality / .8); settled = true; resize(); }
        else if (slow > 25 && quality > .65) { tried = slow; quality *= .8; frames = 0; resize(); } else settled = true;
      } }
    requestAnimationFrame(frame);
  }
  function wake() { player.pause(!visible || document.hidden); if (visible && !document.hidden && !running) { running = true; prev = performance.now(); frames = 0; slow = 0; requestAnimationFrame(frame); } }
  since = 9; for (const p of parts) p.e = 1;
  new IntersectionObserver(x => { visible = x[x.length - 1].isIntersecting; wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', wake);
  const ro = new ResizeObserver(() => { resize(); if (!running) draw(); }); ro.observe(canvas); ro.observe(spot);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); visible = false; section.classList.add('no-webgl'); });
  resize(); draw(); logoImg.src = LOGO;
  return {
    toggle() { on = !on; since = 0; waited = 0; chase = on; if (on) player.start(ASSEMBLE, [...new Set(parts.map(p => p.order))].map(snapAt)); else { player.stop(); } return on; },
  };
}
