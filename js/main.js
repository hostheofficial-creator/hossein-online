// Start page: connects the background with the page and moves from chapter to chapter.
(() => {
  const root = document.documentElement;
  const $ = s => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const chapters = [...document.querySelectorAll('.chapter')];

  // Every chapter colours the light. cloud, galaxy and bolt say how much of each the background shows
  const MOODS = {
    warm: { accent: [1, .50, .15], cloud: .95, galaxy: .3, bolt: 1, rest: 8 },
    orange: { accent: [1, .47, .12], cloud: 1, galaxy: 0, bolt: 1, rest: 6 },
    blue: { accent: [.16, .36, 1], cloud: 1, galaxy: 0, bolt: 1, rest: 6 },
    gold: { accent: [1, .60, .20], cloud: .35, galaxy: 1, bolt: .6, rest: 9 },
    green: { accent: [.12, .80, .42], cloud: .95, galaxy: 0, bolt: 1, rest: 7 },
    white: { accent: [.62, .72, 1], cloud: .75, galaxy: .8, bolt: .8, rest: 8 }
  };

  let flash = false, shine = null;
  // The pictures further down get ready when the greeting stands, or as soon as somebody scrolls. Not all at the same moment
  let free; const when = new Promise(done => { free = done; });
  const emblem = window.Emblem?.($('.round'), { still: calm, when });
  // The opening: the storm takes on the colour of every drawing the stars make
  const stars = window.Stars?.($('.opening'), { still: calm, oncolour: c => { if (chapter?.classList.contains('opening')) sky?.set({ accent: c }); } });
  // The machine in the automations picture
  const gears = window.Gears?.($('#automationen .picture'), { still: calm, when });
  let writing = false, aimed = null;
  const sky = window.Galaxy?.($('#sky'), {
    still: calm,
    // Lightning over the Helios picture runs into it, and over the machine it hits the corner of the silver frame
    target: () => { if (writing) return stars.node(); aimed = [emblem, gears].find(e => e?.node()); return aimed?.node(); },
    onstrike: (power, slant) => writing ? stars.begin() : aimed.strike(power, slant),
    // Lightning also shines on the frame of the picture that is in view, and only there
    onflash: v => { if (shine && (v > .004 || flash)) { shine.style.opacity = (v * .55).toFixed(3); flash = v > .004; } },
    onfail: () => root.classList.add('no-sky')
  });
  root.classList.toggle('no-sky', !sky);

  // Tells the background where the picture and the text of the current chapter are
  let chapter = null, soon = 0, gliding = false, aim = null;
  function place() {
    if (!sky || !chapter) return;
    const h = innerHeight, top = chapter.offsetTop;
    const box = e => { const r = e.getBoundingClientRect(); return { x: (r.left + r.width / 2 - innerWidth / 2) / h, y: .5 - (r.top + scrollY - top + r.height / 2) / h, w: r.width / h, h: r.height / h }; };
    const text = box(chapter.querySelector('.text')), picture = chapter.querySelector('.picture, .sketch');
    const light = picture && box(picture);
    sky.set({
      ...MOODS[chapter.dataset.colour],
      light: light ? [light.x, light.y] : [0, -.1],
      text: [text.x, text.y, text.w * .62, text.h * .72]
    });
    if (stars?.colour && chapter.classList.contains('opening')) sky.set({ accent: stars.colour });
  }
  // A lightning strike writes the greeting, as soon as the sky is there
  function open(tries = 0) {
    if (!stars || stars.begun || paused || !chapter?.classList.contains('opening')) return;
    if (sky?.running && !sky.ready && tries < 40 || !stars.ready && tries < 200) return setTimeout(open, 100, tries + 1);
    setTimeout(free, 3300);
    if (!stars.ready) return;
    writing = true; sky?.running && sky.lightning(); writing = false;
    stars.begin();
  }
  function enter(next) {
    if (next === chapter) return;
    const first = !chapter;
    if (shine) shine.style.opacity = 0;
    chapter = next; shine = next.querySelector('.shine');
    chapters.forEach(c => c.classList.toggle('here', c === next));
    document.querySelectorAll('.dots a').forEach(a => a.dataset.to === next.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    // Changing the language keeps the chapter
    document.querySelectorAll('.language a').forEach(a => { a.hash = next.id; });
    place();
    clearTimeout(soon);
    if (!next.classList.contains('opening') || !stars) free();
    if (next.classList.contains('opening')) soon = setTimeout(open, 350);
    // No lightning for chapters the page only passes. On Helios and on the machine it waits until the picture has arrived.
    else if (!first && (!gliding || next === aim)) { const waits = next.querySelector('.round, .turning'); soon = setTimeout(strike, waits ? 1050 : 0, waits ? 12 : 0); }
  }
  // The sky says no when the last lightning was only a moment ago. Helios then tries again.
  function strike(tries) {
    if (!paused && sky && !sky.lightning() && tries) soon = setTimeout(strike, 400, tries - 1);
  }
  // The chapter in the middle of the screen is the current one. It is taken from the scroll position on purpose:
  // when the page is shown inside a frame (a preview, a phone app), browsers ignore the margins of an IntersectionObserver
  const middle = () => { const y = scrollY + innerHeight / 2; return chapters.find(c => c.offsetTop <= y && c.offsetTop + c.offsetHeight > y) || nearest(); };

  // Scrolling: every chapter holds for a moment, then the page glides to the next one.
  // Only when all chapters fit on the screen. Otherwise the page scrolls as usual.
  const GLIDE = 950, HOLD = 220;
  // On a phone or tablet the browser does the same with its own scroll snapping
  const touch = matchMedia('(pointer: coarse)');
  let guided = false, ready = 0, used = false, pushed = 0, lastWheel = 0, lastSize = 0;
  const fits = () => !calm && chapters.every(c => c.offsetHeight <= innerHeight + 2);
  function measure() {
    const alive = fits(); guided = alive && !touch.matches;
    root.classList.toggle('alive', alive); root.classList.toggle('guided', guided); root.classList.toggle('snap', alive && touch.matches);
  }
  function glide(to) {
    if (!to || gliding) return;
    if (!guided) return to.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
    const from = scrollY, way = to.offsetTop - from, start = performance.now();
    if (Math.abs(way) < 2) return;
    gliding = true; aim = to; root.classList.add('gliding');
    const step = now => {
      const t = Math.min(Math.max((now - start) / GLIDE, 0), 1);
      const x = t ** .72, e = x * x * x * (x * (6 * x - 15) + 10);   // answers at once, lands softly
      scrollTo({ top: from + way * e, behavior: 'instant' });
      if (t < 1) return requestAnimationFrame(step);
      gliding = false; root.classList.remove('gliding'); pushed = 0; ready = performance.now() + HOLD;
    };
    requestAnimationFrame(step);
  }
  const nearest = () => chapters.reduce((a, b) => Math.abs(b.offsetTop - scrollY) < Math.abs(a.offsetTop - scrollY) ? b : a);
  const beside = d => chapters[chapters.indexOf(nearest()) + d];

  addEventListener('wheel', e => {
    if (!guided || e.ctrlKey) return;
    const talk = e.target.closest?.('.hc-log'); if (talk && talk.scrollHeight > talk.clientHeight) return;   // the conversation with Helios scrolls by itself
    e.preventDefault();
    const now = e.timeStamp, size = Math.abs(e.deltaY) * (e.deltaMode ? 33 : 1);
    const pause = now - lastWheel > 160;
    // The fingers push again, or a mouse wheel keeps turning
    const again = size > lastSize * 1.4 + 4 || (size >= 80 && size >= lastSize);
    lastWheel = now; lastSize = size;
    if (pause) { pushed = 0; used = false; }
    // A touchpad keeps rolling after the fingers stop. That must not skip a chapter
    if (gliding || now < ready || (used && !again)) return;
    used = false;
    pushed += Math.sign(e.deltaY) * size;
    if (Math.abs(pushed) > 45) { const d = Math.sign(pushed); pushed = 0; used = true; glide(beside(d)); }
  }, { passive: false });

  addEventListener('keydown', e => {
    if (!guided || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('input, .hc-log')) return;
    const onButton = e.target.closest?.('button, a');
    const to = { ArrowDown: () => beside(1), PageDown: () => beside(1), ArrowUp: () => beside(-1), PageUp: () => beside(-1), Home: () => chapters[0], End: () => chapters.at(-1), ' ': () => onButton ? undefined : beside(e.shiftKey ? -1 : 1) }[e.key];
    if (!to || (e.key === ' ' && onButton)) return;
    e.preventDefault(); glide(to());
  });

  document.querySelectorAll('[data-to]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault(); glide(document.getElementById(a.dataset.to));
  }));
  // The Tab key can reach a button in another chapter: bring that chapter along
  addEventListener('focusin', e => {
    const c = e.target.closest?.('.chapter');
    if (guided && c && c !== nearest() && e.target.matches(':focus-visible')) glide(c);
  });

  if (!calm) {
    addEventListener('scroll', () => sky?.set({ scroll: scrollY / innerHeight }), { passive: true });
    addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse') sky?.set({ mouse: [e.clientX / innerWidth - .5, .5 - e.clientY / innerHeight] });
    }, { passive: true });
  }
  addEventListener('resize', () => {
    measure();
    if (guided && chapter && !gliding) scrollTo({ top: chapter.offsetTop, behavior: 'instant' });
    enter(middle()); place();
  });

  // Pause button, and no work while the tab is hidden
  const button = $('#motion'), buttons = [button, $('.motion')];
  let paused = calm;
  const motion = () => {
    root.classList.toggle('paused', paused);
    buttons.forEach(b => { b.textContent = paused ? button.dataset.play : button.dataset.pause; });
    for (const e of [sky, emblem, gears, stars]) paused || document.hidden ? e?.pause() : e?.play();
  };
  buttons.forEach(b => { b.hidden = calm || !sky; b.addEventListener('click', () => { paused = !paused; motion(); }); });
  document.addEventListener('visibilitychange', motion);

  measure();
  const start = document.getElementById(location.hash.slice(1));
  if (start) scrollTo({ top: start.offsetTop, behavior: 'instant' });
  enter(nearest());
  addEventListener('scroll', () => { free(); enter(middle()); }, { passive: true });
  // Unpack the pictures ahead of time, not in the middle of a glide
  when.then(() => [...document.images].forEach(i => i.decode().catch(() => {})));
  document.fonts?.ready.then(() => { measure(); place(); });
  motion();
  Object.assign(window, { sky, emblem, gears, stars });   // for tests
})();
