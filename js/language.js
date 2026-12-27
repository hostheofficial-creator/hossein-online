// One language for the whole site. The first visit is German. Whoever switches once keeps that language on every page.
// This runs before the page is drawn, so nobody sees the wrong language first.
(() => {
  const read = (box, key) => { try { return box()[key]; } catch { /* storage is switched off */ } };
  const write = (box, key, value) => { try { box()[key] = value; } catch { /* storage is switched off */ } };
  const local = () => localStorage, session = () => sessionStorage;
  const here = document.documentElement.lang;
  const other = document.querySelector('link[rel=alternate]').href;

  // Also after "Back", when the browser brings out a page from before the switch
  const check = () => { const wish = read(local, 'language'); if (wish && wish !== here) location.replace(other + location.hash); };
  check();
  addEventListener('pageshow', e => { if (e.persisted) check(); });

  addEventListener('DOMContentLoaded', () => {
    const parts = [...document.querySelectorAll('.page main > section')];
    // The switch keeps the place in the text
    const place = read(session, 'place');
    if (place) {
      write(session, 'place', '');
      const [n, share] = place.split(' '), go = () => { const r = parts[n]?.getBoundingClientRect(); if (r) scrollTo({ top: r.top + scrollY + r.height * share - innerHeight / 2, behavior: 'instant' }); };
      go(); document.fonts?.ready.then(go);
    }
    document.querySelectorAll('.language a').forEach(a => a.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault(); write(local, 'language', a.lang);
      const n = parts.findIndex(p => p.getBoundingClientRect().bottom > innerHeight / 2);
      if (n >= 0 && scrollY > 40) { const r = parts[n].getBoundingClientRect(); write(session, 'place', `${n} ${((innerHeight / 2 - r.top) / r.height).toFixed(4)}`); }
      location.replace(a.href);   // so that "Back" leads to the page before, not to the other language
    }));
  });
})();
