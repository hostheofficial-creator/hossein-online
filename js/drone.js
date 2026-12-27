// The drone on "About me", drawn live. It hovers at its place. When the mouse touches it for the first time it flies one round around
// the film: down behind it, out below its lower edge, up in front of it and back to its place. After that it flies on every click.
// The model comes from drone-model.js (written by source/drone/export.py). Without WebGL 2 the still picture stays.
(() => {
  const HERE = document.currentScript.src.replace(/drone\.js.*$/, '');
  const VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aPlace; layout(location=1) in vec4 aNormal; layout(location=2) in vec2 aKind;
  uniform mat4 uPart; uniform mat3 uView; uniform vec4 uCam;     // the way it is seen; distance, scale in x and y, 1 / size of a unit
  centroid out vec3 place, normal; out vec2 local; centroid out float open; out float sort;
  void main(){
    vec3 p = aPlace*2.0479375; local = p.xy; vec4 w = uPart*vec4(p,1.); place = w.xyz; normal = mat3(uPart)*aNormal.xyz;
    sort = aKind.y*255.; open = aKind.x;
    vec3 v = uView*w.xyz; float d = uCam.x+v.y, n = uCam.x-3.2, f = uCam.x+3.2;      // v: right, away, up
    gl_Position = vec4(v.x*uCam.y, v.z*uCam.z, ((f+n)*d-2.*f*n)/(f-n), d);
  }`;
  const FS = `#version 300 es
  precision highp float; precision highp int;
  centroid in vec3 place, normal; in vec2 local; centroid in float open; in float sort; out vec4 o;
  uniform vec3 uEye, uBlade; uniform float uDim;                  // blade: angle, direction, share of the full blur
  // Four large soft lights, as in a photo studio: middle, direction to the drone, half sizes, brightness
  const vec3 AT[4] = vec3[4](vec3(-2.6,-4.2,4.6), vec3(-4.6,1.6,.5), vec3(4.4,3.0,2.6), vec3(1.8,-4.4,-2.4));
  const vec2 HALF[4] = vec2[4](vec2(1.2), vec2(.8,1.2), vec2(.9,1.5), vec2(1.3));
  const vec3 GLOW[4] = vec3[4](vec3(18.2,17.3,16.4), vec3(27.3,9.8,1.6), vec3(12.9,18.4,30.6), vec3(3.6,3.9,4.5));
  const vec3 TONE[10] = vec3[10](vec3(.56,.57,.585), vec3(.36,.368,.382), vec3(.028,.029,.032), vec3(.006,.006,.007), vec3(.002,.002,.004), vec3(.010,.012,.035), vec3(.34,.35,.37), vec3(.75,.36,.14), vec3(.9,.95,1.), vec3(.30,.305,.32));
  const float ROUGH[10] = float[10](.40,.42,.50,.16,.05,.06,.28,.30,.40,.34), METAL[10] = float[10](0.,0.,0.,0.,0.,.4,1.,1.,0.,0.);
  vec2 sum(vec2 x){ return .5+.5*tanh(1.3*x); }
  vec3 look(vec3 p, vec3 n, vec3 v, vec3 tone, float rough, float metal, float ao){
    float nv = clamp(dot(n,v),.001,1.), a = rough*rough; vec3 r = reflect(-v,n), f0 = mix(vec3(.04),tone,metal), diffuse = vec3(0.), shine = vec3(0.);
    for (int i = 0; i < 4; i++) {
      vec3 d = AT[i]-p, axis = -normalize(AT[i]), side = normalize(cross(axis,vec3(0.,0.,1.))), up = cross(side,axis); float q = dot(d,d); vec3 l = d/sqrt(q);
      float area = 4.*HALF[i].x*HALF[i].y, near = max(-dot(l,axis),0.);
      diffuse += GLOW[i]*area*near*max((dot(n,l)+.12)/1.12,0.)/q;
      // Where the mirrored ray meets the light, softer the rougher the surface is
      float s = dot(r,axis); if (s < -.02) { float t = dot(d,axis)/s; vec3 h = p+r*t-AT[i]; vec2 at = vec2(dot(h,side),dot(h,up)), soft = vec2((2.4*a+.012)*t); vec2 c = sum((at+HALF[i])/soft)-sum((at-HALF[i])/soft); shine += GLOW[i]*c.x*c.y*(1.-smoothstep(-.2,-.02,s)); }
    }
    vec4 k = rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float b = min(k.x*k.x,exp2(-9.28*nv))*k.x+k.y; vec2 e = vec2(-1.04,1.04)*b+k.zw;
    vec3 far = mix(vec3(.10,.055,.03),vec3(.05,.065,.12),.5+.5*r.x)*(.6+.4*r.z);      // the glow of the storm around it
    return tone*(1.-metal)*(diffuse/3.14159*ao+vec3(.020,.022,.028)*ao) + (shine+far)*(f0*e.x+e.y)*mix(1.,ao,.75);
  }
  vec3 film(vec3 c){          // the colours of a camera (AgX)
    c = mat3(.842479,.0423282,.0423756,.0784336,.878469,.0784336,.0792237,.0791661,.879143)*c; c = clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);
    vec3 x = c*c, y = x*x; c = 15.5*y*x-40.14*y*c+31.96*y-6.868*x*c+.4298*x+.1191*c-.00232;
    c = pow(max(c,0.),vec3(1.22)); float l = dot(c,vec3(.2126,.7152,.0722)); c = l+(c-l)*1.25;
    return clamp(mat3(1.19688,-.0528969,-.0529716,-.0980209,1.1519,-.0980435,-.0990297,-.0989612,1.15107)*c,0.,1.);
  }
  void main(){
    int kind = clamp(int(sort+.5),0,9); vec3 v = normalize(uEye-place), n = normalize(normal); if (dot(n,v)<0.) n = -n; float alpha = 1.; vec3 tone = TONE[kind], c;
    if (kind==9) {            // a turning propeller: two blades, blurred along their way
      float r = length(local), q = clamp((r-.075)/.685,0.,1.), g = (atan(local.y,local.x)-uBlade.x)*uBlade.y+.9*max(q-.8,0.);
      float wide = mix(.036,.080,smoothstep(0.,.3,q))*mix(1.,.30,smoothstep(.4,1.,q))/r, w = .55; g = mod(g+1.5708,3.14159)-1.5708;
      float full = clamp(sum(vec2((g+wide)/w*1.6)).x-sum(vec2((g-wide)/w*1.6)).x,0.,1.);
      alpha = (full*.95+wide*.10)*(1.-smoothstep(.745,.76,r))*smoothstep(.07,.10,r);
      vec3 t = normalize(vec3(-local.y,local.x,0.))*uBlade.y; n = normalize(n+t*mix(.30,.12,q)*sign(n.z)); alpha = min(alpha/mix(.45,1.,abs(dot(n,v))),.9);
    }
    c = look(place,n,v,tone,ROUGH[kind],METAL[kind],open*open*.35+open*.65); if (kind==4||kind==5) c += look(place,n,v,vec3(0.),.03,0.,open)*.8;
    if (kind==8) c = vec3(1.7,2.0,2.3);
    o = vec4(film(c*1.7)*uDim*alpha,alpha);
  }`;

  // Small matrices, columns first
  const rz = a => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, -s, c, 0, 0, 0, 1]; }, rx = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, s, 0, -s, c]; }, ry = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 1, 0, s, 0, c]; };
  const mul = (a, b) => { const o = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) o.push(a[i] * b[j * 3] + a[i + 3] * b[j * 3 + 1] + a[i + 6] * b[j * 3 + 2]); return o; };
  const turn = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]], on = (m, p) => [0, 1, 2].map(i => m[i] * p[0] + m[i + 3] * p[1] + m[i + 6] * p[2]);
  const four = (m, p) => [m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, ...p, 1];
  // How far along the round it is, from 0 to 1: a soft start, an even pace and a softer landing
  const swell = w => w * w * w - w ** 4 / 2, UP = .2, DOWN = .3, along = u => (u < UP ? UP * swell(u / UP) : u < 1 - DOWN ? u - UP / 2 : 1 - (UP + DOWN) / 2 - DOWN * swell((1 - u) / DOWN)) / (1 - (UP + DOWN) / 2);

  const WIDE = 5.6, HIGH = 3.7, FAR = 9.8, STILL = 4.7;       // size of the picture, distance, width of the still picture, in the measure of the model (1 = 10 cm)
  const LONG = 8;                                // seconds for one round
  window.Drone = function (section, options = {}) {
    const home = section?.querySelector('.flight'), button = home?.querySelector('button'), reel = section?.querySelector('.reel > div');
    if (!home || !reel || options.still || !window.WebGL2RenderingContext) return null;
    const air = Object.assign(document.createElement('div'), { className: 'air in' }), canvas = document.createElement('canvas'); shade = Object.assign(document.createElement('div'), { className: 'shade' }); air.append(canvas); air.setAttribute('aria-hidden', 'true');
    let gl, u, parts, discs, frame = 0, last = 0, clock = 0, way = null, since = 0, wanted = false, here = false, lost = false, loading = false, met = false, landing = false, front = false, unit = 100, middle = [0, 0], lean = [.03, 0], canvasAt = '', aspect = [1, 1];

    function build() {
      gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
      if (!gl) return false;
      const D = window.DRONE, raw = Uint8Array.from(atob(D.data), c => c.charCodeAt(0)), p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join('\n'));
      gl.useProgram(p); u = {}; for (const n of ['uPart', 'uView', 'uCam', 'uEye', 'uBlade', 'uDim']) u[n] = gl.getUniformLocation(p, n);
      const set = (points, index) => {
        const va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
        gl.vertexAttribPointer(0, 3, gl.SHORT, true, 12, 0); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 12, 8); gl.vertexAttribPointer(2, 2, gl.UNSIGNED_BYTE, true, 12, 6); [0, 1, 2].forEach(i => gl.enableVertexAttribArray(i));
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); return va;
      };
      parts = set(raw.subarray(0, D.points * 12), raw.subarray(D.points * 12));
      // The propeller discs, slightly raised at the tips
      const R = [.07, .25, .42, .6, .765], S = 72, ring = new DataView(new ArrayBuffer(R.length * S * 12)), idx = [];
      R.forEach((r, i) => { for (let j = 0; j < S; j++) { const o = (i * S + j) * 12, a = j / S * 6.28319; [r * Math.cos(a), r * Math.sin(a), .146 + .035 * ((r - .07) / .69) ** 2].forEach((v, k) => ring.setInt16(o + k * 2, v * 16000, true)); ring.setUint8(o + 6, 255); ring.setUint8(o + 7, 9); ring.setInt8(o + 10, 127); if (i) { const q = (j + 1) % S, x = (i - 1) * S; idx.push(x + j, x + q, i * S + j, x + q, i * S + q, i * S + j); } } });
      discs = { va: set(new Uint8Array(ring.buffer), new Uint16Array(idx)), n: idx.length };
      gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0); return true;
    }
    // Places are measured once per window size, inside the section
    function measure() {
      const s = air.getBoundingClientRect(), h = home.firstElementChild.getBoundingClientRect(); if (!h.width) return;
      unit = h.width / STILL; middle = [h.left - s.left + h.width / 2, h.top - s.top + h.height / 2];
      const W = Math.round(WIDE * unit), H = Math.round(HIGH * unit), k = Math.min(devicePixelRatio || 1, 2); aspect = [W, H];
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; canvas.width = Math.round(W * k); canvas.height = Math.round(H * k); shade.style.width = 3.4 * unit + 'px'; shade.style.height = 1.5 * unit + 'px';
    }
    // The round is one ring around the film. Its lowest point is below the film. If that is out of view, it turns just below the window instead
    function round(again) {
      const s = air.getBoundingClientRect(), v = reel.getBoundingClientRect(), edge = v.bottom - s.top, seen = innerHeight - s.top, low = edge + unit * .92;
      const short = again ? way.short : seen < edge + unit * .3;
      const left = v.left - s.left, x = left + v.width / 2 - middle[0];
      // On its way down it looks out beside the film on the left, on its way up it is in front of the middle
      way = { short, x, out: (x / 2 + middle[0] - Math.max(left + unit * .1, unit * 1.3)) / unit, back: .5, y: (!short ? low : again ? way.y + middle[1] : Math.max(Math.min(low, seen + unit * .95), middle[1] + unit * 1.5)) - middle[1], film: [left, v.top - s.top] };
      if (!again) since = 0;
    }
    const { sin, cos, PI } = Math;
    // Where it is at a moment: across, away, up (in the measure of the model), and its nose. In the air it stands almost still, like a real one that holds its place
    function pose(t, s) {
      const p = [.04 * sin(.9 * t), .06 * sin(.63 * t + 1), .055 * sin(1.05 * t + .4) + .015 * sin(1.9 * t), 30 + 5 * sin(.4 * t)];
      if (way) { const a = 2 * PI * along(Math.min(Math.max(s / LONG, 0), 1)), h = (1 - cos(a)) / 2; p[0] += way.x / unit * h - (way.out + way.back) / 2 * sin(a) - (way.out - way.back) / 2 * sin(a) ** 2; p[1] += 2.3 * sin(a) + .6 * h; p[2] -= way.y / unit * h; p[3] -= 20 * h; }
      p[3] *= PI / 180; return p;
    }
    // The end of a round, or a break in the middle of it: the drone is back at its place, above the page's background and below everything else
    const rest = () => { way = null; since = 0; section.classList.remove('touring'); layer(false); if (landing) { landing = wanted = false; run(); } };
    const layer = v => { if (v !== front) air.classList.toggle('front', front = v); };
    function draw(dt) {
      if (lost || !gl) return;
      clock += dt; if (way && (since += dt) > LONG) rest();
      const [x, y, z, yaw] = pose(clock, since), e = .07, p = pose(clock - e, since - e), n = pose(clock + e, since + e), fast = [0, 1, 2].map(i => (n[i] - p[i]) / (2 * e)), push = [x, y, z].map((v, i) => (n[i] - 2 * v + p[i]) / (e * e));
      // It leans into its way like a real one: a little for the speed, a little to gain or lose it, and never in a hurry
      const f = [sin(yaw), -cos(yaw)], s = [cos(yaw), sin(yaw)], k = 1 - Math.exp(-dt * 5), dot = (a, b) => a[0] * b[0] + a[1] * b[1], tilt = [.03 + .05 * dot(push, f) + .045 * dot(fast, f), .05 * dot(push, s) + .045 * dot(fast, s)];
      lean = dt ? lean.map((v, i) => v + (tilt[i] - v) * k) : lean;
      const body = mul(mul(rz(yaw), rx(lean[0])), ry(lean[1])), level = mul(rz(yaw), rx(.087));
      // The eye looks from in front, and a little more from above when the drone is further down
      const off = [x, z], side = .30 * off[0] / FAR, up = .196 - .5 * Math.tanh(off[1] / 14), d = FAR + y, view = mul(rx(up), rz(side)), eye = on(turn(view), [0, -d, 0]);
      const at = [middle[0] + off[0] * unit, middle[1] - off[1] * unit], place = `translate3d(${(at[0] - aspect[0] / 2).toFixed(2)}px,${(at[1] - aspect[1] / 2).toFixed(2)}px,0)`;
      const ring = way ? along(Math.min(since / LONG, 1)) : 0, close = way && ring > .5 ? Math.max(-y, 0) : 0; layer(ring > .5);
      // Its shadow on the film, when it flies in front of it
      if (way) { shade.style.opacity = Math.min(close * .36, .55).toFixed(3); if (close) shade.style.transform = `translate3d(${(at[0] - way.film[0] + unit * (.25 * close - 1.7)).toFixed(1)}px,${(at[1] - way.film[1] + unit * (.55 * close - .55)).toFixed(1)}px,0) scale(${(.85 + .12 * close).toFixed(3)})`; } else if (shade.style.opacity !== '0') shade.style.opacity = '0';
      if (place !== canvasAt) canvas.style.transform = canvasAt = place;
      gl.viewport(0, 0, canvas.width, canvas.height); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
      gl.uniformMatrix3fv(u.uView, false, view); gl.uniform4f(u.uCam, d, FAR * 2 / WIDE, FAR * 2 / HIGH, 1); gl.uniform3fv(u.uEye, eye); gl.uniform1f(u.uDim, way && !front ? 1 - .09 * Math.max(y, 0) : 1);
      const D = window.DRONE, type = D.wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, size = D.wide ? 4 : 2, piece = (m, i) => { gl.uniformMatrix4fv(u.uPart, false, m); const from = D.parts.slice(0, i).reduce((a, b) => a + b, 0); gl.drawElements(gl.TRIANGLES, D.parts[i], type, from * size); };
      gl.bindVertexArray(parts); piece(four(body, [0, 0, 0]), 0); piece(four(level, on(body, D.gimbal)), 1);
      const rotors = D.motors.map((m, i) => { const a = m[3] * clock * 9 + i * .7, q = on(body, m); return { a, d: m[3], q, m: four(body, q), far: on(view, q)[1], spin: four(mul(body, rz(a)), q) }; });
      rotors.forEach(r => piece(r.spin, 2));
      gl.enable(gl.BLEND); gl.depthMask(false); gl.bindVertexArray(discs.va);
      rotors.sort((a, b) => b.far - a.far).forEach(r => { gl.uniformMatrix4fv(u.uPart, false, r.m); gl.uniform3f(u.uBlade, r.a, r.d, 1); gl.drawElements(gl.TRIANGLES, discs.n, gl.UNSIGNED_SHORT, 0); });
    }
    function loop(ms) { frame = requestAnimationFrame(loop); const gap = ms - last; if (gap < (way ? 5 : 13)) return; last = ms; draw(Math.min(gap / 1000, .05)); }
    function run() {
      const go = wanted && here && !lost && !!gl;
      if (go && !frame) { last = performance.now(); frame = requestAnimationFrame(loop); }
      if (!go && frame) { cancelAnimationFrame(frame); frame = 0; }
    }
    const fly = () => { if (way || !gl || !wanted) return; met = true; round(); section.classList.add('touring'); };
    const again = () => { measure(); if (way) round(true); draw(0); };
    function start() {
      try { if (!build()) throw Error('no WebGL 2'); } catch (e) { console.warn(e); air.remove(); shade.remove(); gl = null; return; }
      section.append(air); reel.append(shade); measure(); draw(.001); section.classList.add('airborne'); button.hidden = false; run();
      button.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !met) fly(); });
      button.addEventListener('click', fly);
      addEventListener('resize', again); window.ResizeObserver && new ResizeObserver(again).observe(section);
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; run(); }); canvas.addEventListener('webglcontextrestored', () => { build(); lost = false; run(); });
    }
    const seen = ([e]) => {
      if (e.isIntersecting && !loading) { loading = true; const s = document.createElement('script'); s.src = HERE + 'drone-model.js'; s.onload = start; document.head.append(s); }
    };
    // The model loads shortly before it is needed. The page itself as root: so the margin also counts inside a frame
    try { new IntersectionObserver(seen, { root: document, rootMargin: '50% 0px' }).observe(section); } catch { new IntersectionObserver(seen).observe(section); }
    // It is only drawn while its section is really on the screen
    new IntersectionObserver(([e]) => { here = e.isIntersecting; run(); }).observe(section);
    return { play() { wanted = true; landing = false; run(); }, pause() { wanted = landing = false; if (way && !document.hidden) { rest(); draw(0); } run(); },
      // Ends its round first, then rests
      land() { if (way && wanted) landing = true; else this.pause(); }, fly, step: draw, get flying() { return !!way; }, get since() { return since; }, get ready() { return !!gl; }, get running() { return !!frame; }, get front() { return front; } };
  };
})();
