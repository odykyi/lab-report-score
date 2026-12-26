const test = require('node:test');
const assert = require('node:assert/strict');
const { score } = require('../public/score.js');
const ex = require('../public/examples.js');
const got = (r, label) => { const c = r.parts.flatMap((p) => p.checks).find((x) => x.label.includes(label)); return c.got / c.max; };

const TITRATION = `1. Introduction
The purpose of this experiment is to determine the concentration of a hydrochloric acid solution by titration with sodium hydroxide.

2. Materials and Methods
25.0 mL of the hydrochloric acid was pipetted into a conical flask and three drops of phenolphthalein were added. A burette was filled with 0.100 mol/L sodium hydroxide. The base was added slowly while the flask was swirled, until a pale pink colour stayed for 30 seconds. The titration was repeated three times. The same indicator and flask were used each time.

3. Results
Titration | Start (mL) | End (mL) | Volume (mL)
--- | --- | --- | ---
1 | 0.00 | 23.45 | 23.45
2 | 0.10 | 23.50 | 23.40
3 | 0.05 | 23.55 | 23.50
The mean volume was 23.45 mL.

4. Calculations
c1 × V1 = c2 × V2
c = 0.100 × 23.45 / 25.0 = 0.0938 mol/L

5. Discussion
The burette has an uncertainty of ± 0.05 mL. Reading the meniscus from above would make the volume too low. A white tile under the flask could have made the colour change easier to see.

6. Conclusion
The concentration of the hydrochloric acid was 0.0938 mol/L. The titration agrees with the expected 0.095 mol/L on the label.`;

const PLANTS = `**Aim:** To investigate how light affects the growth of cress seedlings.
**Hypothesis:** Seedlings in the light will be shorter and greener.
**Method:** Ten seeds were put on wet cotton wool in each of two dishes. One dish stood on the windowsill and one in a dark cupboard. Both had 10 ml of water each day and were kept at 20 °C for 7 days.
**Results:**
Day    Light (mm)    Dark (mm)
3      4             6
5      11            21
7      19            43
**Conclusion:** The seedlings grew taller in the dark, 43 mm against 19 mm in the light, so light does affect growth. This matches the hypothesis.
**Evaluation:** The cupboard may have been warmer, which would make the dark seedlings taller than light alone explains. Next time we would measure the temperature in both places. The sample size was small.`;

test('the two examples are far apart', () => {
  const [weak, strong] = [score(ex.weak), score(ex.strong)];
  assert.ok(weak.score < 40, `weak ${weak.score}`);
  assert.ok(strong.score >= 95, `strong ${strong.score}`);
});

test('at most five fixes, the most points first, each with something to do', () => {
  const { fixes } = score(ex.weak);
  assert.equal(fixes.length, 5);
  for (let i = 1; i < 5; i++) assert.ok(fixes[i - 1].max - fixes[i - 1].got >= fixes[i].max - fixes[i].got);
  for (const f of fixes) assert.ok(f.wrong && f.todo && f.worth > 0);
});

test('a good chemistry report with numbered headings and a pipe table', () => {
  const r = score(TITRATION);
  assert.ok(r.score >= 85, `score ${r.score}: ${r.fixes.map((f) => f.wrong)}`);
  assert.equal(got(r, 'Every measurement has a unit'), 1);
  assert.equal(got(r, 'answers the aim'), 1);
});

test('a biology report with headings on the same line, spaces as columns and no calculations', () => {
  const r = score(PLANTS, { noCalc: true });
  assert.ok(r.score >= 75, `score ${r.score}: ${r.fixes.map((f) => f.wrong)}`);
  assert.equal(r.parts.length, 5);
  assert.equal(got(r, 'Every measurement has a unit'), 1);
});

test('taking one thing out costs points in the right place', () => {
  const cases = [
    [ex.strong.replace(/Aim\n.*\n/, ''), 'states an aim'],
    [ex.strong.replace('Length (m)', 'Length'), 'Every measurement has a unit'],
    [ex.strong.replace(' = 9.73 m/s²\n', ' = 9.73\n'), 'Calculated answers have units'],
    [ex.strong.replace('0.600\t15.61', '0.6\t15.61'), 'same precision'],
    [ex.strong.replace(/Conclusion[\s\S]*/, 'Conclusion\nThe experiment went well and we enjoyed doing it together in class.'), 'answers the aim'],
    [ex.strong.replace(/± 0.2 s/, 'large').replace(/± 0.002 m/, 'its own').replace(', which is 0.8% lower than the accepted value of 9.81 m/s²', ''), 'size of the uncertainty'],
  ];
  const full = score(ex.strong);
  for (const [text, label] of cases) {
    const r = score(text);
    assert.ok(got(r, label) < got(full, label), label);
    assert.ok(r.score < full.score, label);
  }
});

test('a number in the conclusion that is nowhere else is pointed out', () => {
  const r = score(ex.strong.replace(/Conclusion[\s\S]*/, 'Conclusion\nThe period of the pendulum increases with its length and the acceleration due to gravity is 8.88 m/s².'));
  assert.equal(got(r, 'result as a number'), 0.5);
});

test('text that cannot be scored is refused, not scored', () => {
  assert.equal(score('').ok, false);
  assert.equal(score('Aim: to measure g').ok, false);
  assert.equal(score('Het doel van deze proef was het bepalen van de valversnelling met een slinger. '.repeat(8)).ok, false);
});

test('odd input never throws and stays between 0 and 100', () => {
  for (const s of ['= '.repeat(300), 'the and of\t1\t2\n'.repeat(400), '|'.repeat(500) + ' the of and'.repeat(50), 'the '.repeat(50000), ex.strong.replace(/\n/g, '\r\n'), '<img src=x onerror=alert(1)> the of and to in '.repeat(20)]) {
    const t = Date.now(), r = score(s);
    if (r.ok) assert.ok(r.score >= 0 && r.score <= 100);
    assert.ok(Date.now() - t < 1500, `slow: ${s.slice(0, 20)}`);
  }
});
