// Scores the text of a lab report with fixed rules. No network and no AI model: the same text always gets the same score.
// The six parts are the ones Mara de Mara, a Flisk AI agent, checks: aim, method, data with units, calculations, errors, and a conclusion that answers the aim.
(function (root) {
  'use strict';

  const UNIT = '(?:%|°\\s?[CF]?|℃|Ω|ohms?|(?:[kcmµμndMG]?(?:m|s|g|L|l|A|V|N|J|W|K|Pa|Hz|mol|M|C|F|T|eV|Ω|cd|bar))(?:\\s?(?:\\^?-?[1-3]|[²³⁻¹]+))?|min(?:ute)?s?|h|hours?|hrs?|days?|sec(?:ond)?s?|ms|met(?:er|re)s?|centimet(?:er|re)s?|millimet(?:er|re)s?|kilomet(?:er|re)s?|grams?|kilograms?|lit(?:er|re)s?|millilit(?:er|re)s?|volts?|amp(?:ere)?s?|newtons?|joules?|watts?|kelvin|degrees?|moles?|rpm|bpm|ppm|pH|atm|mmHg|cal|kcal|kWh|dB|a\\.?u\\.?|rad)';
  const NUM = '[-−+]?\\d+(?:[.,]\\d+)*(?:\\s?[x×*]\\s?10\\s?\\^?[-−⁻]?[\\d⁰¹²³⁴-⁹]+|e[-+]?\\d+)?';
  const NUM_UNIT = new RegExp(`${NUM}(?:\\s?(?:±|\\+/-)\\s?${NUM})?\\s?${UNIT}(?![A-Za-z])`, 'g');
  // A unit in a table heading: "Time (s)", "Time / s", "Time [s]", "Time in s".
  const HEAD_UNIT = new RegExp(`(?:[(\\[]\\s*(?:±[^)\\]]*|[^)\\]]*?${UNIT}(?![A-Za-z])[^)\\]]*)[)\\]]|(?:\\s/\\s?|/\\s|\\sin\\s)${UNIT}(?![A-Za-z])|%|\\bpH\\b)`);
  const NO_UNIT_NEEDED = /\b(trial|run|test|no|number|sample|plant|tube|group|attempt|repeat|count|ratio|index|sin|cos|tan|absorbance|species|name|colou?r|observation|material|type|refractive|coefficient|swings|oscillations|bubbles|seeds|leaves|people|heads|tails|days?|weeks?|months?|years?)\b|^#|^n$/i;

  const HEADS = [
    ['aim', /\b(aims?|objectives?|purpose|goals?|research question|problem statement|introduction)\b/i],
    ['hypothesis', /\b(hypothes[ie]s|predictions?)\b/i],
    ['method', /\b(methods?|methodology|procedures?|materials|apparatus|equipment|experimental|set-?up|variables)\b/i],
    ['data', /\b(results?|data|observations?|measurements?|findings)\b/i],
    ['calc', /\b(calculations?|analysis|processing|sample calculation)\b/i],
    ['errors', /\b(errors?|uncertaint(?:y|ies)|evaluation|limitations?|improvements?)\b/i],
    ['discussion', /\bdiscussion\b/i],
    ['conclusion', /\b(conclusions?|concluding remarks)\b/i],
    ['end', /^(references|bibliography|appendix|acknowledgements?|sources|works cited|theory|background|abstract|safety)$/i],
  ];

  const wordsOf = (s) => s.match(/[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’-]*/g) || [];
  const strip = (s) => s.replace(/^[\s#*_>]+|[\s*_#]+$/g, '').replace(/^(?:\d+(?:\.\d+)*|[IVX]+|[A-Ha-h])[.)]\s+/, '');

  /** The part names a heading line stands for, and the text after its colon. Null when the line is not a heading. */
  function heading(raw) {
    const marked = /^\s*(#{1,6}\s|\*\*|__|\d+(\.\d+)*[.)]?\s+[A-Z])/.test(raw);
    const line = strip(raw);
    if (!line) return null;
    const colon = line.match(/^([^:]{2,45}):[\s*_]*(.*)$/);
    const name = colon ? strip(colon[1]) : line;
    const n = wordsOf(name).length;
    if (!n || n > 6 || /[.!?;=]$/.test(name) || /\d/.test(name) || name.includes('\t') || name.includes('|')) return null;
    if (!colon && !marked && n > 4) return null;
    if (!/^[A-Z]/.test(name)) return null;
    if (/^(table|figure|fig|graph|chart)\b/i.test(name)) return null;
    const keys = HEADS.filter(([, re]) => re.test(name)).map(([k]) => k);
    if (!keys.length) return null;
    // "Data analysis" is about calculations, and "Error analysis" is about errors.
    if (keys.includes('calc') && /^data (analysis|processing)$/i.test(name)) return { keys: ['calc'], rest: colon ? colon[2] : '' };
    if (keys.includes('errors') && /error analysis/i.test(name)) return { keys: ['errors'], rest: colon ? colon[2] : '' };
    return { keys, rest: colon ? colon[2] : '' };
  }

  function read(text) {
    const lines = text.replace(/\r\n?/g, '\n').split('\n');
    const parts = {};
    let now = ['top'];
    lines.forEach((raw, i) => {
      const h = heading(raw);
      if (h) {
        now = h.keys;
        for (const k of now) (parts[k] ||= { line: i + 1, rows: [] });
        if (h.rest) for (const k of now) parts[k].rows.push({ n: i + 1, t: h.rest });
        return;
      }
      if (raw.trim()) for (const k of now) (parts[k] ||= { line: i + 1, rows: [] }).rows.push({ n: i + 1, t: raw });
    });
    for (const p of Object.values(parts)) p.text = p.rows.map((r) => r.t).join('\n');
    return { lines, parts, rows: lines.map((t, i) => ({ n: i + 1, t })).filter((r) => r.t.trim()) };
  }

  const cellsOf = (t) => {
    let c = null;
    if (t.includes('\t')) c = t.split('\t');
    else if (t.includes('|')) c = t.replace(/^\s*\||\|\s*$/g, '').split('|');
    else if (/\S\s{2,}\S/.test(t)) c = t.trim().split(/\s{2,}/);
    else if (/^[^.!?]*[,;][^.!?]*[,;]?/.test(t) && (t.match(/[,;]/g) || []).length >= 1 && !/[a-z]{3,}.*[a-z]{3,}.*[a-z]{3,}.*[a-z]{3,}/i.test(t.replace(/[,;].*/, ''))) c = t.split(/\s*[;,]\s*/);
    return c && c.length >= 2 ? c.map((x) => x.trim()) : null;
  };
  const isNum = (c) => new RegExp(`^${NUM}(?:\\s?(?:±|\\+/-)\\s?${NUM})?$`).test(c);
  const startsNum = (c) => /^[-−+]?\d/.test(c);

  /** Tables: a heading row, then at least two rows of the same width that hold numbers. */
  function tables(rows) {
    const out = [];
    for (let i = 0; i < rows.length; i++) {
      const head = cellsOf(rows[i].t);
      if (!head || head.filter(startsNum).length > head.length / 2) continue;
      const body = [];
      let j = i + 1;
      for (; j < rows.length; j++) {
        if (/^[\s|:+-]+$/.test(rows[j].t)) continue;
        const c = cellsOf(rows[j].t);
        if (!c || Math.abs(c.length - head.length) > 1 || !c.some(startsNum)) break;
        body.push({ n: rows[j].n, c });
      }
      if (body.length >= 2) { out.push({ line: rows[i].n, head, body, end: rows[j - 1].n }); i = j - 1; }
    }
    return out;
  }

  const STOP = new Set('the a an of to in on and or for with by is was were are be been this that these those it its as at from how what which when we i our my their his her aim purpose objective goal determine find measure investigate compare test calculate verify examine explore study experiment lab report whether does do using use used different value values effect affects affect relationship between can will would has have had not than then into about if out see show conclusion result results'.split(' '));
  const stem = (w) => w.toLowerCase().replace(/['’].*$/, '').replace(/(ations?|ings?|ed|es|s|al|ly)$/, '').slice(0, 7);
  const keyWords = (s) => [...new Map(wordsOf(s).filter((w) => w.length > 2 && !STOP.has(w.toLowerCase())).map((w) => [stem(w), w.toLowerCase()]))];
  const clip = (s, n = 90) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, '') + '…'; };
  const plain = (s) => s.replace(/[−]/g, '-').replace(/,(?=\d{3}\b)/g, '').replace(/,/g, '.');
  const numbers = (s) => (s.match(/\d+(?:[.,]\d+)*/g) || []).map((x) => String(Number(plain(x)))).filter((x) => x !== 'NaN');

  const PARTS = [
    ['aim', 'Aim', 15], ['method', 'Method', 15], ['data', 'Data with units', 20],
    ['calc', 'Calculations', 15], ['errors', 'Errors', 15], ['conclusion', 'Conclusion', 20],
  ];

  function score(text, opts = {}) {
    text = String(text || '').slice(0, 200000);
    const count = wordsOf(text).length;
    if (count < 40) return { ok: false, why: count ? 'This is too short to score. Paste the whole report, at least 40 words.' : 'Paste your report to get a score.', words: count };
    const common = wordsOf(text).filter((w) => /^(the|of|and|to|in|a|is|was|were|with|for|that|we|by|on|at|from)$/i.test(w)).length / count;
    if (common < 0.08) return { ok: false, why: 'This does not look like English sentences. The checks only read English for now.', words: count };

    const { parts, rows } = read(text);
    const checks = [];
    /** got: 0 to 1. fix is what is wrong, and do is what the student can do about it. */
    const add = (part, label, max, got, wrong, todo, line) => checks.push({ part, label, max, got: Math.round(max * got * 2) / 2, wrong, todo, line: line || null });

    // Aim
    const AIM = /\b(aim|purpose|objective|goal)\b[^.\n]*\b(is|was|of)\b|\b(we|i) (want(ed)?|set out|tried) to\b|\bin this (lab|experiment|report|investigation)\b|\bthis (lab|experiment|report|investigation) (investigates|measures|tests|aims|looks)\b/i;
    const early = rows.slice(0, Math.max(4, Math.ceil(rows.length * 0.35)));
    const labelled = parts.aim && parts.aim.text.trim();
    const loose = early.find((r) => AIM.test(r.t));
    const aimRow = labelled ? (parts.aim.rows.find((r) => AIM.test(r.t)) || parts.aim.rows[0]) : loose;
    const aim = aimRow ? aimRow.t : '';
    add('aim', 'The report states an aim', 6, labelled ? 1 : loose ? 0.6 : 0,
      labelled || loose ? 'The aim is there, but it has no heading, so it is easy to miss.' : 'There is no aim. The reader cannot tell what you wanted to find out.',
      labelled || loose ? 'Put it under its own heading, such as "Aim", at the start.' : 'Start with one sentence that says what you wanted to measure or test.', aimRow && aimRow.n);
    const verb = /\b(determin\w*|find|measur\w*|investigat\w*|compar\w*|test\w*|calculat\w*|verif\w*|examin\w*|explor\w*|identif\w*|how|whether|effects?|affects?|relationship|depends?)\b/i.test(aim);
    const topics = keyWords(aim).length;
    add('aim', 'The aim says what is measured or compared', 9, !aim ? 0 : (verb ? 0.5 : 0) + (topics >= 3 ? 0.5 : topics === 2 ? 0.25 : 0),
      aim ? 'The aim is not specific enough to be answered.' : 'Without an aim there is nothing for the conclusion to answer.',
      'Name the thing you change and the thing you measure, for example "how the length of a pendulum changes its period".', aimRow && aimRow.n);

    // Method
    const m = parts.method ? parts.method.text : '';
    const mw = wordsOf(m).length;
    add('method', 'The method describes the steps', 6, mw >= 30 ? 1 : mw >= 12 ? 0.5 : 0,
      mw ? 'The method is very short, so nobody could repeat your experiment from it.' : 'There is no method section.',
      'List what you used and what you did, in the order you did it.', parts.method && parts.method.line);
    const mq = (m.match(NUM_UNIT) || []).length;
    add('method', 'It gives amounts and settings', 4, mq >= 2 ? 1 : mq ? 0.5 : 0,
      'The method gives ' + (mq ? 'only one amount' : 'no amounts') + ' with a unit.', 'Add the sizes, volumes, times or temperatures you used, each with its unit.', parts.method && parts.method.line);
    const rep = /\b(repeat(ed|s|ing)?|trials?|replicates?|(two|three|four|five|six|ten|\d+) (times|runs|measurements|readings|repeats)|twice|average|mean|in each)\b/i;
    add('method', 'It says how often you repeated it', 2.5, rep.test(m) ? 1 : rep.test(text) ? 0.5 : 0,
      'The method does not say how many times you measured.', 'Say how many times you repeated each measurement. If it was once, say so.', parts.method && parts.method.line);
    const fair = /\b(constant|the same|controlled?|control (group|variable)|unchanged|fixed|fair test|only (change|variable)|kept at|(both|each) had)\b/i;
    add('method', 'It says what you kept the same', 2.5, fair.test(m) ? 1 : fair.test(text) ? 0.5 : 0,
      'The method does not say what stayed the same.', 'Name the things you kept constant, so that a change has only one cause.', parts.method && parts.method.line);

    // Data
    const d = parts.data || { rows: [], text: '', line: null };
    const allTables = tables(d.rows).length ? tables(d.rows) : tables(rows);
    const dataNumbers = Math.max(numbers(d.text).length, allTables.reduce((n, t) => n + t.body.reduce((k, r) => k + r.c.filter(startsNum).length, 0), 0));
    add('data', 'The report shows its measurements', 6, dataNumbers >= 6 ? 1 : dataNumbers >= 3 ? 0.5 : 0,
      dataNumbers ? 'There are very few measurements in the results.' : 'There are no measurements in the results.', 'Show the values you measured, not only the average or the final answer.', d.line);
    let good = 0, all = 0, bare = null;
    for (const t of allTables) t.head.forEach((h, k) => {
      const col = t.body.map((r) => r.c[k]).filter((c) => c && startsNum(c));
      // 1, 2, 3 down the first column counts the rows.
      const counts = k === 0 && col.every((c, i) => Number(c) === i + 1);
      if (!col.length || counts || NO_UNIT_NEEDED.test(h)) return;
      all++;
      if (HEAD_UNIT.test(h) || col.every((c) => !isNum(c))) good++;
      else bare ||= { line: t.line, what: `The column "${clip(h, 30) || 'without a name'}" has numbers without a unit.` };
    });
    const inTable = (n) => allTables.some((t) => n >= t.line && n <= t.end);
    const BARE = new RegExp(`\\b(?:was|is|were|are|of|to|at|about|approximately|measured|got|reached)\\s+(${NUM})(?![\\d]|[.,]\\d)(?=\\s*(?:[.,;)]|$|and\\b|which\\b|but\\b|with\\b|for\\b))`, 'gi');
    for (const r of d.rows) {
      if (inTable(r.n)) continue;
      good += (r.t.match(NUM_UNIT) || []).length; all += (r.t.match(NUM_UNIT) || []).length;
      for (const x of r.t.matchAll(BARE)) {
        if (/\b(table|figure|fig|graph|trial|ratio|pH|index|number|total|n)\b[^.]{0,20}$/i.test(r.t.slice(0, x.index + x[0].length - x[1].length))) continue;
        all++;
        bare ||= { line: r.n, what: `"${clip(x[0], 40)}" has no unit.` };
      }
    }
    const share = all ? good / all : 0;
    add('data', 'Every measurement has a unit', 8, dataNumbers ? share : 0,
      bare ? bare.what : dataNumbers ? 'No unit was found with the measurements.' : 'There are no measurements to read a unit from.',
      'Write the unit after each value, or once in the heading of the column, such as "Time (s)".', bare ? bare.line : d.line);
    let mixed = null;
    for (const t of allTables) t.head.forEach((h, k) => {
      const col = t.body.map((r) => r.c[k]).filter((c) => c && isNum(c)).map((c) => (c.split(/±|\+\/-/)[0].trim().match(/[.,](\d+)/) || [, ''])[1].length);
      if (!mixed && col.length > 1 && new Set(col).size > 1) mixed = { line: t.line, h };
    });
    add('data', 'Values are written to the same precision', 3, !dataNumbers ? 0 : mixed ? 0 : 1,
      mixed ? `The column "${clip(mixed.h, 30)}" mixes different numbers of decimals.` : 'There are no values to compare.',
      'Give every value in a column the precision of your instrument, so 1.4 becomes 1.40 if you could read hundredths.', mixed ? mixed.line : d.line);
    const shown = allTables.length > 0, graph = /\b(graph|figure|fig\.|chart|plot(ted)?)\b/i.test(text);
    add('data', 'The data is in a table, and a graph is mentioned', 3, (shown ? 0.5 : 0) + (graph ? 0.5 : 0),
      shown ? 'The report has a table but does not mention a graph.' : graph ? 'The report mentions a graph, but no table of values was found.' : 'No table or graph was found.',
      shown ? 'If your values follow a pattern, plot them and refer to the graph in the text.' : 'Put your values in a table with one heading for each column.', d.line);

    // Calculations
    if (!opts.noCalc) {
      const prose = rows.filter((r) => !inTable(r.n));
      const eqs = prose.filter((r) => /[=≈]/.test(r.t));
      const formula = eqs.find((r) => r.t.split(/[=≈]/).some((s) => /[A-Za-zπθλρΔ]/.test(s) && /[-+*/×·÷^²³√−]|\b(over|divided by|times)\b|\d[A-Za-zπ]|\)\s?\(/.test(s) && !/^\s*[\d.,\s]+[A-Za-z/²³^-]*\s*$/.test(s)));
      const worked = eqs.find((r) => r.t.split(/[=≈]/).some((s) => /\d[\d.,]*[²³]?\s*(?:[A-Za-z°%²³]+\s*)?[)]?\s*(?:[-+*/×·÷^−x]|\bdivided by\b)\s*[(]?\s*(?:π\s*)?[(]?\d/.test(s)));
      add('calc', 'The formula is shown', 5, formula ? 1 : 0, 'No formula was found.', 'Write the formula you used, and say what each letter stands for.', parts.calc && parts.calc.line);
      add('calc', 'One calculation is worked out with your numbers', 6, worked ? 1 : 0, 'The reader cannot see how you got from your data to your answer.',
        'Show one full example with your own numbers filled in, step by step.', formula ? formula.n : parts.calc && parts.calc.line);
      const ends = eqs.map((r) => ({ n: r.n, t: r.t, last: r.t.split(/[=≈]/).pop().trim().replace(/[.;]$/, '') }))
        .filter((e) => new RegExp(`^${NUM}(?!\\d)(?!\\s?[-+*/×·÷^√π(])`).test(e.last));
      const okEnds = ends.filter((e) => new RegExp(`^${NUM}(?:\\s?(?:±|\\+/-)\\s?${NUM})?\\s?(?:${UNIT}(?![A-Za-z])|[A-Za-z]{1,4}\\s?/)`).test(e.last));
      const badEnd = ends.find((e) => !okEnds.includes(e) && !/ratio|index|sin|cos|pH|R²|\bn\b/i.test(e.t));
      add('calc', 'Calculated answers have units', 4, ends.length ? (badEnd ? okEnds.length / ends.length : 1) : 0,
        badEnd ? `"${clip(badEnd.t, 60)}" ends without a unit.` : 'No calculated answer with a unit was found.', 'Carry the units through the calculation and write one after the answer.', badEnd ? badEnd.n : parts.calc && parts.calc.line);
    }

    // Errors
    const e = [parts.errors, parts.discussion, parts.conclusion].filter(Boolean).map((p) => p.text).join('\n');
    const eLine = (parts.errors || parts.discussion || parts.conclusion || {}).line;
    const size = /±\s?\d|\+\/-\s?\d|\b(standard deviation|percent(age)? (error|uncertainty|difference)|uncertainty (of|in|is|was)[^.\n]*\d|error (of|is|was)[^.\n]*\d)|\d\s?% (error|uncertainty|difference|lower|higher|too|below|above|off)/i;
    const sized = rows.find((r) => size.test(r.t));
    add('errors', 'The size of the uncertainty is given', 5, sized ? 1 : /\b(uncertaint|precision|accura|margin of error)/i.test(text) ? 0.4 : 0,
      'The report does not say how uncertain its values are.', 'Give an uncertainty for your measurements, such as ± 0.01 s, or a percentage difference from the expected value.', eLine);
    const vague = rows.find((r) => /\bhuman errors?\b/i.test(r.t));
    const cause = /\b(reaction time|parallax|friction|air resistance|calibrat\w+|zero error|resolution|heat (loss|lost|escap\w+)|evaporat\w+|impur\w+|contaminat\w+|spill\w*|draught|leak\w*|rounding|background|sample size|systematic|random error|read(ing)? the (scale|meniscus|ruler|thermometer))\b/i;
    const because = /\b(because|due to|caused by|comes? from|came from|since)\b/i;
    const eText = parts.errors ? parts.errors.text : e;
    const named = cause.test(e), reason = because.test(eText) && /\b(error|uncertain|inaccura|too (high|low|long|short)|differ)/i.test(eText);
    add('errors', 'It names a real source of error', 5, named ? 1 : reason ? 0.6 : 0,
      vague ? '"Human error" does not tell the reader what went wrong.' : 'No specific source of error is named.', 'Name one thing in your setup that could shift the result, such as reaction time or heat lost to the air.', vague ? vague.n : eLine);
    const way = /\b(too (high|low|long|short|large|small|big)|(over|under)estimat\w*|(makes?|made|making)[^.\n]{0,60}(higher|lower|longer|shorter|larger|smaller|bigger|taller|faster|slower)|(higher|lower|larger|smaller|longer|shorter|taller|faster|slower|warmer|colder|heavier|lighter) than)\b/i.test(e);
    const better = /\b(next time|improv\w+|could (be|have)|would (be|have|reduce)|to reduce|instead|better)\b/i.test(e);
    add('errors', 'It says what the error does and how to reduce it', 5, (way ? 0.5 : 0) + (better ? 0.5 : 0),
      way ? 'The report does not say how to make the error smaller.' : better ? 'The report does not say if the error makes the result too high or too low.' : 'The report does not say what its errors do to the result.',
      way ? 'Suggest one change for next time that deals with your biggest error.' : 'Say which way the biggest error pushes your result, and one change that would reduce it.', eLine);

    // Conclusion
    const c = parts.conclusion ? parts.conclusion.text : '';
    const looseEnd = !c && rows.slice(-Math.max(3, Math.ceil(rows.length * 0.2))).find((r) => /\b(in conclusion|to conclude|we (can )?conclude|this shows that|therefore)\b/i.test(r.t));
    const end = c || (looseEnd ? looseEnd.t : '');
    const cLine = c ? parts.conclusion.line : looseEnd ? looseEnd.n : null;
    add('conclusion', 'There is a conclusion', 5, c ? (wordsOf(c).length >= 12 ? 1 : 0.5) : looseEnd ? 0.6 : 0,
      c ? 'The conclusion is only a few words long.' : looseEnd ? 'The conclusion has no heading.' : 'There is no conclusion.', 'End with a short section called "Conclusion" that says what you found.', cLine);
    const want = keyWords(aim), have = new Set(keyWords(end).map(([s]) => s));
    const missing = want.filter(([s]) => !have.has(s)).map(([, w]) => w);
    const hit = want.length ? (want.length - missing.length) / want.length : 0;
    const answers = !aim || !end ? 0 : hit >= 0.4 && want.length - missing.length >= Math.min(2, want.length) ? 1 : hit > 0 ? 0.5 : 0;
    add('conclusion', 'It answers the aim', 7, answers,
      !end ? 'With no conclusion, the aim stays unanswered.' : !aim ? 'There is no aim, so the conclusion has no question to answer.' : `The conclusion does not come back to the aim. ${missing.length ? `The aim mentions ${missing.slice(0, 3).map((w) => `"${w}"`).join(', ')}.` : ''}`.trim(),
      'Read your aim as a question and make the first sentence of the conclusion its answer.', cLine);
    const endNums = numbers(end), before = new Set(numbers(rows.filter((r) => !cLine || r.n < cLine).map((r) => r.t).join('\n')));
    const known = endNums.some((x) => before.has(x));
    add('conclusion', 'It gives the result as a number', 4, !endNums.length ? 0 : known ? 1 : 0.5,
      endNums.length ? 'The number in the conclusion does not appear earlier in the report.' : 'The conclusion does not give your result.',
      endNums.length ? 'Check that it matches your results, and show where it comes from.' : 'Repeat your main result there, with its unit.', cLine);
    const cmp = /\b(accepted|expected|theoretical|literature|known value|true value|hypothes[ie]s|predict\w*|agrees? with|consistent with|as expected|compared? (to|with)|textbook)\b/i;
    add('conclusion', 'It compares the result with what was expected', 4, cmp.test(end) ? 1 : cmp.test([parts.discussion, parts.calc, parts.errors].filter(Boolean).map((p) => p.text).join('\n')) ? 0.5 : 0,
      'The conclusion does not compare your result with anything.', 'Compare it with the accepted value or with your hypothesis, and say if they agree.', cLine);

    const sum = (list, k) => list.reduce((n, x) => n + x[k], 0);
    const total = sum(checks, 'max');
    const done = PARTS.map(([id, name]) => { const mine = checks.filter((x) => x.part === id); return { id, name, got: sum(mine, 'got'), max: sum(mine, 'max'), checks: mine }; }).filter((p) => p.max);
    const best = done.slice().sort((a, b) => b.got / b.max - a.got / a.max || b.max - a.max)[0];
    const fixes = checks.filter((x) => x.max - x.got >= 1).sort((a, b) => (b.max - b.got) - (a.max - a.got)).slice(0, 5)
      .map((x) => ({ ...x, worth: Math.round((x.max - x.got) * 100 / total) || 1 }));
    return { ok: true, words: count, score: Math.round(sum(checks, 'got') * 100 / total), parts: done, best: best && best.got / best.max >= 0.6 ? best : null, fixes };
  }

  const api = { score, PARTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LabScore = api;
})(typeof self !== 'undefined' ? self : this);
