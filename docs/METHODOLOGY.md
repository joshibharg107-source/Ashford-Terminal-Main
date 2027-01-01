# How the terminal reaches its conclusions

## Evidence labels
| Label | Meaning |
|---|---|
| Found in source | The quoted wording, and any figures in the statement, appear in the text you supplied. It does not show that the source is correct. |
| Not verified | The quote could not be matched. Treat as unsupported. |
| FRED | Official series from the Federal Reserve Bank of St. Louis. |
| AI interpretation | Written by the language model. |
| Rule-based framework | A standard economic mechanism from `js/frameworks.js`, not specific evidence about this event. |
| Assumption / Entered by you | Inferred, or typed in by the reader. |

The AI's mechanisms, asset effects and scenarios are interpretation and are **not** verified against the source.

## Guards against invented data
- A forecast, previous or actual figure from the AI is discarded if that number is not in the source. The check matches numbers, not their role, so read the source line before relying on it.
- Historical comparisons can only cite developments already on your timeline.
- No probabilities, confidence scores or composite gauges are produced.
- With no forecast available, no surprise is claimed.

## Priority
- **Major:** a top-tier release or institution, plus a surprise against forecast or a second supporting reason.
- **Context:** market-relevant but no established surprise or reach, including company news.
- **Low relevance:** none of the above.
The reasons are printed with every item.

## Confirmation tracking
When a development is recorded, the latest market readings are saved as its baseline. A signal is judged only against a reading newer than that baseline: *Observed*, *Moved the other way*, *No clear move* or *Waiting*. Signals without data are marked by hand. A move in the expected direction supports an interpretation; it does not prove the development caused it.

## Known limits
- Rule-based mode reads English keywords. It can misread negation, sarcasm and complex sentences, and only computes surprise when the figures are in the same sentence.
- Frameworks cover common US, oil, geopolitical and a few Indian cases. Other economies are deliberately left unmapped.
- No free official feed for consensus forecasts, positioning, gold or Nifty is connected.
- The dollar series is the Fed's broad index, not DXY.
