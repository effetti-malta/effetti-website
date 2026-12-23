/* Effetti live light show: hand-written WebGL2, no libraries.
   Usage: EffettiStage(sectionElement, canvasElement, (scene, progress) => {}) */
function EffettiStage(section, canvas, onScene = () => {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) { section.classList.add('no-webgl'); return null; }

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MAX = 11;                       // most fixtures drawn at once
  const TRUSS_Y = 5.0, TRUSS_Z = -1.2;  // where the truss hangs (metres)
  const NOZZLE = .36, JET_EVERY = 900, JET_LIFE = 2.7;  // pivot to nozzle tip (m), shortest gap between bursts (ms), burst life (s)
  const DECK_H = .55, DECK_Z = -1.35;   // stage deck: height, and where its front edge sits
  const FOV = Math.tan(18.5 * Math.PI / 180), PITCH = 0.072;

  /* ── Looks ── colours are light colours, spread is the beam width */
  const LOOKS = {
    club:      { colors: [[1, .17, .25], [.10, .46, 1]],               floor: [[.10, .46, 1], [1, .17, .25]], spread: .050, soft: .15, power: 1.0,  gobo: 1,   speed: 1 },
    wedding:   { colors: [[1, .56, .22], [1, .72, .46], [1, .44, .36]], floor: [[1, .50, .24]],                spread: .105, soft: .9,  power: .95,  gobo: 0,   speed: .5 },
    corporate: { colors: [[.62, .82, 1]],                               floor: [[.08, .36, 1]],                spread: .060, soft: .4,  power: .85,  gobo: 0,   speed: .6 },
  };
  const SHOW = [LOOKS.club, LOOKS.wedding, LOOKS.corporate], STAY = 8, MELT = 2.6;   // the scenes take turns: seconds each one runs, seconds to melt into the next
  let look = LOOKS.club, before = LOOKS.club, sceneAge = 1e3, turn = 0;

  /* ── Shaders ── */
  const COMMON = `#version 300 es
  precision highp float; precision highp sampler3D;
  #define MAX ${MAX}
  uniform int N; uniform vec4 P[MAX]; uniform vec4 D[MAX]; uniform vec3 C[MAX];
  uniform float flash;`;

  // Haze, beams, stage floor and its reflection. Beams are solved exactly per pixel (no ray marching).
  const HAZE_FS = COMMON + `
  uniform vec2 res; uniform vec3 cam, camR, camU, camF; uniform float tanF, time, soft, gobo;
  uniform vec4 jets[6], jetD[6]; uniform vec3 mach; uniform sampler3D noise;
  out vec4 o;
  float tx(vec3 p){ p=p*32.-.5; vec3 i=floor(p), f=p-i; return texture(noise,(i+f*f*(3.-2.*f)+.5)/32.).r; }
  const float DH=${DECK_H.toFixed(3)}, DZ=${DECK_Z.toFixed(3)};
  float n3(vec3 p){ return tx(p*.024)*.5 + tx(p*.055+.37)*.32 + tx(p*.13+.71)*.18; }
  float profile(float x){
    float crisp = smoothstep(1.,.72,x)*(.55+.45*sqrt(max(0.,1.-x*x)));
    return mix(crisp, exp(-x*x*2.2), soft) + .10*exp(-x*x*.55);
  }
  vec3 beams(vec3 ro, vec3 rd, float tmax, float detail){
    vec3 sum = vec3(0);
    for(int i=0;i<N;i++){
      vec3 a=D[i].xyz, w=ro-P[i].xyz;
      float b=dot(rd,a), den=max(1.-b*b,.004), dw=dot(rd,w), aw=dot(a,w);
      float t=clamp((b*aw-dw)/den,0.,tmax);
      vec3 v=w+rd*t; float s=dot(v,a);
      if(s<-.05) continue;
      vec3 q=v-a*s; float R=.115+max(s,0.)*P[i].w, x=length(q)/R;
      if(x>4.) continue;
      vec3 p=ro+rd*t;
      float lat=dot(q,normalize(cross(rd,a)+1e-5))/R;
      float shafts=mix(1., .50+1.0*tx(vec3(lat*.17+float(i)*.31,time*.012,s*.004)), detail*(1.-soft*.7));
      float haze=-.05+2.1*n3(p+vec3(time*.22,-time*.05,time*.09));
      float I=(profile(x)+.9*exp(-x*x*9.)*exp(-max(s,0.)*.45))/R*exp(-s*.10)*smoothstep(-.05,.12,s)/sqrt(den+.03);
      sum+=C[i]*D[i].w*I*shafts*haze;
    }
    return sum*.20;
  }
  vec3 lit(vec3 p, float g){            // light landing on a point
    vec3 sum=vec3(0);
    for(int i=0;i<N;i++){
      vec3 a=D[i].xyz, v=p-P[i].xyz; float s=dot(v,a);
      if(s<.05) continue;
      vec3 q=v-a*s; float R=.115+s*P[i].w, x=length(q)/R;
      if(x>3.) continue;
      float pat=1.;
      if(g>.01){
        vec3 u=normalize(cross(a,vec3(0,1,.02))), w=cross(a,u);
        float an=atan(dot(q,w),dot(q,u))+time*.5*(mod(float(i),2.)*2.-1.);
        pat=mix(1.,.30+1.0*smoothstep(-.15,.35,cos(an*7.)*smoothstep(.12,.35,x)+smoothstep(.34,.2,x)),g);
      }
      sum+=C[i]*D[i].w*profile(x)*pat/(R*R)*exp(-s*.1);
    }
    return sum;
  }
  vec3 front(vec3 p){
    float joint=smoothstep(.985,.995,abs(fract(p.x*.5)*2.-1.));
    float edge=smoothstep(DH-.075,DH-.045,p.y)*smoothstep(DH,DH-.035,p.y), low=smoothstep(DH-.15,DH-.128,p.y)*smoothstep(DH-.10,DH-.12,p.y);
    return mix(vec3(.030,.040,.075),vec3(.27,.32,.42),edge+low*.35)*(1.-.7*joint);
  }
  float legGap(vec2 q, float z){ float x=abs(fract(q.x*.5+.5)-.5)*2.; return length(max(abs(vec2(x-.09,q.y-z))-.05,0.)); }
  void main(){
    vec2 uv=gl_FragCoord.xy/res, c=(uv*2.-1.)*vec2(res.x/res.y,1.)*tanF;
    vec3 rd=normalize(camF+camR*c.x+camU*c.y);
    float tf=rd.y<-.001? -cam.y/rd.y : 1e3;
    int hit=tf<60.?1:0;                                   // 1 floor, 2 deck top, 3 deck front
    float tz=(DZ-cam.z)/rd.z, yz=cam.y+rd.y*tz;           // where this ray crosses the deck's front edge
    if(yz<0.){} else if(yz<DH){ if(yz>DH-.15){ tf=tz; hit=3; } }
    else if(rd.y<-.001){ tf=(DH-cam.y)/rd.y; hit=tf<60.?2:0; }
    float tmax=yz<DH? min(tf,tz) : min(tf,30.);
    vec3 L=beams(cam,rd,tmax,1.);
    vec3 bg=mix(vec3(.030,.058,.140),vec3(.020,.036,.092),smoothstep(.2,1.,uv.y));
    vec3 p=cam+rd*tf;
    vec3 room=vec3(0); for(int i=0;i<N;i++) room+=C[i]*D[i].w; room/=float(N);
    if(hit==3){                                           // platform front: aluminium edge over a dark frame
      bg=front(p); float e=bg.g*3.2;
      L+=(lit(p,0.)*.05+room*.10+flash*.25)*(.30+2.2*e);
    } else if(hit>0){
      float near=exp(-tf*.055), rough=tx(vec3(p.xz*vec2(.10,.05),.3))-.5, shade=1.;
      float seam=smoothstep(.985,1.,abs(fract(p.x*.5)*2.-1.))+smoothstep(.985,1.,abs(fract(p.z*.5)*2.-1.));
      if(hit==2) for(int i=0;i<N;i++) if(P[i].y<2.){      // contact shadow under each fixture
        vec2 e=abs(p.xz-(P[i].xz-D[i].xz*.24))-vec2(.20,.14);
        shade*=1.-.85*exp(-length(max(e,0.))*8.);
      }
      if(hit==2) for(int i=0;i<2;i++) shade*=1.-.85*exp(-length(max(abs(p.xz-vec2(mach[i],mach.z))-vec2(.17,.14),0.))*8.);
      if(hit==1){                                         // dark under the platform, contact shadow at every foot
        shade*=1.-.86*smoothstep(DZ+.22,DZ-.30,p.z);
        shade*=1.-.80*exp(-legGap(p.xz,DZ-.10)*7.);
      }
      vec3 G=lit(p,gobo)*.085*(.75+.6*rough)*(1.-.45*min(seam,1.));
      vec3 rr=normalize(vec3(rd.x+rough*.05,-rd.y+rough*.035,rd.z));
      float fr=.26+.6*pow(1.-abs(rd.y),7.), rt=30.;
      if(hit==1){ float t2=(DZ-p.z)/rr.z; vec3 m=p+rr*t2;
        if(t2>0.&&m.y<DH){ rt=t2; if(m.y>DH-.15) bg+=front(m)*.30; } }
      G+=beams(p,rr,rt,0.)*fr*(1.-.5*min(seam,1.));
      L+=G*shade;
      bg=hit==2? vec3(.040,.056,.105)*shade : (mix(bg,vec3(.050,.080,.165),near)+vec3(.02,.03,.05)*rough)*shade;
    }
    // general haze glow so the room feels lit
    float drift=n3(cam+rd*9.+vec3(time*.15,0,0));
    L+=room*(.02+.16*drift)*smoothstep(1.15,.1,abs(uv.y-.42)*1.7);
    L+=flash*vec3(.8,.9,1.)*(.06+.20*drift);
    // CO2 jets. Gas leaves the nozzle fast, slows as it climbs, then billows out and thins.
    for(int k=0;k<6;k++){
      float age=jets[k].z; if(age<0.||age>${JET_LIFE}) continue;
      vec3 p=cam+rd*((jets[k].y-cam.z)/rd.z);
      vec2 v=p.xy-vec2(jets[k].x,jetD[k].x), way=jetD[k].yz;
      float run=max(dot(v,way),0.); v.y+=.030*run*run;                // cold gas is heavy, so the plume sags as it slows
      float y=dot(v,way), dx=dot(v,vec2(way.y,-way.x)); if(y<0.||y>5.||abs(dx)>2.2) continue;   // along and across the jet
      const float TOP=3.3, ON=.65;                                    // reach in metres, seconds the valve is open
      float after=max(age-ON,0.), big=smoothstep(.15,1.9,y);
      float reach=TOP*(1.-exp(-age*4.4))+after*.30;                   // how high the gas has got so far
      float rise=-log(1.-min(y/(TOP+.7+after*.30),.97))/4.4, left=age-rise;   // when the gas at this height left the nozzle
      float push=5.2*(1.-exp(-age*2.1))+age*.22;
      vec3 q=vec3(dx*1.15,y*mix(.75,1.,big)-push,jets[k].w*9.+age*.30);
      float f=tx(q*.060)*.52+tx(q*.135+.3)*.31+tx(q*.32+.6)*.17, bil=smoothstep(.22,.78,f);
      float wd=.042+y*.175+after*.36*(.25+y/TOP);
      float xx=(dx+(f-.5)*(.62*big+.35*after)*(.25+y*.30)-after*.10*sin(jets[k].w*20.))/wd;
      float body=exp(-xx*xx*1.15);
      float soft2=.10+.95*big+after*.5, front=smoothstep(0.,soft2,reach-y+(bil-.5)*.9*big);
      float tail=exp(-max(left-ON,0.)*4.2);
      float puffs=mix(1.,.30+.95*bil,.35+.6*big);
      float dn=body*front*tail*puffs*(1.8-.65*big)*exp(-after*.62)*smoothstep(${JET_LIFE},1.5,age);
      dn=clamp(dn,0.,.93)*(res.x<res.y?.52:1.); if(dn<.003) continue;  // lighter on phones, where it passes behind the text
      vec3 jl=(vec3(.42,.47,.56)+room*.75+lit(p,0.)*.16)*(.45+.85*bil)+flash*vec3(.55)+vec3(.55,.58,.62)*exp(-y*1.5)*step(left,ON);
      L=L*(1.-dn*.55)+jl*dn; bg*=1.-dn*.5;
    }
    vec3 col=1.-(1.-bg)*exp(-L);                               // soft film-like roll-off
    col=mix(vec3(.051,.102,.227),col,smoothstep(.012,.10,uv.y)); // melt into the page colour
    float dz=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
    o=vec4(col+dz/255.,1);
  }`;
  const QUAD_VS = `#version 300 es
  void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,1.,1.); }`;
  const COPY_FS = `#version 300 es
  precision highp float; uniform sampler2D tex; uniform vec2 res; out vec4 o;
  void main(){ float dz=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
    o=vec4(texture(tex,gl_FragCoord.xy/res).rgb+dz/255.,1); }`;

  // Truss and fixtures
  const MESH_VS = COMMON + `
  layout(location=0) in vec3 pos; layout(location=1) in vec3 nor;
  layout(location=2) in vec3 ax; layout(location=3) in vec3 ay; layout(location=4) in vec3 az;
  layout(location=5) in vec3 tr; layout(location=6) in vec4 mat;
  uniform mat4 VP; out vec3 vn, vp, vg; out vec4 vm;
  void main(){
    vec3 p=ax*pos.x+ay*pos.y+az*pos.z+tr; vp=p; vm=mat;
    vn=ax*nor.x/dot(ax,ax)+ay*nor.y/dot(ay,ay)+az*nor.z/dot(az,az);
    vec3 n=normalize(vn), g=vec3(0);
    for(int i=0;i<N;i++){ vec3 l=P[i].xyz+D[i].xyz*.25-p; float d=dot(l,l);
      g+=C[i]*D[i].w*(.35+.65*max(dot(n,l)/sqrt(d+1e-4),0.))/(1.+d*9.); }
    vg=g; gl_Position=VP*vec4(p,1);
  }`;
  const MESH_FS = COMMON + `
  in vec3 vn, vp, vg; in vec4 vm; uniform vec3 cam; out vec4 o;
  void main(){
    if(vm.a>.5){ o=vec4(1.-exp(-(vm.rgb*3.2+.55*dot(vm.rgb,vec3(.33)))),1); return; }
    vec3 n=normalize(vn), v=normalize(cam-vp);
    vec3 key=normalize(vec3(-.35,.8,.5)), rim=normalize(vec3(.4,-.25,-.8));
    float df=max(dot(n,key),0.), sp=pow(max(dot(n,normalize(key+v)),0.),34.);
    float edge=pow(1.-max(dot(n,v),0.),3.);
    vec3 c=vm.rgb*(.10+.42*df)+vm.rgb*vec3(.5,.75,1.1)*edge*.55+sp*vm.rgb*.8;
    c+=vm.rgb*vg*1.9+vg*edge*.35+vm.rgb*flash*(.5+df)*.9;
    o=vec4(1.-exp(-c*1.25),1);
  }`;

  // Lens flare on each fixture that points towards the visitor
  const GLARE_VS = COMMON + `
  uniform mat4 VP; uniform vec3 cam; uniform float aspect; out vec2 q; out vec3 gc; out float gf;
  void main(){
    int i=gl_InstanceID; vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
    vec3 p=P[i].xyz+D[i].xyz*.02; vec3 to=normalize(cam-p);
    float f=max(dot(D[i].xyz,to),0.); gf=.26+.55*f*f+1.3*pow(f,14.)+2.4*pow(f,90.);
    vec4 cp=VP*vec4(p,1); float sz=.42+.25*pow(f,10.);
    cp.xy+=c*vec2(sz*1.7/aspect,sz)*cp.w; gl_Position=cp; q=c*vec2(1.7,1.); gc=C[i]*D[i].w;
  }`;
  const GLARE_FS = `#version 300 es
  precision highp float; in vec2 q; in vec3 gc; in float gf; out vec4 o;
  void main(){
    float r=length(q), fade=smoothstep(1.,.2,r);
    float halo=exp(-r*7.)*.9+exp(-r*26.)*1.6;
    float streak=exp(-abs(q.y)*55.)*exp(-abs(q.x)*2.6)*.38*smoothstep(1.7,.6,abs(q.x));
    vec3 c=gc*(halo*fade+streak*min(gf,1.4))*gf;
    o=vec4(1.-exp(-c),1);
  }`;

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(p, i).name.replace('[0]', '');
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }
  let haze, copy, mesh, glare;
  try {
    haze = program(QUAD_VS, HAZE_FS); copy = program(QUAD_VS, COPY_FS);
    mesh = program(MESH_VS, MESH_FS); glare = program(GLARE_VS, GLARE_FS);
  } catch (e) { console.error(e); section.classList.add('no-webgl'); return null; }

  /* ── Noise used for the drifting haze ── */
  const S = 32, nd = new Uint8Array(S * S * S);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < nd.length; i++) nd[i] = rnd() * 256;
  gl.bindTexture(gl.TEXTURE_3D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, S, S, S, 0, gl.RED, gl.UNSIGNED_BYTE, nd);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  /* ── Shapes: everything is built from tubes, rounded boxes, one turned head and a lens ── */
  function grid(nu, nv, fn) {                  // surface from a function, with smooth normals
    const v = [], idx = [], e = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = i / nu, b = j / nv, p = fn(a, b), q = fn(a + e, b), r = fn(a, Math.min(b + e, 1)), r0 = fn(a, Math.max(b - e, 0));
      const du = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], dv = [r[0] - r0[0], r[1] - r0[1], r[2] - r0[2]];
      let n = [du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]];
      const l = Math.hypot(...n); n = l > 1e-9 ? n.map(x => x / l) : [0, 0, b < .5 ? -1 : 1];
      v.push(...p, ...n);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const k = j * (nu + 1) + i; idx.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1);
    }
    return shape(v, idx);
  }
  function shape(v, idx) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    const inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    for (let i = 0; i < 5; i++) {
      gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, i < 4 ? 3 : 4, gl.FLOAT, false, 64, i * 12);
      gl.vertexAttribDivisor(2 + i, 1);
    }
    gl.bindVertexArray(null);
    return { vao, inst, count: idx.length, fixed: [], live: [] };
  }
  const TAU = Math.PI * 2, sgnpow = (x, p) => Math.sign(x) * Math.pow(Math.abs(x), p);
  const tube = grid(10, 1, (a, b) => [Math.cos(a * TAU), b - .5, -Math.sin(a * TAU)]);
  const block = grid(28, 16, (a, b) => {
    const t = a * TAU, f = (b - .5) * Math.PI, k = .22, c = Math.pow(Math.max(Math.cos(f), 0), k);
    return [c * sgnpow(Math.cos(t), k), c * sgnpow(Math.sin(t), k), sgnpow(Math.sin(f), k)];
  });
  const outline = [[0, -.27], [.10, -.27], [.145, -.245], [.165, -.19], [.165, -.12], [.180, -.105], [.180, .02], [.165, .035], [.150, .09], [.150, .17], [.160, .18], [.160, .215], [.128, .215], [.122, .19]];
  const head = grid(28, outline.length - 1, (a, b) => {
    const x = b * (outline.length - 1), i = Math.min(Math.floor(x), outline.length - 2), f = x - i;
    const r = outline[i][0] * (1 - f) + outline[i + 1][0] * f, z = outline[i][1] * (1 - f) + outline[i + 1][1] * f;
    return [r * Math.cos(a * TAU), r * Math.sin(a * TAU), z];
  });
  const lens = grid(24, 4, (a, b) => [.122 * b * Math.cos(a * TAU), .122 * b * Math.sin(a * TAU), .192 + .02 * (1 - b * b)]);
  const shapes = [tube, block, head, lens];

  const add = (list, x, y, z, t, m) => list.push(...x, ...y, ...z, ...t, ...m);
  function rod(list, a, b, r, m) {             // tube between two points
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), n = d.map(x => x / l);
    const h = Math.abs(n[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    let x = [n[1] * h[2] - n[2] * h[1], n[2] * h[0] - n[0] * h[2], n[0] * h[1] - n[1] * h[0]];
    const xl = Math.hypot(...x); x = x.map(v => v / xl);
    const z = [x[1] * n[2] - x[2] * n[1], x[2] * n[0] - x[0] * n[2], x[0] * n[1] - x[1] * n[0]];
    add(list, x.map(v => v * r), d, z.map(v => v * r), a.map((v, i) => (v + b[i]) / 2), m);
  }
  const ALU = [.62, .68, .78, 0], DARK = [.13, .15, .20, 0], BLACK = [.07, .08, .11, 0];
  (function buildTruss() {
    const w = .19, y = TRUSS_Y + .42, z = TRUSS_Z, L = 13, step = .46, f = tube.fixed;
    for (const sy of [-1, 1]) for (const sz of [-1, 1]) rod(f, [-L, y + sy * w, z + sz * w], [L, y + sy * w, z + sz * w], .027, ALU);
    for (let i = 0, x = -L; x < L; x += step, i++) {
      const s = i % 2 ? 1 : -1, x2 = x + step;
      rod(f, [x, y - s * w, z + w], [x2, y + s * w, z + w], .013, ALU);
      rod(f, [x, y + s * w, z - w], [x2, y - s * w, z - w], .013, ALU);
      rod(f, [x, y - w, z - s * w], [x2, y - w, z + s * w], .013, ALU);
      if (i % 6 === 0) for (const sz of [-1, 1]) rod(f, [x, y - w, z + sz * w], [x, y + w, z + sz * w], .020, ALU);
    }
    for (const x of [-9, -4.6, 0, 4.6, 9]) rod(f, [x, y + w, z], [x, y + 4, z], .012, DARK);
  })();

  (function buildDeckLegs() {                    // a pair of sturdy legs with foot plates under every panel joint
    const f = tube.fixed, top = DECK_H - .14, z = DECK_Z - .10, LEG = [.50, .56, .66, 0];
    for (let x = -12; x <= 12; x += 2) for (const s of [-1, 1]) {
      const lx = x + s * .10;
      rod(f, [lx, .02, z], [lx, top, z], .036, LEG);
      rod(f, [lx, .08, z], [lx, .15, z], .050, LEG);                              // height-adjust collar
      add(block.fixed, [.085, 0, 0], [0, .018, 0], [0, 0, .085], [lx, .018, z], LEG);
    }
  })();

  /* ── Fixtures ── */
  const machines = [];
  let fixtures = [], halfW = 5, W = 1, H = 1, dpr = 1, hazeScale = .6, small = false, size = 1;
  function placeFixtures() {
    halfW = (Math.min(W / H, 2.9)) * FOV * 10.4;
    size = small ? .78 : 1;                                   // phones: smaller fixtures so the rig sits further back
    const deckZ = DECK_Z - .26, deckY = DECK_H + .33 * size, tip = NOZZLE * size;
    const spot = (x, y, z, dx, dy, up) => ({ x, y, z, dx, dy, up, nx: x + dx * tip, ny: y + dy * tip });
    if (small) {                                              // phones: one CO2 unit each side of the stage, straight up
      machines[0] = spot(-halfW * .84, deckY, deckZ, 0, 1, 1);
      machines[1] = spot(halfW * .84, deckY, deckZ, 0, 1, 1);
    } else {                                                  // wide: one straight above the other, jets meeting in a sideways V
      const tilt = 46 * Math.PI / 180, sx = -Math.sin(tilt), cy = Math.cos(tilt), x = halfW * .81;
      machines[0] = spot(x * (9.2 - TRUSS_Z) / (9.2 - deckZ), TRUSS_Y - .13, TRUSS_Z, sx, -cy, -1);   // same place on screen despite the depth
      machines[1] = spot(x, deckY, deckZ, sx, cy, 1);
    }
    const nTop = small ? 5 : 7, nLow = small ? 2 : 4, old = fixtures; fixtures = [];
    for (let k = 0; k < nTop + nLow; k++) {
      const low = k >= nTop, i = low ? k - nTop : k, n = low ? nLow : nTop, u = i / (n - 1) * 2 - 1, o = old[k];
      fixtures.push({
        low, i, u, side: i % 2 ? 1 : -1,
        x: halfW * (low ? (small ? u * .44 : .06 + i * .30) : u * .90), y: low ? DECK_H + .445 * size : TRUSS_Y + .23 - .51 * size, z: low ? DECK_Z - .34 : TRUSS_Z,
        d: o && o.low === low ? o.d : [u * .2, low ? .9 : -.9, .35], v: [0, 0, 0], c: o ? o.c : [0, 0, 0], power: o ? o.power : 0,
        k: 34 + 26 * Math.abs(Math.sin(k * 2.4)),
      });
    }
  }

  /* ── What the lights do when nobody is steering ── */
  function idle(f, t) {                        // while scenes change, movement slides from the old pattern to the new one
    const m = Math.min(sceneAge / MELT, 1), to = pattern(look, f, t); if (m >= 1) return to;
    const from = pattern(before, f, t), e = m * m * (3 - 2 * m); return to.map((v, k) => from[k] + (v - from[k]) * e);
  }
  function pattern(look, f, t) {
    const w = halfW, s = t * look.speed, i = f.i, u = f.u, bias = small ? 0 : w * .10;
    if (look === LOOKS.wedding) return f.low
      ? [f.x + Math.sin(s * .5 + i) * .8, 6.5, .4]
      : [u * w * .80 + Math.sin(s * .55 + i * 1.3) * .8, 0, .6 + Math.cos(s * .4 + i) * .7];
    if (look === LOOKS.corporate) return f.low
      ? [f.x + Math.sin(s * .5) * 1.4, 7, .2]
      : [f.x + Math.sin(s * .6 + u * .5) * w * .28, 0, .6 + Math.sin(s * .45) * .7];
    if (f.low) return [f.x + (small ? u : u * 1.6) * 2.4 * Math.sin(s * .8) + f.side * Math.sin(s * 1.1) * 1.2, 7, .6 + Math.sin(s * .7 + i)];
    const scene = Math.floor(s / 5.5) % 3;
    if (scene === 0) return [bias + u * w * (.25 + .95 * (.5 + .5 * Math.sin(s * 1.1))), 0, .9];
    if (scene === 1) return [bias + u * w * .55 + Math.sin(s * 1.5 + i * 1.7) * w * .32, 0, 1 + Math.cos(s * 1.2 + i * 1.1) * 1.3];
    return [bias + u * w * .75 + f.side * Math.sin(s * 1.3) * w * .38, 0, .8];
  }

  /* ── Visitor input ── */
  const ptr = { x: 0, y: 0, last: -1e9, weight: 0 };
  let flash = 0, lastHit = -1e9, clock = 0, jets = [];
  function aim(e) {
    const r = canvas.getBoundingClientRect();
    ptr.x = (e.clientX - r.left) / r.width * 2 - 1; ptr.y = 1 - (e.clientY - r.top) / r.height * 2; ptr.last = performance.now();
  }
  section.addEventListener('pointermove', aim, { passive: true });
  section.addEventListener('pointerdown', aim, { passive: true });
  section.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') ptr.last = Math.min(ptr.last, performance.now() - 1700); });
  section.addEventListener('click', e => { if (!e.target.closest('a,button')) { aim(e); hit(); } });
  function hit() {                             // one soft flash, and both CO2 machines fire a burst
    const now = performance.now(); if (still || now - lastHit < JET_EVERY) return; lastHit = now;
    flash = small ? .5 : 1;
    machines.forEach((m, i) => jets.push({ i, t: clock, s: Math.random() }));
    jets = jets.filter(j => clock - j.t < JET_LIFE).slice(-6);
  }

  /* ── Camera ── */
  function camera() {
    const pos = [0, 1.72, 9.2];   // fixed: only the moving heads move, never the truss or stage
    const F = [0, Math.sin(PITCH), -Math.cos(PITCH)];
    const rl = Math.hypot(F[0], F[2]), R = [-F[2] / rl, 0, F[0] / rl];
    const U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];
    return { pos, F, R, U };
  }
  function target3D(c) {                       // the point in the room under the pointer
    const ax = ptr.x * FOV * W / H, ay = ptr.y * FOV, d = [0, 1, 2].map(i => c.F[i] + c.R[i] * ax + c.U[i] * ay);
    let t = (.7 - c.pos[2]) / d[2]; if (d[1] < 0) t = Math.min(t, -c.pos[1] / d[1]);
    return d.map((v, i) => c.pos[i] + v * t);
  }
  function viewProj(c) {
    const { pos: p, F, R, U } = c, n = .1, f = 60, A = FOV * W / H, dot = a => a[0] * p[0] + a[1] * p[1] + a[2] * p[2];
    const a = -(f + n) / (f - n), b = -2 * f * n / (f - n), m = [];
    for (let i = 0; i < 3; i++) m.push(R[i] / A, U[i] / FOV, -F[i] * a, F[i]);
    m.push(-dot(R) / A, -dot(U) / FOV, dot(F) * a + b, -dot(F));
    return new Float32Array(m);
  }

  /* ── Size and quality ── */
  let tex = null, fbo = null, hw = 0, hh = 0;
  function resize() {
    const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return;
    W = r.width; H = r.height; small = W <= 768;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    sizeHaze(); placeFixtures();
  }
  function sizeHaze() {
    hw = Math.max(160, Math.round(W * hazeScale * Math.min(dpr, 1.5))); hh = Math.max(120, Math.round(hw * H / W));
    if (tex) gl.deleteTexture(tex); if (!fbo) fbo = gl.createFramebuffer();
    gl.activeTexture(gl.TEXTURE1); tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, hw, hh);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.activeTexture(gl.TEXTURE0);
  }

  /* ── One step of time ── */
  const cur = { soft: look.soft, gobo: look.gobo, spread: look.spread };
  function step(dt) {
    clock += dt;
    const since = performance.now() - ptr.last, want = since < 2600 ? 1 : 0, ease = k => 1 - Math.exp(-dt * k);
    ptr.weight += (want - ptr.weight) * ease(want ? 7 : 1.6);

    sceneAge += dt; if (live && sceneAge > STAY) { before = look; turn = (turn + 1) % SHOW.length; look = SHOW[turn]; sceneAge = 0; }
    for (const k in cur) cur[k] += (look[k] - cur[k]) * ease(1.5);
    flash *= Math.exp(-dt * 4.2);
    const tgt = target3D(camera());
    for (const f of fixtures) {
      const a = idle(f, clock), w = ptr.weight * (f.low ? .85 : 1), gap = f.u * (.12 + cur.soft * .9);
      const p = [a[0] + (tgt[0] + gap - a[0]) * w, a[1] + (tgt[1] - a[1]) * w, a[2] + (tgt[2] - a[2]) * w];
      let d = [p[0] - f.x, p[1] - f.y, Math.max(p[2] - f.z, .5)]; const l = Math.hypot(...d);
      for (let i = 0; i < 3; i++) {
        f.v[i] += ((d[i] / l - f.d[i]) * f.k - f.v[i] * 1.75 * Math.sqrt(f.k)) * dt; f.d[i] += f.v[i] * dt;
      }
      const dl = Math.hypot(...f.d); f.d = f.d.map(v => v / dl);
      const set = f.low ? look.floor : look.colors, col = set[f.i % set.length];
      f.c = f.c.map((v, i) => v + (col[i] - v) * ease(1.7));
      const wave = look === LOOKS.club ? .80 + .20 * Math.sin(clock * 1.6 + f.i * 1.3) : 1;
      f.power += (look.power * wave * (f.low ? .55 : 1) * (small ? .66 : 1) - f.power) * ease(2);
    }
  }

  /* ── Draw ── */
  const Pa = new Float32Array(MAX * 4), Da = new Float32Array(MAX * 4), Ca = new Float32Array(MAX * 3), Ja = new Float32Array(24), Jd = new Float32Array(24);
  function shared(pr) {
    gl.useProgram(pr.p); const u = pr.u;
    gl.uniform1i(u.N, fixtures.length); gl.uniform4fv(u.P, Pa); gl.uniform4fv(u.D, Da); gl.uniform3fv(u.C, Ca); gl.uniform1f(u.flash, flash);
  }
  function draw() {
    const c = camera(), VP = viewProj(c);
    for (const s of shapes) s.live.length = 0;
    fixtures.forEach((f, i) => {
      const d = f.d, g = size, k = 1.18 * g, pl = Math.hypot(d[0], d[2]) || 1, R = [d[2] / pl, 0, -d[0] / pl];
      const U = [d[1] * R[2] - d[2] * R[1], d[2] * R[0] - d[0] * R[2], d[0] * R[1] - d[1] * R[0]];
      const sc = (v, s) => v.map(x => x * s), at = (v, s) => [f.x + v[0] * s, f.y + v[1] * s, f.z + v[2] * s], up = f.low ? -1 : 1;
      Pa.set([f.x + d[0] * .24 * g, f.y + d[1] * .24 * g, f.z + d[2] * .24 * g, cur.spread * (f.low ? .8 : 1)], i * 4);
      Da.set([...d, f.power * (1 + flash * 1.5)], i * 4);
      Ca.set(f.c.map(v => v + (1 - v) * flash * .6), i * 3);
      add(head.live, sc(R, k), sc(U, k), sc(d, k), [f.x, f.y, f.z], DARK);
      add(lens.live, sc(R, k), sc(U, k), sc(d, k), [f.x, f.y, f.z], [...f.c.map(v => v * (.4 + f.power)), 1]);
      const Fz = [R[2] * -1, 0, R[0]].map(v => -v);          // yoke: arms either side of the head
      for (const s of [-1, 1]) { const a = at(R, s * .245 * g); a[1] += up * .11 * g; add(block.live, sc(R, .022 * g), [0, .185 * g, 0], sc(Fz, .062 * g), a, DARK); }
      add(block.live, sc(R, .265 * g), [0, .032 * g, 0], sc(Fz, .075 * g), [f.x, f.y + up * .295 * g, f.z], DARK);
      add(block.live, [.20 * g, 0, 0], [0, .060 * g, 0], [0, 0, .15 * g], [f.x, f.y + up * .385 * g, f.z], BLACK);
      if (!f.low) for (const s of [-1, 1]) rod(tube.live, [f.x + s * .11 * g, f.y + .40 * g, f.z + .19], [f.x + s * .11 * g, TRUSS_Y + .28, f.z + .19], .022, BLACK);
    });

    for (const m of machines) {                              // CO2 jet: fixed bracket, tilting body, valve and nozzle
      const g = size, BODY = [.20, .22, .29, 0], STEEL = [.62, .67, .76, 0], P3 = [m.dy, -m.dx, 0], A3 = [m.dx, m.dy, 0];
      const on = (a, p = 0, q = 0) => [m.x + (A3[0] * a + P3[0] * p) * g, m.y + (A3[1] * a + P3[1] * p) * g, m.z + q * g];
      const box = (w, h, d, at, c) => add(block.live, P3.map(v => v * w * g), A3.map(v => v * h * g), [0, 0, d * g], at, c), pipe = (a, b, r, c) => rod(tube.live, on(a), on(b), r * g, c);
      for (const s of [-1, 1]) add(block.live, [.060 * g, 0, 0], [0, .175 * g, 0], [0, 0, .012 * g], [m.x, m.y - m.up * .155 * g, m.z + s * .145 * g], BODY);
      add(block.live, [.17 * g, 0, 0], [0, .016 * g, 0], [0, 0, .16 * g], [m.x, m.y - m.up * .314 * g, m.z], BLACK);
      if (m.up < 0) for (const s of [-1, 1]) rod(tube.live, [m.x + s * .10, m.y + .30, m.z + .19], [m.x + s * .10, m.y + .42, m.z + .19], .024, BLACK);
      rod(tube.live, [m.x, m.y, m.z - .17 * g], [m.x, m.y, m.z + .17 * g], .030 * g, STEEL);
      box(.095, .150, .110, on(-.02), BODY);
      box(.102, .012, .117, on(.085), STEEL); box(.102, .012, .117, on(-.125), STEEL);
      pipe(.12, .22, .058, BODY);
      pipe(.21, .25, .070, STEEL);
      pipe(.24, NOZZLE, .046, STEEL);
      pipe(-.16, -.23, .030, STEEL);
      box(.012, .036, .004, on(.0, .045, .112), [.10, .55, .9, 1]);      // status light
    }

    // 1. haze and floor at reduced size
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, hw, hh);
    shared(haze); let u = haze.u;
    gl.uniform2f(u.res, hw, hh); gl.uniform3fv(u.cam, c.pos); gl.uniform3fv(u.camR, c.R); gl.uniform3fv(u.camU, c.U); gl.uniform3fv(u.camF, c.F);
    gl.uniform1f(u.tanF, FOV); gl.uniform1f(u.time, clock); gl.uniform1f(u.soft, cur.soft); gl.uniform1f(u.gobo, cur.gobo); gl.uniform1i(u.noise, 0);
    for (let i = 0; i < 6; i++) {
      const j = jets[i], m = j && machines[j.i];
      Ja.set(j ? [m.nx, m.z, clock - j.t, j.s] : [0, 0, -1, 0], i * 4); if (j) Jd.set([m.ny, m.dx, m.dy, 0], i * 4);
    }
    gl.uniform4fv(u.jetD, Jd); gl.uniform3f(u.mach, machines[small ? 0 : 1].x, machines[1].x, machines[1].z);
    gl.uniform4fv(u.jets, Ja); gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2. put it on screen, then the truss and fixtures at full sharpness
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(copy.p); gl.uniform1i(copy.u.tex, 1); gl.uniform2f(copy.u.res, canvas.width, canvas.height); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    shared(mesh); gl.uniformMatrix4fv(mesh.u.VP, false, VP); gl.uniform3fv(mesh.u.cam, c.pos);
    for (const s of shapes) {
      const data = new Float32Array(s.fixed.concat(s.live));
      gl.bindVertexArray(s.vao); gl.bindBuffer(gl.ARRAY_BUFFER, s.inst); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.drawElementsInstanced(gl.TRIANGLES, s.count, gl.UNSIGNED_SHORT, 0, data.length / 16);
    }
    gl.bindVertexArray(null);

    // 3. lens flares
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
    shared(glare); gl.uniformMatrix4fv(glare.u.VP, false, VP); gl.uniform3fv(glare.u.cam, c.pos); gl.uniform1f(glare.u.aspect, W / H);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, fixtures.length);
  }

  /* ── Loop: runs only while visible, and lowers haze detail if the device struggles ── */
  let live = false, running = false, visible = false, prev = 0, slow = 0, frames = 0, tried = 0, settled = false;
  function frame(now) {
    if (!visible || document.hidden) { running = false; return; }
    const ms = now - prev; prev = now;
    for (let left = Math.min(ms / 1000, .05); left > 0; left -= .0167) step(Math.min(left, .0167));
    draw(); onScene(turn, Math.min(sceneAge / STAY, 1));
    if (!settled && ms < 200 && ++frames > 20) {
      slow = frames < 22 ? ms : slow * .95 + ms * .05;
      if (frames > 80) {                       // phones in battery saver run at 30 fps whatever we do, so undo a cut that didn't help
        if (tried && slow > tried * .85) { hazeScale /= .8; settled = true; sizeHaze(); }
        else if (slow > 24 && hazeScale > .3) { tried = slow; hazeScale *= .8; frames = 0; sizeHaze(); }
        else settled = true;
      }
    }
    requestAnimationFrame(frame);
  }
  function wake() { if (!still && visible && !document.hidden && !running) { running = true; prev = performance.now(); frames = 0; slow = 0; requestAnimationFrame(frame); } }
  function settle(s) { for (let i = 0; i < s * 60; i++) step(1 / 60); }
  new IntersectionObserver(e => { visible = e[e.length - 1].isIntersecting; wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(() => { resize(); if (!running) draw(); }).observe(canvas);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); visible = false; section.classList.add('no-webgl'); });

  resize(); settle(2.4); draw();
  sceneAge = MELT; live = !still;              // visitors who switch off animations keep the first scene
  return true;
}
