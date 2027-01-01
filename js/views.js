/* Rendering. Every dynamic string passes through esc(). */
'use strict';

(function () {
  const E = MI.engine;
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const link = u => (/^https?:\/\//i.test(u || '') ? u : '');
  const assetName = id => (MI.ASSETS.find(a => a.id === id) || { label: id }).label;
  const tag = (cls, text) => `<span class="tag ${cls}">${esc(text)}</span>`;
  const day = iso => esc((iso || '').slice(0, 10));
  const level = d => tag(d.priority.level === 'Major' ? 'major' : '', d.priority.level);
  const devLink = d => `<button class="linkbtn" data-open="${esc(d.id)}">${esc(d.title)}</button>`;
  const DIR = { up: '▲ Upward pressure', down: '▼ Downward pressure', 'two-way': '↔ Could go either way' };
  const dirSpan = d => `<span class="dir ${d}">${DIR[d]}</span>`;
  const dirFor = (asset, d) => asset === 'inr' && d !== 'two-way' ? (d === 'up' ? '▲ USD/INR up (weaker rupee)' : '▼ USD/INR down (stronger rupee)') : null;
  const impactDir = i => { const t = dirFor(i.asset, i.dir); return t ? `<span class="dir ${i.dir === 'up' ? 'down' : 'up'}">${t}</span>` : dirSpan(i.dir); };
  const basisTag = d => d.engine === 'ai' ? tag('ai', 'AI interpretation') : tag('assumption', 'Rule-based framework');
  const empty = msg => `<div class="box"><p>${msg}</p></div>`;
  const NOTHING = 'Nothing analysed yet. Paste an article, upload a file or search the news above. <em>Load demo</em> gives a tour with invented figures.';

  const STATE = { met: ['met', 'Observed'], notmet: ['notmet', 'Moved the other way'], flat: ['flat', 'No clear move'], waiting: ['waiting', 'Waiting'], nodata: ['', 'No baseline'], manual: ['', 'Check by hand'] };

  function signal(s, dev, ctx, key, side) {
    const st = E.signalStatus(s, dev, ctx.data);
    const mark = ctx.marks[key];
    let badge = tag(STATE[st.state][0], STATE[st.state][1]);
    let control = '';
    if (st.state === 'manual' || st.state === 'nodata') {
      control = `<select class="field" data-mark="${esc(key)}" aria-label="Your assessment">
        ${[['', 'Not checked'], ['met', 'I saw this'], ['notmet', 'Did not happen']].map(([v, l]) => `<option value="${v}"${mark === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
      if (mark) badge = tag(mark, mark === 'met' ? 'Observed (your mark)' : 'Not observed (your mark)');
    }
    return `<li>${esc(s.text)}<div class="row">${badge}${control}<span class="meta">${esc(st.note)}</span></div></li>`;
  }

  function tally(s, dev, ctx, key) {
    const count = (arr, side) => arr.filter((x, i) => {
      const st = E.signalStatus(x, dev, ctx.data).state;
      return st === 'met' || ((st === 'manual' || st === 'nodata') && ctx.marks[`${key}:${side}:${i}`] === 'met');
    }).length;
    const a = count(s.confirm, 'c'), b = count(s.invalidate, 'x');
    const verdict = !a && !b ? 'Untested so far' : a > b ? 'Evidence currently leans towards it' : b > a ? 'Evidence currently leans against it' : 'Evidence is split';
    return `${verdict} <span class="meta">(${a} supporting, ${b} weakening observed)</span>`;
  }

  function scenarios(dev, ctx) {
    if (!dev.scenarios.length) return empty('There is not enough information to build scenarios for this development.');
    return `<p class="meta">Possibilities, not predictions. No probabilities are assigned.</p><div class="cols">${dev.scenarios.map((s, n) => {
      const key = `${dev.id}:${n}`;
      return `<div class="box"><h3>${esc(s.name)}</h3><p>${esc(s.drivers)}</p>
        <p><strong>More likely if:</strong> ${esc(s.moreLikely)}</p><p><strong>Less likely if:</strong> ${esc(s.lessLikely)}</p>
        <p>${tally(s, dev, ctx, key)}</p>
        <details><summary>Confirmation and invalidation signals</summary>
          <p><strong>Would support it</strong></p><ul class="plain">${s.confirm.map((x, i) => signal(x, dev, ctx, `${key}:c:${i}`)).join('')}</ul>
          <p><strong>Would weaken it</strong></p><ul class="plain">${s.invalidate.map((x, i) => signal(x, dev, ctx, `${key}:x:${i}`)).join('')}</ul>
        </details></div>`;
    }).join('')}</div>`;
  }

  function expectations(dev) {
    if (!dev.expectations.length) return empty('No forecast or previous reading was found in the source, so no surprise is claimed. You can add one below if you have it from a source you trust.');
    return `<div class="box scroll"><table class="grid"><tr><th>Indicator</th><th>Actual</th><th>Forecast</th><th>Previous</th><th>What it means</th></tr>
      ${dev.expectations.map(x => {
        const s = E.surprise(x);
        return `<tr><td>${esc(x.indicator)}<div>${x.byUser ? tag('assumption', 'Entered by you') : x.verified ? tag('verified', 'In source') : tag('unverified', 'Unverified quote')}</div>
          <div class="meta">${esc(x.byUser ? x.quote : '')}</div></td>
          <td>${esc(x.actual)}</td><td>${esc(x.forecast || 'Not available')}</td><td>${esc(x.previous || 'Not available')}</td>
          <td><strong>${esc(s.forecast)}</strong><br>${esc(s.previous)}</td></tr>`;
      }).join('')}</table></div>`;
  }

  function context(dev, ctx) {
    const related = E.related(dev, ctx.devs);
    const items = related.map(o => {
      const h = dev.history.find(x => x.id === o.id);
      const flip = o.framework !== dev.framework && E.sameTheme(o.framework, dev.framework);
      const before = o.expectations.find(a => dev.expectations.some(b => a.indicator.toLowerCase() === b.indicator.toLowerCase()));
      return `<li><span class="meta">${day(o.date)}</span> ${devLink(o)}
        ${flip ? `<div>${tag('ai', 'Direction changed')} Then: ${esc(MI.FRAMEWORKS[o.framework].label)}. Now: ${esc(MI.FRAMEWORKS[dev.framework].label)}.</div>` : ''}
        ${before ? `<div class="meta">${esc(before.indicator)} then: actual ${esc(before.actual)}, forecast ${esc(before.forecast || 'n/a')}</div>` : ''}
        ${h ? `<div>${tag('ai', 'AI comparison')} ${esc(h.note)}</div>` : ''}</li>`;
    }).join('');
    const readings = [...new Set(dev.impacts.map(i => (MI.ASSETS.find(a => a.id === i.asset) || {}).series))]
      .filter(k => ctx.data[k] && ctx.data[k].length).map(k => {
        const o = ctx.data[k], a = o[Math.max(0, o.length - 6)], b = o[o.length - 1];
        return `<li>${esc(MI.SERIES.find(s => s.key === k).label)}: ${esc(b.value)} on ${esc(b.date)}, from ${esc(a.value)} on ${esc(a.date)} ${tag(/^FRED/.test(b.source) ? 'official' : 'assumption', b.source)}</li>`;
      }).join('');
    return `<div class="cols"><div class="box"><h3>Earlier on your timeline</h3>${items ? `<ul class="plain">${items}</ul>` : '<p>No earlier related analysis. Historical comparisons are only made against developments you have recorded.</p>'}</div>
      <div class="box"><h3>Market conditions</h3>${readings ? `<ul class="plain">${readings}</ul>` : '<p>No market readings loaded. Add them under <a href="#data">Market data</a>.</p>'}</div></div>`;
  }

  function impactsTable(dev) {
    if (!dev.impacts.length) return empty('No asset channel is asserted for this development.');
    return `<div class="box scroll"><table class="grid"><tr><th>Asset</th><th>Pressure</th><th>Link</th><th>Why</th></tr>
      ${[...dev.impacts].sort((a, b) => a.order.localeCompare(b.order)).map(i => `<tr><td>${esc(assetName(i.asset))}</td><td>${impactDir(i)}</td><td>${esc(i.order)}</td>
      <td>${esc(i.why)} ${tag(i.basis === 'ai' ? 'ai' : 'assumption', i.basis === 'ai' ? 'AI' : 'Framework')}</td></tr>`).join('')}</table></div>`;
  }

  const V = { esc };

  V.analysis = function (ctx) {
    const d = ctx.devs.find(x => x.id === ctx.selected) || ctx.devs[0];
    if (!d) return `<h1 class="view-title">Analysis</h1>${empty(NOTHING)}`;
    const f = MI.FRAMEWORKS[d.framework] || MI.FRAMEWORKS.other;
    const monitor = d.scenarios.length ? d.scenarios[0] : null;
    const src = link(d.source.url);
    return `<h1 class="view-title">${esc(d.title)}</h1>
      <div class="row">${level(d)} ${basisTag(d)} <span class="meta">Analysed ${day(d.date)} · ${src ? `<a href="${esc(src)}" target="_blank" rel="noopener noreferrer">${esc(d.source.label)}</a>` : esc(d.source.label)}</span></div>
      <p class="meta">Why this priority: ${esc(d.priority.reasons.join('. '))}.</p>
      ${d.demo ? '<div class="box"><p><strong>Demo:</strong> every figure in this analysis is invented.</p></div>' : ''}

      <h2 class="q">What happened?</h2><div class="box"><p>${esc(d.what)}</p></div>
      <h2 class="q">What is important about it?</h2><div class="box"><p>${esc(d.important || f.mechanism)}</p>
        ${d.important && d.important !== d.mechanism ? `<p><strong>How it reaches markets:</strong> ${esc(d.mechanism)}</p>` : ''}
        ${f.breaks ? `<p><strong>When this logic fails:</strong> ${esc(f.breaks)}</p>` : ''}</div>
      <h2 class="q">What did the market expect?</h2>${expectations(d)}
      <details class="box"><summary>Add a forecast or previous reading</summary>
        <form id="expForm" class="row" data-dev="${esc(d.id)}">
          <input class="field" name="indicator" placeholder="Indicator" required><input class="field" name="actual" placeholder="Actual" required>
          <input class="field" name="forecast" placeholder="Forecast"><input class="field" name="previous" placeholder="Previous">
          <input class="field" name="quote" placeholder="Where the figures come from" required><button class="btn">Add</button></form></details>
      <h2 class="q">What has changed?</h2><div class="box"><p>${esc(d.changed || 'The source does not say what changed relative to before. Compare with the timeline and market readings below.')}</p></div>
      ${context(d, ctx)}
      <h2 class="q">Which assets could be affected, and why?</h2>${impactsTable(d)}
      <h2 class="q">What are the possible scenarios?</h2>${scenarios(d, ctx)}
      <h2 class="q">What should be monitored next?</h2><div class="box">
        ${monitor ? `<ul class="plain">${monitor.confirm.map(s => `<li>${esc(s.text)}</li>`).join('')}${d.upcoming.map(u => `<li>${esc(u.what)} <span class="meta">${esc(u.when)}</span></li>`).join('')}</ul>` : '<p>No specific signals identified.</p>'}</div>
      <h2 class="q">What would confirm or invalidate this analysis?</h2><div class="box">
        ${monitor ? `<p><strong>Confirms:</strong> ${esc(monitor.confirm.map(s => s.text).join('; '))}</p><p><strong>Invalidates:</strong> ${esc(monitor.invalidate.map(s => s.text).join('; '))}</p>` : '<p>Not enough information to say.</p>'}</div>
      ${d.conflicts.length ? `<h2 class="q">Conflicting signals in this story</h2>${d.conflicts.map(c => `<div class="box"><p><strong>On one side:</strong> ${esc(c.sideA)}</p><p><strong>On the other:</strong> ${esc(c.sideB)}</p><p>Possible reason: ${esc(c.reason)}</p><p>Better supported: ${esc(c.stronger)} ${tag('ai', 'AI interpretation')}</p></div>`).join('')}` : ''}
      <h2 class="q">Evidence</h2><div class="box">
        <ul class="plain">${d.facts.map(x => `<li>${x.verified ? tag('verified', 'Found in source') : tag('unverified', 'Not verified')} ${esc(x.text)}${x.quote && x.quote !== x.text ? `<blockquote>${esc(x.quote)}</blockquote>` : ''}</li>`).join('') || '<li>No quotable facts were extracted.</li>'}</ul>
        <p class="meta">“Found in source” means the wording is in your source. It does not mean the source is right: check important claims against the original publisher.</p>
        ${d.assumptions.length ? `<p><strong>Assumptions and caveats</strong></p><ul class="plain">${d.assumptions.map(a => `<li>${tag('assumption', 'Assumption')} ${esc(a)}</li>`).join('')}</ul>` : ''}
        <details><summary>Show original source text</summary><p style="white-space:pre-wrap">${esc(d.source.text)}</p></details></div>
      <button class="btn" data-delete="${esc(d.id)}">Delete this development</button>`;
  };

  V.brief = function (ctx) {
    if (!ctx.devs.length) return `<h1 class="view-title">Briefing</h1>${empty(NOTHING)}`;
    const group = (name, note) => {
      const items = ctx.devs.filter(d => d.priority.level === name).slice(0, 12);
      return `<h2 class="q">${name === 'Major' ? 'Major market-moving developments' : name === 'Context' ? 'Contextual information' : 'Low-relevance updates'}</h2>
        <div class="box"><ul class="plain">${items.map(d => `<li>${devLink(d)} <span class="meta">${day(d.date)} · ${esc(d.source.label)}</span><div>${esc(d.what)}</div><div class="meta">${esc(d.priority.reasons.join('. '))}.</div></li>`).join('') || `<li class="meta">${note}</li>`}</ul></div>`;
    };
    return `<h1 class="view-title">Briefing</h1><p class="lead">What has been analysed, ordered by how much it is likely to matter. Open any item for the full picture.</p>
      ${group('Major', 'None recorded.')}${group('Context', 'None recorded.')}${group('Low relevance', 'None recorded.')}`;
  };

  V.assets = function (ctx) {
    return `<h1 class="view-title">Cross-asset map</h1><p class="lead">Pressures from your recorded developments. They are listed, not added up into a score, because forces of different size cannot be netted honestly.</p>
      <div class="cols">${MI.ASSETS.map(a => {
        const hits = ctx.devs.slice(0, 30).flatMap(d => d.impacts.filter(i => i.asset === a.id).map(i => ({ d, i }))).slice(0, 5);
        const r = ctx.data[a.series], last = r && r[r.length - 1];
        return `<div class="box"><h3>${esc(a.label)}</h3><div class="meta">${last ? `${esc(last.value)} on ${esc(last.date)} (${esc(last.source)})${a.id === 'usd' ? ', broad index' : ''}` : 'No reading loaded'}</div>
          <ul class="plain">${hits.map(({ d, i }) => `<li>${impactDir(i)} <span class="meta">${esc(i.order)}</span><div>${esc(i.why)}</div>${devLink(d)}</li>`).join('') || '<li class="meta">No recorded development affects this.</li>'}</ul></div>`;
      }).join('')}</div>
      <h2 class="q">How these markets are linked</h2><div class="box"><ul class="plain">
        <li><strong>Real yields → Gold:</strong> gold pays no income, so higher inflation-adjusted yields usually make it less attractive.</li>
        <li><strong>US yields → Dollar:</strong> higher yields than elsewhere tend to attract money into dollars.</li>
        <li><strong>Dollar → Commodities and emerging markets:</strong> a stronger dollar makes them costlier for non-US buyers and can pull capital home.</li>
        <li><strong>Oil → India:</strong> India imports most of its crude, so dearer oil affects its inflation, rupee and bond yields.</li>
        <li><strong>Liquidity → Equities and Bitcoin:</strong> easier money usually raises appetite for risk.</li></ul>
        <p class="meta">These are usual relationships, and they can break. See Conflicting signals.</p></div>`;
  };

  V.watch = function (ctx) {
    const rows = ctx.devs.slice(0, 15).filter(d => d.scenarios.length);
    const upcoming = ctx.devs.flatMap(d => d.upcoming.map(u => ({ u, d }))).slice(0, 15);
    return `<h1 class="view-title">What to monitor</h1><p class="lead">Each active interpretation and whether later evidence supports it.</p>
      ${upcoming.length ? `<div class="box"><h3>Upcoming events mentioned in sources</h3><ul class="plain">${upcoming.map(({ u, d }) => `<li>${esc(u.what)} <span class="meta">${esc(u.when)}</span> · ${devLink(d)}</li>`).join('')}</ul></div>` : ''}
      ${rows.map(d => `<div class="box"><h3>${devLink(d)}</h3><ul class="plain">${d.scenarios.map((s, n) => `<li><strong>${esc(s.name)}:</strong> ${tally(s, d, ctx, `${d.id}:${n}`)}<div class="meta">Watch: ${esc(s.confirm.map(x => x.text).join('; '))}</div></li>`).join('')}</ul></div>`).join('') || empty(NOTHING)}`;
  };

  V.conflicts = function (ctx) {
    const market = E.marketConflicts(ctx.data);
    const stories = E.narrativeConflicts(ctx.devs);
    const stated = ctx.devs.flatMap(d => d.conflicts.map(c => ({ c, d }))).slice(0, 10);
    const sup = d => { const s = E.support(d); return `${s.verified} of ${s.total} facts found in source`; };
    return `<h1 class="view-title">Conflicting signals</h1><p class="lead">Places where data, markets or narratives point in different directions.</p>
      <h2 class="q">Market readings</h2>${market.map(m => `<div class="box"><h3>${esc(m.title)}</h3><p>${esc(m.usual)}</p><ul class="plain">${m.evidence.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p>Possible explanations (not established): ${esc(m.reason)}</p></div>`).join('') || empty('No unusual combinations in the loaded readings. This check needs data for both sides of a relationship.')}
      <h2 class="q">Developments pulling opposite ways</h2>${stories.map(s => {
        const a = E.support(s.up).verified, b = E.support(s.down).verified;
        return `<div class="box"><h3>${esc(assetName(s.asset))}</h3><p>▲ ${devLink(s.up)} <span class="meta">${day(s.up.date)} · ${sup(s.up)}</span></p><p>▼ ${devLink(s.down)} <span class="meta">${day(s.down.date)} · ${sup(s.down)}</span></p>
          <p>${a === b ? 'Neither side has more quoted support. Watch which one the price follows.' : `The ${a > b ? 'upward' : 'downward'} side has more quoted support. That measures documentation, not which force is bigger.`}</p></div>`;
      }).join('') || empty('No opposing pressures on the same asset among recorded developments.')}
      ${stated.length ? `<h2 class="q">Tensions noted within sources</h2>${stated.map(({ c, d }) => `<div class="box"><p>${devLink(d)}</p><p>${esc(c.sideA)} <strong>versus</strong> ${esc(c.sideB)}</p><p>${esc(c.reason)} Better supported: ${esc(c.stronger)}</p></div>`).join('')}` : ''}`;
  };

  V.timeline = function (ctx) {
    const themes = [...new Set(ctx.devs.map(d => d.framework))];
    const shown = ctx.devs.filter(d => !ctx.theme || d.framework === ctx.theme);
    return `<h1 class="view-title">Timeline</h1><p class="lead">Follow how a story and its expectations develop. Stored in this browser only; export to keep a copy.</p>
      <div class="row"><select class="field" id="themeFilter" aria-label="Filter by theme"><option value="">All themes</option>${themes.map(t => `<option value="${esc(t)}"${ctx.theme === t ? ' selected' : ''}>${esc(MI.FRAMEWORKS[t].label)}</option>`).join('')}</select>
        <button class="btn" data-export>Export</button><button class="btn" data-import>Import</button><button class="btn" data-clear>Clear all</button></div>
      <div class="box"><ul class="plain">${[...shown].sort((a, b) => b.date.localeCompare(a.date)).map(d => `<li><span class="meta">${day(d.date)}</span> ${level(d)} ${devLink(d)}
        <div class="meta">${esc(MI.FRAMEWORKS[d.framework].label)}${d.expectations.map(x => ` · ${esc(x.indicator)}: actual ${esc(x.actual)}, forecast ${esc(x.forecast || 'n/a')}`).join('')}</div>
        <div class="meta">${E.related(d, ctx.devs, 3).filter(o => o.date < d.date).map(o => `↳ follows ${devLink(o)}`).join(' ')}</div></li>`).join('') || '<li>Nothing recorded.</li>'}</ul></div>`;
  };

  V.data = function (ctx) {
    return `<h1 class="view-title">Market data</h1><p class="lead">Official US series come from FRED (Federal Reserve Bank of St. Louis), usually with at least a day’s delay. Gold and Nifty have no free official feed here, so enter readings with their source.</p>
      <div class="row"><button class="btn btn-primary" data-refresh>Refresh official data</button></div>
      <div class="box scroll"><table class="grid"><tr><th>Series</th><th>Latest</th><th>Previous</th><th>Date</th><th>Source</th></tr>${MI.SERIES.map(s => {
        const o = ctx.data[s.key] || [], a = o[o.length - 1], b = o[o.length - 2];
        return `<tr><td>${esc(s.label)}</td><td>${a ? esc(a.value) : '—'}</td><td>${b ? esc(b.value) : '—'}</td><td>${a ? esc(a.date) : '—'}</td><td>${a ? esc(a.source) : 'Not loaded'}</td></tr>`;
      }).join('')}</table></div>
      <form class="box row" id="readingForm"><h3>Add a reading</h3>
        <select class="field" name="key">${MI.SERIES.map(s => `<option value="${s.key}">${esc(s.label)}</option>`).join('')}</select>
        <input class="field" name="value" type="number" step="any" placeholder="Value" required><input class="field" name="date" type="date" required>
        <input class="field" name="source" placeholder="Source" required><button class="btn">Add</button></form>`;
  };

  V.settings = function (ctx) {
    const S = MI.services, k = S.keys();
    const field = (n, label, where) => `<p><label><strong>${label}</strong> <span class="meta">${where}</span><br>
      <input class="field" type="password" name="${n}" value="${esc(k[n] || '')}" autocomplete="off" style="width:min(520px,100%)"></label>
      ${S.proxy[n] ? tag('verified', 'Provided by local server') : ''}</p>`;
    return `<h1 class="view-title">Settings</h1><p class="lead">Without keys the terminal still works with pasted and uploaded text, using rule-based analysis.</p>
      <form class="box" id="keyForm">${field('groq', 'Groq API key', 'AI analysis and assistant · console.groq.com/keys')}
        ${field('news', 'newsdata.io API key', 'Live news search · newsdata.io')}
        ${field('fred', 'FRED API key', 'Official data · fredaccount.stlouisfed.org/apikeys')}
        <p class="meta">Keys entered here are stored unencrypted in this browser. Do not do this on a shared computer. FRED may refuse direct browser requests; if refresh fails, run the included local server.</p>
        <button class="btn btn-primary">Save</button></form>
      <div class="box"><p>With AI analysis on, the text you analyse is sent to Groq. Do not submit confidential material you are not allowed to share.</p></div>`;
  };

  MI.views = V;
})();
