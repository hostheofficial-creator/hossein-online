// The pages behind the home page: background, pause button and the small demonstrations.
(() => {
  const root = document.documentElement, body = document.body;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // With the page itself as root the margins also count inside a frame (a preview, a phone app)
  const observer = (call, rootMargin) => { try { return new IntersectionObserver(call, { root: document, rootMargin }); } catch { return new IntersectionObserver(call, { rootMargin }); } };

  const MOODS = {
    orange: { accent: [1, .47, .12], cloud: .95, galaxy: 0, bolt: 1, rest: 7 },
    blue: { accent: [.16, .36, 1], cloud: 1, galaxy: 0, bolt: 1, rest: 7 },
    gold: { accent: [1, .60, .20], cloud: .35, galaxy: 1, bolt: .7, rest: 9 },
    green: { accent: [.12, .80, .42], cloud: .95, galaxy: 0, bolt: 1, rest: 7 },
    white: { accent: [.55, .66, 1], cloud: .5, galaxy: .9, bolt: .8, rest: 9 },
    silver: { accent: [.62, .66, .76], cloud: .7, galaxy: 0, bolt: 0, rest: 30 }
  };
  // On the Helios page the lightning runs into the picture
  const emblem = window.Emblem?.($('.sun'), { still: calm });
  const sky = window.Galaxy?.($('#sky'), { still: calm, target: () => emblem?.node(), onstrike: (power, slant) => emblem.strike(power, slant), onfail: () => root.classList.add('no-sky') });
  root.classList.toggle('no-sky', !sky);

  // Measured once per window size. Scrolling itself measures nothing
  let light, text, top, start, length;
  const lit = $('.thread i'), head = $('.thread b');
  function follow() {
    if (lit) {
      const y = Math.min(length, Math.max(0, scrollY + innerHeight * .62 - start));
      lit.parentNode.style.transform = `translateY(${y - length}px)`; lit.style.transform = `translateY(${length - y}px)`; head.style.transform = `translateY(${y}px)`;
    }
    if (!sky) return;
    const h = innerHeight, up = scrollY < h * .45, scroll = calm ? 0 : scrollY / h * .55;
    if (up === top) return sky.set({ scroll });
    top = up;
    // Below the first screen the middle stays a little calmer, so that everything can be read
    sky.set({
      scroll,
      light: light ? [light[0], up ? light[1] : .1] : [0, 0],
      text: text && up ? [text[0], text[1], text[2] * .62, text[3] * .72] : [0, 0, innerWidth / h * (innerWidth > 850 ? .37 : .34), .42]
    });
  }
  function place() {
    const h = innerHeight, box = e => { if (!e) return; const r = e.getBoundingClientRect(); return [(r.left + r.width / 2 - innerWidth / 2) / h, .5 - (r.top + scrollY + r.height / 2) / h, r.width / h, r.height / h]; };
    light = box($('.hero .picture-box')); text = box($('.hero .text')); top = undefined;
    if (lit) { const r = $('.thread').getBoundingClientRect(); start = r.top + scrollY; length = r.height; const pc = $('.mypc'); if (pc) [['--turn', 0], ['--back', pc.offsetHeight]].forEach(([k, v]) => lit.style.setProperty(k, (pc.offsetTop + v - $('.thread').offsetTop) / length * 100)); }
    follow();
  }
  sky?.set(MOODS[body.dataset.colour]);
  addEventListener('scroll', follow, { passive: true });
  addEventListener('resize', place);
  window.ResizeObserver && new ResizeObserver(place).observe($('main'));
  document.fonts?.ready.then(place);

  // Sections come in softly, and what is out of view does not move
  if (!calm && window.IntersectionObserver) {
    root.classList.add('live');
    const seen = observer(list => list.forEach(e => {
      e.target.classList.toggle('away', !e.isIntersecting);
      if (e.isIntersecting) e.target.classList.add('in');
    }), '0px 0px -4% 0px');
    $$('main > section, main > section > *, .duo > *').forEach(e => seen.observe(e));
  }

  // The PC on About me turns the storm from orange to blue, as long as it is in view
  const pc = $('.mypc');
  if (pc && window.IntersectionObserver) observer(([e]) => {
    head.classList.toggle('blue', e.isIntersecting);
    sky?.set({ accent: MOODS[e.isIntersecting ? 'blue' : body.dataset.colour].accent });
  }, '-45% 0px').observe(pc);
  $$('[data-part]').forEach(e => ['pointerenter', 'pointerleave'].forEach(t => e.addEventListener(t, () =>
    $$(`[data-part="${e.dataset.part}"]`).forEach(x => x.classList.toggle('on', t === 'pointerenter')))));

  // A mouse wheel moves in steps. Here every step becomes one soft, continuous glide.
  // Touchpads, touch, keys and the scroll bar stay as the browser does them
  if (!calm) {
    let goal, at, last, frame = 0;
    const limit = () => root.scrollHeight - innerHeight;
    const stop = () => { cancelAnimationFrame(frame); frame = 0; };
    const glide = now => {
      const moved = scrollY - at;
      if (Math.abs(moved) > 3) { at += moved; goal = Math.max(0, Math.min(limit(), goal + moved)); }      // the page itself has shifted
      at += (goal - at) * (1 - Math.exp(-Math.min(50, now - last) / 130)); last = now;
      if (Math.abs(goal - at) < .5) { scrollTo(0, goal); return stop(); }
      scrollTo(0, at); at = Math.abs(scrollY - at) < 1.5 ? at : scrollY;
      frame = requestAnimationFrame(glide);
    };
    const inner = (e, d) => {
      for (let n = e; n && n !== body; n = n.parentElement)
        if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY) && (d > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 1 : n.scrollTop > 0)) return true;
    };
    addEventListener('wheel', e => {
      const d = e.deltaMode === 1 ? e.deltaY * 34 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
      if (e.ctrlKey || e.shiftKey || Math.abs(d) < 60 || inner(e.target, d)) return frame && stop();
      e.preventDefault();
      if (!frame) { at = goal = scrollY; last = performance.now(); frame = requestAnimationFrame(glide); }
      goal = Math.max(0, Math.min(limit(), goal + d));
    }, { passive: false });
    ['keydown', 'pointerdown'].forEach(t => addEventListener(t, stop, { passive: true }));
  }

  if (!calm) addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') sky?.set({ mouse: [e.clientX / innerWidth - .5, .5 - e.clientY / innerHeight] });
  }, { passive: true });

  // The film of the 3D printer loads shortly before it comes into view and only runs while you see it
  const films = [...document.querySelectorAll('.film video')], near = new Set();
  let watching = false;
  const roll = () => films.forEach(f => near.has(f) && !paused && !watching && !document.hidden ? f.play().catch(() => {}) : f.pause());
  if (films.length && !calm && window.IntersectionObserver) {
    const seen = observer(list => { for (const e of list) near[e.isIntersecting ? 'add' : 'delete'](e.target); roll(); }, '30% 0px');
    films.forEach(f => seen.observe(f));
  }

  // The drone film starts with a click. Meanwhile the sky rests, so that everything goes into the film
  const reel = $('.reel video'), watch = $('.reel button');
  if (reel) {
    const wait = () => { reel.controls = false; watch.hidden = false; };
    wait();
    observer(([e]) => { if (e.isIntersecting && reel.preload === 'none') reel.preload = 'metadata'; }, '50% 0px').observe(reel);      // so that it starts at once
    watch.addEventListener('click', () => { watch.hidden = true; reel.controls = true; reel.play().catch(() => {}); reel.focus({ preventScroll: true }); });
    ['play', 'pause', 'ended', 'error'].forEach(n => reel.addEventListener(n, () => { watching = n === 'play'; motion(); }));
    reel.addEventListener('ended', () => { reel.load(); wait(); });
  }

  // The photos of the PC: the next one comes forward every 1.5 seconds while the mouse is on them,
  // on a touch screen while they are in view. A click, a tap or a swipe picks one, and then it stays
  const slides = $('.slides'), cards = $$('.deck figure');
  let show = 0, over = false, held = false, next = 0;
  const run = () => {
    if (!slides) return;
    const go = over && !held && !paused && !calm && !document.hidden;
    clearTimeout(next); slides.classList.toggle('run', go);
    if (go) next = setTimeout(() => { turn(show + 1); run(); }, 1500);
  };
  const turn = n => {
    show = (n + cards.length) % cards.length;
    cards.forEach((c, i) => { const at = (i - show + cards.length) % cards.length; c.classList.toggle('came', !at && c.dataset.at > 0 && !calm); c.dataset.at = at; });
    [...slides.lastChild.children].forEach((b, i) => i === show ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  };
  const pick = n => { held = true; turn(n); run(); };
  if (slides) {
    const marks = Object.assign(document.createElement('div'), { className: 'marks' });
    cards.forEach((c, i) => {
      const b = Object.assign(document.createElement('button'), { type: 'button' });
      b.setAttribute('aria-label', `${slides.dataset.photo} ${i + 1}`); b.append(document.createElement('i')); b.addEventListener('click', () => pick(i)); marks.append(b);
    });
    slides.append(marks); slides.classList.add('on'); turn(0);
    const come = is => { over = is; held = false; run(); };
    slides.addEventListener('pointerenter', e => e.pointerType === 'mouse' && come(true));
    slides.addEventListener('pointerleave', e => e.pointerType === 'mouse' && come(false));
    if (window.IntersectionObserver && matchMedia('(hover: none)').matches) observer(([e]) => come(e.isIntersecting), '-30% 0px').observe($('.deck'));
    let from = null;
    const deck = $('.deck');
    deck.addEventListener('pointerdown', e => { from = e.clientX; });
    addEventListener('pointerup', e => {
      if (from === null) return;
      const moved = e.clientX - from, card = e.target.closest?.('.deck figure'); from = null;
      if (Math.abs(moved) > 30) pick(show + (moved < 0 ? 1 : -1)); else if (card) pick(cards.indexOf(card));
    });
    addEventListener('pointercancel', () => { from = null; });
    slides.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); pick(show + d); marks.children[show].focus({ preventScroll: true }); } });
  }

  const drone = window.Drone?.($('.flying'), { still: calm });
  const button = $('#motion'), buttons = [button, $('.motion')];
  let paused = calm;
  const motion = () => {
    root.classList.toggle('paused', paused);
    buttons.forEach(b => { b.textContent = paused ? button.dataset.play : button.dataset.pause; });
    for (const e of [sky, emblem, drone]) paused || document.hidden || watching && !e?.land ? e?.pause() : watching ? e.land() : e?.play();
    roll(); run();
  };
  buttons.forEach(b => { b.hidden = calm; b.addEventListener('click', () => { paused = !paused; motion(); }); });
  document.addEventListener('visibilitychange', motion);

  // SysSnap: the pages, the search, the light design and the scan with its 22 queries
  const app = $('.sys');
  if (app) {
    const start = $('#start'), mode = $('#mode'), state = $('#state'), done = state.textContent, tabs = $$('[data-tab]');
    const page = name => { app.dataset.page = name; tabs.forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === name)); };
    tabs.forEach(b => b.addEventListener('click', () => page(b.dataset.tab)));
    mode.addEventListener('click', () => {
      const light = app.dataset.mode === 'dark';
      app.dataset.mode = light ? 'light' : 'dark'; mode.lastChild.textContent = light ? mode.dataset.dark : mode.dataset.light;
    });
    const rows = [...$('#programs').rows];
    $('#find').addEventListener('input', e => {
      const q = e.target.value.trim().toLowerCase(); let n = 0;
      rows.forEach(r => { r.hidden = !(r.cells[0].textContent + ' ' + r.cells[2].textContent).toLowerCase().includes(q); n += !r.hidden; });
      $('#hits').textContent = `${n} von ${rows.length} Programmen`;
    });
    const go = $('.wait .go'), percent = $('#percent'), step = $('#step');
    start.addEventListener('click', () => {
      let n = 0;
      page('over'); start.disabled = true; state.textContent = 'Scan läuft …'; app.classList.add('wait-now', 'zero');
      const tick = () => {
        go.style.strokeDasharray = `${n / .22} 200`; percent.textContent = Math.floor(n * 100 / 22) + ' %';
        step.textContent = n ? `${n} von 22 Abfragen fertig` : 'Abfragen werden gestartet';
        if (n++ < 22) return setTimeout(tick, 45);
        app.classList.remove('wait-now'); state.textContent = done; start.disabled = false;
        requestAnimationFrame(() => requestAnimationFrame(() => app.classList.remove('zero')));
      };
      tick();
    });
  }

  // Helios: questions and answers from its test
  const talk = $('#talk'), asks = $$('[data-answer]');
  asks.forEach(b => b.addEventListener('click', () => {
    const me = Object.assign(document.createElement('p'), { className: 'me', textContent: b.textContent, lang: b.lang });
    const he = Object.assign(document.createElement('p'), { className: 'he', textContent: b.dataset.answer, lang: 'en' });
    talk.replaceChildren(me, he); $('#talk-note').textContent = b.dataset.note;
    asks.forEach(x => x.setAttribute('aria-pressed', x === b));
  }));

  // Contact: the form opens the visitor's mail app with the finished message. This website receives nothing
  $('#form')?.addEventListener('submit', e => {
    e.preventDefault();
    const form = $('#form'), value = name => form.elements[name].value.trim(), text = form.elements.text;
    if (!value('text')) { text.focus(); return; }
    const body = [value('text'), '', value('name'), value('firm'), value('mail')].filter((line, i) => line || i === 1).join('\r\n');
    location.href = `mailto:${form.dataset.to}?subject=${encodeURIComponent(form.dataset.subject)}&body=${encodeURIComponent(body)}`;
    form.querySelector('.note').textContent = form.dataset.ok;
  });

  place(); motion();
  Object.assign(window, { sky, emblem });   // for tests
})();
