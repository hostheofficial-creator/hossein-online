// The living background: black space, clouds, lightning and a slow galaxy.
// Everything is calculated on the graphics card (WebGL 2); there is no picture to download.
//
// 1. "bake" draws detailed cloud shapes once into a texture, strip by strip, so that the page never waits.
// 2. "sky" reads that texture for every frame, which keeps it fast.
(() => {
  const VERTEX = `#version 300 es
  in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

  const BAKE = `#version 300 es
  precision highp float;
  uniform float uSize; out vec4 o;
  vec2 hash(vec2 p, float s){
    vec3 q = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973) + s * .137);
    q += dot(q, q.yzx + 33.33);
    float a = fract((q.x + q.y) * q.z) * 6.2831853;
    return vec2(cos(a), sin(a));
  }
  // Gradient noise that repeats after "per" cells, so the texture has no seams
  float noise(vec2 p, float per, float s){
    vec2 i = floor(p), f = p - i, u = f*f*f*(f*(f*6.-15.)+10.);
    #define G(x,y) dot(hash(mod(i+vec2(x,y),per),s), f-vec2(x,y))
    return mix(mix(G(0.,0.),G(1.,0.),u.x), mix(G(0.,1.),G(1.,1.),u.x), u.y) * 1.5;
  }
  float fbm(vec2 p, float per, float s, int n){
    float v = 0., a = .5;
    for(int i=0;i<n;i++){ v += a*noise(p*per, per, s+float(i)); per *= 2.; a *= .52; }
    return v;
  }
  float billow(vec2 p, float per, float s){
    float v = 0., a = .5;
    for(int i=0;i<8;i++){ v += a*(1.-2.2*abs(noise(p*per, per, s+float(i)))); per *= 2.; a *= .5; }
    return v;
  }
  float ridge(vec2 p, float per, float s){
    float v = 0., a = .55, w = 1.;
    for(int i=0;i<8;i++){
      float n = 1.-abs(noise(p*per, per, s+float(i)))*1.9; n = max(n,0.); n *= n*w;
      w = clamp(n*1.7,0.,1.); v += a*n; per *= 2.; a *= .55;
    }
    return v;
  }
  vec2 warp(vec2 p){
    vec2 w = vec2(fbm(p,3.,11.,5), fbm(p,3.,23.,5));
    return p + .16*w + .03*vec2(fbm(p+w*.2,9.,37.,4), fbm(p+w*.2,9.,41.,4));
  }
  float dens(vec2 p){ return .5 + .55*fbm(p,4.,3.,8) + .35*(billow(p,5.,53.)-.55); }
  void main(){
    vec2 p = warp(gl_FragCoord.xy / uSize);
    float d = dens(p);
    float relief = d - dens(p + vec2(-.006,.009));
    o = vec4(clamp(d,0.,1.), clamp(ridge(p,4.,71.)*.9,0.,1.), clamp(.5+relief*3.2,0.,1.), clamp(.5+.9*fbm(p,2.,91.,4),0.,1.));
  }`;

  const SKY = `#version 300 es
  precision highp float;
  uniform sampler2D uT, uBolt;
  uniform vec2 uRes, uMouse, uLight;
  uniform vec4 uText, uBox;       // calm area behind the text; place of the lightning
  uniform vec3 uAccent, uFlash;   // flash: glow, bolt, how far the bolt has come
  uniform float uTime, uScroll, uCloud, uGalaxy, uFade;
  out vec4 o;

  const vec3 COOL = vec3(.66,.75,1.);
  vec4 S(vec2 p){ return texture(uT, p); }
  mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
  vec3 h3(vec2 p){
    vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yxz+33.33);
    return fract((q.xxy+q.yzz)*q.zyx);
  }
  vec3 stars(vec2 p, float n, float keep, float px){
    vec2 g = p*n, id = floor(g); vec3 h = h3(id+n);
    if(h.z > keep) return vec3(0.);
    vec2 d = (fract(g)-.2-.6*h.xy)/n;
    float mag = pow(h.z/keep, 7.), r = length(d);
    float s = px*(.55+mag*.9);
    float tw = .72+.28*sin(uTime*(.5+h.x*1.7)+h.y*40.);
    float v = exp(-r*r/(s*s))*(.22+mag*1.3);
    // the few brightest stars get a fine cross, like in the Helios picture
    float big = smoothstep(.72,1.,mag);
    v += big*.6*(exp(-abs(d.x)/(px*.55)-abs(d.y)/(px*7.))+exp(-abs(d.y)/(px*.55)-abs(d.x)/(px*7.)));
    v += big*.10*exp(-r/(px*7.));
    return v*tw*mix(vec3(1.,.8,.6), vec3(.7,.82,1.), smoothstep(.15,.5,h.y));
  }
  void main(){
    vec2 p = (gl_FragCoord.xy-.5*uRes)/uRes.y;
    float px = 1./min(uRes.y,1100.), t = uTime;
    vec2 m = uMouse; float sc = uScroll;

    // Calm, darker area where the text stands
    vec2 q = (p-uText.xy)/uText.zw;
    float calm = exp(-dot(q*q,q*q)*.55);

    float ld = length((p-uLight)*vec2(1.,.92));
    float warm = exp(-ld*ld*2.6);

    // Deep space
    vec4 far = S(p*.31+vec2(.13+t*.0011,.4-sc*.03)+m*.004);
    vec3 col = vec3(.006,.0065,.010);
    col += vec3(.030,.034,.050)*smoothstep(.42,.95,far.a+far.r*.25);
    col += uAccent*.035*warm;
    vec3 st = stars(p+m*.006+vec2(0.,-sc*.05), 34., .34, px*.85)*.6
            + stars(p+m*.012+vec2(.3,-sc*.09), 15., .30, px*1.15);

    // The galaxy: a tilted disc whose centre lies behind the picture
    if(uGalaxy>.002){
      vec2 g = p-uLight+m*.01;
      g = rot(-.42)*g; g.y *= 2.05;
      float r = length(g)+1e-4, a = atan(g.y,g.x);
      float sp = a*2.+log(r)*5.2-t*.022;
      vec2 tw = rot(log(r)*2.6-t*.011)*g;
      vec4 n1 = S(tw*.62+.2), n2 = S(tw*1.7+.6);
      float arm = pow(.5+.5*cos(sp+(n1.a-.5)*3.4),1.7);
      float disc = exp(-r*1.55)*smoothstep(.0,.35,r);
      float dust = smoothstep(.42,.80,n1.r*.6+n2.r*.45);
      float gas = disc*(.16+arm)*(.18+1.5*pow(n1.g,1.6)+.7*pow(n2.g,2.));
      vec3 gc = mix(uAccent*vec3(1.,.9,.8)+.12, COOL*.8, smoothstep(.12,.75,r));
      vec3 gal = gc*gas*1.25*(1.-.72*dust*smoothstep(.1,.3,r));
      gal += mix(vec3(1.,.86,.68),uAccent,.35)*(exp(-r*7.)*.55+exp(-r*3.)*.13);
      vec3 gs = stars(tw+3., 70., .55, px*.8)*disc*arm*2.4;
      col += (gal+gs)*uGalaxy*(1.-.70*calm);
    }

    // Two cloud layers. They drift, change shape slowly and move apart when scrolling
    float tall = clamp(1.35*uRes.y/uRes.x, 1., 3.);   // on a phone the clouds come in from the sides, too
    float edge = smoothstep(.22,.92,length((p-vec2(.03,0.))*vec2(.80*tall,1.22)));
    for(int i=0;i<2;i++){
      float f = float(i);
      vec2 c = rot(.38-f*.75)*(p+m*(.012+.022*f)+vec2(0.,-sc*(.16+.22*f)))*(.50-.13*f)+vec2(.17+.43*f,.62-.31*f);
      c += vec2(t*(.0016+.0012*f), -t*.0006);
      vec4 w = S(c*.45+vec2(-t*.0017,t*.0012));
      vec4 s = S(c+(vec2(w.r,w.a)-.5)*.10);
      vec4 fine = S(c*3.3+vec2(w.a,w.r)*.12);
      float body = s.r*.74+fine.r*.17+(s.a-.5)*.50;
      float cover = body+edge*.30-.06-calm*.20;
      float th = mix(.80,.56,uCloud);
      float k = smoothstep(th,th+.24,cover);
      float rim = smoothstep(th-.05,th+.07,cover)*(1.-smoothstep(th+.07,th+.36,cover));
      float relief = clamp((s.b-.5)*1.9+(fine.b-.5)*.8+.42,0.,1.);
      vec3 body3 = mix(vec3(.010,.011,.015), vec3(.165,.180,.230), relief*relief)*(.55+.6*f);
      float wm = clamp(warm*1.25+smoothstep(.60,.80,w.a)*.35,0.,1.);
      vec3 lc = mix(COOL, uAccent*1.05+vec3(.10,.05,.02), wm);
      float fil = pow(clamp(s.g*.74+fine.g*.38,0.,1.),2.6);
      float lit = rim*(.10+2.3*fil)+k*pow(relief,3.)*.20*(.4+2.*fil);
      lit *= (.35+1.1*smoothstep(.36,.66,w.r*.5+s.a*.5)+warm*.7)*(1.-.75*calm);
      vec3 cl = body3*(.45+uCloud*.55)+lc*lit*(.55+.65*uCloud);
      // Lightning lights the cloud from inside
      vec2 b = (p-uBox.xy)*vec2(1.,.8);
      float near = exp(-dot(b,b)*5.5);
      vec3 fc = mix(COOL*1.05+.08, uAccent+.18, warm*.5);
      cl += fc*uFlash.x*near*(.05+.62*relief*relief+.85*fil)*(1.-.8*calm);
      st *= 1.-k*.96;
      if(i==1){
        // The bolt itself runs between the two cloud layers
        vec2 u = (p-uBox.xy)/uBox.zw+.5;
        if(uFlash.y>.002 && all(greaterThan(u,vec2(0.))) && all(lessThan(u,vec2(1.)))){
          vec4 bt = texture(uBolt,u);
          float come = smoothstep(-.03,.03,uFlash.z-(1.-u.y));
          vec3 bc = bt.r*vec3(1.,.99,.97)*2.4+bt.g*fc*1.5;
          col += bc*come*uFlash.y*(1.-.93*calm);
        }
      }
      col = mix(col, cl, clamp(k+rim*.55,0.,1.)*(.62+.38*uCloud));
    }
    col += st*(1.-.45*calm);
    col *= 1.-.38*calm;
    col *= 1.-.26*smoothstep(.55,1.15,length(p*vec2(.8,1.)));
    col *= 1.-.45*smoothstep(.36,.5,abs(p.y));      // keeps the menu readable
    col = col*(1.+col*.25)/(1.+col*.55);          // soft highlights
    col = pow(max(col,0.), vec3(.86))*uFade;
    col += (h3(gl_FragCoord.xy+fract(t)*61.).x-.5)/255.*1.6;  // no visible colour steps
    o = vec4(col,1.);
  }`;

  // Only hands the program to the graphics driver. "finish" asks for the result, once it is ready
  function program(gl, fs) {
    const p = gl.createProgram();
    const shaders = [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
      return s;
    });
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    return { p, shaders, u: {} };
  }
  function finish(gl, prog) {
    const { p, shaders, u } = prog;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error([gl.getProgramInfoLog(p), ...shaders.map(s => gl.getShaderInfoLog(s))].join('\n'));
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) {
      const n = gl.getActiveUniform(p, i).name;
      u[n] = gl.getUniformLocation(p, n);
    }
  }

  // Waits until the driver has translated the programs, without holding up the page. Asking earlier would stop everything
  window.whenLinked = (gl, programs) => new Promise(done => {
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    const look = () => !parallel || gl.isContextLost() || programs.every(p => gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)) ? done() : setTimeout(look, 25);
    setTimeout(look, 25);
  });

  // Draws one branching lightning bolt into a small canvas: red = the line, green = its glow
  function drawBolt(ctx) {
    const W = ctx.canvas.width, H = ctx.canvas.height, lines = [];
    const grow = (x, y, angle, length, width, depth) => {
      const pts = [[x, y]];
      let left = length, a = angle;
      while (left > 0) {
        const step = 5 + Math.random() * 13;
        a += (Math.random() - .5) * 1.25; a += (angle - a) * .38;
        x += Math.sin(a) * step; y += Math.cos(a) * step; left -= step;
        if (x < 50 || x > W - 50 || y > H - 40) break;
        pts.push([x, y]);
        if (depth < 3 && Math.random() < (depth ? .05 : .075)) {
          const side = Math.random() < .5 ? -1 : 1;
          grow(x, y, a + side * (.45 + Math.random() * .6), left * (.25 + Math.random() * .4), width * .5, depth + 1);
        }
      }
      lines.push([pts, width]);
    };
    grow(W * (.35 + Math.random() * .3), 24, (Math.random() - .5) * .7, H * 1.05, 3.4, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = ctx.lineCap = 'round';
    const pass = (scale, extra, color) => {
      ctx.strokeStyle = color;
      for (const [pts, w] of lines) for (let i = 1; i < pts.length; i++) {
        ctx.lineWidth = w * scale * (1 - .55 * i / pts.length) + extra;
        ctx.beginPath(); ctx.moveTo(...pts[i - 1]); ctx.lineTo(...pts[i]); ctx.stroke();
      }
    };
    // Whole path per pass would be cleaner, short pieces give the glow its uneven, natural look
    pass(16, 14, 'rgba(0,255,0,.012)'); pass(8, 7, 'rgba(0,255,0,.03)'); pass(3.4, 2, 'rgba(0,255,0,.10)');
    pass(1, .3, 'rgb(255,0,0)');
    return lines.at(-1)[0];      // the main line
  }

  window.Galaxy = function (canvas, options = {}) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) return null;

    const still = options.still, SIZE = 2048, STRIPS = 16;
    const later = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 900 }) : f => setTimeout(f, 200);
    let bake, sky, tex, fb, boltTex, boltCtx, parallel;
    let stage = 0, strip = 0, fade = 0, drawn = false, trunk = [];   // stage 0: programs, 1: clouds, 2: ready
    function setup() {
      stage = strip = fade = 0;
      parallel = gl.getExtension('KHR_parallel_shader_compile');
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      bake = program(gl, BAKE); sky = program(gl, SKY);
    }
    function textures() {
      const half = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
      const texture = (unit, wrap) => {
        const t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        return t;
      };
      tex = texture(0, gl.REPEAT);
      gl.texStorage2D(gl.TEXTURE_2D, 12, half ? gl.RGBA16F : gl.RGBA8, SIZE, SIZE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      fb = gl.createFramebuffer();
      boltCtx = Object.assign(document.createElement('canvas'), { width: 640, height: 896 }).getContext('2d', { willReadFrequently: true });
      boltTex = texture(1, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, boltCtx.canvas);
    }
    // One small step of the preparation. Returns true when the sky can be drawn
    function prepare(now) {
      if (stage === 2) return true;
      if (stage === 0) {
        if (!now && parallel && ![bake, sky].every(x => gl.getProgramParameter(x.p, parallel.COMPLETION_STATUS_KHR))) return false;
        finish(gl, bake); finish(gl, sky); textures(); stage = 1;
        if (!now) return false;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.activeTexture(gl.TEXTURE0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.viewport(0, 0, SIZE, SIZE); gl.enable(gl.SCISSOR_TEST);
      gl.useProgram(bake.p); gl.uniform1f(bake.u.uSize, SIZE);
      do {
        gl.scissor(0, strip * SIZE / STRIPS, SIZE, SIZE / STRIPS); gl.drawArrays(gl.TRIANGLES, 0, 3);
      } while (++strip < STRIPS && now);
      gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (strip < STRIPS) return false;
      gl.deleteFramebuffer(fb); gl.generateMipmap(gl.TEXTURE_2D);
      gl.useProgram(sky.p); gl.uniform1i(sky.u.uT, 0); gl.uniform1i(sky.u.uBolt, 1);
      stage = 2; later(nextBolt);
      return true;
    }
    // The next lightning is drawn ahead of time, while nothing else happens
    function nextBolt() {
      if (lost || still || drawn || stage < 2) return;
      trunk = drawBolt(boltCtx);
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, boltCtx.canvas);
      drawn = true;
    }
    function failed(e) { console.error(e); lost = true; api.pause(); options.onfail?.(); }

    // "now" glides towards "goal", so a change of style or chapter is never a hard cut
    const goal = { cloud: .8, galaxy: 0, bolt: 1, rest: 7, accent: [1, .5, .14], light: [-.4, 0], text: [.42, 0, .5, .36], scroll: 0, mouse: [0, 0] };
    const now = { ...goal };
    // The next page goes on where this one stopped: same sky, same resolution
    let saved = {};
    try { saved = JSON.parse(sessionStorage.sky || '{}'); } catch { /* private window */ }
    const most = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(3.2e6 / Math.max(innerWidth * innerHeight, 1)));
    let scale = Math.min(saved.scale || most, most), clock = saved.clock || 40, last = 0, running = false, frame = 0;
    let strike = null, next = 2.2, box = [.5, .1, .6, .84], slow = 0, count = 0, lost = false;

    addEventListener('pagehide', () => { try { sessionStorage.sky = JSON.stringify({ scale, clock }); } catch { /* private window */ } });

    function resize() {
      const w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale);
      if (w && h && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; return true; }
    }

    function lightning(at) {
      // At least 2.5 seconds between two strikes: never close to three flashes in one second
      if (still || lost || stage < 2 || (strike && strike.t < 2.5)) return false;
      if (!drawn) nextBolt();
      drawn = false; setTimeout(() => later(nextBolt), 1500);
      const wide = canvas.width / canvas.height / 2;
      const x = at ?? (Math.random() < (goal.light[0] < -.2 ? .92 : .5) ? wide * (.84 + Math.random() * .14) : -wide * (.80 + Math.random() * .16));
      box = [x, .16 + Math.random() * .12, .62, .86];
      strike = { t: 0, power: .75 + Math.random() * .25 };
      // On the Helios picture the lightning ends in the top node of the emblem
      const aim = at === undefined && options.target?.();
      if (aim) {
        const across = up => { const row = (.5 - (up - box[1]) / .86) * 896; return (trunk.reduce((a, b) => Math.abs(b[1] - row) < Math.abs(a[1] - row) ? b : a)[0] / 640 - .5) * .62; };
        const end = across(aim[1]), above = aim[2] * .1;
        box[0] = aim[0] - end;
        strike.stop = .5 - (aim[1] - box[1]) / .86 + .03;      // and goes no further
        options.onstrike?.(strike.power, (across(aim[1] + above) - end) / above);
      }
      next = goal.rest * (.7 + Math.random() * .8);
      return true;
    }

    function draw(dt) {
      const ease = 1 - Math.exp(-dt * 2.6);
      for (const k in goal) now[k] = Array.isArray(goal[k])
        ? now[k].map((v, i) => v + (goal[k][i] - v) * ease)
        : now[k] + (goal[k] - now[k]) * (k === 'scroll' ? 1 - Math.exp(-dt * 9) : ease);

      let glow = 0, bolt = 0, come = 0;
      if (strike) {
        const t = strike.t += dt;
        const pulse = (from, up, down) => t < from ? 0 : Math.min((t - from) / up, 1) * Math.exp(-Math.max(t - from - up, 0) / down);
        glow = strike.power * Math.max(pulse(0, .07, .16), .85 * pulse(.30, .06, .55));
        bolt = strike.power * now.bolt * Math.max(pulse(0, .03, .13), .8 * pulse(.30, .04, .26));
        come = Math.min(t < .3 ? t / .09 : 2, strike.stop || 2);
      }
      if (!still && (next -= dt) < 0) lightning();
      options.onflash?.(glow);

      const u = sky.u;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.uRes, canvas.width, canvas.height);
      gl.uniform1f(u.uTime, clock); gl.uniform1f(u.uScroll, now.scroll);
      gl.uniform1f(u.uCloud, now.cloud); gl.uniform1f(u.uGalaxy, now.galaxy);
      gl.uniform1f(u.uFade, fade = Math.min(1, dt ? fade + dt * 1.6 : 1));
      gl.uniform2fv(u.uMouse, now.mouse); gl.uniform2fv(u.uLight, now.light);
      gl.uniform4fv(u.uText, now.text); gl.uniform4fv(u.uBox, box);
      gl.uniform3fv(u.uAccent, now.accent); gl.uniform3f(u.uFlash, glow, bolt, come);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function loop(ms) {
      if (!running) return;
      frame = requestAnimationFrame(loop);
      const gap = (ms - last) / 1000; last = ms;
      const dt = Math.min(gap, .05);
      try { if (!prepare()) { count = 0; return; } } catch (e) { return failed(e); }
      clock += dt; draw(dt);
      // Weak graphics card: lower the resolution step by step instead of stuttering
      if (gap < .25 && ++count > 20) {
        slow = slow * .95 + gap * .05;
        if (count > 90 && slow > .021 && scale > .5) { scale = Math.max(.5, scale * .8); resize(); count = 0; slow = 0; }
      }
    }

    let begun = false;   // before the first play or pause there is nothing to draw
    const api = {
      set(values) { Object.assign(goal, values); if (!running && begun) api.paint(); },
      // One picture at once, for the paused page
      paint() { if (lost) return; try { prepare(true); } catch (e) { return failed(e); } resize(); Object.assign(now, goal); draw(0); },
      step: dt => draw(dt),   // one single picture, for tests
      play() { if (still || running || lost) return; running = begun = true; if (stage < 2) { resize(); Object.assign(now, goal); } count = 0; last = performance.now(); frame = requestAnimationFrame(loop); },
      pause() { running = false; cancelAnimationFrame(frame); if (!lost && !document.hidden) { begun = true; if (stage < 2) api.paint(); } },
      lightning,
      get ready() { return stage === 2 && drawn; },
      get running() { return running; },
      get scale() { return scale; }
    };
    // Whenever the canvas gets another size, also without a resize of the window (a frame that grows, the bars of a phone)
    const fit = () => { if (resize() && !running && begun) api.paint(); };
    addEventListener('resize', fit); window.ResizeObserver && new ResizeObserver(fit).observe(canvas);
    let resume = false;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); resume = running; api.pause(); lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { lost = false; drawn = false; setup(); if (resume) api.play(); else api.paint(); });
    setup();
    return api;
  };
})();
