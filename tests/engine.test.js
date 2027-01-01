'use strict';
const test = require('node:test');
const assert = require('node:assert');
const MI = require('../js/engine.js');
const E = MI.engine;

const SRC = 'US consumer inflation rose to 3.4% in the latest report, above the forecast of 3.1% and up from 3.0%.';

test('quotes and figures are verified against the source', () => {
  assert.ok(E.quoteInSource('consumer inflation rose to 3.4%', SRC));
  assert.ok(!E.quoteInSource('consumer inflation fell to 2.0%', SRC));
  assert.ok(E.figureInSource('3.1%', SRC));
  assert.ok(!E.figureInSource('2.9%', SRC));
});

test('surprise is computed only for comparable units', () => {
  assert.equal(E.surprise({ actual: '3.4%', forecast: '3.1%' }).forecast, 'above forecast by 0.3 percentage points');
  assert.equal(E.compare('150K', '2%'), null);
  assert.equal(E.surprise({ actual: '3.4%' }).forecast, 'no forecast available');
});

test('invented forecasts and history from the AI are discarded', () => {
  const [d] = E.normalizeAI({ developments: [{
    title: 'CPI up', what: 'Inflation rose', framework: 'inflation_hot',
    facts: [{ text: 'Inflation was 9.9%', quote: 'US consumer inflation rose to 3.4%' }],
    expectations: [{ indicator: 'CPI', actual: '3.4%', forecast: '2.5%', previous: '3.0%', quote: SRC }],
    history: [{ id: 'made-up', difference: 'x' }]
  }] }, SRC, ['real']);
  assert.equal(d.expectations[0].forecast, '');
  assert.equal(d.expectations[0].previous, '3.0%');
  assert.equal(d.facts[0].verified, false);
  assert.deepEqual(d.history, []);
  assert.match(d.assumptions.join(), /2\.5%/);
});

test('rule-based analysis finds the development, expectations and scenarios', () => {
  const [d] = E.analyzeLocal(SRC);
  assert.equal(d.framework, 'inflation_hot');
  assert.deepEqual([d.expectations[0].actual, d.expectations[0].forecast, d.expectations[0].previous], ['3.4%', '3.1%', '3.0%']);
  assert.ok(d.scenarios.length === 3 && d.impacts.length > 3);
  assert.equal(E.classify(d).level, 'Major');
});

test('signals are judged only on readings newer than the baseline', () => {
  const sig = { series: 'y2', dir: 'up' };
  const dev = { baseline: { y2: { date: '2026-01-01', value: 4 } } };
  assert.equal(E.signalStatus(sig, dev, { y2: [{ date: '2026-01-01', value: 4 }] }).state, 'waiting');
  assert.equal(E.signalStatus(sig, dev, { y2: [{ date: '2026-01-05', value: 4.2 }] }).state, 'met');
  assert.equal(E.signalStatus(sig, dev, { y2: [{ date: '2026-01-05', value: 3.8 }] }).state, 'notmet');
  assert.equal(E.signalStatus(sig, { baseline: {} }, {}).state, 'nodata');
});

test('every framework refers to known assets and series', () => {
  const assets = MI.ASSETS.map(a => a.id), series = MI.SERIES.map(s => s.key);
  for (const f of Object.values(MI.FRAMEWORKS)) {
    f.effects.forEach(x => assert.ok(assets.includes(x.asset)));
    f.drivers.forEach(x => assert.ok(x.series === null || series.includes(x.series)));
  }
});

test('opposing market readings are flagged', () => {
  const o = (a, b) => [{ date: '2026-01-01', value: a }, { date: '2026-01-08', value: b }];
  assert.equal(E.marketConflicts({ spx: o(100, 110), vix: o(15, 20) }).length, 1);
  assert.equal(E.marketConflicts({ spx: o(100, 110), vix: o(20, 15) }).length, 0);
});

test('no API keys are committed', () => {
  const fs = require('fs'), path = require('path');
  const root = path.join(__dirname, '..');
  const files = ['index.html', 'server/server.js', '.env.example', ...fs.readdirSync(path.join(root, 'js')).map(f => 'js/' + f)];
  files.forEach(f => assert.ok(!/gsk_[A-Za-z0-9]{20,}|pub_[a-f0-9]{20,}/.test(fs.readFileSync(path.join(root, f), 'utf8')), f));
});

test('rate holds and non-US data do not get US rate-cut or growth effects', () => {
  assert.equal(E.detectFramework('The Fed held rates steady and signalled no rush to cut.'), 'policy_hold');
  assert.equal(E.detectFramework('India GDP grew 8.2%, above the 7.3% estimate.'), 'india_growth');
  assert.equal(E.detectFramework('China inflation rose to 1.2% in November.'), 'other');
});

test('forecasts written either way round are read, and projections are not results', () => {
  const x = E.extractExpectation('Inflation slowed to 2.7% from 3.0%, below the 2.9% forecast.');
  assert.deepEqual([x.actual, x.forecast, x.previous], ['2.7%', '2.9%', '3.0%']);
  const y = E.extractExpectation('CPI rose 2.9% in November, in line with expectations of 2.9%.');
  assert.deepEqual([y.actual, y.forecast], ['2.9%', '2.9%']);
  assert.equal(E.extractExpectation('CPI is expected to rise to 3.2% from 3.0%.'), null);
});
