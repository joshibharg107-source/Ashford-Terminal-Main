#!/usr/bin/env node
/* Optional local server: serves the terminal and keeps API keys out of the
   browser. Node 18+, no dependencies.   node server/server.js */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');

try {
  fs.readFileSync(path.join(root, '.env'), 'utf8').split('\n').forEach(line => {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  });
} catch (e) { /* no .env file */ }

const PORT = +process.env.PORT || 8080;
const HOST = '127.0.0.1'; // local only: the proxy has no login, so do not expose it
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const json = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };

async function forward(res, url, opts) {
  try {
    const r = await fetch(url, Object.assign({ signal: AbortSignal.timeout(60000) }, opts));
    json(res, r.status, await r.text());
  } catch (e) { json(res, 502, { error: { message: 'Upstream request failed' } }); }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  // reject other hostnames and cross-origin pages trying to spend your keys
  const host = String(req.headers.host || '');
  if (![`localhost:${PORT}`, `127.0.0.1:${PORT}`].includes(host)) return json(res, 403, { error: 'Forbidden host' });
  if (req.headers.origin && req.headers.origin !== `http://${host}`) return json(res, 403, { error: 'Forbidden origin' });

  if (url.pathname === '/api/health') {
    return json(res, 200, { groq: !!process.env.GROQ_API_KEY, news: !!process.env.NEWSDATA_API_KEY, fred: !!process.env.FRED_API_KEY });
  }
  if (url.pathname === '/api/news') {
    const q = new URLSearchParams({ apikey: process.env.NEWSDATA_API_KEY || '', q: (url.searchParams.get('q') || '').slice(0, 100), category: 'business,politics', language: 'en', size: '10' });
    return forward(res, `https://newsdata.io/api/1/latest?${q}`);
  }
  if (url.pathname === '/api/fred') {
    const id = url.searchParams.get('series_id') || '';
    if (!/^[A-Z0-9]{2,30}$/.test(id)) return json(res, 400, { error: 'Bad series id' });
    const q = new URLSearchParams({ series_id: id, api_key: process.env.FRED_API_KEY || '', file_type: 'json', sort_order: 'desc', limit: '30' });
    const units = url.searchParams.get('units');
    if (['pc1', 'chg'].includes(units)) q.set('units', units);
    return forward(res, `https://api.stlouisfed.org/fred/series/observations?${q}`);
  }
  if (url.pathname === '/api/groq' && req.method === 'POST') {
    if (!/^application\/json/.test(req.headers['content-type'] || '')) return json(res, 415, { error: 'JSON only' });
    let body = '';
    req.on('data', c => { body += c; if (body.length > 100000) req.destroy(); });
    req.on('end', () => forward(res, 'https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST', body, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.GROQ_API_KEY || ''}` }
    }));
    return;
  }

  // static files: only the page and its assets, never .env or server code
  let p;
  try { p = decodeURIComponent(url.pathname); } catch (e) { return json(res, 400, { error: 'Bad path' }); }
  if (p === '/') p = '/index.html';
  const file = path.join(root, p);
  const allowed = file === path.join(root, 'index.html') || ['assets', 'js'].some(d => file.startsWith(path.join(root, d) + path.sep));
  if (!allowed || !TYPES[path.extname(file)]) return json(res, 404, { error: 'Not found' });
  fs.readFile(file, (err, data) => {
    if (err) return json(res, 404, { error: 'Not found' });
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)], 'X-Content-Type-Options': 'nosniff' });
    res.end(data);
  });
});

server.listen(PORT, HOST, () => console.log(`Ashford Terminal on http://localhost:${PORT}`));
