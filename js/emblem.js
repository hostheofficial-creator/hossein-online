// The living Helios picture: a thin layer of light over the drawing. Current runs along its golden lines,
// and a lightning strike from the sky enters at the top node. The picture itself stays as it is.
(() => {
  const VERTEX = `#version 300 es
  in vec2 a; out vec2 v; void main(){ v = a*.5+.5; gl_Position = vec4(a,0.,1.); }`;
  const LIGHT = `#version 300 es
  precision highp float;
  in vec2 v; out vec4 o;
  uniform sampler2D uMap;         // red: the lines, green: way from the middle, blue: way from the top node
  uniform float uTime, uSpan;
  uniform vec4 uHit;              // seconds since the strike, its power, its light right now, its slant
  uniform float uSeed;
  float h1(float n){ return fract(sin(n*91.345)*47453.5); }
  float h2(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){
    vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+1.),f.x), f.y);
  }
  void main(){
    vec2 p = vec2(v.x-.5,.5-v.y)*uSpan+.5;
    float t = uTime, st = uHit.x;
    float charge = uHit.y*smoothstep(0.,.12,st)*exp(-max(st-.3,0.)*.85);
    vec3 GOLD = vec3(1.,.58,.18), HOT = vec3(1.,.90,.70), ICE = vec3(.72,.84,1.);
    vec3 c = vec3(0.);
    float rest = 0.;                // resting lines are a little darker, so the current stands out
    vec2 r = p-vec2(.5,.496);
    if(all(greaterThan(p,vec2(0.))) && all(lessThan(p,vec2(1.)))){
      // The threads of light tremble a little around the drawn line
      vec2 q = vec2(noise(p*22.+vec2(0.,t*2.1)), noise(p*22.+vec2(9.,-t*2.4)))-.5;
      vec3 s = texture(uMap, p+q*(.0035+.0075*charge)).rgb;
      float line = s.r, soft = textureLod(uMap,p,3.).r, wide = textureLod(uMap,p,4.6).r;
      float branch = noise(normalize(r+1e-5)*2.4+4.)*2.6;
      // Current: a bright head with a fading tail, from the middle to the ends
      float ph = s.g*3.1-t*.30+branch, f = fract(ph), id = floor(ph);
      float tail = pow(f,5.)*smoothstep(1.,.965,f)*(.45+.75*h1(id+3.));
      float ph2 = s.g*5.3-t*.62+branch*1.7+.4, f2 = fract(ph2);
      tail += pow(f2,16.)*smoothstep(1.,.98,f2)*step(.55-.4*charge,h1(floor(ph2)+17.))*.9;
      float crackle = .62+.55*noise(vec2(s.g*95.-t*3.,t*11.));
      float cur = tail*crackle*(1.+1.2*charge);
      float breath = .5+.5*sin(t*.85);
      c += GOLD*(soft*(.02+.05*breath)+wide*(.03+.06*breath));
      c += mix(GOLD,HOT,clamp(cur*.9,0.,1.))*(line*cur*1.1+soft*cur*.8);
      c += GOLD*wide*cur*.55;
      rest = clamp(line*.5+soft*.8,0.,1.)*.46*(1.-.45*breath)*(1.-clamp(cur*1.6,0.,1.));
      // The charge of a strike runs from the top node through every line
      if(uHit.y>0. && st<4.){
        float front = st*st*.35+st*.75, back = front-s.b;
        float wave = smoothstep(0.,.03,back)*exp(-back*4.2)*exp(-st*.55)*uHit.y;
        float fork = .45+.9*noise(vec2(s.b*70.-t*7.,t*17.));
        vec3 hc = mix(ICE,HOT,smoothstep(.0,.45,back));
        c += hc*wave*fork*(line*1.9+soft*1.1)+mix(ICE,GOLD,.5)*wide*wave*.8;
      }
      float d = length(r);
      c += GOLD*exp(-d*d*150.)*(.02+.08*breath+.3*charge)+GOLD*exp(-d*d*16.)*(.01+.025*breath+.10*charge);
      float edge = smoothstep(1.,.86,length(p-.5)*2.); c *= edge; rest *= edge*(1.-clamp(charge,0.,1.)*.6);
    }
    // The last piece of the lightning, from the sky into the top node
    if(uHit.z>.003 && p.y<.12){
      float up = .094-p.y, bend = smoothstep(0.,.05,up)*smoothstep(-.09,-.02,p.y);
      float x = .5+uHit.w*up+bend*((noise(vec2(p.y*26.,uSeed))-.5)*.055+(noise(vec2(p.y*90.,uSeed+5.))-.5)*.016);
      float far = abs(p.x-x)*.8, there = smoothstep(-.004,.004,up)*smoothstep(-.08,-.01,p.y);
      c += (ICE*.6+.4)*uHit.z*there*(smoothstep(.0032,.0008,far)*1.5+exp(-far*160.)*.55+exp(-far*38.)*.16);
      vec2 n = p-vec2(.5,.094); c += (ICE*.6+.4)*uHit.z*(exp(-dot(n,n)*900.)*1.1+exp(-dot(n,n)*110.)*.4);
    }
    c = 1.-exp(-c*1.15);
    c += (h2(gl_FragCoord.xy+fract(t)*61.)-.5)/255.*step(.004,c.r+c.b);
    o = vec4(max(c,0.),rest);      // light is added to the picture, only "rest" covers it
  }`;
  const SPAN = 1.16;

  window.Emblem = function (box, options = {}) {
    if (!box || options.still || !window.EMBLEM || !window.IntersectionObserver) return null;
    const canvas = Object.assign(document.createElement('canvas'), { className: 'current' });
    canvas.setAttribute('aria-hidden', 'true');
    let gl, u = null, seen = false, wanted = false, frame = 0, last = 0, clock = 30, hit = null, lost = false;

    async function build(map) {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, LIGHT]]) {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
      }
      gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); await window.whenLinked(gl, [p]); if (lost) return;
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join('\n'));
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, map.width, map.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, map.data);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.useProgram(p); u = {};
      for (const n of ['uTime', 'uSpan', 'uHit', 'uSeed']) u[n] = gl.getUniformLocation(p, n);
      gl.uniform1f(u.uSpan, SPAN);
    }
    // The map holds its three parts below each other in one gray picture
    async function load() {
      const img = new Image(); img.src = window.EMBLEM; await img.decode();
      const n = img.width, c = Object.assign(document.createElement('canvas'), { width: n, height: n * 3 }), x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(img, 0, 0);
      const from = x.getImageData(0, 0, n, n * 3).data, data = new Uint8Array(n * n * 4), part = n * n * 4;
      for (let i = 0; i < part; i += 4) { data[i] = from[i]; data[i + 1] = from[i + part]; data[i + 2] = from[i + part * 2]; data[i + 3] = 255; }
      return { width: n, height: n, data };
    }
    function resize() {
      const n = Math.round(Math.min(canvas.clientWidth * Math.min(devicePixelRatio || 1, 1.75), 960));
      if (n && canvas.width !== n) canvas.width = canvas.height = n;
    }
    const pulse = (t, from, up, down) => t < from ? 0 : Math.min((t - from) / up, 1) * Math.exp(-Math.max(t - from - up, 0) / down);
    function draw(dt) {
      if (!u || lost) return;
      clock += dt; if (hit && (hit.t += dt) > 6) hit = null;
      const flash = hit ? hit.power * Math.max(pulse(hit.t, 0, .03, .13), .8 * pulse(hit.t, .30, .04, .26)) : 0;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(u.uTime, clock); gl.uniform4f(u.uHit, hit ? hit.t : 9, hit ? hit.power : 0, flash, hit ? hit.slant : 0); gl.uniform1f(u.uSeed, hit ? hit.seed : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function loop(ms) {
      frame = requestAnimationFrame(loop);
      const gap = ms - last; if (gap < 13) return;      // 60 pictures a second are enough
      last = ms; draw(Math.min(gap / 1000, .05));
    }
    function turn() {
      const go = seen && wanted && u && !lost;
      if (go && !frame) { resize(); last = performance.now(); frame = requestAnimationFrame(loop); }
      if (!go && frame) { cancelAnimationFrame(frame); frame = 0; }
    }
    let map;
    // "when": the page decides when there is time for it
    async function start() {
      await options.when; gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
      if (!gl) return;
      await build(map = await load()); box.append(canvas); resize(); draw(0); new IntersectionObserver(([e]) => { seen = e.isIntersecting; turn(); }).observe(box);
    }
    start().catch(e => console.error(e));
    addEventListener('resize', () => { if (u) { resize(); if (!frame) draw(0); } });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; turn(); });
    canvas.addEventListener('webglcontextrestored', () => { lost = false; u = null; build(map).then(turn, console.error); });
    return {
      play() { wanted = true; turn(); },
      pause() { wanted = false; turn(); },
      // Where the lightning should end, in the measure of the sky. Nothing while the top node is out of view
      node() {
        if (!frame) return null;
        const r = box.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * .094;
        return y < 10 || y > innerHeight * .8 ? null : [(x - innerWidth / 2) / innerHeight, .5 - y / innerHeight, r.height / innerHeight];
      },
      strike(power = 1, slant = 0) { hit = { t: 0, power, slant, seed: Math.random() * 90 }; },
      step(dt) { draw(dt); },     // one single picture, for tests
      get ready() { return !!u; },
      get running() { return !!frame; }
    };
  };
})();
