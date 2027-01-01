# Ashford Terminal — Market Intelligence

Ashford Capital's terminal for understanding financial developments: **what changed, why it matters and what to watch next.** It is a learning and analysis tool. It does not give signals or investment advice.

## What it answers
For each article, document or announcement: what happened, why it matters, what was expected, what changed, which assets could be affected and why, which scenarios are possible, what to monitor, and what would confirm or invalidate the reading.

| Capability | Where |
|---|---|
| News intelligence: paste, upload (.txt .md .json .docx .pdf) or live news search | Top bar |
| Market impact and cross-asset mapping (Gold, USD, Treasuries, equities, oil, Bitcoin, Nifty, rupee, Indian yields) | Analysis, Cross-asset map |
| Expectations vs actual | Analysis |
| Market context and history from your own timeline and loaded readings | Analysis |
| Scenarios with confirmation and invalidation tracking | Analysis, What to monitor |
| Priority classification with stated reasons | Briefing |
| Conflicting signals | Conflicting signals |
| Intelligence timeline with export and import | Timeline |
| Source quotes and evidence labels | Analysis |

## Run it
**Recommended (keys stay out of the browser, Node 18+, no installs):**
```bash
cp .env.example .env     # add your keys
npm start                # http://localhost:8080
```
**Without a server:** open `index.html`, then add keys under **Settings**. Pasted and uploaded text works with no keys at all, in the much simpler rule-based mode.

| Key | Used for |
|---|---|
| `GROQ_API_KEY` | AI analysis and assistant |
| `NEWSDATA_API_KEY` | Live news (free plan is delayed, summaries only) |
| `FRED_API_KEY` | Official US market and economic data |

The local server has no login and listens only on your own machine. Do not expose it to the internet as it is.

## Structure
```
index.html               Page shell
assets/css/base.css      Original Ashford styles
assets/css/intelligence.css
js/config.js             Assets, data series, settings (no keys)
js/frameworks.js         Economic transmission mechanisms
js/engine.js             Verification, classification, scenarios, tracking, conflicts
js/services.js           AI, news, FRED, files, browser storage
js/views.js              Screens
js/app.js                Actions and navigation
js/sample.js             Demo text (invented figures)
server/server.js         Optional local key proxy
tests/engine.test.js     npm test
docs/METHODOLOGY.md      Evidence rules and limits
```

## What changed from version 1
- One analysis pipeline replaces the separate dashboard boards.
- Confidence percentages, strength scores and the risk gauge were removed because they could not be explained.
- API keys are no longer in the source code. Keys committed earlier remain in git history and must be revoked.
- The timeline now saves in normal browsers. Data saved by version 1 is not migrated.

## Privacy
The timeline, readings and any keys typed into Settings are stored in your browser. With AI on, analysed text is sent to Groq.

## Checks
`npm test` covers verification, discarding of unsupported figures, headline reading, tracking and a scan for committed keys. Live Groq, newsdata.io and FRED calls have not been tested with real keys.
