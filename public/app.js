(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const box = $('report');
  const KEY = 'lab-report-score';
  const make = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  // The text lives in sessionStorage, so it is gone when the tab closes: many students share a computer.
  const store = { get: () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } }, set: (v) => { try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch { /* not kept */ } } };

  let last = null, from = null;

  const ICONS = { full: 'M4 10.5l4 4 8-9', part: 'M4 10h12', none: 'M5 5l10 10M15 5L5 15' };
  function icon(kind) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', ICONS[kind]); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', kind === 'full' ? '2.5' : '2'); p.setAttribute('stroke-linecap', 'round');
    s.append(p); return s;
  }

  function goTo(line) {
    const rows = box.value.split('\n');
    const start = rows.slice(0, line - 1).reduce((n, r) => n + r.length + 1, 0);
    box.focus();
    box.setSelectionRange(start, start + rows[line - 1].length);
    // A long line wraps, so the height is measured on a copy of the box and not counted in lines.
    const copy = box.cloneNode(); copy.removeAttribute('id'); copy.style.cssText = `position:absolute;visibility:hidden;height:0;width:${box.offsetWidth}px`;
    copy.value = box.value.slice(0, start); box.after(copy);
    box.scrollTop = Math.max(0, copy.scrollHeight - box.clientHeight / 2); copy.remove();
    box.scrollIntoView({ block: 'nearest' });
  }

  function draw() {
    const example = box.value === LabExamples.weak ? 'A made-up example' : box.value === LabExamples.strong ? 'A made-up good example' : '';
    const r = LabScore.score(box.value, { noCalc: $('nocalc').checked });
    $('which').textContent = example || (r.words ? `${r.words} words` : '');
    $('score').textContent = r.ok ? r.score : '–';
    // The marks on the glass: 0 is at 218 and 100 at 18.
    $('fluid').style.transform = `translateY(${r.ok ? 218 - r.score * 2 : 226}px)`;
    $('change').textContent = r.ok && from != null && from !== r.score ? `was ${from}` : '';
    $('fixes').replaceChildren(); $('parts').replaceChildren();
    $('all').hidden = !r.ok; $('copy').hidden = !r.ok || !r.fixes.length;
    $('t2').textContent = !r.ok ? 'Nothing to score yet' : r.fixes.length ? 'Fix these first' : 'Nothing left to fix here';
    last = r.ok ? r : null;
    store.set({ text: box.value, noCalc: $('nocalc').checked });
    if (!r.ok) { $('praise').textContent = r.why; return; }

    $('praise').textContent = r.best ? `${r.best.name} is your strongest part${r.best.got === r.best.max ? ', with every check passed' : ''}.` : 'Every part needs some work, so start with the first fix.';
    if (!r.fixes.length) $('praise').textContent += ' These rules found nothing to fix. Read it once more yourself, because they cannot tell if your science is right.';
    for (const f of r.fixes) {
      const li = make('li'), n = make('b', `+${f.worth}`), d = make('div');
      n.append(make('small', f.worth === 1 ? 'point' : 'points'));
      d.append(make('h3', f.wrong), make('p', f.todo));
      if (f.line) { const b = make('button', `Show line ${f.line}`, 'link'); b.addEventListener('click', () => goTo(f.line)); d.append(b); }
      li.append(n, d); $('fixes').append(li);
    }
    for (const p of r.parts) {
      const s = make('section'), h = make('h3', p.name), bar = make('div', null, 'bar'), i = make('i'), ul = make('ul');
      h.append(make('span', `${Math.round(p.got)} of ${p.max}`)); i.style.width = `${p.got / p.max * 100}%`; bar.append(i);
      for (const c of p.checks) {
        const kind = c.got === c.max ? 'full' : c.got ? 'part' : 'none', li = make('li'), t = make('span', c.label);
        t.append(make('span', { full: ': yes', part: ': partly', none: ': no' }[kind], 'sr'));
        li.append(icon(kind), t); ul.append(li);
      }
      s.append(h, bar, ul); $('parts').append(s);
    }
  }

  let wait;
  box.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(draw, 350); });
  $('nocalc').addEventListener('change', draw);
  $('go').addEventListener('click', () => {
    clearTimeout(wait); draw();
    if (last) from = last.score;
    $('result').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); $('result').focus({ preventScroll: true });
  });
  $('clear').addEventListener('click', () => { box.value = ''; from = null; draw(); box.focus(); });
  $('strong').addEventListener('click', () => {
    const mine = box.value.trim() && box.value !== LabExamples.weak && box.value !== LabExamples.strong;
    if (mine && !$('strong').dataset.sure) { $('strong').dataset.sure = 1; $('strong').textContent = 'Replace your text with the example?'; return; }
    delete $('strong').dataset.sure; $('strong').textContent = 'See a good example';
    box.value = LabExamples.strong; from = null; draw(); box.scrollTop = 0;
  });
  $('copy').addEventListener('click', async () => {
    const text = `Lab Report Score: ${last.score} out of 100\n\n${last.fixes.map((f, i) => `${i + 1}. ${f.wrong} ${f.todo}${f.line ? ` (line ${f.line})` : ''}`).join('\n')}`;
    let said = 'Copied';
    try { await navigator.clipboard.writeText(text); } catch { said = 'Your browser did not allow copying'; }
    $('copy').textContent = said; setTimeout(() => { $('copy').textContent = 'Copy the list'; }, 2000);
  });

  const kept = store.get();
  box.value = kept ? kept.text : LabExamples.weak;
  $('nocalc').checked = Boolean(kept && kept.noCalc);
  draw();
})();
