// The SysSnap Manager to try out: one PC on the left, the manager on the right. Everything is invented and stays on this page.
(() => {
  const stage = document.querySelector('.pilot-stage'); if (!stage) return;
  const en = document.documentElement.lang === 'en', T = (a, b) => en ? b : a, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const agent = stage.querySelector('.agent'), light = stage.querySelector('.link b'), win = stage.querySelector('.mgr'), section = stage.closest('section');
  const I = n => `<svg class="i" aria-hidden="true"><use href="#m-${n}"/></svg>`, pct = v => Math.round(v) + ' %';
  const FULL = T('Laufwerk C: ist fast voll.', 'Drive C: is almost full.'), GOOD = T('Alles in Ordnung', 'All good');
  const pcs = [['PC-01', T('Empfang', 'Reception'), 'Intel Core i5-12400', 38, 41, 9], ['PC-02', T('Buchhaltung', 'Accounting'), 'Intel Core i5-12400', 52, 58, 14], ['PC-03', T('Lager', 'Warehouse'), 'Intel Core i3-12100', 31, 36, 6],
    ['PC-04', T('Werkstatt', 'Workshop'), 'AMD Ryzen 5 5600G', 44, 49, 18], ['PC-05', T('Besprechung', 'Meeting room'), 'Intel Core i5-1235U', 29, 33, 5], ['PC-06', T('Schulung', 'Training room'), 'Intel Core i5-12400', 47, 46, 11]]
    .map(([name, place, chip, ram, disk, cpu], i) => ({ i, name, place, chip, ram, base: ram, disk, normal: disk, seen: disk, cpu, rest: cpu, ip: '192.168.10.' + (21 + i), icon: i === 4 ? 'laptop' : 'pc', open: false }));
  const ago = m => new Date(Date.now() - m * 6e4), clock = (d, s) => d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit', ...(s && { second: '2-digit' }) });
  const SAID = T('hat seine Daten gemeldet', 'has sent its data');
  const news = [5, 4, 2, 1, 0].map((p, n) => ({ at: ago(4 + n * 3), kind: 'info', pc: pcs[p], text: SAID }));
  const LOG = [['Service Control Manager', T('Der Dienst „Windows Update“ wird ausgeführt.', 'The service “Windows Update” is running.')], ['WindowsUpdateClient', T('Installation erfolgreich: Das Update wurde installiert.', 'Installation successful: the update was installed.')], ['Service Control Manager', T('Der Dienst „Druckwarteschlange“ wird ausgeführt.', 'The service “Print Spooler” is running.')], ['Kernel-General', T('Die Systemzeit wurde mit dem Zeitserver abgeglichen.', 'The system time was synchronised with the time server.')]];
  const log = Array.from({ length: 12 }, (_, n) => ({ at: ago(1 + n * 7), pc: pcs[(n * 5 + 3) % 6], what: LOG[n % 4] }));
  const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', newCode = () => Array.from({ length: 12 }, () => CHARS[Math.random() * 32 | 0]).join('').replace(/(.{4})(?=.)/g, '$1-');
  let now = pcs[3], page = 'home', detail = false, filter = 'all', search = '', hours = 1, unread = 0, code = newCode(), limit = 90, toastOn = true, sort = ['name', 1], onlyWarn = false, remote = '', busy = false, cleaning = false, step = 0, toastTimer;

  const bad = p => p.open, count = () => pcs.filter(bad).length;
  const NAV = [['home', 'home', T('Überblick', 'Overview')], ['pcs', 'pc', 'PCs'], ['stock', 'list', T('Inventar', 'Inventory')], ['news', 'bell', T('Meldungen', 'Messages')], ['log', 'pulse', T('Protokoll', 'Event log')], ['join', 'link', T('PC verbinden', 'Add a PC')], ['set', 'gear', T('Einstellungen', 'Settings')]];
  const bar = (v, key, warn) => `<i class="line${warn ? ' hot' : ''}"><i data-w="${key}" style="width:${v}%"></i></i>`;
  const key = (p, k) => p.i + k, val = (p, k) => k === 'd' ? p.seen : k === 'c' ? p.cpu : p.ram;
  const load = (p, k, n) => `<span class="load-row"><small>${n}</small>${bar(val(p, k), key(p, k), k === 'd' && bad(p))}<small data-t="${key(p, k)}">${pct(val(p, k))}</small></span>`;
  const title = (h, t, extra = '') => `<div class="m-head"><div><h3>${h}</h3><p>${t}</p></div>${extra}</div>`;
  const act = (a, inner, o = '') => `<button type="button" data-act="${a}" ${o}>${inner}</button>`;
  const dot = p => `<em class="dot${bad(p) ? ' hot' : ''}"></em>`;
  const row = n => `<li class="${n.kind}"><em class="dot ${n.kind}"></em><time>${clock(n.at)}</time><b>${n.pc.name}</b><span>${n.text}</span></li>`;

  const VIEW = {
    home() {
      const c = count(), ok = 6 - c, most = [...pcs].sort((a, b) => b.seen - a.seen)[0], warned = news.filter(n => n.kind === 'warn').length;
      const card = (n, v, t, hot) => `<div class="card"><small>${n}</small><strong class="${hot ? 'hot' : ''}">${v}</strong><small>${t}</small></div>`;
      const rank = (n, k) => `<div class="card"><h4>${n}</h4>${[...pcs].sort((a, b) => val(b, k) - val(a, k)).slice(0, 4).map(p => act('open', `<span>${p.name}</span>${bar(val(p, k), key(p, k), k === 'd' && bad(p))}<small data-t="${key(p, k)}">${pct(val(p, k))}</small>`, `class="rank" data-v="${p.i}" data-k="r${k}${p.i}"`)).join('')}</div>`;
      return `<div class="m-top"><div class="m-ring"><svg viewBox="0 0 108 108" aria-hidden="true"><circle cx="54" cy="54" r="50"/><circle class="go" cx="54" cy="54" r="50" pathLength="100" stroke-dasharray="${ok / 6 * 100} 100"/></svg><b>${ok}/6</b></div><div><h3>${T(`${ok} von 6 PCs in Ordnung`, `${ok} of 6 PCs all good`)}</h3><p>${c ? T(c === 1 ? '1 PC braucht Aufmerksamkeit' : c + ' PCs brauchen Aufmerksamkeit', c === 1 ? '1 PC needs attention' : c + ' PCs need attention') : T('Keine offenen Hinweise', 'Nothing open')}</p></div>${act('all', I('again') + T('Alle prüfen', 'Check all'), 'class="main" data-k="all"')}</div>
        <div class="cards">${card(T('Verbunden', 'Connected'), 6, T('von 6 PCs', 'of 6 PCs'))}${card(T('Probleme', 'Problems'), c, c ? T('bitte ansehen', 'please take a look') : T('nichts zu tun', 'nothing to do'), c)}${card(T('Warnungen heute', 'Warnings today'), warned, T('gestern 0', 'yesterday 0'))}${card(T('Vollstes Laufwerk', 'Fullest drive'), pct(most.seen), most.name)}</div>
        <div class="card look"><h4>${T('Bitte ansehen', 'Please take a look')}</h4>${c ? pcs.filter(bad).map(p => act('open', `${dot(p)}<b>${p.name}</b><span>${FULL}</span>`, `class="rank wide" data-v="${p.i}" data-k="l${p.i}"`)).join('') : `<p>${T('Alles in Ordnung. Hier erscheint, was Sie ansehen sollten.', 'All good. Anything that needs a look appears here.')}</p>`}</div>
        <div class="cards three">${rank(T('Prozessor', 'Processor'), 'c')}${rank(T('Arbeitsspeicher', 'Memory'), 'r')}${rank(T('Laufwerk', 'Drive'), 'd')}</div>`;
    },
    pcs() {
      if (detail) return one(now);
      const chip = (v, n, c) => act('filter', `${n} ${c}`, `class="chip" data-v="${v}" data-k="f${v}" aria-pressed="${filter === v}"`);
      return title('PCs', T('Ein Klick auf einen PC zeigt alles über ihn.', 'Click a PC to see everything about it.')) + `<input class="m-find" type="search" data-k="find" value="" placeholder="${T('Suchen: Name, Raum, IP, Prozessor …', 'Search: name, room, IP, processor …')}" aria-label="${T('PCs suchen', 'Search PCs')}" autocomplete="off"><div class="chips-row">${chip('all', T('Alle', 'All'), 6)}${chip('bad', T('Probleme', 'Problems'), count())}${chip('ok', T('In Ordnung', 'All good'), 6 - count())}</div><div class="tiles-m">${tiles()}</div>`;
    },
    stock() {
      const cols = [['name', 'PC'], ['place', T('Standort', 'Location')], ['open', T('Zustand', 'State')], ['chip', T('Prozessor', 'Processor')], ['seen', T('Laufwerk', 'Drive')], ['ip', T('IP-Adresse', 'IP address')]], [k, d] = sort;
      const list = [...pcs].sort((a, b) => d * (typeof a[k] === 'string' ? a[k].localeCompare(b[k]) : a[k] - b[k]));
      return title(T('Inventar', 'Inventory'), T('Alle PCs in einer Tabelle. Ein Klick auf den Kopf sortiert.', 'All PCs in one table. Click a heading to sort.')) + `<div class="card table-m" tabindex="0" aria-label="${T('Inventar', 'Inventory')}"><table><thead><tr>${cols.map(([c, n]) => `<th aria-sort="${c === k ? d > 0 ? 'ascending' : 'descending' : 'none'}">${act('sort', n, `data-v="${c}" data-k="s${c}"`)}</th>`).join('')}</tr></thead><tbody>${list.map(p => `<tr><td>${act('open', p.name, `class="plain" data-v="${p.i}" data-k="t${p.i}"`)}</td><td>${p.place}</td><td class="${bad(p) ? 'hot' : 'fine'}">${bad(p) ? FULL : T('In Ordnung', 'All good')}</td><td>${p.chip}</td><td>${pct(p.seen)}</td><td>${p.ip}</td></tr>`).join('')}</tbody></table></div>`;
    },
    news: () => title(T('Meldungen', 'Messages'), T('Was sich auf den PCs geändert hat.', 'What has changed on the PCs.'), `<label class="tick"><input type="checkbox" data-act="only" data-k="only"${onlyWarn ? ' checked' : ''}>${T('Nur Warnungen', 'Only warnings')}</label>`) + `<ul class="card rows">${news.filter(n => !onlyWarn || n.kind === 'warn').map(row).join('') || `<li><span>${T('Keine Warnungen.', 'No warnings.')}</span></li>`}</ul>`,
    log: () => title(T('Protokoll', 'Event log'), T('Das Windows-Ereignisprotokoll aller PCs, live.', 'The Windows event log of all PCs, live.')) + `<ul class="card rows log-m">${log.map(l => `<li><em class="dot info"></em><time>${clock(l.at, true)}</time><b>${l.pc.name}</b><small>${l.what[0]}</small><span>${l.what[1]}</span></li>`).join('')}</ul>`,
    join: () => title(T('PC verbinden', 'Add a PC'), T('Ein Code für alle PCs, einmal eingeben. Danach bleibt die Verbindung bestehen.', 'One code for all PCs, entered once. After that the connection stays.')) + `<div class="card code-m"><h4>${T('Ihr Code', 'Your code')}</h4><p class="code-big">${code}</p>${act('code', I('again') + T('Neuer Code', 'New code'), 'data-k="code"')}</div><ol class="how"><li>${T('SysSnap auf dem anderen PC starten, im selben Netzwerk.', 'Start SysSnap on the other PC, in the same network.')}</li><li>${T('Dort links auf „Manager“ klicken.', 'Click “Manager” on the left there.')}</li><li>${T('Den Code eingeben und auf „Verbinden“ klicken. Fertig.', 'Enter the code and click “Verbinden” (connect). Done.')}</li></ol>`,
    set: () => title(T('Einstellungen', 'Settings'), T('Ab wann der Manager Alarm gibt. Änderungen gelten sofort.', 'When the manager raises an alarm. Changes apply at once.')) + `<div class="card setting"><div><b>${T('Laufwerk fast voll', 'Drive almost full')}</b><small>${T('Alarm, sobald so viel belegt ist', 'Alarm once this much is used')}</small></div>${act('limit', I('less'), `data-v="-1" data-k="less" aria-label="${T('Weniger', 'Less')}"`)}<output>${limit} %</output>${act('limit', I('more'), `data-v="1" data-k="more" aria-label="${T('Mehr', 'More')}"`)}</div><div class="card"><label class="tick"><input type="checkbox" data-act="toast" data-k="toast"${toastOn ? ' checked' : ''}>${T('Bei einem Alarm eine Windows-Benachrichtigung zeigen', 'Show a Windows notification for an alarm')}</label></div>`
  };
  function tiles() {
    const words = search.toLowerCase().split(' ').filter(Boolean);
    return pcs.filter(p => (filter === 'all' || (filter === 'bad') === bad(p)) && words.every(w => [p.name, p.place, p.ip, p.chip].some(x => x.toLowerCase().includes(w)))).sort((a, b) => bad(b) - bad(a) || a.i - b.i)
      .map(p => act('open', `<span class="tile-top">${I(p.icon)}<span><b>${p.name}</b><small>${p.place}</small></span>${dot(p)}</span>${load(p, 'c', 'CPU')}${load(p, 'r', 'RAM')}${load(p, 'd', 'C:')}<span class="${bad(p) ? 'hot' : 'fine'}">${bad(p) ? FULL : GOOD}</span>`, `class="card tile-m" data-v="${p.i}" data-k="p${p.i}"`)).join('') || `<p>${T('Kein PC passt zu Suche und Filter.', 'No PC matches the search and filter.')}</p>`;
  }
  function one(p) {
    const live = (n, k) => `<div class="big-load"><span>${n}<small data-t="${key(p, k)}">${pct(val(p, k))}</small></span>${bar(val(p, k), key(p, k), k === 'd' && bad(p))}</div>`;
    const safe = [['Secure Boot', T('aktiviert', 'enabled')], [T('Virenschutz', 'Antivirus'), T('Windows Defender, an', 'Windows Defender, on')], ['Firewall', T('an', 'on')], [T('Windows-Aktivierung', 'Windows activation'), T('Aktiviert', 'Activated')], [T('Neustart', 'Restart'), T('nicht nötig', 'not needed')]];
    const facts = [['Windows', '11 Pro'], [T('Prozessor', 'Processor'), p.chip], [T('Speicher', 'Memory'), '16 GB'], [T('IP-Adresse', 'IP address'), p.ip]];
    return `${act('list', I('back') + T('Alle PCs', 'All PCs'), 'class="low" data-k="list"')}<div class="m-head m-who">${I(p.icon)}<div><h3>${p.name}</h3><p>${p.place}</p></div><div class="do">${act('remote', I('screen') + T('Fernsteuern', 'Remote control'), 'class="main" data-k="remote"')}${act('check', I('again') + T('Jetzt prüfen', 'Check now'), 'data-k="check"')}</div></div>
      <p class="mood ${bad(p) ? 'hot' : 'fine'}">${dot(p)}${bad(p) ? FULL : GOOD}</p>
      <div class="halves"><div><div class="card"><h4>${T('Auslastung, live', 'Load, live')}</h4>${live(T('Prozessor', 'Processor'), 'c')}${live(T('Arbeitsspeicher', 'Memory'), 'r')}${live(T('Laufwerk C:', 'Drive C:'), 'd')}</div>
        <div class="card"><h4>${T('Verlauf', 'History')}</h4><div class="curve">${curve(p)}</div><div class="chips-row">${[[1, T('1 Stunde', '1 hour')], [24, T('24 Stunden', '24 hours')], [168, T('7 Tage', '7 days')]].map(([h, n]) => act('hours', n, `class="chip" data-v="${h}" data-k="h${h}" aria-pressed="${hours === h}"`)).join('')}</div></div></div>
      <div><div class="card"><h4>${T('Sicherheit', 'Security')}</h4><ul class="pairs">${safe.map(([a, b]) => `<li>${I('ok')}<span>${a}</span><small>${b}</small></li>`).join('')}</ul></div><div class="card"><h4>${T('Gerät', 'Device')}</h4><ul class="pairs">${facts.map(([a, b]) => `<li><small>${a}</small><span>${b}</span></li>`).join('')}</ul></div></div></div>`;
  }
  // Calm invented curves: the same PC always shows the same past
  function curve(p) {
    const n = 90, W = 400, H = 120, at = (k, m) => {
      if (k === 'd') return p.normal - m / 6000 * 4; const day = hours === 1 ? 1 : .35 + .65 * Math.max(0, Math.sin((m / 1440 + .3) * Math.PI * 2)), wave = Math.sin(m / hours / 3.1 + p.i * 2) * .5 + Math.sin(m / hours / 1.27 + p.i) * .3;
      return k === 'c' ? 4 + p.rest * day * (1.1 + wave) : p.base - 10 + 12 * day * (1 + wave * .4);
    };
    const line = k => Array.from({ length: n }, (_, x) => { const v = x === n - 1 ? val(p, k) : at(k, (n - 1 - x) / (n - 1) * hours * 60); return `${(x / (n - 1) * W).toFixed(1)} ${(H - Math.max(1, Math.min(99, v)) / 100 * H).toFixed(1)}`; }).join('L');
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${T('Verlauf von Prozessor, Speicher und Laufwerk', 'History of processor, memory and drive')}"><path class="grid" d="M0 .5H${W}M0 ${H / 2}H${W}M0 ${H - .5}H${W}"/><path class="c" d="M${line('c')}"/><path class="r" d="M${line('r')}"/><path class="d" d="M${line('d')}"/></svg><p><i class="c"></i>${T('Prozessor', 'Processor')}<i class="r"></i>${T('Speicher', 'Memory')}<i class="d"></i>${T('Laufwerk', 'Drive')}</p>`;
  }
  const FREE = p => Math.round((100 - p.disk) * 5);
  const screen = p => `<div class="far" role="dialog" aria-label="${p.name}, ${T('Fernsteuerung', 'remote control')}"><div class="far-bar"><b>${p.name} – ${T('Fernsteuerung', 'Remote control')}</b>${act('end', I('shut') + T('Beenden', 'End'), 'class="main" data-k="end"')}</div>${remote === 'ask' ? `<p class="far-wait">${T('Warten auf den PC …', 'Waiting for the PC …')}<small>${T('Dort muss jemand „Erlauben“ drücken.', 'Someone there has to press “Allow”.')}</small></p>` : remote === 'no' ? `<p class="far-wait">${T('Die Fernsteuerung ist beendet.', 'The remote control has ended.')}<small>${T('Am PC beendet.', 'Ended on the PC.')}</small></p>` : `<div class="desk"><div class="desk-win"><p class="desk-title">${T('Dieser PC', 'This PC')}</p><div><b>${T('Lokaler Datenträger (C:)', 'Local disk (C:)')}</b><i class="line${p.disk >= limit ? ' hot' : ''}"><i style="width:${p.disk}%"></i></i><small>${T(`${FREE(p)} GB frei von 500 GB`, `${FREE(p)} GB free of 500 GB`)}</small>${act('clean', I('disk') + (cleaning ? T('Wird aufgeräumt …', 'Cleaning up …') : p.disk > p.normal ? T('Speicherplatz freigeben', 'Free up space') : T('Genug Platz frei', 'Plenty of space')), `class="blue" data-k="clean"${cleaning || p.disk <= p.normal ? ' disabled' : ''}`)}</div></div><p class="desk-bar"><i></i><i></i><i></i><i></i></p></div>`}</div>`;

  function keep(root, draw) {
    const k = root.contains(document.activeElement) && document.activeElement.dataset.k; draw();
    if (k) (root.querySelector(`[data-k="${k}"]:not(:disabled)`) || root.querySelector('.far [data-k=end]') || root.querySelector('.m-nav [aria-pressed=true]'))?.focus({ preventScroll: true });
  }
  win.innerHTML = `<div class="m-title"><img src="${en ? '../' : ''}media/syssnap-logo.webp" width="128" height="128" alt="">SysSnap Manager<svg viewBox="0 0 138 32" aria-hidden="true"><path d="M18 16h10M64.5 11.5h9v9h-9zM110.5 11.5l9 9M119.5 11.5l-9 9"/></svg></div><div class="m-body"><div class="m-side"><p class="m-name">SysSnap<small>MANAGER</small></p><div class="m-nav" role="group" aria-label="${T('Seiten des Managers', 'Pages of the manager')}"></div><p class="m-ready"><em class="dot"></em>${T('Bereit für PCs', 'Ready for PCs')}</p></div><div class="m-view"></div></div><div class="m-over"></div>`;
  const [nav, view, over] = ['.m-nav', '.m-view', '.m-over'].map(s => win.querySelector(s)), toast = Object.assign(document.createElement('div'), { className: 'm-toast' }); toast.setAttribute('role', 'status'); stage.append(toast);
  const drawNav = () => { nav.innerHTML = NAV.map(([k, i, n]) => act('page', `${I(i)}<span>${n}</span>${k === 'news' && unread && now.disk > now.normal ? `<em class="badge">${unread}</em>` : ''}`, `data-v="${k}" data-k="n${k}" aria-pressed="${page === k}"`)).join(''); };
  const drawView = () => { const y = view.scrollTop; view.innerHTML = VIEW[page](); view.dataset.page = page; if (page === 'pcs' && !detail) view.querySelector('.m-find').value = search; view.scrollTop = y; };
  const drawAgent = () => {
    const p = now, hot = p.disk >= limit, steps = [T('Laufwerk füllen', 'Fill the drive'), T('Im Manager die Meldung öffnen', 'Open the message in the manager'), T('„Fernsteuern“ klicken', 'Click “Remote control”'), T('Hier am PC erlauben', 'Allow it here on the PC'), T('Speicherplatz freigeben', 'Free up space')];
    agent.innerHTML = `<p class="pilot-bar">SysSnap<span>${T('auf dem PC', 'on the PC')}</span></p><div class="agent-pc">${I(p.icon)}<p><b>${p.name}</b><small>${p.place}</small></p></div>
      <div class="agent-load"><span>${T('Laufwerk C:', 'Drive C:')}<small>${pct(p.disk)}</small></span><i class="line${hot ? ' hot' : ''}"><i style="width:${p.disk}%"></i></i></div>
      <p class="mood fine"><em class="dot"></em>${busy ? T('SysSnap meldet …', 'SysSnap is reporting …') : T('Mit dem Manager verbunden', 'Connected to the manager')}</p>
      ${remote === 'on' ? `<div class="steered"><em class="dot"></em><span>${T('ADMIN steuert diesen PC', 'ADMIN is controlling this PC')}</span>${act('deny', T('Beenden', 'End'), 'data-k="deny"')}</div>` : act('fault', I('disk') + T('Laufwerk füllen', 'Fill the drive'), `class="blue" data-k="fault"${busy || p.disk > p.normal || remote ? ' disabled' : ''}`)}
      <ol class="trail">${steps.map((s, i) => `<li class="${i < step ? 'done' : i === step ? 'now' : ''}">${s}</li>`).join('')}</ol>
      ${remote === 'ask' ? `<div class="consent" role="dialog" aria-label="${T('Fernsteuerung erlauben?', 'Allow remote control?')}"><b>${T('Fernsteuerung erlauben?', 'Allow remote control?')}</b><p>${T('Ihr Administrator möchte diesen Bildschirm sehen und bedienen. Sie können es jederzeit beenden.', 'Your administrator would like to see and use this screen. You can end it at any time.')}</p>${act('allow', I('ok') + T('Erlauben', 'Allow'), 'class="main" data-k="allow"')}${act('deny', I('shut') + T('Ablehnen', 'Decline'), 'data-k="deny"')}</div>` : ''}`;
  };
  const drawOver = () => { over.innerHTML = remote ? screen(now) : ''; win.classList.toggle('covered', !!remote); win.querySelector('.m-body').inert = !!remote; };
  const draw = () => { keep(win, () => { drawNav(); drawView(); drawOver(); }); keep(agent, drawAgent); };

  const tell = (kind, pc, text) => { news.unshift({ at: new Date(), kind, pc, text }); news.length = Math.min(news.length, 40); };
  const hideToast = () => { toast.innerHTML = ''; clearTimeout(toastTimer); };
  function alarm(p) {
    tell('warn', p, FULL); if (page !== 'news') unread++;
    if (toastOn) { hideToast(); toast.innerHTML = act('open', `${I('warn')}<span><b>${p.name} (${p.place})</b>${FULL}</span>`, `data-v="${p.i}"`); toastTimer = setTimeout(hideToast, 9000); }
  }
  // The manager decides by its own limit, like the real one
  function judge(quiet) { for (const p of pcs) { const is = p.seen >= limit; if (is === p.open) continue; p.open = is; if (quiet) continue; if (is) alarm(p); else tell('good', p, T('Erledigt: ', 'Solved: ') + FULL); } }
  function report(p, colour, done) {
    busy = true; light.style.setProperty('--sent', colour); light.className = 'go'; drawAgent();
    setTimeout(() => { light.className = ''; busy = false; p.seen = p.disk; done?.(); judge(); draw(); }, calm ? 0 : 800);
  }
  // Only scrolls when the part that matters is not in view
  const reach = e => { const r = e.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight && r.top > innerHeight * .3) e.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); };
  const finish = why => { const was = remote; remote = why || ''; if (was === 'on') tell('info', now, T('Fernsteuerung beendet', 'Remote control ended')); cleaning = false; step = now.disk > now.normal ? 2 : step === 5 ? 5 : 0; };
  const ACT = {
    page(v) { page = v; detail = false; if (v === 'news') unread = 0; view.scrollTop = 0; },
    open(v) { hideToast(); now = pcs[v]; page = 'pcs'; detail = true; step = now.disk > now.normal ? 2 : step === 5 ? 5 : 0; view.scrollTop = 0; },
    list() { detail = false; view.scrollTop = 0; },
    filter(v) { filter = v; }, hours(v) { hours = +v; }, code() { code = newCode(); }, only(v, e) { onlyWarn = e.checked; }, toast(v, e) { toastOn = e.checked; },
    sort(v) { sort = [v, sort[0] === v ? -sort[1] : 1]; },
    limit(v) { limit = Math.max(50, Math.min(99, limit + +v)); judge(true); },
    all() { pcs.forEach(p => { p.seen = p.disk; tell('info', p, SAID); }); judge(); },
    check() { if (!busy) report(now, '#5b93ff', () => tell('info', now, SAID)); },
    fault() { const p = now; p.disk = 97; step = 1; report(p, '#ffb066', () => { if (page === 'pcs' && detail) step = 2; }); setTimeout(() => reach(win), calm ? 0 : 850); },
    remote() { if (busy) return; hideToast(); remote = 'ask'; if (step === 2) step = 3; setTimeout(() => { reach(agent); agent.querySelector('[data-k=allow]')?.focus({ preventScroll: true }); }, 50); },
    allow() { remote = 'on'; if (step === 3) step = 4; tell('info', now, T('Fernsteuerung begonnen', 'Remote control started')); setTimeout(() => { reach(win); win.querySelector('.far button:not(:disabled)')?.focus({ preventScroll: true }); }, 50); },
    deny() { finish('no'); }, end() { finish(); },
    clean() { const p = now; cleaning = true; setTimeout(() => { if (!cleaning) return; cleaning = false; p.disk = p.normal; step = 5; report(p, '#3ecf8e'); }, calm ? 0 : 1100); }
  };
  stage.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || b.disabled || !ACT[b.dataset.act]) return; ACT[b.dataset.act](b.dataset.v, b); draw(); });
  win.addEventListener('input', e => { if (e.target.matches('.m-find')) { search = e.target.value; view.querySelector('.tiles-m').innerHTML = tiles(); } });

  // The values breathe while somebody is looking
  if (!calm) setInterval(() => {
    if (section.classList.contains('away') || document.documentElement.classList.contains('paused') || document.hidden) return;
    for (const p of pcs) { p.cpu = Math.max(2, p.rest + (Math.random() - .4) * p.rest * .9); p.ram = p.base + (Math.random() - .5) * 3; }
    for (const p of pcs) for (const k of 'cr') { view.querySelectorAll(`[data-w="${key(p, k)}"]`).forEach(e => { e.style.width = val(p, k) + '%'; }); view.querySelectorAll(`[data-t="${key(p, k)}"]`).forEach(e => { e.textContent = pct(val(p, k)); }); }
    if (Math.random() < .35) { log.unshift({ at: new Date(), pc: pcs[Math.random() * 6 | 0], what: LOG[Math.random() * 4 | 0] }); log.length = 12; if (page === 'log') drawView(); }
  }, 3000);
  stage.hidden = false; draw();
})();
