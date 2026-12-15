// Interactive exercises for lesson pages.
// Each lesson page sets window.LESSON = { id, exercises: [...] } before loading this file.
(function () {
  const L = window.LESSON;
  const root = document.getElementById('exercises');
  if (!L || !root) return;

  // ---------- storage (safe) ----------
  const KEY = 'lesson-' + L.id;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { saved = {}; }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) {}
  }

  // ---------- answer normalising ----------
  function norm(s) {
    s = (s || '').toLowerCase()
      .replace(/[’‘`´]/g, "'")
      .replace(/\bwon't\b/g, 'will not')
      .replace(/\bcan't\b/g, 'can not')
      .replace(/\bcannot\b/g, 'can not')
      .replace(/n't\b/g, ' not')
      .replace(/'m\b/g, ' am')
      .replace(/'re\b/g, ' are')
      .replace(/'ve\b/g, ' have')
      .replace(/[.,!?;:"«»()]/g, ' ')
      .replace(/\.\.\./g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return s;
  }
  // "'s" can mean "is" or "has" – try both readings
  function variants(s) {
    const n = norm(s);
    if (n.indexOf("'s") === -1) return [n];
    return [n.replace(/'s\b/g, ' is'), n.replace(/'s\b/g, ' has'), n.replace(/'s\b/g, "'s")];
  }
  function matches(user, answers) {
    if (!user || !user.trim()) return false;
    const u = variants(user);
    return answers.some(a => variants(a).some(v => u.indexOf(v) !== -1));
  }

  // ---------- rendering ----------
  let total = 0;
  const exState = []; // per exercise: { items: [ {check(), reveal(), reset()} ] }

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  function makeInput(id, cls, placeholder) {
    const inp = el('input', cls);
    inp.type = 'text';
    inp.autocomplete = 'off';
    inp.autocapitalize = 'off';
    inp.spellcheck = false;
    inp.id = id;
    if (placeholder) inp.placeholder = placeholder;
    if (saved[id] != null) inp.value = saved[id];
    inp.addEventListener('input', () => {
      saved[id] = inp.value; save();
      inp.classList.remove('ok', 'bad', 'warn');
    });
    inp.addEventListener('keydown', ev => {
      if (ev.key === 'Enter') {
        const all = Array.from(root.querySelectorAll('input'));
        const next = all[all.indexOf(inp) + 1];
        if (next) next.focus();
      }
    });
    return inp;
  }

  function setFb(fb, cls, text) {
    fb.className = 'feedback ' + (cls || '');
    fb.textContent = text || '';
  }

  // fill: sentence with ___ blanks
  function renderFill(item, li, key) {
    const parts = item.text.split('___');
    const inputs = [];
    parts.forEach((p, i) => {
      li.appendChild(document.createTextNode(p));
      if (i < parts.length - 1) {
        const inp = makeInput(key + '-' + i, 'blank');
        inputs.push(inp);
        li.appendChild(inp);
      }
    });
    const fb = el('span', 'feedback');
    li.appendChild(fb);
    return {
      check() {
        let all = true;
        inputs.forEach((inp, i) => {
          const ok = matches(inp.value, item.a[i]);
          inp.classList.remove('ok', 'bad', 'warn');
          inp.classList.add(ok ? 'ok' : 'bad');
          if (!ok) all = false;
        });
        setFb(fb, all ? 'ok' : 'bad', all ? '✓ Дұрыс' : '✗ Дұрыс жауабы: ' + item.a.map(x => x[0]).join(' … '));
        return all;
      },
      reveal() {
        inputs.forEach((inp, i) => { inp.value = item.a[i][0]; saved[inp.id] = inp.value; inp.classList.remove('bad', 'warn'); inp.classList.add('ok'); });
        setFb(fb, '', '');
      },
      reset() { inputs.forEach(inp => { inp.value = ''; delete saved[inp.id]; inp.classList.remove('ok', 'bad', 'warn'); }); setFb(fb, '', ''); }
    };
  }

  // choice: pick one option
  function renderChoice(item, li, key) {
    li.appendChild(el('span', null, item.text));
    const box = el('div', 'options');
    const fb = el('span', 'feedback');
    const buttons = item.options.map((o, i) => {
      const b = el('button', null, o);
      b.type = 'button';
      b.addEventListener('click', () => {
        saved[key] = i; save();
        buttons.forEach(x => x.classList.remove('picked', 'ok', 'bad'));
        b.classList.add('picked');
        setFb(fb, '', '');
      });
      box.appendChild(b);
      return b;
    });
    if (saved[key] != null && buttons[saved[key]]) buttons[saved[key]].classList.add('picked');
    li.appendChild(box);
    li.appendChild(fb);
    return {
      check() {
        const pick = saved[key];
        buttons.forEach(x => x.classList.remove('ok', 'bad'));
        if (pick == null) { setFb(fb, 'bad', '✗ Жауап таңдалмады'); return false; }
        const ok = pick === item.a;
        buttons[pick].classList.add(ok ? 'ok' : 'bad');
        if (!ok) buttons[item.a].classList.add('ok');
        setFb(fb, ok ? 'ok' : 'bad', ok ? '✓ Дұрыс' : '✗ Дұрыс жауабы: ' + item.options[item.a]);
        return ok;
      },
      reveal() {
        saved[key] = item.a; save();
        buttons.forEach(x => x.classList.remove('picked', 'ok', 'bad'));
        buttons[item.a].classList.add('ok');
        setFb(fb, '', '');
      },
      reset() { delete saved[key]; buttons.forEach(x => x.classList.remove('picked', 'ok', 'bad')); setFb(fb, '', ''); }
    };
  }

  // write: full sentence answer(s)
  function renderWrite(item, li, key, loose) {
    li.appendChild(el('span', null, item.prompt));
    const rows = item.fields.map((f, i) => {
      if (f.label) li.appendChild(el('span', 'field-label', f.label));
      const inp = makeInput(key + '-' + i, 'full', loose ? 'Аудармасын жаз…' : 'Сөйлемді толық жаз…');
      li.appendChild(inp);
      const fb = el('span', 'feedback');
      li.appendChild(fb);
      return { inp, fb, f };
    });
    return {
      check() {
        let all = true;
        rows.forEach(({ inp, fb, f }) => {
          inp.classList.remove('ok', 'bad', 'warn');
          if (matches(inp.value, f.a)) {
            inp.classList.add('ok'); setFb(fb, 'ok', '✓ Дұрыс');
          } else if (loose && inp.value.trim()) {
            all = false;
            inp.classList.add('warn');
            setFb(fb, 'warn', '≈ Үлгі жауаппен салыстыр: ' + f.a[0] + ' (басқаша айтылса да дұрыс болуы мүмкін)');
          } else {
            all = false;
            inp.classList.add('bad');
            setFb(fb, 'bad', '✗ Дұрыс жауабы: ' + f.a[0]);
          }
        });
        return all;
      },
      reveal() {
        rows.forEach(({ inp, fb, f }) => { inp.value = f.a[0]; saved[inp.id] = inp.value; inp.classList.remove('bad', 'warn'); inp.classList.add('ok'); setFb(fb, '', ''); });
      },
      reset() { rows.forEach(({ inp, fb }) => { inp.value = ''; delete saved[inp.id]; inp.classList.remove('ok', 'bad', 'warn'); setFb(fb, '', ''); }); }
    };
  }

  // ---------- score ----------
  const bar = document.getElementById('score');
  function updateScore() {
    let correct = 0;
    exState.forEach(ex => { correct += ex.correct || 0; });
    if (bar) {
      bar.querySelector('strong').textContent = 'Нәтиже: ' + correct + ' / ' + total;
      bar.querySelector('.meter div').style.width = (total ? (100 * correct / total) : 0) + '%';
    }
    saved._score = exState.map(ex => ex.correct || 0); save();
    try { localStorage.setItem('score-' + L.id, correct + '/' + total); } catch (e) {}
  }

  L.exercises.forEach((ex, ei) => {
    const card = el('section', 'card ex-card');
    card.id = 'task-' + (ei + 1);
    const h = el('h2', null, ex.title);
    const res = el('span', 'ex-result');
    h.appendChild(res);
    card.appendChild(h);
    if (ex.hint) card.appendChild(el('p', 'ex-hint', ex.hint));
    const ol = el('ol', 'items');
    const items = ex.items.map((item, ii) => {
      const li = el('li');
      ol.appendChild(li);
      const key = 'e' + ei + 'i' + ii;
      if (ex.kind === 'fill') return renderFill(item, li, key);
      if (ex.kind === 'choice') return renderChoice(item, li, key);
      return renderWrite(item, li, key, !!ex.loose);
    });
    total += items.length;
    card.appendChild(ol);

    const state = { items, correct: (saved._score && saved._score[ei]) || 0 };
    exState.push(state);

    const actions = el('div', 'actions');
    const bCheck = el('button', 'btn primary', 'Тексеру');
    const bShow = el('button', 'btn', 'Жауабын көрсету');
    const bReset = el('button', 'btn', 'Қайта бастау');
    [bCheck, bShow, bReset].forEach(b => { b.type = 'button'; actions.appendChild(b); });
    card.appendChild(actions);

    bCheck.addEventListener('click', () => {
      let c = 0;
      items.forEach(it => { if (it.check()) c++; });
      state.correct = c;
      res.textContent = ' — ' + c + ' / ' + items.length + (c === items.length ? ' 🎉' : '');
      updateScore();
    });
    bShow.addEventListener('click', () => {
      items.forEach(it => it.reveal());
      res.textContent = '';
    });
    bReset.addEventListener('click', () => {
      items.forEach(it => it.reset());
      state.correct = 0;
      res.textContent = '';
      updateScore();
    });

    root.appendChild(card);
  });
  updateScore();
})();
