/* Analysis engine. Pure functions (no DOM, no network) so they can be tested.
   Rules applied throughout:
   - a quote or figure counts as verified only if it is found in the source;
   - a forecast or previous reading not found in the source is discarded;
   - no probabilities or confidence scores are produced. */
'use strict';
var MI = typeof MI !== 'undefined' ? MI : require('./config.js');
if (typeof require !== 'undefined' && typeof module !== 'undefined') require('./frameworks.js');

(function () {
  const E = {};
  const str = v => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
  const list = v => (Array.isArray(v) ? v : []);
  const assetIds = () => MI.ASSETS.map(a => a.id);
  const seriesKeys = () => MI.SERIES.map(s => s.key);

  /* ---------- verification ---------- */
  E.norm = t => str(t).toLowerCase()
    .replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-')
    .replace(/\s+/g, ' ').trim();

  E.quoteInSource = function (quote, source) {
    const q = E.norm(quote).replace(/^["']+|["'.]+$/g, '');
    return q.length >= 12 && E.norm(source).includes(q);
  };

  E.numbersIn = t => (str(t).match(/\d[\d,]*(?:\.\d+)?/g) || []).map(n => n.replace(/,/g, ''));
  E.figureInSource = function (figure, source) {
    const want = E.numbersIn(figure);
    if (!want.length) return false;
    const have = new Set(E.numbersIn(source));
    return want.every(n => have.has(n));
  };

  E.splitSentences = function (text) {
    return str(text)
      .replace(/(\d)\.(\d)/g, '$1\u0001$2')
      .replace(/\b(U\.S|U\.K|vs|Mr|Ms|Dr|Inc|Corp|Ltd|approx)\./g, m => m.replace(/\./g, '\u0001'))
      .split(/(?<=[.!?])\s+|\n+/)
      .map(s => s.replace(/\u0001/g, '.').trim())
      .filter(s => s.length > 25);
  };

  /* ---------- expectations vs actual ---------- */
  E.parseFigure = function (v) {
    const m = str(v).replace(/,/g, '').match(/([-+\u2212]?)\s*\$?(\d+(?:\.\d+)?)\s*(%|bps|bp|k|m|bn|b|million|billion|thousand)?/i);
    if (!m) return null;
    const unit = (m[3] || '').toLowerCase()
      .replace('bps', 'bp').replace('million', 'm').replace('billion', 'bn').replace(/^b$/, 'bn').replace('thousand', 'k');
    return { n: (m[1] === '-' || m[1] === '\u2212' ? -1 : 1) * parseFloat(m[2]), unit };
  };

  E.compare = function (actual, reference) {
    const a = E.parseFigure(actual), r = E.parseFigure(reference);
    if (!a || !r || a.unit !== r.unit) return null;
    const diff = +(a.n - r.n).toFixed(4);
    return { diff, unit: a.unit, verdict: diff > 0 ? 'above' : diff < 0 ? 'below' : 'in line with' };
  };

  E.surprise = function (x) {
    const vsF = E.compare(x.actual, x.forecast), vsP = E.compare(x.actual, x.previous);
    const show = c => c.diff === 0 ? '' : ` by ${Math.abs(c.diff)}${c.unit === '%' ? ' percentage points' : c.unit ? ' ' + c.unit : ''}`;
    return {
      forecast: vsF ? `${vsF.verdict} forecast${show(vsF)}` : (x.forecast ? 'units differ, compare by hand' : 'no forecast available'),
      previous: vsP ? `${vsP.verdict} previous${show(vsP)}` : (x.previous ? 'units differ, compare by hand' : 'no previous reading available'),
      unexpected: !!(vsF && vsF.diff !== 0)
    };
  };

  /* ---------- classification ---------- */
  const up = /\b(ros[ei]|rises?|rising|higher|jump\w*|surg\w*|accelerat\w*|hotter|climb\w*|increas\w*|above|beat\w*|spik\w*|soar\w*)\b/i;
  const down = /\b(f[ae]ll\w*|falls?|lower|drop\w*|declin\w*|cool\w*|slow\w*|eas\w*|softer|below|miss\w*|slump\w*|plung\w*|weaken\w*)\b/i;

  E.direction = function (t) {
    const u = str(t).search(up), d = str(t).search(down);
    if (u < 0 && d < 0) return 0;
    if (d < 0 || (u >= 0 && u < d)) return 1;
    return -1;
  };

  E.detectFramework = function (t) {
    t = str(t);
    const dir = E.direction(t);
    const bank = /\b(fed|federal reserve|fomc|rbi|ecb|boj|bank of england|central bank|monetary policy|repo rate)\b/i.test(t);
    const hold = bank && /\b(held|holds?|kept|keeps?|unchanged|paus(?:e|ed|es)|steady)\b/i.test(t) && !/\b(hawkish|dovish)\b/i.test(t);
    // US transmission frameworks must not be applied to another economy's data
    const us = /\b(US|U\.S\.|Fed|FOMC|Federal Reserve)\b|United States|American|nonfarm/.test(t);
    const india = /\b(India|Indian|RBI)\b/.test(t);
    const abroad = /\b(China|Chinese|euro ?zone|ECB|Japan|BOJ|UK|Britain|British|Bank of England)\b/.test(t);
    const macro = bank || /\b(inflation|cpi|ppi|gdp|retail sales|pmi|unemployment|industrial production)\b/i.test(t);
    if (!us && macro && (india || abroad)) {
      if (!india || hold) return 'other';
      if (/\b(rate hikes?|hik(?:e|ed|es)|rais(?:e|ed|es) (?:the )?(?:repo|rates?|interest))\b/i.test(t)) return 'india_tighter';
      if (/\b(rate cuts?|cuts? (?:the )?(?:repo|rates?|interest))\b/i.test(t)) return 'india_easier';
      if (/\b(inflation|cpi|wpi)\b/i.test(t)) return dir > 0 ? 'india_tighter' : dir < 0 ? 'india_easier' : 'other';
      if (/\bgdp\b/i.test(t) && (dir > 0 || /\b(grew|above)\b/i.test(t))) return 'india_growth';
      return 'other';
    }
    if (hold) return 'policy_hold';
    if (/\b(inflation|cpi|ppi|pce|consumer prices|wholesale prices)\b/i.test(t)) return dir > 0 ? 'inflation_hot' : dir < 0 ? 'inflation_cool' : 'other';
    if (/\b(fed|federal reserve|fomc|rbi|ecb|boj|central bank|monetary policy|repo rate)\b/i.test(t)) {
      if (/\b(hawkish|rate hikes?|hik(?:e|ed|es|ing)|rais(?:e|ed|es|ing)|tighten\w*|higher for longer)\b/i.test(t)) return 'policy_hawkish';
      if (/\b(dovish|rate cuts?|cuts?|lower(?:ed|ing)? rates|eas(?:e|ed|ing)|stimulus)\b/i.test(t)) return 'policy_dovish';
    }
    if (/\b(opec|crude|oil|brent|wti)\b/i.test(t)) {
      if (/\b(cuts?|disrupt\w*|outage|sanction\w*|attack\w*|blockade|shortage)\b/i.test(t)) return 'oil_supply_shock';
      if (/\b(glut|raise output|boost\w* (output|production)|oversupply|surplus|weak\w* demand)\b/i.test(t)) return 'oil_supply_glut';
    }
    if (/\b(ceasefire|peace (deal|talks|agreement)|truce|de-escalat\w*)\b/i.test(t)) return 'geopolitical_easing';
    if (/\b(war|missile|strikes? on|attack\w*|invasion|military|escalat\w*|conflict)\b/i.test(t)) return 'geopolitical_escalation';
    if (/\b(tariffs?|trade war|export (ban|curbs|controls)|import (ban|duty|duties))\b/i.test(t)) return 'tariffs';
    const jobs = /\b(payrolls?|unemployment|jobless|jobs report|hiring)\b/i.test(t);
    if (jobs || /\b(gdp|retail sales|pmi|factory (activity|output)|industrial production)\b/i.test(t)) {
      let d = dir;
      if (/\b(unemployment|jobless)\b/i.test(t)) d = -d; // more unemployment = weaker
      return d > 0 ? 'labor_strong' : d < 0 ? 'labor_weak' : 'other';
    }
    if (/\b(bitcoin|crypto\w*|ethereum|stablecoins?)\b/i.test(t)) return 'crypto_specific';
    if (/\b(earnings|quarterly|revenue|profit|shares|merger|acquisition|ipo)\b/i.test(t)) return 'corporate';
    return 'other';
  };

  /* Priority is a visible rubric, not a score. */
  E.classify = function (dev) {
    const t = `${dev.title} ${dev.what}`;
    const reasons = [];
    const topTier = /\b(cpi|inflation|pce|payrolls?|fomc|federal reserve|the fed|rbi|ecb|rate decision|opec|gdp|tariffs?|war|sanctions?|default)\b/i.test(t);
    if (topTier) reasons.push('Concerns a release, central bank or event that usually moves several markets');
    const surprise = list(dev.expectations).some(x => E.surprise(x).unexpected);
    if (surprise) reasons.push('Actual result differed from the forecast');
    const reach = new Set(list(dev.impacts).map(i => i.asset)).size;
    if (reach >= 3) reasons.push(`Plausible channels into ${reach} assets`);
    if (/\b(unexpected\w*|surprise\w*|emergency|record|first time|shock\w*)\b/i.test(t)) reasons.push('Described in the source as unusual');
    let level = 'Low relevance';
    if (dev.framework === 'corporate') { level = 'Context'; reasons.push('Company-level news; market-wide effect not established'); }
    else if (topTier && (surprise || reasons.length >= 2)) level = 'Major';
    else if (topTier || reach >= 3) level = 'Context';
    if (level === 'Low relevance' && !reasons.length) reasons.push('No major release, policy decision or cross-market channel identified');
    return { level, reasons };
  };

  /* ---------- scenarios from a framework ---------- */
  const flip = d => (d === 'up' ? 'down' : d === 'down' ? 'up' : null);
  E.frameworkScenarios = function (key) {
    const f = MI.FRAMEWORKS[key] || MI.FRAMEWORKS.other;
    if (!f.drivers.length) return [];
    const sig = f.drivers.map(d => ({ series: d.series, dir: d.dir, text: d.text }));
    const against = f.drivers.filter(d => d.dir).map(d => ({ series: d.series, dir: flip(d.dir), text: `${d.text}: the opposite happens` }));
    return [
      { name: 'The effect follows through', drivers: `${f.label}: the usual transmission channel takes hold.`,
        moreLikely: 'Later data and market pricing move the same way.', lessLikely: 'Markets ignore the news or move against it.',
        confirm: sig, invalidate: against },
      { name: 'Short-lived or already priced', drivers: 'Markets expected it, or see it as one-off.',
        moreLikely: 'First moves reverse within days and follow-up data does not repeat the signal.', lessLikely: 'Moves persist and extend.',
        confirm: [{ series: null, dir: null, text: 'Initial market move reverses within a few sessions' }],
        invalidate: sig.slice(0, 2) },
      { name: 'The read reverses', drivers: f.breaks || 'New information contradicts the development.',
        moreLikely: 'Revisions, official pushback or contrary data appear.', lessLikely: 'Follow-up data confirms the original report.',
        confirm: against.length ? against : [{ series: null, dir: null, text: 'Official correction, revision or contrary release' }],
        invalidate: sig.slice(0, 2) }
    ];
  };

  function fromFramework(key) {
    const f = MI.FRAMEWORKS[key];
    return f.effects.map(x => ({ asset: x.asset, dir: x.dir, order: x.order, why: x.why, basis: 'framework' }));
  }

  /* ---------- rule-based analysis (no AI) ---------- */
  E.extractExpectation = function (sentence) {
    const F = '([-+]?\\$?\\d+(?:,\\d{3})*(?:\\.\\d+)?(?:\\s?(?:%|bps\\b|bp\\b|[KkMm]\\b|bn\\b|million\\b|billion\\b))?)';
    let rest = sentence;
    // take the first match and remove it, so one number is never used twice
    const take = (...patterns) => {
      for (const p of patterns) {
        const m = rest.match(new RegExp(p.replace('#', F), 'i'));
        if (m) { rest = rest.replace(m[0], ' '); return m[1].trim(); }
      }
      return '';
    };
    const forecast = take(
      '#\\s+(?:market |consensus |median |analyst )?(?:forecast|estimate|consensus|expected)\\b',
      '(?:forecasts?(?: of| for)?|expected(?: at| to be)?(?= [-+$\\d])|expectations?(?: of| for)|consensus(?: of| estimate of)?|estimates?(?: of)?|vs\\.?)\\s+(?:a |an )?#');
    const previous = take('(?:previous(?:ly)?(?: reading of)?|prior(?: reading of)?|up from|down from|from)\\s+(?:a |an )?#');
    if (!forecast && !previous) return null;
    // a projection is not a result
    if (/\b(?:(?:is|are) (?:expected|forecast|likely|projected|set) to|will|could|may|might)\s+(?:\w+ )?(?:rise|fall|come|print|increase|decrease|grow|slow|ease|climb|drop)/i.test(sentence)) return null;
    const actual = take('(?:rose|fell|came in at|printed|increased|decreased|grew|held at|was|were|added|slowed to|slowed|eased to|eased|climbed|jumped|dropped|to|at)\\s+(?:by\\s+|to\\s+|at\\s+)?#');
    if (!actual) return null;
    const ind = sentence.match(/\b(core CPI|core PCE|CPI|PPI|PCE|inflation|nonfarm payrolls|payrolls|unemployment rate|GDP|retail sales|PMI|repo rate|interest rate)\b/i);
    return { indicator: ind ? ind[1] : 'Reported figure', actual, forecast, previous, quote: sentence, verified: true };
  };

  E.analyzeLocal = function (text) {
    const sentences = E.splitSentences(text);
    const groups = new Map();
    sentences.forEach(s => {
      const k = E.detectFramework(s);
      if (k === 'other') return;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(s);
    });
    if (!groups.size && sentences.length) groups.set('other', sentences.slice(0, 3));
    return Array.from(groups).slice(0, MI.CONFIG.MAX_DEVELOPMENTS).map(([key, ss]) => {
      const f = MI.FRAMEWORKS[key];
      const expectations = ss.map(E.extractExpectation).filter(Boolean);
      const priced = expectations.some(x => x.forecast) && !expectations.some(x => E.surprise(x).unexpected);
      return {
        framework: key,
        title: ss[0].length > 110 ? ss[0].slice(0, 107) + '…' : ss[0],
        what: ss.slice(0, 2).join(' '),
        important: f.mechanism,
        mechanism: f.mechanism,
        changed: '',
        facts: ss.slice(0, 5).map(s => ({ text: s, quote: s, verified: true })),
        expectations,
        impacts: fromFramework(key),
        scenarios: E.frameworkScenarios(key),
        conflicts: [], upcoming: [], history: [],
        assumptions: priced ? ['The result matched the forecast, so the usual effect may already be in prices.'] : []
      };
    });
  };

  /* ---------- normalising an AI response against the source ---------- */
  const cleanSignals = arr => list(arr).map(x => ({
    series: seriesKeys().includes(x && x.series) ? x.series : null,
    dir: x && (x.direction === 'up' || x.direction === 'down') ? x.direction : null,
    text: str(x && x.text)
  })).filter(x => x.text);

  E.normalizeAI = function (raw, source, knownIds) {
    const known = new Set(knownIds || []);
    return list(raw && raw.developments).slice(0, MI.CONFIG.MAX_DEVELOPMENTS).map(d => {
      d = d || {};
      const key = MI.FRAMEWORKS[d.framework] ? d.framework : E.detectFramework(`${str(d.title)} ${str(d.what)}`);
      const facts = list(d.facts).map(f => ({
        text: str(f && f.text), quote: str(f && f.quote),
        verified: E.quoteInSource(f && f.quote, source) && (!E.numbersIn(f && f.text).length || E.figureInSource(f.text, f.quote))
      })).filter(f => f.text);
      const dropped = [];
      const expectations = list(d.expectations).map(x => {
        const out = { indicator: str(x && x.indicator), quote: str(x && x.quote) };
        ['actual', 'forecast', 'previous'].forEach(k => {
          const v = str(x && x[k]);
          if (v && !E.figureInSource(v, source)) { dropped.push(`${k} "${v}" for ${out.indicator}`); out[k] = ''; }
          else out[k] = v;
        });
        out.verified = E.quoteInSource(out.quote, source);
        return out;
      }).filter(x => x.indicator && x.actual);
      let impacts = list(d.impacts).filter(i => i && assetIds().includes(i.asset) && str(i.why)).map(i => ({
        asset: i.asset, dir: ['up', 'down', 'two-way'].includes(i.direction) ? i.direction : 'two-way',
        order: i.order === 'direct' ? 'direct' : 'indirect', why: str(i.why), basis: 'ai'
      }));
      if (!impacts.length) impacts = fromFramework(key);
      let scenarios = list(d.scenarios).map(s => ({
        name: str(s && s.name), drivers: str(s && s.drivers), moreLikely: str(s && s.more_likely_if),
        lessLikely: str(s && s.less_likely_if), confirm: cleanSignals(s && s.confirm), invalidate: cleanSignals(s && s.invalidate)
      })).filter(s => s.name && s.confirm.length && s.invalidate.length);
      if (scenarios.length < 2) scenarios = E.frameworkScenarios(key);
      const assumptions = list(d.assumptions).map(str).filter(Boolean);
      if (dropped.length) assumptions.push(`Removed because not found in the source: ${dropped.join('; ')}.`);
      return {
        framework: key, title: str(d.title), what: str(d.what), important: str(d.why_important),
        mechanism: str(d.mechanism) || MI.FRAMEWORKS[key].mechanism, changed: str(d.what_changed),
        facts, expectations, impacts, scenarios,
        conflicts: list(d.conflicts).map(c => ({ sideA: str(c && c.side_a), sideB: str(c && c.side_b), reason: str(c && c.possible_reason), stronger: str(c && c.stronger_evidence) })).filter(c => c.sideA && c.sideB),
        upcoming: list(d.upcoming).map(u => ({ what: str(u && u.event), when: str(u && u.date) })).filter(u => u.what),
        // history may only cite developments that really are on the timeline
        history: list(d.history).filter(h => h && known.has(h.id)).map(h => ({ id: h.id, note: str(h.difference) })),
        assumptions
      };
    }).filter(d => d.title && d.what);
  };

  /* ---------- timeline linking ---------- */
  const STOP = new Set('the a an and or of to in on for with as at by from is are was were be it its this that has have had will would said after over new more than market markets'.split(' '));
  const words = d => new Set(E.norm(`${d.title} ${d.what}`).split(/[^a-z0-9]+/).filter(w => w.length > 3 && !STOP.has(w)));
  const family = k => str(k).replace(/_(hot|cool|strong|weak|hawkish|dovish|hold|tighter|easier|growth|shock|glut|escalation|easing)$/, '');

  E.related = function (dev, all, limit) {
    const mine = words(dev);
    return all.filter(o => o.id !== dev.id).map(o => {
      let shared = 0; words(o).forEach(w => { if (mine.has(w)) shared++; });
      const same = dev.framework !== 'other' && family(o.framework) === family(dev.framework);
      return { dev: o, shared, same };
    }).filter(r => r.same || r.shared >= 4)
      .sort((a, b) => (b.same - a.same) || (b.dev.date || '').localeCompare(a.dev.date || ''))
      .slice(0, limit || 4).map(r => r.dev);
  };

  E.sameTheme = (a, b) => family(a) === family(b);

  /* ---------- confirmation / invalidation tracking ---------- */
  E.signalStatus = function (signal, dev, data) {
    if (!signal.series || !signal.dir) return { state: 'manual', note: 'Check by hand' };
    const obs = (data && data[signal.series]) || [];
    const base = dev.baseline && dev.baseline[signal.series];
    if (!base) return { state: 'nodata', note: 'No reading was available when this was analysed' };
    const last = obs[obs.length - 1];
    if (!last || last.date <= base.date) return { state: 'waiting', note: `Waiting for a reading after ${base.date}` };
    const change = last.value - base.value;
    const note = `${base.value} (${base.date}) → ${last.value} (${last.date})`;
    if (change === 0 || Math.abs(change) < Math.abs(base.value) * 0.001) return { state: 'flat', note: `No clear move: ${note}` };
    return { state: (change > 0) === (signal.dir === 'up') ? 'met' : 'notmet', note };
  };

  E.snapshot = function (data) {
    const out = {};
    Object.keys(data || {}).forEach(k => { const o = data[k]; if (o && o.length) out[k] = o[o.length - 1]; });
    return out;
  };

  /* ---------- conflicting signals ---------- */
  function move(data, key) {
    const o = (data && data[key]) || [];
    if (o.length < 2) return null;
    const a = o[Math.max(0, o.length - 6)], b = o[o.length - 1];
    const d = b.value - a.value;
    if (!d || Math.abs(d) < Math.abs(a.value) * 0.002) return null;
    return { dir: d > 0 ? 1 : -1, note: `${a.value} on ${a.date} → ${b.value} on ${b.date}` };
  }
  const PAIRS = [
    // key A, key B, the combination that is unusual (product of directions), headline, usual relationship, possible reasons
    ['gold', 'real10', 1, 'Gold and real yields are moving together', 'They usually move in opposite directions.', 'Central-bank buying, safe-haven demand or fiscal worries can outweigh the yield effect.'],
    ['spx', 'vix', 1, 'Equities and volatility are moving together', 'Volatility usually falls when equities rise.', 'Hedging ahead of an event, or a narrow rally.'],
    ['y2', 'usd', -1, 'US 2-year yield and the dollar disagree', 'Higher US short yields usually support the dollar.', 'Other central banks repricing faster, or concern about US assets.'],
    ['brent', 'bei10', -1, 'Oil and inflation expectations disagree', 'Dearer oil usually lifts inflation expectations.', 'Markets may see the oil move as temporary, or weaker demand elsewhere.'],
    ['spx', 'btc', -1, 'Equities and Bitcoin are diverging', 'Both often respond to the same risk appetite.', 'Crypto-specific flows or news.']
  ];
  E.marketConflicts = function (data) {
    return PAIRS.map(([a, b, odd, title, usual, reason]) => {
      const x = move(data, a), y = move(data, b);
      if (!x || !y || x.dir * y.dir !== odd) return null;
      const label = k => MI.SERIES.find(s => s.key === k).label;
      return { title, usual, reason, evidence: [`${label(a)}: ${x.note}`, `${label(b)}: ${y.note}`] };
    }).filter(Boolean);
  };

  E.narrativeConflicts = function (devs) {
    const out = [];
    const recent = devs.slice(0, 30);
    for (let i = 0; i < recent.length; i++) {
      for (let j = i + 1; j < recent.length; j++) {
        const a = recent[i], b = recent[j];
        a.impacts.forEach(x => {
          const y = b.impacts.find(k => k.asset === x.asset);
          if (!y || x.dir === 'two-way' || y.dir === 'two-way' || x.dir === y.dir) return;
          if (!out.some(o => o.asset === x.asset)) out.push({ asset: x.asset, up: x.dir === 'up' ? a : b, down: x.dir === 'up' ? b : a });
        });
      }
    }
    return out;
  };
  E.support = d => ({ verified: d.facts.filter(f => f.verified).length, total: d.facts.length });

  MI.engine = E;
  if (typeof module !== 'undefined') module.exports = MI;
})();
