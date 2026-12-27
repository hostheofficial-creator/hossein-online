// The opening screen: lightning writes a greeting, and the same stars then draw the story, one picture after the other.
// The drawings are plain SVG lines in the page (.sketch svg). They become glass bodies with neon lines, turned gently in space;
// the stars stream along the lines. Without WebGL or with reduced motion the greeting stays as a line.
(() => {
  const N = 1024;                 // points along the lines of one drawing
  // Shared by all layers: the lines are stored in a small table (place, number of the line), everything turns together
  const SPACE = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D;
  uniform sampler2D uLines;       // two rows for every drawing: its lines and its fine lines
  uniform vec4 uStage;            // middle of the drawing, its size, width of the screen
  uniform vec2 uTurn;
  uniform float uTime;
  vec4 at(int row, float s){ float x = clamp(s,0.,1.)*${N - 1}.; int i = int(x); vec4 a = texelFetch(uLines,ivec2(i,row),0), b = texelFetch(uLines,ivec2(min(i+1,${N - 1}),row),0); return a.w==b.w ? vec4(mix(a.xy,b.xy,x-float(i)),0.,a.w) : a; }
  vec3 turn(vec3 p){
    float c = cos(uTurn.x), s = sin(uTurn.x), d = cos(uTurn.y), e = sin(uTurn.y);
    p.xz = vec2(p.x*c+p.z*s, p.z*c-p.x*s); p.yz = vec2(p.y*d-p.z*e, p.z*d+p.y*e); return p;
  }
  vec3 seen(vec3 p){ p = turn(p); float k = 330./(330.-p.z); return vec3(p.xy*k, k); }
  vec4 clip(vec2 p){ vec2 s = uStage.xy+p*uStage.z; return vec4(s.x*2./uStage.w, s.y*2., 0., 1.); }
  `;
  const STARS = SPACE + `
  in vec4 seed;                   // four chances
  uniform vec4 uGo;               // seconds since the change, seconds for the writing, seconds for one flight, on the first time 1
  uniform ivec2 uRow;             // the old and the new drawing
  uniform float uPixel, uGlow;    // glow: 0 the stars, 1 their soft light
  uniform vec2 uField;            // size of the whole screen in the measure of the drawing
  uniform vec3 uMouse, uColour, uBefore, uSecond;
  out vec4 tint;
  float ease(float t){ return t*t*t*(t*(6.*t-15.)+10.); }
  float hash(float v){ return fract(sin(v*127.1)*43758.5453); }
  // kinds: below .62 they sit on the line, below .84 they circle around it, the rest is dust
  vec4 home(int row, float kind, float salt, out float s, out float fade){
    float r = hash(seed.x*91.7+salt), own = seed.y;
    s = r; fade = 1.;
    vec4 a = at(row, s);
    // stream along: only as far as the same line goes
    float speed = kind<.62 ? .004+.010*own : .012+.02*own, t = fract(own*7.3+uTime*.11*(.6+own)), go = (t-.5)*speed*9.;
    vec4 b = at(row, s+go);
    if (b.w==a.w && s+go>0. && s+go<1.) { fade = smoothstep(0.,.18,t)*(1.-smoothstep(.82,1.,t)); a = b; s += go; } 
    vec4 n1 = at(row, s-.0015), n2 = at(row, s+.0015); vec2 d = n2.xy-n1.xy; d = n1.w==n2.w && dot(d,d)>1e-6 ? normalize(d) : vec2(1.,0.);
    vec2 n = vec2(-d.y,d.x); float g = seed.z*6.283;
    vec3 p = vec3(a.xy, a.z);
    if (kind<.62) p += vec3(n*(seed.w-.5)*.55, (seed.z-.5)*2.);
    else if (kind<.84) { float w = g+uTime*(.8+1.6*own)+s*160., q = .9+2.4*seed.w*seed.w; p += vec3(n*cos(w)*q, sin(w)*q*1.6); }
    else { float q = 5.+20.*seed.w; p += vec3(cos(g+uTime*.05)*q*1.3, sin(g*1.7+uTime*.07)*q*.8, sin(g*2.3+uTime*.06)*30.); }
    return vec4(p, 1.);
  }
  void main(){
    float kind = seed.x*.999, r2 = fract(seed.y*57.31), r3 = fract(seed.z*91.7), s0, s1, f0, f1;
    float k = fract(kind*31.7+seed.w); k = fract(k+seed.y);
    vec3 b = home(uRow.y, k, float(uRow.y)*.37+1.3, s1, f1).xyz, a;
    if (uGo.w>.5) { a = vec3((hash(seed.x*17.3)-.5)*uField.x-uStage.x/uStage.z, (hash(seed.y*23.9)-.5)*uField.y-uStage.y/uStage.z, (seed.z-.5)*60.); s0 = 0.; f0 = 1.; }
    else a = home(uRow.x, k, float(uRow.x)*.37+1.3, s0, f0).xyz;
    float own = clamp((uGo.x-s1*uGo.y-r2*.35)/(uGo.z*(.75+.5*r3)),0.,1.), e = ease(own), fly = sin(3.14159*e);
    // On the way they swing out like a small galaxy
    vec3 p = mix(a,b,e), d = b-a;
    float w = fly*(1.1+1.5*r2)*(1.-uGo.w*.6); vec2 c = p.xy*(1.+fly*(.25+.5*r3)*(1.-uGo.w)); 
    p.xy = mix(p.xy, mat2(cos(w),sin(w),-sin(w),cos(w))*c, 1.-uGo.w*.75);
    p.xy += vec2(-d.y,d.x)*fly*(r2-.5)*.35; p.z += fly*(seed.w-.5)*130.;
    vec3 v = seen(p); vec4 o = clip(v.xy);
    // They step aside for the mouse or the finger
    vec2 q = vec2(o.x*uStage.w,o.y)*.5, m = q-uMouse.xy; float near = exp(-dot(m,m)*75.)*uMouse.z;
    q += normalize(m+1e-4)*near*.07; o.xy = vec2(q.x*2./uStage.w,q.y*2.); gl_Position = o;
    float dust = step(.84,k), loose = step(.62,k), line = own>=.5 ? s1 : s0;
    float run = fract(uTime*.16-line), two = fract(run+.5), wave = pow(1.-run,16.)*smoothstep(0.,.014,run)+pow(1.-two,16.)*smoothstep(0.,.014,two)*.6;
    float head = uGo.w*exp(-abs(uGo.x-s1*uGo.y-uGo.z)*7.)*(1.-dust);
    float twinkle = .66+.34*sin(uTime*(1.5+3.*r2)+r3*60.), fade = mix(mix(f0,f1,e),1.,fly);
    vec3 tone = mix(uColour,uSecond,clamp(b.x/150.+.5+(r3-.5)*.5,0.,1.));
    vec3 col = mix(mix(uBefore,tone,smoothstep(.2,.8,e)), vec3(1.,.97,.92), clamp(.10+wave*.55+head+fly*.2+near*.5-dust*.2,0.,1.)*.85);
    float light = mix(mix(.72,.62,loose),.42*r3+.1,dust)*twinkle+wave*.8*(1.-dust)+head*1.4+fly*.15+near*.3;
    light *= fade*mix(1.,smoothstep(0.,.25,own)*.45+.55,uGo.w);
    float big = mix(mix(1.5+3.4*r2*r2*r2, 1.1+1.5*r2, loose), 1.+2.2*r2*r2, dust)+wave*1.1*(1.-dust)+head*3.+near*.8;
    gl_PointSize = max(uPixel*v.z*mix(big*1.35, 26.+wave*22., uGlow), 1.2);
    tint = vec4(col*light*mix(1.,.022*(1.-dust)*(1.-fly*.5),uGlow), 1.-uGlow);
  }`;
  const POINT = `#version 300 es
  precision mediump float;
  in vec4 tint; out vec4 o;
  void main(){ vec2 d = gl_PointCoord*2.-1.; float r = dot(d,d); if(r>1.) discard; float l = 1.-r; vec3 c = tint.rgb*mix(l*l*.6, l*l*.5+(1.-smoothstep(.05,.42,r))*.95, tint.a); o = vec4(c,max(c.r,max(c.g,c.b))); }`;

  // The lines: a bright thread with a soft light around it, always as sharp as the screen allows.
  // Overlapping pieces don't add up (gl.MAX), so corners stay clean
  const THREAD = SPACE + `
  in vec2 corner;                 // 0 the start, 1 the end of a piece; -1 and 1 its two sides
  in float piece;
  uniform int uLine;
  uniform vec4 uLook;             // depth, half width of the light, brightness of the light, brightness of the thread
  uniform vec3 uShow;             // drawn up to here, gone up to here, 1 = the glass between front and back
  uniform vec2 uHalf;             // half width of the thread, size of one pixel
  out vec3 way; out float across; out vec2 place; out vec4 ends; out float from;
  vec2 along(vec2 a, vec2 b){ vec2 d = b-a; return dot(d,d)>1e-9 ? normalize(d) : vec2(1.,0.); }
  void main(){
    int i = int(piece+.5), e = int(corner.x+.5); float side = corner.y;
    vec4 a = texelFetch(uLines,ivec2(i,uLine),0), b = texelFetch(uLines,ivec2(i+1,uLine),0), p = e==0 ? a : b;
    if (a.w!=b.w) { gl_Position = vec4(9.); return; }
    way = vec3((float(i+e))/${N - 1}., p.x, p.y);
    if (uShow.z>.5) { across = side; gl_Position = clip(seen(vec3(p.xy, side*uLook.x)).xy); return; }
    // Gentle bends share one edge; at a sharp corner or the end of a line the piece reaches further and gets a round end
    vec4 q = texelFetch(uLines,ivec2(e==0 ? max(i-1,0) : min(i+2,${N - 1}),uLine),0);
    vec2 A = seen(vec3(a.xy,uLook.x)).xy, B = seen(vec3(b.xy,uLook.x)).xy, Q = seen(vec3(q.xy,uLook.x)).xy, d = along(A,B), f = e==0 ? along(Q,A) : along(B,Q), P = e==0 ? A : B;
    bool round = q.w!=p.w || q.xy==p.xy || dot(d,f)<.93; vec2 m = round ? d : normalize(d+f);
    place = P+vec2(-m.y,m.x)*side*uLook.y+(round ? d*uLook.y*(float(e)*2.-1.) : vec2(0.)); ends = vec4(A,B); from = float(i); across = 0.; gl_Position = clip(place);
  }`;
  const SHINE = `#version 300 es
  precision highp float;
  uniform vec4 uLook; uniform vec3 uShow, uColour, uSecond; uniform vec2 uHalf; uniform float uTime, uOn;
  in vec3 way; in float across; in vec2 place; in vec4 ends; in float from; out vec4 o;
  void main(){
    vec2 d = ends.zw-ends.xy, q = place-ends.xy; float h = clamp(dot(q,d)/max(dot(d,d),1e-9),0.,1.);
    float s = uShow.z>.5 ? way.x : (from+h)/${N - 1}., show = (1.-smoothstep(uShow.x-.02,uShow.x,s))*smoothstep(uShow.y-.02,uShow.y,s)*uOn;
    vec3 c = mix(uColour,uSecond,clamp(way.y/150.+.5,0.,1.));
    float run = fract(uTime*.16-s), two = fract(run+.5), wave = pow(1.-run,16.)*smoothstep(0.,.014,run)+pow(1.-two,16.)*smoothstep(0.,.014,two)*.6, tip = (1.-smoothstep(0.,.05,abs(uShow.x-s)))*step(uShow.x,1.);
    if (uShow.z>.5) { float l = .55+.45*across; c *= show*(uLook.w*(.35+l*l)+wave*.10); o = vec4(c,max(c.r,max(c.g,c.b))); return; }
    float r = length(q-d*h), soft = max(exp(-r*r/(uLook.y*uLook.y)*7.)-.0009,0.), core = (1.-smoothstep(max(uHalf.x-uHalf.y,0.),uHalf.x+uHalf.y,r))*min(uHalf.x/uHalf.y*1.4,1.);
    c = (c*soft*uLook.z*(1.+wave*2.4+tip*3.)+mix(c,vec3(1.,.97,.93),clamp(.10+wave*.55+tip,0.,1.))*core*uLook.w*(1.+wave*.7+tip))*show; o = vec4(c,max(c.r,max(c.g,c.b)));
  }`;
  // The glass: closed areas of the drawing with fine lines of light, and a gleam that wanders over them
  const GLASS = SPACE + `
  in vec2 corner; uniform vec3 uTile; out vec2 uv; out vec2 place;
  void main(){ vec2 c = corner; place = vec2(c.x*200.-100.,48.-c.y*100.); uv = vec2(c.x,(c.y+uTile.x)/uTile.y); vec3 v = seen(vec3(place,uTile.z)); gl_Position = vec4(clip(v.xy).xy,0.,1.)/v.z; }`;
  const SHEET = `#version 300 es
  precision highp float;
  uniform sampler2D uAreas; uniform vec3 uColour, uSecond; uniform float uTime, uOn;
  in vec2 uv, place; out vec4 o;
  void main(){
    float m = texture(uAreas,uv).r; vec3 c = mix(uColour,uSecond,clamp(place.x/150.+.5,0.,1.));
    float w = fwidth(place.y), y = abs(fract(place.y*.75)-.5)*2., lines = smoothstep(.62,.62+w*2.4,y)*(1.-smoothstep(.3,1.2,w));
    float g = place.x*.8+place.y*.6-mod(uTime*46.,420.)+190., gleam = exp(-g*g*.004);
    c *= m*uOn*(.045+.075*smoothstep(-50.,50.,place.y)+lines*.050+gleam*.20); o = vec4(c,max(c.r,max(c.g,c.b)));
  }`;
  // The net: a few far stars, joined by fine lines when they come close to each other
  const NET = SPACE + `
  in vec4 knot; uniform float uPixel; out float l;
  void main(){ vec3 v = seen(knot.xyz); gl_Position = clip(v.xy); gl_PointSize = max(uPixel*4.2*v.z,2.); l = knot.w; }`;
  const WIRE = `#version 300 es
  precision mediump float;
  uniform vec3 uColour; uniform float uOn, uDot; in float l; out vec4 o;
  void main(){ float a = 1.; if (uDot>.5) { vec2 d = gl_PointCoord*2.-1.; a = 1.-smoothstep(.1,1.,dot(d,d)); } vec3 c = mix(uColour,vec3(1.),uDot*.45)*l*a*uOn; o = vec4(c,max(c.r,max(c.g,c.b))); }`;

  // Colours of every drawing, from left to right: warm greeting, then the colours of the chapters
  const COLOURS = [[1, .60, .22], [1, .46, .12], [.24, .50, 1], [1, .60, .18], [.16, .90, .50]];
  const SECOND = [[1, .80, .46], [1, .70, .30], [.42, .82, 1], [1, .84, .48], [.55, 1, .78]];
  const DEEP = [2.2, 7, 6, 5, 3];
  // Times in seconds: the lightning writes the greeting, then every drawing stays. PACE below 1: the stars fly faster to the next one
  const WRITE = 2.5, PACE = .65, STAY = [3.64, 3.12, 3.12, 3.12, 3.12], GREET = 5.3;

  // Points along an SVG line. The browser's own getPointAtLength starts at the beginning every time: a second of work for all drawings
  function line(d) {
    const pts = []; let x = 0, y = 0, sx = 0, sy = 0, l = 0;
    const to = (u, v) => { l += Math.hypot(u - x, v - y); x = u; y = v; pts.push(l, x, y); };
    for (const [, c, rest] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
      const n = (rest.match(/-?(?:\d+\.?\d*|\.\d+)/g) || []).map(Number);
      if (c === 'M') { [x, y] = [sx, sy] = n; pts.push(l, x, y); for (let i = 2; i < n.length; i += 2) to(n[i], n[i + 1]); }
      else if (c === 'L') for (let i = 0; i < n.length; i += 2) to(n[i], n[i + 1]);
      else if (c === 'H' || c === 'h') for (const v of n) to(c === 'h' ? x + v : v, y);
      else if (c === 'V' || c === 'v') for (const v of n) to(x, c === 'v' ? y + v : v);
      else if (c === 'C') for (let i = 0; i < n.length; i += 6) {
        const a = x, b = y, [p, q, u, v, e, f] = n.slice(i, i + 6);
        for (let k = 1; k <= 96; k++) { const t = k / 96, m = 1 - t, w = m * m * m, h = 3 * m * m * t, j = 3 * m * t * t, z = t * t * t; to(w * a + h * p + j * u + z * e, w * b + h * q + j * v + z * f); }
      }
      else if (c === 'a') for (let i = 0; i < n.length; i += 7) {
        // Circles only: both radii are the same
        const g = Math.hypot(n[i + 5], n[i + 6]), R = Math.max(n[i], g / 2), side = n[i + 3] === n[i + 4] ? -1 : 1, up = side * Math.sqrt(Math.max(R * R - g * g / 4, 0)) / g;
        const cx = x + n[i + 5] / 2 - n[i + 6] * up, cy = y + n[i + 6] / 2 + n[i + 5] * up, from = Math.atan2(y - cy, x - cx);
        let turn = Math.atan2(y + n[i + 6] - cy, x + n[i + 5] - cx) - from; if (n[i + 4] && turn < 0) turn += Math.PI * 2; if (!n[i + 4] && turn > 0) turn -= Math.PI * 2;
        for (let k = 1; k <= 96; k++) to(cx + R * Math.cos(from + turn * k / 96), cy + R * Math.sin(from + turn * k / 96));
      }
      else if (c === 'Z' || c === 'z') to(sx, sy);
    }
    let i = 0;   // asked for from the beginning to the end
    return { l, at(v) { while (i < pts.length - 6 && pts[i + 3] < v) i += 3; const g = pts[i + 3] - pts[i], t = g > 0 ? Math.min(Math.max((v - pts[i]) / g, 0), 1) : 0; return [pts[i + 1] + (pts[i + 4] - pts[i + 1]) * t, pts[i + 2] + (pts[i + 5] - pts[i + 2]) * t]; } };
  }

  window.Stars = function (chapter, options = {}) {
    const stage = chapter?.querySelector('.sketch'), says = chapter ? [...chapter.querySelectorAll('.says span')] : [];
    if (!stage || options.still) return null;
    const canvas = Object.assign(document.createElement('canvas'), { className: 'stars' });
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
    if (!gl) return null;
    const small = innerWidth < 851, COUNT = small ? 3000 : 6000, KNOTS = small ? 26 : 58;
    const groups = [...stage.querySelectorAll('[data-shape]')], ALL = groups.length;

    // The table of the lines
    const table = new Float32Array(N * ALL * 2 * 4); let flat = false;
    groups.forEach((g, k) => ['main', 'fine'].forEach((kind, f) => {
      const parts = [...g.querySelectorAll('.' + kind)].flatMap(p => p.getAttribute('d').split(/(?=M)/).map(line));
      const whole = parts.reduce((s, x) => s + x.l, 0); if (!(whole > 0)) flat = true; let i = 0, row = (k * 2 + f) * N * 4;
      parts.forEach((x, j) => {
        const n = j === parts.length - 1 ? N - i : Math.max(3, Math.min(Math.round(x.l / whole * N), N - i - 3 * (parts.length - 1 - j)));
        for (let m = 0; m < n; m++, i++) { const [a, b] = x.at(x.l * m / (n - 1)); table.set([a - 100, 48 - b, 0, j], row + i * 4); }
      });
    }));
    // The areas, one below the other
    const areas = document.createElement('canvas'), TILE = [small ? 512 : 1024, small ? 256 : 512]; areas.width = TILE[0]; areas.height = TILE[1] * ALL;
    const ink = areas.getContext('2d'); ink.fillStyle = '#fff';
    groups.forEach((g, k) => { ink.setTransform(TILE[0] / 200, 0, 0, TILE[1] / 100, 0, TILE[1] * k); g.querySelectorAll('.fill').forEach((p, i) => { ink.globalAlpha = 1 - i * .22; ink.fill(new Path2D(p.getAttribute('d'))); }); });

    const seeds = Float32Array.from({ length: COUNT * 4 }, Math.random);
    // The knots of the net wander on wide rings around the drawing
    const knots = Array.from({ length: KNOTS }, (_, i) => ({ a: i / KNOTS * 6.283 + Math.random() * .5, r: .82 + Math.random() * .75, v: (.012 + Math.random() * .02) * (i % 2 ? 1 : -1), z: (Math.random() - .5) * 90, w: Math.random() * 6.283 }));
    const dots = new Float32Array(KNOTS * 4), wires = new Float32Array(KNOTS * 6 * 8);
    let programs, frame = 0, last = 0, clock = 0, since = 0, dawn = 0, dead = false, now = -1, wanted = false, here = false, lost = false, size = [1, 0, 0, 1], mouse = [9, 9, 0], push = 0, lean = [0, 0];

    function link(vs, fs) {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
      gl.linkProgram(p); return p;
    }
    function program(p, ...attributes) {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join('\n'));
      const u = {}, va = gl.createVertexArray(); let buffer = null;
      for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
      gl.bindVertexArray(va);
      for (const [name, data, parts = 4, each = 0] of attributes) {
        const a = gl.getAttribLocation(p, name); buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, data, typeof data === 'number' ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, parts, gl.FLOAT, false, 0, 0); each && gl.vertexAttribDivisor(a, each);
      }
      return { p, u, va, buffer };
    }
    async function build() {
      const made = [[STARS, POINT], [THREAD, SHINE], [GLASS, SHEET], [NET, WIRE]].map(x => link(...x));
      await window.whenLinked(gl, made); if (lost) return;
      const all = { stars: program(made[0], ['seed', seeds]), thread: program(made[1], ['corner', new Float32Array([0, -1, 1, -1, 1, 1, 0, -1, 1, 1, 0, 1]), 2], ['piece', Float32Array.from({ length: N - 1 }, (_, i) => i), 1, 1]), glass: program(made[2], ['corner', new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2]), net: program(made[3], ['knot', wires.byteLength]) };
      const texture = (unit, filter) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
      texture(0, gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, N, ALL * 2, 0, gl.RGBA, gl.FLOAT, table);
      texture(1, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, areas);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0, 0, 0, 0);
      programs = all; measure();
      // The very first use of every program takes the graphics card longest. Done now, in one single dot, not in the middle of the greeting
      if (now < 0) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); draw(0, true); gl.disable(gl.SCISSOR_TEST); canvas.animate?.([{ opacity: 0 }, { opacity: 1 }], 900); }
    }
    function measure() {
      const c = chapter.getBoundingClientRect(), r = stage.getBoundingClientRect(), h = c.height;
      if (!h) return;
      const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.6e6 / Math.max(c.width * h, 1)));
      const w = Math.round(c.width * scale), y = Math.round(h * scale);
      if (canvas.width !== w || canvas.height !== y) { canvas.width = w; canvas.height = y; }
      size = [(r.left + r.width / 2 - c.left - c.width / 2) / h, .5 - (r.top - c.top + r.height / 2) / h, Math.min(r.width / 200, r.height / 100) / h, c.width / h];
    }
    // The next drawing: every star flies from its old place to a new one
    function change(to) {
      api.first = now < 0; api.before = now; now = to; since = 0;
      says.forEach((l, i) => l.classList.toggle('on', i === to));
      if (!api.first) options.oncolour?.(COLOURS[to]);
    }
    const step = (a, b, x) => { x = Math.min(Math.max((x - a) / (b - a), 0), 1); return x * x * (3 - 2 * x); };
    function draw(dt, warm) {
      if (lost || !programs) return;
      clock += dt; if (now >= 0) since += dt; else dawn += dt; push += ((mouse[2] ? 1 : 0) - push) * (1 - Math.exp(-dt * 5));
      // Until the lightning comes the net and the scattered stars are already there and move
      const k = Math.max(now, 0);
      if (now >= 0 && since > (api.first ? GREET : STAY[now])) change((now + 1) % ALL);
      const calm = 1 - Math.exp(-dt * 2.2), first = api.first, before = api.before, t = first ? since : since / PACE;
      lean[0] += ((mouse[2] ? (mouse[0] - size[0]) * .5 : 0) - lean[0]) * calm; lean[1] += ((mouse[2] ? (size[1] - mouse[1]) * .35 : 0) - lean[1]) * calm;
      const arrive = first ? Math.max(step(.4, 3, t), .6 * step(0, 1.4, dawn)) : step(.2, 1.6, t), turn = [(.20 * Math.sin(clock * .42 + .6)) * (first ? .45 : 1) + lean[0], .07 * Math.sin(clock * .31) + lean[1]];
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT);
      const use = (q, k) => {
        gl.useProgram(q.p); gl.bindVertexArray(q.va); const u = q.u;
        gl.uniform1i(u.uLines, 0); gl.uniform4fv(u.uStage, size); gl.uniform2fv(u.uTurn, turn); gl.uniform1f(u.uTime, clock);
        u.uColour && gl.uniform3fv(u.uColour, COLOURS[k]); u.uSecond && gl.uniform3fv(u.uSecond, SECOND[k]); return u;
      };
      // The net, with the mouse as one more knot
      let count = 0; const reach = 46, room = wires.length / 8;
      knots.forEach((n, i) => {
        n.a += n.v * dt; const o = i * 4; dots[o] = Math.cos(n.a) * 112 * n.r; dots[o + 1] = Math.sin(n.a) * 50 * n.r + 3 * Math.sin(clock * .3 + n.w); dots[o + 2] = n.z; dots[o + 3] = .30 + .30 * Math.sin(clock * .8 + n.w * 3);
      });
      const hand = [(mouse[0] - size[0]) / size[2], (mouse[1] - size[1]) / size[2]];
      for (let i = 0; i < KNOTS; i++) for (let j = i + 1; j <= KNOTS && count < room; j++) {
        const own = j === KNOTS, a = i * 4, x = own ? hand[0] : dots[j * 4], y = own ? hand[1] : dots[j * 4 + 1], z = own ? 0 : dots[j * 4 + 2];
        const d = Math.hypot(dots[a] - x, dots[a + 1] - y, (dots[a + 2] - z) * .5), l = (1 - d / reach) * (own ? .5 * push : .26);
        if (l > .004) { wires.set([dots[a], dots[a + 1], dots[a + 2], l, x, y, z, l], count++ * 8); }
      }
      let u = use(programs.net, k); gl.uniform1f(u.uOn, arrive); gl.uniform1f(u.uPixel, canvas.height / 1080);
      gl.bindBuffer(gl.ARRAY_BUFFER, programs.net.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, wires, 0, count * 8); gl.uniform1f(u.uDot, 0); gl.drawArrays(gl.LINES, 0, count * 2);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dots); gl.uniform1f(u.uDot, 1); gl.drawArrays(gl.POINTS, 0, KNOTS);
      // The body of the drawing: the old one goes while the new one grows
      const pixel = 1 / (size[2] * canvas.height);
      const body = (k, shown, gone, on) => {
        if (on <= 0) return;
        u = use(programs.glass, k); gl.uniform1i(u.uAreas, 1); gl.uniform3f(u.uTile, k, ALL, DEEP[k]); gl.uniform1f(u.uOn, on * step(.55, 1, shown)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        u = use(programs.thread, k); const D = DEEP[k];
        const lines = (row, z, light, glow, thread, half, glass, on, show = shown) => {
          gl.uniform1i(u.uLine, k * 2 + row); gl.uniform4f(u.uLook, z, light, glow, thread); gl.uniform3f(u.uShow, show * 1.03, gone * 1.03 - .001, glass); gl.uniform2f(u.uHalf, half, pixel); gl.uniform1f(u.uOn, on);
          gl.blendEquation(glass ? gl.FUNC_ADD : gl.MAX); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, N - 1); gl.blendEquation(gl.FUNC_ADD);
        };
        const late = step(.6, 1, shown);
        lines(0, D, 0, 0, k ? .085 : .06, 0, 1, on);                                          // glass between front and back
        lines(0, -D, 1.6, .05, .30, .16, 0, on);                                               // back
        lines(1, D * .4, 1.8, .06, .42, .13, 0, on * late, late);                              // fine lines
        lines(0, D, 6, .30, .85, k ? .30 : .36, 0, on);                                      // front
      };
      if (!first && before >= 0) body(before, 1, 0, 1 - step(0, .55, t));
      if (now >= 0 || warm) body(k, warm ? 1 : first ? Math.min(Math.max((t - .55) / WRITE, 0), 1) : step(.75, 2.1, t), 0, first ? 1 : step(.7, 1.1, t));
      // The stars
      u = use(programs.stars, k); gl.uniform1f(u.uPixel, canvas.height / 1080 * (size[3] < .8 ? .86 : 1)); gl.uniform2f(u.uField, size[3] / size[2], 1 / size[2]);
      gl.uniform4f(u.uGo, t, first ? WRITE : .55, first ? .75 : 1.6, first ? 1 : 0); gl.uniform2i(u.uRow, Math.max(before, 0) * 2, k * 2);
      gl.uniform3f(u.uMouse, mouse[0], mouse[1], push); gl.uniform3fv(u.uBefore, COLOURS[Math.max(before, 0)]);
      for (const glow of [1, 0]) { gl.uniform1f(u.uGlow, glow); gl.drawArrays(gl.POINTS, 0, COUNT); }
    }
    function loop(ms) {
      frame = requestAnimationFrame(loop);
      const gap = ms - last; if (gap < 6) return;
      last = ms; draw(Math.min(gap / 1000, .05));
    }
    function turn() {
      const go = wanted && here && !lost;
      if (go && !frame) { measure(); last = performance.now(); frame = requestAnimationFrame(loop); }
      if (!go && frame) { cancelAnimationFrame(frame); frame = 0; }
    }
    const api = {
      before: -1, first: true,
      play() { wanted = true; turn(); },
      pause() { wanted = false; turn(); },
      begin() { if (now < 0 && programs) { measure(); change(0); chapter.classList.add('written'); } },
      get begun() { return dead || now >= 0; },
      get ready() { return !!programs; },
      get running() { return !!frame; },
      get colour() { return now < 1 ? null : COLOURS[now]; },
      // The place where the first letter starts, in the measure of the sky
      node() {
        const r = stage.getBoundingClientRect(), k = Math.min(r.width / 200, r.height / 100), x = r.left + r.width / 2 - 83 * k, y = r.top + r.height / 2 - 23 * k;
        return y < 10 || y > innerHeight ? null : [(x - innerWidth / 2) / innerHeight, .5 - y / innerHeight, r.height / innerHeight];
      },
      step: draw, change       // for tests
    };
    if (flat) { console.error('no lines'); return null; }
    chapter.prepend(canvas); chapter.classList.add('starry'); canvas.setAttribute('aria-hidden', 'true');
    // Without its programs the greeting stays as a line
    const failed = e => { console.error(e); dead = true; api.pause(); canvas.remove(); chapter.classList.remove('starry'); };
    build().catch(failed);
    // Touching the edge of the screen is not enough: the stars rest as soon as the next chapter fills it
    new IntersectionObserver(l => { here = l.at(-1).intersectionRatio > .004; turn(); }, { threshold: [0, .005, .02] }).observe(chapter);
    addEventListener('resize', () => { measure(); if (!frame) draw(0); });
    document.fonts?.ready.then(measure);
    const point = e => { const c = chapter.getBoundingClientRect(); mouse = [(e.clientX - c.left - c.width / 2) / c.height, .5 - (e.clientY - c.top) / c.height, 1]; };
    chapter.addEventListener('pointermove', point, { passive: true }); chapter.addEventListener('pointerdown', point, { passive: true });
    ['pointerleave', 'pointercancel'].forEach(t => chapter.addEventListener(t, () => { mouse[2] = 0; }));
    chapter.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') mouse[2] = 0; });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; turn(); });
    canvas.addEventListener('webglcontextrestored', () => { lost = false; programs = null; build().then(turn, failed); });
    return api;
  };
})();
