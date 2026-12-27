// The small Helios on the website: questions and answers about Hossein. It appears in two places:
// - Helios page: the whole window, in <div id="helios-chat"></div>
// - home page: the bar in the Helios chapter (.ask). The conversation opens above it with the first question
// The answers come from worker/ at Cloudflare. The conversation is only kept in this open page.
(() => {
  const box = document.getElementById('helios-chat'), bar = document.querySelector('.ask'); if (!box && !bar) return;
  const en = document.documentElement.lang === 'en', T = (de, english) => en ? english : de;
  const MAIL = 'hossein.hosseini.it@outlook.com', LONGEST = 300;
  const ASK = T(
    ['Was für eine Stelle sucht Hossein?', 'Warum ist er von der Küche in die IT gewechselt?', 'Was kann er in der IT schon?', 'Was ist SysSnap?', 'Wer bist du, Helios?'],
    ['What kind of job is Hossein looking for?', 'Why did he move from the kitchen to IT?', 'What can he already do in IT?', 'What is SysSnap?', 'Who are you, Helios?']);
  const TROUBLE = {
    empty: T(`Helios hat für heute alle Fragen beantwortet, die gratis möglich sind. Morgen geht es weiter. Bis dahin hilft Hossein gern per E-Mail: ${MAIL}`, `Helios has answered all the questions that are free for today. It continues tomorrow. Until then, Hossein is happy to help by email: ${MAIL}`),
    fast: T('Das ging etwas schnell. Bitte warten Sie eine Minute und fragen Sie dann noch einmal.', 'That was a little fast. Please wait a minute and then ask again.'),
    other: T(`Helios ist gerade nicht erreichbar. Bitte versuchen Sie es später noch einmal, oder schreiben Sie an ${MAIL}`, `Helios can’t be reached right now. Please try again later, or write to ${MAIL}`)
  };
  const make = (tag, props = {}, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };

  const log = make('div', { className: 'hc-log', tabIndex: 0 }); log.setAttribute('role', 'log'); log.setAttribute('aria-label', T('Gespräch mit Helios', 'Conversation with Helios'));
  const input = bar ? bar.querySelector('input') : make('input', { type: 'text', maxLength: LONGEST, autocomplete: 'off', enterKeyHint: 'send', placeholder: T('Ihre Frage', 'Your question') });
  const send = bar ? bar.querySelector('button') : make('button', { type: 'submit', textContent: T('Fragen', 'Ask') });
  const form = bar || make('form', { className: 'hc-form' }, input, send);
  const ideas = bar ? [] : ASK.map(q => make('button', { type: 'button', textContent: q, onclick: () => ask(q) }));
  if (bar) { log.hidden = true; bar.before(log); }
  else {
    input.setAttribute('aria-label', T('Ihre Frage über Hossein', 'Your question about Hossein'));
    box.classList.add('hc');
    box.replaceChildren(
      make('div', { className: 'hc-ideas' }, make('p', { textContent: T('Zum Beispiel', 'For example') }), ...ideas),
      make('div', { className: 'hc-talk' }, make('p', { className: 'hc-who' }, make('b', { textContent: 'HELIOS' }), make('span', { textContent: T('kleine Version, KI', 'small version, AI') })), log, form,
        make('p', { className: 'hc-note', textContent: T('Hier antwortet eine KI. Sie kann sich irren. Fragen und Antworten werden nicht gespeichert. Bitte geben Sie keine vertraulichen Daten ein.', 'An AI is answering here. It can make mistakes. Questions and answers are not stored. Please don’t enter confidential data.') })));
  }

  const say = (who, text) => { const p = make('p', { className: who, textContent: text }); log.append(p); log.scrollTop = log.scrollHeight; return p; };
  if (!bar) say('hc-he', T('Hallo, ich bin Helios. Fragen Sie mich etwas über Hossein.', 'Hello, I am Helios. Ask me something about Hossein.'));

  // The model sends lines like: data: {"choices":[{"delta":{"content":"Hallo"}}]}
  const words = line => { try { const part = JSON.parse(line.slice(5)); return part.choices?.[0]?.delta?.content ?? part.response ?? ''; } catch { return ''; } };   // empty lines and "[DONE]"

  // Home page: the first question makes room for the conversation. The page then measures the chapter again
  function open() {
    if (!log.hidden) return;
    log.hidden = false; bar.closest('.chapter').classList.add('talking');
    dispatchEvent(new Event('resize'));
  }

  const history = []; let busy = false;
  async function ask(question) {
    question = question.trim().slice(0, LONGEST); if (!question || busy) return;
    busy = true; [send, ...ideas].forEach(b => { b.disabled = true; }); log.setAttribute('aria-busy', 'true');
    if (bar) open();
    if (matchMedia('(pointer: coarse)').matches) input.blur();   // puts the keyboard away, so that the answer can be seen
    say('hc-me', question);
    const p = say('hc-he hc-wait', T('Helios schaut nach …', 'Helios is looking it up …'));
    let text = '', trouble = '';
    // Give up when nothing has arrived for 30 seconds
    const stop = new AbortController(); let clock; const wait = () => { clearTimeout(clock); clock = setTimeout(() => stop.abort(), 30000); };
    try {
      wait();
      const r = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question, lang: en ? 'en' : 'de', history: history.slice(-3) }), signal: stop.signal });
      if (!r.ok || !/^text\/event-stream/.test(r.headers.get('content-type'))) trouble = (await r.json().catch(() => ({}))).error || 'other';
      else {
        const reader = r.body.getReader(), read = new TextDecoder(); let rest = '';
        for (;;) {
          const { done, value } = await reader.read(); if (done) break;
          wait(); const lines = (rest + read.decode(value, { stream: true })).split('\n'); rest = lines.pop(); text += lines.map(words).join('');
          // Follow the answer, unless somebody has scrolled up to read
          const low = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
          if (text.trim()) { p.classList.remove('hc-wait'); p.textContent = text.trimStart(); }
          if (low) log.scrollTop = log.scrollHeight;
        }
        if (!text.trim()) trouble = 'other';
      }
    } catch { trouble = 'other'; }
    clearTimeout(clock);
    if (trouble) { if (text.trim()) say('hc-he hc-trouble', TROUBLE.other); else { p.className = 'hc-he hc-trouble'; p.textContent = TROUBLE[trouble] || TROUBLE.other; } }
    else history.push({ q: question, a: text.trim() });
    log.scrollTop = log.scrollHeight; log.removeAttribute('aria-busy');
    busy = false; [send, ...ideas].forEach(b => { b.disabled = false; });
  }
  form.addEventListener('submit', e => { e.preventDefault(); if (busy) return; const q = input.value; input.value = ''; ask(q); });

  // Helios gets ready as soon as somebody turns to the chat, so that the first answer comes faster
  let called = location.protocol === 'file:';
  const ready = () => { if (!called) { called = true; fetch('/api/ready', { method: 'POST' }).catch(() => {}); } };
  input.addEventListener('focus', ready);
  if (box) new IntersectionObserver((seen, watch) => { if (seen.some(e => e.isIntersecting)) { watch.disconnect(); ready(); } }).observe(box);
})();
