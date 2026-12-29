// The Effetti wedding room. Every light is its own picture (rendered in white),
// so the browser can switch each one on, colour it and add them together like real light.
// Moving spotlights are drawn live using the depth of the room.
window.makeRoom = async function (canvas, base, shared = base) { // shared: stands and truss are the same pictures in every venue
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const meta = await (await fetch(base + 'room.json')).json();
  const N = meta.layers.map(l => l.name), C = meta.cam, V = Object.assign({ night: .008, haze: 1, glow: 1, range: 16, stars: 0, alb: [1, 1, 1] }, meta.venue);
  const v3 = a => `vec3(${a.map(x => x.toFixed(5)).join(',')})`;
  const add = (n, i) => `if(c${i}.r+c${i}.g+c${i}.b>.0005)L+=dec(texture(s${i},uv).rgb)*c${i}*${meta.layers[i].s.toFixed(4)}${n === 'FL' ? '*(.82+.36*n3(vec3(uv*vec2(150.,84.),t*1.1)))' : ''};`; // fairy lights twinkle gently
  const VS = `#version 300 es
in vec2 p;out vec2 q;void main(){q=p*.5+.5;gl_Position=vec4(p,0,1);}`;
  const FS = `#version 300 es
precision highp float;in vec2 q;out vec4 o;
uniform vec4 crop;uniform float t,exposure;
${N.map((n, i) => `uniform sampler2D s${i};uniform vec3 c${i};`).join('')}
uniform sampler2D depth,gear;uniform vec3 gc;uniform float ga;uniform vec3 hp[4],hd[4],hc[4];uniform float hazy,cone,stars;
const vec3 cam=${v3(C.cam)},R=${v3(C.right)},U=${v3(C.up)},F=${v3(C.fwd)};
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float smoke(vec3 p){p+=vec3(t*.10,-t*.04,-t*.13);return n3(p*1.3)*.55+n3(p*3.1+7.)*.3+n3(p*7.3+3.)*.15;}
vec3 dec(vec3 v){return pow(v,vec3(2.4));}
void main(){
  vec2 uv=crop.xy+vec2(q.x,1.-q.y)*crop.zw;vec3 L=vec3(0);
  vec3 plain=dec(texture(s0,uv).rgb)*${meta.layers[0].s.toFixed(4)};
  L+=plain*c0;
  ${N.slice(1, meta.behind).map((n, i) => add(n, i + 1)).join('\n  ')}
  if(ga>.002){vec2 g=texture(gear,uv).rg;L=L*(1.-g.g*ga)+pow(g.r,2.4)*${meta.gear.toFixed(4)}*gc*ga;} // stands and truss, in front of the lit walls
  ${N.slice(meta.behind).map((n, i) => add(n, i + meta.behind)).join('\n  ')}
  if(hc[0].r+hc[0].g+hc[0].b>.002){
    vec2 n=vec2(uv.x-.5,(.5-uv.y)*${(9 / 16).toFixed(5)})/${C.f.toFixed(5)};
    vec3 ray=F+R*n.x+U*n.y,r=normalize(ray);float d=texture(depth,uv).r;bool sky=d>${(V.range * .975).toFixed(2)};if(sky)d=60.;vec3 P=cam+ray*d;float far=length(P-cam);
    vec2 px=vec2(dFdx(uv.x),dFdy(uv.y))*.38;vec3 Q[4];for(int m=0;m<4;m++){vec2 o2=vec2(m<2?-1.:1.,m%2==0?-1.:1.)*(m==0||m==3?vec2(.9,.4):vec2(.4,.9))*px;Q[m]=cam+(ray+(R*o2.x-U*o2.y*.5625)/${C.f.toFixed(5)})*texture(depth,uv+o2).r;if(texture(depth,uv+o2).r>${(V.range * .975).toFixed(2)})Q[m]=vec3(0,0,-99);}
    vec3 alb=${v3(V.alb)}*plain/max(.12,dot(plain,vec3(.33))*.6+.05);
    for(int i=0;i<4;i++){if(hc[i].r+hc[i].g+hc[i].b<.002)continue;
      vec3 D=hd[i],a=normalize(cross(D,vec3(0,1,.02))),b=cross(a,D);float an=t*.35*(i%2==0?1.:-1.);mat2 rot=mat2(cos(an),-sin(an),sin(an),cos(an));float lit=0.;
      for(int m=0;m<4;m++){vec3 l=Q[m]-hp[i];float s=dot(l,D);if(s<.3)continue;vec2 g=vec2(dot(l,a),dot(l,b))/s/cone;float rr=length(g);if(rr>1.05)continue;
        float hot=1.;if(cone>.1){vec2 k=rot*g*4.6,h=vec2(k.x*1.1547,k.y+mod(floor(k.x*1.1547),2.)*.5),f=fract(h)-.5;hot=smoothstep(.41,.27,length(f*vec2(.866,1.)))*.95+.05;}
        lit+=hot*smoothstep(1.03,.86,rr)*9./(s*s+4.);}
      L+=alb*hc[i]*lit*.25;
      vec3 w=cam-hp[i];float bb=dot(r,D),dd=dot(r,w),e=dot(D,w),den=max(.06,1.-bb*bb),sc=(bb*e-dd)/den,tc=(e-bb*dd)/den; // light caught in the air
      if(sc>far){sc=far;tc=dot(w+r*sc,D);}
      if(tc>0.){float rad=.05+tc*cone*.8,di=length(w+r*sc-D*tc)/rad;vec3 sp=hp[i]+D*tc+(w+r*sc-D*tc);float sm=smoke(sp);L+=hc[i]*(exp(-di*di*2.2)*mix(1.,.35+1.5*sm*sm*1.9,.75)+exp(-di*di*14.)*.55/(1.+tc*.6))*hazy*smoothstep(0.,.15,tc)/(.45+tc*.55)/sqrt(max(.2,den));}
      vec3 k=hp[i]-cam;float kt=dot(k,r);float kd=length(k-r*kt);float fc=.35+.65*max(0.,dot(D,-r));L+=hc[i]*fc*(smoothstep(.085,.05,kd)*4.+.10*exp(-kd*kd*40.)+.03*exp(-kd*5.));
    }
  }
  ${V.stars ? `if(texture(depth,uv).r>${(V.range * .975).toFixed(2)}){vec2 g=vec2(uv.x*150.,uv.y*84.),id=floor(g);float k=h3(vec3(id,3.)),m=h3(vec3(id,9.));vec2 c2=vec2(h3(vec3(id,5.)),h3(vec3(id,7.)))*.7+.15;if(k>.86)L+=vec3(.8,.88,1.)*stars*smoothstep(.13,.0,length(fract(g)-c2))*(.12+m*m*.9)*(.75+.25*sin(t*1.3+k*300.))*smoothstep(.40,.12,uv.y);}` : ''}
  L*=exposure;L=(L*(2.51*L+.03))/(L*(2.43*L+.59)+.14);
  vec2 e=q-.5;L*=1.-dot(e,e)*.35;
  o=vec4(pow(clamp(L,0.,1.),vec3(1./2.2))+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)-.5)/255.,1);
}`;
  const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const pl = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(pl); gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);
  const u = n => gl.getUniformLocation(pr, n), UL = N.map((n, i) => u('c' + i)), uc = u('crop'), ut = u('t'), ue = u('exposure'), uh = u('hp'), ud = u('hd'), ucol = u('hc'), uz = u('hazy'), uk = u('cone'), ust = u('stars'), ugc = u('gc'), uga = u('ga');
  const tex = (i, loc) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0])); gl.uniform1i(loc, i); };
  N.forEach((n, i) => tex(i, u('s' + i))); tex(N.length, u('depth')); tex(N.length + 1, u('gear'));
  const phone = Math.min(screen.width, screen.height) < 600, set_ = phone ? 'p/' : '';
  const ready = {}, img = src => new Promise((ok, no) => { const m = new Image(); m.onload = () => ok(m); m.onerror = no; m.src = src; });
  const load = async n => { if (ready[n] !== undefined) return; ready[n] = 0; try { const m = await img(base + set_ + n + '.webp'); gl.activeTexture(gl.TEXTURE0 + N.indexOf(n)); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, m); ready[n] = 1; wake(); } catch (e) { delete ready[n]; } };
  const loadDepth = async () => {
    const m = await img(base + set_ + 'depth.webp'), c = document.createElement('canvas'); c.width = m.width; c.height = m.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(m, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data, f = new Float32Array(c.width * c.height); for (let i = 0; i < f.length; i++) f[i] = (d[i * 4] * 256 + d[i * 4 + 1]) / 65535 * V.range;
    gl.activeTexture(gl.TEXTURE0 + N.length); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, c.width, c.height, 0, gl.RED, gl.FLOAT, f); ready.depth = 1; wake();
  };
  const raw = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2), STONE = [.78, 1.04, 1.55]; // the stone is warm: balance it so the room matches the swatch
  const gears = {}; let barNow = '', gear = '', gearA = 0, gearWant = 0, gearKey = '';
  const loadGear = async n => { if (gears[n] !== undefined) return; gears[n] = 0; try { gears[n] = await img((n[0] === 'g' ? shared : base) + set_ + n + '.webp'); wake(); } catch (e) { delete gears[n]; } };
  const lin = h => raw(h).map((x, i) => x * STONE[i]);
  const now = N.map(() => [0, 0, 0]), want = N.map(() => [0, 0, 0]); let head = 0, headWant = 0, rig = 'T', cfg = null, raf = 0, last = 0, T = 0, gearCol = [1, 1, 1], vis = true, first = true;
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const set = (n, col, k) => { const i = N.indexOf(n); want[i] = col.map(c => c * k * (ready[n] === 1 ? 1 : 0)); if (k > 0) load(n); };
  function targets() {
    const s = cfg, warm = [1, 1, 1], on = s.on && (s.glow || s.dance || s.bars), room = lin(s.room), party = s.dance === 'truss' || s.dance === 'trussmove', tri = s.dance === 'wash' || s.dance === 'washmove', tow = s.dance === 'towers';
    const gl_ = V.glow * (party || tow ? 1.5 : tri ? 1.25 : 1.6); let pal = s.floor.map(lin), A = pal[0], B = pal[1 % pal.length];
    if (pal.length > 2) { const p = still ? 0 : T / 3.4, i = Math.floor(p), e = Math.min(1, (p - i) * 3), sm = e * e * (3 - 2 * e), mix = (a, b) => a.map((x, j) => x + (b[j] - x) * sm), at = n => pal[n % pal.length]; A = mix(at(i), at(i + 1)); B = mix(at(i + 2), at(i + 3)); }
    set('house0', warm, on ? V.night : 1);
    set('candle', warm, (party || tow) && on ? .45 : on && tri ? .75 : 1.05);
    set('up4', room, on && s.glow ? gl_ : 0); set('up8', room, on && s.glow > 4 ? gl_ : 0);
    const bar = s.dance ? B.map((x, i) => x * .85 + room[i] * .15) : room; set('bar2', bar, on && s.bars ? 1.3 : 0); const mount = tri ? 'T' : party ? 'R' : tow ? 'W' : 'N'; if (on && s.bars > 2) loadGear('bar4' + mount); want[N.indexOf('bar4')] = bar.map(c => c * 1.3 * (on && s.bars > 2 && barNow === mount ? meta.swap['bar4' + mount] : 0));
    const mvg = s.dance.endsWith('move') ? '2' : ''; gearKey = !on ? '' : tri ? 'gT' + mvg : party ? 'gR' + mvg + (s.fairy ? 'F' : '') : tow ? 'gW' + (s.towers > 2 ? '4' : '') : s.bars > 2 ? 'gN' : ''; if (gearKey) loadGear(gearKey);
    if (gear === gearKey) gearWant = gearKey ? 1 : 0; else { gearWant = 0; if (gearA < .03 && (!gearKey || gears[gearKey])) { gear = gearKey; if (gear) { gl.activeTexture(gl.TEXTURE0 + N.length + 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, gears[gear]); gearWant = 1; } } }
    if (barNow !== mount && Math.max(...now[N.indexOf('bar4')]) < .02 && gears['bar4' + mount]) { barNow = mount; gl.activeTexture(gl.TEXTURE0 + N.indexOf('bar4')); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, gears['bar4' + mount]); }
    gearCol = room.map((x, i) => .45 + x * .35 + (s.dance ? (A[i] + B[i]) * .2 : 0));
    const w = s.dance === 'washmove' ? .5 : s.dance === 'wash' ? 1.5 : 1.15; set('TA', A, on && tri ? w : 0); set('TB', B, on && tri ? w : 0); set('RA', A, on && party ? w : 0); set('RB', B, on && party ? w : 0);
    // effects panels: colour with a soft white hit about 1.4 times a second (kept slow on purpose, for guests sensitive to flashing)
    const hit = still ? 0 : Math.exp(-((T * 1.4) % 1) * 5) * (Math.floor(T * 1.4) % 8 < 5 ? 1 : .15); set('SP', A.map((x, i) => x * .55 + hit * [.9, .95, 1][i]), on && tow ? .55 : 0); set('SP4', B.map((x, i) => x * .55 + hit * [.9, .95, 1][i]), on && tow && s.towers > 2 ? .55 : 0);
    set('FL', warm, on && party && s.fairy && gear.endsWith('F') ? 1 : 0);
    const mv = on && (tow || s.dance.endsWith('move')), want_ = tow ? (s.towers > 2 ? 'W4' : 'W') : party ? 'R' : 'T'; headWant = mv && ready.depth ? 1 : 0; if (mv) { if (head < .03) rig = want_; else if (rig !== want_) headWant = 0; if (ready.depth === undefined) { ready.depth = 0; loadDepth(); } }
    return on && !still && (mv || pal.length > 2 && s.dance || party || tow);
  }
  let quality = 1, slow = 0;
  function frame(ms) {
    raf = 0; if (!vis || !cfg) return; if (last && ms - last < 200) { slow = ms - last > 40 ? slow + 1 : Math.max(0, slow - 1); if (slow > 25 && quality > .4) { quality *= .8; slow = 0; } } /* keep it smooth on slower devices */ const dt = Math.min(.05, (ms - last) / 1000 || .016); last = ms; if (!still) T += dt;
    const alive = targets(), a = still || first ? 1 : 1 - Math.exp(-dt * 3.2); let gap = 0; if (ready.house0 === 1) first = false;
    now.forEach((n, i) => n.forEach((x, j) => { const d = want[i][j] - x; gap = Math.max(gap, Math.abs(d)); n[j] += d * a; })); head += (headWant - head) * (still ? 1 : 1 - Math.exp(-dt * 4)); gap = Math.max(gap, Math.abs(headWant - head));
    gearA += (gearWant - gearA) * (still || first ? 1 : 1 - Math.exp(-dt * 7)); gap = Math.max(gap, Math.abs(gearWant - gearA), cfg.on && cfg.bars > 2 && gears['bar4' + (cfg.dance.startsWith('wash') ? 'T' : cfg.dance.startsWith('truss') ? 'R' : cfg.dance ? 'W' : 'N')] && !Math.max(...want[N.indexOf('bar4')]) ? 1 : 0, gear !== gearKey && gears[gearKey] ? 1 : 0); gl.uniform1f(uga, gearA); gl.uniform3fv(ugc, gearCol);
    const r = Math.min(2, devicePixelRatio || 1), W = Math.round(Math.min(quality * 1920, canvas.clientWidth * r)), H = Math.round(W * canvas.clientHeight / Math.max(1, canvas.clientWidth));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } gl.viewport(0, 0, W, H);
    const ar = W / H, A = 16 / 9, cw = Math.min(1, ar / A), ch = Math.min(1, A / ar); gl.uniform4f(uc, (1 - cw) / 2, (1 - ch) * .62, cw, ch);
    gl.uniform1f(ut, T); gl.uniform1f(ue, 1.12); gl.uniform1f(ust, Math.max(0, 1 - now[0][0] / (V.night * 4))); now.forEach((n, i) => gl.uniform3fv(UL[i], n));
    const tw = rig[0] === 'W', party = rig === 'R' || tw, hp = C.heads[rig], sp = tw ? .6 : party ? .85 : .34, hd = [], hc = [], pal = cfg.floor.map(lin);
    hp.forEach((p, i) => { const s = i % 2 ? 1 : -1, w = T * sp, tx = -s * .5 + Math.sin(w + i * 2.1) * (party ? 3 : 1.5), up = party ? .5 + .5 * Math.sin(w * .61 + i * .8 + 1.2) : 0, ty = (tw ? 3 : 4.5) + Math.cos(w * .77 + i * 1.7) * 1.3 + up * 3.4, tz = tw ? 3.6 + up * 4.5 : up * up * 7;
      const d = [tx - p[0], ty - p[1], tz - p[2]], l = Math.hypot(...d); hd.push(...d.map(x => x / l)); const c = party ? pal[(i + 1) % pal.length] : lin('#ffe6cc').map((x, i) => (x + raw('#ffe6cc')[i]) / 2); hc.push(...c.map(x => (x * (tw ? .5 : .75) + (tw ? .5 : .25)) * head * (tw ? 2.6 : party ? 1.5 : .85))); });
    while (hc.length < 12) { hc.push(0, 0, 0); hd.push(0, 1, 0); } const hq = hp.flat(); while (hq.length < 12) hq.push(0); gl.uniform3fv(uh, hq); gl.uniform3fv(ud, hd); gl.uniform3fv(ucol, hc); gl.uniform1f(uz, V.haze * (tw ? .5 : party ? .34 : .07)); gl.uniform1f(uk, tw ? .05 : party ? .13 : .27);
    gl.drawArrays(gl.TRIANGLES, 0, 3); canvas.classList.add('lit'); if (alive || gap > .002) wake();
  }
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }
  const io = new IntersectionObserver(e => { vis = e[0].isIntersecting; if (vis) wake(); }); io.observe(canvas);
  const ro = new ResizeObserver(wake); ro.observe(canvas);
  await load('house0');
  return { close() { cfg = null; vis = false; io.disconnect(); ro.disconnect(); cancelAnimationFrame(raf); gl.getExtension('WEBGL_lose_context')?.loseContext(); }, show(s) { cfg = s; wake(); }, preload() { N.forEach(n => n !== 'bar4' && load(n)); ['gT', 'gT2', 'gR', 'gR2', 'gRF', 'gR2F', 'gN', 'gW', 'gW4', 'bar4T', 'bar4R', 'bar4N', 'bar4W'].forEach(loadGear); if (ready.depth === undefined) { ready.depth = 0; loadDepth(); } } };
};
