// The machine on the home page: steel gears that really mesh, green lines between them, and the energy of a
// lightning strike. The gears always turn. The strike hits the top left corner of the silver frame, runs along the frame, drives the
// first gear and, through its teeth, the others, and ends in the Telegram window, which glows up.
// Everything is measured in the units of the picture (600 x 440).
(() => {
  const VERTEX = `#version 300 es
  in vec2 aPos; in vec4 aA, aB; out vec2 vPos; flat out vec4 vA; out vec4 vB;
  uniform vec4 uView;             // left, top, width, height of the canvas
  void main(){ vPos = aPos; vA = aA; vB = aB; gl_Position = vec4((aPos.x-uView.x)/uView.z*2.-1., 1.-(aPos.y-uView.y)/uView.w*2., 0., 1.); }`;
  const HEAD = `#version 300 es
  precision highp float;
  in vec2 vPos; flat in vec4 vA; in vec4 vB; out vec4 o;
  uniform float uPx, uTime; uniform vec3 uHit;   // units per pixel; strike: way of its front, power, age
  const vec3 GREEN = vec3(.25,1.,.58), ICE = vec3(.80,.95,1.);
  float h1(float n){ return fract(sin(n*91.345)*47453.5); }
  float n1(float x){ float i = floor(x), f = x-i; return mix(h1(i),h1(i+1.),f*f*(3.-2.*f)); }
  // The charge at way s: a sharp head and a long tail
  float charge(float s, float tail){ float b = uHit.x-s; return b < 0. ? 0. : uHit.y*smoothstep(0.,14.,b)*exp(-b/tail); }`;

  // Gears. vA: teeth, pitch radius, kind (0 big, 1 small, 2 shadow of a gear far behind, 3 cast shadow), way; vB.xy: middle, vB.z: number
  const GEAR = HEAD + `
  uniform float uTurn[12];
  float smax(float a, float b, float k){ float h = max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; }
  mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c,-s,s,c); }
  float teeth(vec2 p, float n, float R){
    float r = length(p), s = 6.2831853/n, m = 2.*R/n, a = atan(p.y,p.x); a = mod(a+s*.5,s)-s*.5;
    vec2 q = r*vec2(cos(a),abs(sin(a)));
    float side = (q.y-(m*.76-(q.x-R)*.27))*.965;
    return min(r-(R-1.2*m), smax(side,r-(R+m*.92),1.6));
  }
  // the small toothed ring below the hub of a big gear
  float inner(vec2 p, float R){
    float s = 6.2831853/20., a = atan(p.y,p.x); a = abs(mod(a,s)-s*.5)/s;
    return length(p)-R*.375-R*.045*smoothstep(.33,.17,a);
  }
  float body(vec2 p, float n, float R, float kind){
    float d = teeth(p,n,R), r = length(p);
    if(kind < .5){
      float s = 6.2831853/6., a = atan(p.y,p.x); a = mod(a,s)-s*.5;
      vec2 q = r*vec2(cos(a),abs(sin(a)));
      float arm = 3.9+max(0.,.52*R-r)*.10;                       // the spokes get wider towards the hub
      float hole = smax(smax(r-R*.735,R*.34-r,3.), (q.y*cos(s*.5)-q.x*sin(s*.5))+arm, 4.);
      d = min(max(d,-hole),inner(p,R));
    }
    return d;
  }
  vec3 steel(vec3 n, vec2 p, float R, float dull){
    vec3 l = normalize(vec3(-.5,-.68,.62)), h = normalize(l+vec3(0.,0.,1.));
    float d = max(dot(n,l),0.), s = pow(max(dot(n,h),0.),26.);
    float wide = dot(p/R,vec2(-.55,-.72));                       // the light comes from the upper left and stays there
    return vec3(.93,.965,1.)*(.06+1.30*d+.42*wide)*dull+vec3(.92,.97,1.)*s*.42;
  }
  void main(){
    vec2 p = vPos-vB.xy; float n = vA.x, R = vA.y, kind = vA.z, turn = uTurn[int(vB.z+.5)];
    mat2 M = rot(turn);
    if(kind > 2.5){ o = vec4(0.,0.,0.,.62*smoothstep(7.,-7.,teeth(M*(p-vec2(5.,8.)),n,R))); return; }
    float r = length(p); if(r > R*(1.+2./n)+1.5){ o = vec4(0.); return; }
    vec2 q = M*p; float d = body(q,n,R,kind), a = smoothstep(uPx*.75,-uPx*.75,d); if(a <= 0.){ o = vec4(0.); return; }
    if(kind > 1.5){
      float ring = min(abs(r-R*.55)-R*.16, r-R*.12); a *= .55+.45*step(ring,0.);
      vec3 far = mix(vec3(.05,.10,.085),vec3(.13,.25,.20),smoothstep(-3.,0.,d));
      o = vec4(far,1.)*a*.8; return;
    }
    vec2 e = vec2(.6,0.), g = vec2(0.);
    if(d > -3.2) g = vec2(body(M*(p+e.xy),n,R,kind)-body(M*(p-e.xy),n,R,kind), body(M*(p+e.yx),n,R,kind)-body(M*(p-e.yx),n,R,kind))/1.2;
    float ang = atan(p.y,p.x), bev = smoothstep(-3.1,-.3,d);
    vec3 nor = normalize(vec3(g*bev*1.5,1.));
    float brush = n1(r*2.6+n)*.5+n1(r*7.)*.5;                     // turned on a lathe: fine rings
    float cone = pow(abs(cos(ang+.92)),9.)+.7*pow(abs(cos(ang-.55)),14.);
    vec3 c = steel(nor,p,R,.90+.10*brush)*(.92+.34*cone*(1.-bev*.6));
    c *= 1.-.45*smoothstep(-.6,.6,d);                             // a dark edge
    float hub = kind < .5 ? .30*R : .44*R;
    if(kind < .5){
      // a groove in the rim
      float gr = abs(r-R*.80)-.55; c *= 1.-.32*smoothstep(uPx,-uPx,gr);
      float t = inner(q,R); c *= 1.-.55*smoothstep(4.,0.,t)*smoothstep(-1.,0.,t);
      float on = smoothstep(uPx,-uPx,t);
      c = mix(c, steel(normalize(vec3(p/max(r,1.)*smoothstep(-2.,0.,t)*.9,1.)),p,R*.4,.66), on);
    } else {
      float gr = abs(r-R*.60)-R*.085; c = mix(c,c*.30,smoothstep(uPx,-uPx,gr));
    }
    // the hub: brushed in circles, so its light looks like two fans that stay still while the gear turns
    float h = r-hub; c *= 1.-.6*smoothstep(3.5,0.,h)*smoothstep(-.5,0.,h);
    vec3 disc = vec3(.72,.76,.79)*(.60+.10*n1(r*4.+3.)+1.25*cone)+vec3(.05);
    disc *= 1.-.5*smoothstep(.9,.0,abs(r-hub*.70)); disc += .30*smoothstep(.8,0.,abs(r-hub*.70+1.1))*smoothstep(.2,-.9,p.y/hub);
    disc = mix(disc, steel(normalize(vec3(p/max(r,1.)*smoothstep(-2.,0.,h),1.)),p,hub,1.), smoothstep(-2.,-.6,h));
    c = mix(c,disc,smoothstep(uPx,-uPx,h));
    float pin = r-hub*.36;
    if(kind < .5){ c *= 1.-.6*smoothstep(1.8,0.,abs(pin)); c = mix(c,steel(normalize(vec3(p/hub*1.6,1.)),p,hub,1.05),smoothstep(uPx,-uPx,pin)); }
    else { float z = r-hub*.45; c *= 1.-.5*smoothstep(1.6,0.,z); c = mix(c,vec3(.012,.02,.018),smoothstep(uPx,-uPx,z)); }
    // green light of the lines, and the charge that jumps over the steel
    float hit = charge(vA.w,520.);
    float under = max(dot(nor.xy,normalize(vec2(.6,.8))),0.);
    c += GREEN*(under*.34+(.055+.05*sin(uTime*.9+n))*smoothstep(R*.75,0.,r));
    float crawl = hit <= 0. ? 0. : pow(1.-abs(n1(ang*3.+uTime*9.+vB.z*7.)*2.-1.),9.)*smoothstep(5.,0.,abs(r-R*(.80+.24*n1(ang*4.-uTime*7.)-.10)));
    c += (GREEN*.6+ICE*.5)*hit*(crawl*2.4+.9*bev*smoothstep(3.,0.,abs(d))+.55*exp(-r*r/(R*R*.10)));
    o = vec4(1.-exp(-c*1.18),1.)*a;
  }`;

  // Lines and their round ends. vA: way at the start and at the end, strength at rest, kind (0 line, 1 end); vB: across, way, round end radius
  const LINE = HEAD + `
  void main(){
    float s = vB.y, d;
    if(vA.w > .5){ float r = length(vB.xy), R = vB.z; d = abs(r-R)-.9; s = vA.x; float soft = smoothstep(R*4.,R*2.2,r);
      float hit = charge(s,150.);
      float core = smoothstep(uPx*.8,-uPx*.8,d), in0 = smoothstep(uPx,-uPx,r-R);
      vec3 c = mix(GREEN,vec3(.85,1.,.92),.45)*core*vA.z*1.1+vec3(.02,.05,.035)*in0*(1.-core)*min(vA.z*2.,1.)+GREEN*soft*exp(-r*r/(R*R*4.))*.42*vA.z+(GREEN*.4+ICE*.6)*hit*(core*1.4+soft*exp(-r*r/(R*R*4.))*1.2);
      c = 1.-exp(-c*1.3); o = vec4(c,max(max(c.r,max(c.g,c.b)),in0*min(vA.z*2.,1.))); return; }
    float over = max(max(vA.x-s,s-vA.y),0.);
    s = clamp(s,vA.x,vA.y);
    float hit = charge(s,170.), live = step(.001,hit);
    float strong = live*min(hit*1.6,1.)*3.2*(1.-smoothstep(0.,14.,over)), bend = (n1(s*.11-uTime*21.)-.5)*strong;
    if(length(vec2(vB.x,over)) > 20.){ o = vec4(0.); return; }
    d = length(vec2(vB.x+bend+(n1(s*.45+uTime*33.)-.5)*.7*strong,over)); float wide = length(vec2(vB.x+bend,over));
    float rest = vA.z;
    float beat = fract(s/230.-uTime*.34), run = pow(beat,22.)*smoothstep(1.,.985,beat)*min(vA.z*1.3,1.);
    float w = 1.05+.25*vA.z, core = smoothstep(w+uPx*.6,w-uPx*.6,d);
    float edge = smoothstep(17.,9.,d);
    vec3 c = GREEN*(core*rest+exp(-d*d/16.)*.36*rest*rest+exp(-d/5.5)*.10*rest)+mix(GREEN,vec3(1.),.72)*(core*run*1.3+exp(-d*d/11.)*run*.55);
    c += mix(GREEN,vec3(1.),smoothstep(.25,1.,hit))*(core*1.9+exp(-wide*wide/9.)*.95)*hit+mix(GREEN,ICE,.35)*(exp(-wide/4.5)*.55)*hit;
    c = 1.-exp(-c*1.3*edge);
    o = vec4(c,max(max(c.r,max(c.g,c.b)),core*min(rest*1.6,1.)*.9));
  }`;

  // The flash where the lightning meets the corner
  const FLASH = HEAD + `
  uniform vec2 uFlash;            // its light, its number
  void main(){
    vec2 p = vPos-vB.xy; float r = length(p), a = atan(p.y,p.x);
    float ray = pow(n1(a*2.8+uFlash.y*7.)*n1(a*7.+uFlash.y*3.),2.2)*exp(-r/22.)*3.2;
    vec3 c = ICE*uFlash.x*(exp(-r*r/26.)*2.4+exp(-r/13.)*.8+ray+exp(-r*r/3200.)*.16)+GREEN*uFlash.x*exp(-r/36.)*.22;
    c = (1.-exp(-c))*smoothstep(88.,40.,r); o = vec4(c,max(c.r,max(c.g,c.b)));
  }`;

  // The charge arrives in the Telegram window: its edge shines, inwards a little and outwards like a lamp
  const LAMP = HEAD + `
  uniform vec4 uBox; uniform float uLamp;      // left, top, width, height; strength
  void main(){
    vec2 p = abs(vPos-uBox.xy-uBox.zw*.5)-uBox.zw*.5+14.; float d = length(max(p,0.))+min(max(p.x,p.y),0.)-14.;
    vec3 c = GREEN*(d > 0. ? exp(-d/15.)*.75 : exp(d/16.)*.42)+mix(GREEN,ICE,.6)*exp(-d*d/5.)*1.5;
    c = (1.-exp(-c*uLamp))*smoothstep(50.,26.,d); o = vec4(c,max(c.r,max(c.g,c.b)));
  }`;

  const VIEW = [-80, -56, 760, 548], CORNER = [10.5, 11.5], SPEED = 980, LATE = 700 / SPEED;     // LATE: the charge reaches the Telegram window
  // The gears: middle, teeth, who drives it. The first one is the motor
  const M = 64 / 9, big = [[94, 130], [195, 208], [94, 286]];
  const GEARS = [
    { at: big[0], n: 18, way: 175 }, { at: big[1], n: 18, by: 0, way: 300 }, { at: big[2], n: 18, by: 1, way: 425 },
    { at: [174, 84], n: 8, by: 0, way: 262 }, { at: [258, 276], n: 8, by: 1, way: 385 }, { at: [167, 343], n: 8, by: 2, way: 515 },
    { at: [56, 208], n: 9, by: 0, way: 260, far: true }, { at: [250, 128], n: 11, by: 3, way: 330, far: true }, { at: [226, 346], n: 13, by: 4, way: 470, far: true }, { at: [52, 372], n: 8, by: 2, way: 500, far: true }
  ];
  for (const g of GEARS) {
    g.r = M * g.n / 2; const d = GEARS[g.by]; if (!d) continue;
    const a = Math.atan2(g.at[1] - d.at[1], g.at[0] - d.at[0]);
    g.turn = t => a + Math.PI + Math.PI / g.n - (t - a) * d.n / g.n;
  }
  const RED = 208, GREY = 112;                       // height of the two price lines: 1.400 and 1.415 euros
  const day = i => 322 + i * 56;

  // The Telegram window: left, top, width, height
  const chat = near => near ? [288, 236, 278, 172] : [306, 250, 256, 158];

  // All lines: points, way from the corner to their start, strength, end (radius of the ring), side of the end
  function lines(near) {
    const list = [], add = (pts, way, power, end = 0, start = 0) => list.push({ pts, way, power, end, start });
    const between = (a, b, way) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (b[0] - a[0]) / L, y = (b[1] - a[1]) / L, off = 11, from = 16;
      for (const k of [-1, 1]) add([[a[0] + x * from - y * off * k, a[1] + y * from + x * off * k], [b[0] - x * from - y * off * k, b[1] - y * from + x * off * k]], way, .95);
    };
    between(big[0], big[1], 190); between(big[1], big[2], 315);
    const ring = (c, r, from, to, way, power, end) => { const p = [], n = Math.ceil(Math.abs(to - from) / 9); for (let i = 0; i <= n; i++) { const a = (from + (to - from) * i / n) * Math.PI / 180; p.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); } add(p, way, power, end); };
    ring(big[0], 79, 200, 268, 116, .85, 3.4);
    ring(big[1], 79, -62, -14, 330, .22); ring(big[1], 85, 12, 30, 340, .22);
    // the green price line starts at the second hub and ends in the Telegram window
    const w = chat(near);
    add([[218, RED], [day(4), RED]], 322, 1, 5, 0);
    add([[day(4), RED + 5], [day(4), w[1]]], 655, .85);
    // the second price: from the small gear on top
    add([[205, 84], [262, 84], [290, GREY], [day(4), GREY]], 290, .42, 4);
    // from the frame into the machine, and out again
    add([[14, 330], [32, 330]], 330, .8); add([[150, 425], [150, 386]], 600, .8, 3); add([[182, 425], [182, 386]], 632, .8, 3);
    add([[w[0] + w[2] + 2, 332], [585, 332]], 900, .7); add([[w[0] + w[2] + 2, 358], [585, 358]], 926, .7);
    add([[430, 15], [430, 27], [420, 37]], 440, .3, 2.6); add([[462, 15], [462, 37]], 470, .3, 2.6);
    add([[232, 425], [232, 398], [262, 368], [262, 322]], 520, .3, 2.6); add([[250, 425], [250, 404], [276, 378], [276, 330]], 540, .3, 2.6);
    add([[226, 15], [226, 44], [250, 68], [250, 84]], 260, .3, 2.6); add([[242, 15], [242, 38], [272, 68]], 280, .3, 2.6);
    // the edge of the Telegram window, both ways round
    const [x, y, W, H] = w, k = 12, mid = day(4);
    add([[mid, y], [x + W - k, y], [x + W, y + k], [x + W, y + H - k], [x + W - k, y + H], [x + W / 2, y + H]], 700, 0);
    add([[mid, y], [x + k, y], [x, y + k], [x, y + H - k], [x + k, y + H], [x + W / 2, y + H]], 700, 0);
    return list;
  }
  // The frame, from the corner in both directions
  const FRAME = [[[8, 20], [8, 421], [19, 432], [300, 432]], [[19, 8], [581, 8], [592, 19], [592, 421], [581, 432], [300, 432]]];
  // Where a wire leaves the frame: its way along the frame
  const along = ([x, y]) => x < 30 ? y - 10 : y < 30 ? x - 10 : x > 570 ? 582 + y - 10 : y > 400 ? 422 + x - 10 : 0;

  function mesh(list) {
    const v = [], W = 18;
    const put = (x, y, a, b) => v.push(x, y, ...a, ...b);
    const quad = (c, r, a, b) => { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) put(c[0] + x * r, c[1] + y * r, a, b(x * r, y * r)); };
    for (const { pts, way, power, end, start } of list) {
      const len = [0]; pts.forEach((p, i) => i && len.push(len[i - 1] + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1])));
      const last = pts.length - 1, dir = pts.slice(1).map((p, i) => { const L = len[i + 1] - len[i]; return [(p[0] - pts[i][0]) / L, (p[1] - pts[i][1]) / L]; });
      const A = [way, way + len[last] - (end ? end : 0), power, 0];
      const edge = pts.map((p, i) => {
        const a = dir[Math.max(i - 1, 0)], b = dir[Math.min(i, last - 1)], nx = -(a[1] + b[1]), ny = a[0] + b[0], q = nx * nx + ny * ny, m = 2 / q;   // mitre
        const out = i === 0 ? -W : i === last ? W : 0, c = i === 0 ? b : a;
        return { x: p[0] + c[0] * out, y: p[1] + c[1] * out, nx: nx * m, ny: ny * m, s: way + len[i] + out };
      });
      for (let i = 0; i < last; i++) {
        const [a, b] = [edge[i], edge[i + 1]], c = (e, k) => put(e.x + e.nx * W * k, e.y + e.ny * W * k, A, [W * k, e.s, 0, 0]);
        c(a, -1); c(b, -1); c(b, 1); c(a, -1); c(b, 1); c(a, 1);
      }
      if (end) quad(pts[last], end * 4, [A[1], 0, Math.max(power, .3), 1], (x, y) => [x, y, end, 0]);
      if (start) quad(pts[0], start * 4, [way, 0, Math.max(power, .3), 1], (x, y) => [x, y, start, 0]);
    }
    return v;
  }

  window.Gears = function (box, options = {}) {
    if (!box) return null;
    // Without motion or WebGL 2 a picture of the machine stands in. It is only loaded then
    const picture = () => { box.querySelectorAll('.gears-still').forEach(i => i.setAttribute('href', i.dataset.href)); return null; };
    if (options.still || !window.IntersectionObserver) return picture();
    const canvas = Object.assign(document.createElement('canvas'), { className: 'machine' });
    canvas.setAttribute('aria-hidden', 'true');
    const small = matchMedia('(max-width: 1100px)');
    let gl, parts = null, seen = false, wanted = false, frame = 0, last = 0, clock = 20, hit = null, lost = false;
    const CALM = .17;                         // pace of the first gear without a strike
    let turn = .12, speed = CALM;

    function link(fragment) {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]]) {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
      }
      ['aPos', 'aA', 'aB'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); return p;
    }
    function program(p) {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join('\n'));
      const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); }
      gl.useProgram(p); gl.uniform4fv(u.uView, VIEW);
      return { p, u };
    }
    function buffer(data) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      [[2, 0], [4, 8], [4, 24]].forEach(([n, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, at); });
      return { vao, n: data.length / 10 };
    }
    function shape() {
      // the wires outside the frame are read from the drawing itself
      const wires = [...box.querySelectorAll('.wire')].map(w => {
        const pts = []; let x = 0, y = 0;
        for (const [, c, a] of w.getAttribute('d').matchAll(/([MHVL])([^MHVL]*)/g)) { const n = a.trim().split(/[ ,]+/).map(Number); if (c === 'H') x = n[0]; else if (c === 'V') y = n[0]; else [x, y] = n; pts.push([x, y]); }
        return { pts, way: along(pts[0]), power: 0, end: 0, start: 0 };
      });
      const w = chat(small.matches), o = 50, [a, b, c, d] = [w[0] - o, w[1] - o, w[0] + w[2] + o, w[1] + w[3] + o];
      parts.window = w; parts.room = buffer([[a, b], [c, b], [c, d], [a, b], [c, d], [a, d]].flatMap(p => [...p, 0, 0, 0, 0, 0, 0, 0, 0]));
      parts.lines = buffer(mesh([...lines(small.matches), ...FRAME.map(pts => ({ pts, way: 0, power: 0, end: 0, start: 0 })), ...wires]));
    }
    async function build() {
      parts = null; const made = [GEAR, LINE, FLASH, LAMP].map(link);
      await window.whenLinked(gl, made); if (lost) return;
      const [gear, line, flash, lamp] = made.map(program); parts = { gear, line, flash, lamp };
      const v = [], quad = (g, i, kind, r) => { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) v.push(g.at[0] + x * r, g.at[1] + y * r, g.n, g.r, kind, g.way, ...g.at, i, 0); };
      GEARS.forEach((g, i) => g.far && quad(g, i, 2, g.r * (1 + 2 / g.n) + 2));
      GEARS.forEach((g, i) => g.far || quad(g, i, 3, g.r * (1 + 2 / g.n) + 15));
      GEARS.forEach((g, i) => g.far || quad(g, i, g.n > 12 ? 0 : 1, g.r * (1 + 2 / g.n) + 2));
      parts.gears = buffer(v);
      const f = []; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) f.push(CORNER[0] + x * 90, CORNER[1] + y * 90, 0, 0, 0, 0, ...CORNER, 0, 0);
      parts.star = buffer(f); shape();
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    function resize() {
      const w = Math.round(Math.min(canvas.clientWidth * Math.min(devicePixelRatio || 1, 2), 1500)), h = Math.round(w * VIEW[3] / VIEW[2]);
      if (w && canvas.width !== w) { canvas.width = w; canvas.height = h; }
    }
    const pulse = (t, from, up, down) => t < from ? 0 : Math.min((t - from) / up, 1) * Math.exp(-Math.max(t - from - up, 0) / down);
    function move(dt) {
      clock += dt;
      if (hit && (hit.t += dt) > 5) hit = null;
      // The charge reaches the first gear and pushes it, then friction brings it back to its calm pace
      const pushed = hit && hit.t > GEARS[0].way / SPEED && hit.t < GEARS[0].way / SPEED + .55;
      speed += pushed ? dt * 2.2 * hit.power : (CALM - speed) * (1 - Math.exp(-dt * .9));
      turn = (turn + speed * dt) % (Math.PI * 2 * 72);
    }
    function draw(warm) {
      if (!parts || lost) return;
      const angles = new Float32Array(12); GEARS.forEach((g, i) => { angles[i] = g.turn ? g.turn(angles[g.by]) : turn; });
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const strike = hit ? [hit.t * SPEED, hit.power * Math.exp(-hit.t * .42), hit.t] : [-1, 0, 9];
      const use = (k, mesh) => { const { p, u } = parts[k]; gl.useProgram(p); gl.uniform1f(u.uPx, VIEW[2] / canvas.width); gl.uniform1f(u.uTime, clock % 600); gl.uniform3fv(u.uHit, strike); gl.bindVertexArray(parts[mesh].vao); return u; };
      const show = mesh => gl.drawArrays(gl.TRIANGLES, 0, parts[mesh].n);
      gl.uniform1fv(use('gear', 'gears').uTurn, angles); show('gears');
      use('line', 'lines'); show('lines');
      const flash = hit ? hit.power * Math.max(pulse(hit.t, 0, .03, .13), .85 * pulse(hit.t, .30, .04, .30)) : 0;
      if (flash > .003 || warm) { gl.uniform2f(use('flash', 'star').uFlash, flash, hit ? hit.seed + (hit.t > .3) : 0); show('star'); }
      const late = hit ? hit.t - LATE : -1, lamp = late > 0 ? hit.power * Math.max(pulse(late, 0, .10, .75), .8 * pulse(late, .34, .06, 1.1)) : 0;
      if (lamp > .003 || warm) { const u = use('lamp', 'room'); gl.uniform4fv(u.uBox, parts.window); gl.uniform1f(u.uLamp, lamp); show('room'); }
    }
    function loop(ms) {
      frame = requestAnimationFrame(loop);
      const gap = ms - last; if (gap < 13) return;      // 60 pictures a second are enough
      last = ms; move(Math.min(gap / 1000, .05)); draw();
    }
    function check() {
      const go = seen && wanted && parts && !lost;
      if (go && !frame) { resize(); last = performance.now(); frame = requestAnimationFrame(loop); }
      if (!go && frame) { cancelAnimationFrame(frame); frame = 0; }
    }
    // "when": the page decides when there is time for it
    async function start() {
      await options.when; gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
      if (!gl) return picture();
      // The first use of every program takes longest, so it happens here and not when the machine comes into view
      await build(); box.append(canvas); resize(); draw(true); draw(); box.classList.add('turning');
      new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (!seen) hit = null; check(); if (seen && !frame) draw(); }).observe(box);
    }
    start().catch(e => { console.error(e); parts = null; picture(); });
    addEventListener('resize', () => { if (parts && !lost) { resize(); if (!frame) draw(); } });
    small.addEventListener('change', () => { if (parts && !lost) { shape(); draw(); } });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; picture(); box.classList.remove('turning'); check(); });
    canvas.addEventListener('webglcontextrestored', () => { lost = false; build().then(() => { draw(); box.classList.add('turning'); check(); }, console.error); });
    return {
      play() { wanted = true; check(); },
      pause() { wanted = false; check(); },
      // Where the lightning should end, in the measure of the sky. Nothing while the corner is out of view
      node() {
        if (!frame) return null;
        const r = box.getBoundingClientRect(), k = r.width / 600, x = r.left + CORNER[0] * k, y = r.top + CORNER[1] * k;
        return y < 40 || y > innerHeight * .8 || x < 0 ? null : [(x - innerWidth / 2) / innerHeight, .5 - y / innerHeight, r.height / innerHeight];
      },
      strike(force = 1) { hit = { t: 0, power: force, seed: Math.floor(Math.random() * 90) }; },
      step(dt) { move(dt); draw(); },     // one single picture, for tests
      get angles() { const a = []; GEARS.forEach((g, i) => { a[i] = g.turn ? g.turn(a[g.by]) : turn; }); return a; },
      get gears() { return GEARS; },
      get ready() { return !!parts; },
      get running() { return !!frame; }
    };
  };
})();
