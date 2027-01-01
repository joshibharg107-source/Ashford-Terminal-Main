/* Configuration. No API keys live in source: they come from the local server's
   .env file, or from the Settings view (stored only in this browser). */
'use strict';
var MI = typeof MI !== 'undefined' ? MI : {};

MI.CONFIG = {
  GROQ_URL: 'https://api.groq.com/openai/v1/chat/completions',
  GROQ_MODEL: 'openai/gpt-oss-120b',
  NEWS_URL: 'https://newsdata.io/api/1/latest',
  NEWS_CATEGORY: 'business,politics',
  FRED_URL: 'https://api.stlouisfed.org/fred/series/observations',
  SOURCE_CHAR_CAP: 8000,   // keeps one request inside a free-tier token budget
  MAX_DEVELOPMENTS: 4,     // per analysis
  MAX_STORED: 200
};

MI.ASSETS = [
  { id: 'gold',    label: 'Gold',              series: 'gold' },
  { id: 'usd',     label: 'US Dollar',         series: 'usd' },
  { id: 'ust',     label: 'US Treasury yields', series: 'y10' },
  { id: 'useq',    label: 'US Equities',       series: 'spx' },
  { id: 'oil',     label: 'Oil',               series: 'brent' },
  { id: 'btc',     label: 'Bitcoin',           series: 'btc' },
  { id: 'nifty',   label: 'Nifty 50',          series: 'nifty' },
  { id: 'inr',     label: 'Indian Rupee',      series: 'usdinr' },
  { id: 'indbond', label: 'India govt yields', series: 'in10y' }
];

/* fred: FRED series id (null = no free official feed; enter readings by hand). */
MI.SERIES = [
  { key: 'fed',    label: 'Fed funds rate',        fred: 'DFF',          unit: '%' },
  { key: 'cpi',    label: 'US CPI (y/y)',          fred: 'CPIAUCSL',     unit: '%', transform: 'pc1' },
  { key: 'corecpi',label: 'US core CPI (y/y)',     fred: 'CPILFESL',     unit: '%', transform: 'pc1' },
  { key: 'ppi',    label: 'US PPI (y/y)',          fred: 'PPIFIS',       unit: '%', transform: 'pc1' },
  { key: 'unemp',  label: 'US unemployment rate',  fred: 'UNRATE',       unit: '%' },
  { key: 'nfp',    label: 'US payrolls change (000s)', fred: 'PAYEMS',   unit: 'K', transform: 'chg' },
  { key: 'y2',     label: 'US 2Y yield',           fred: 'DGS2',         unit: '%' },
  { key: 'y10',    label: 'US 10Y yield',          fred: 'DGS10',        unit: '%' },
  { key: 'real10', label: 'US 10Y real yield',     fred: 'DFII10',       unit: '%' },
  { key: 'bei10',  label: 'US 10Y breakeven',      fred: 'T10YIE',       unit: '%' },
  { key: 'usd',    label: 'Broad dollar index (not DXY)', fred: 'DTWEXBGS', unit: '' },
  { key: 'wti',    label: 'WTI crude',             fred: 'DCOILWTICO',   unit: '$' },
  { key: 'brent',  label: 'Brent crude',           fred: 'DCOILBRENTEU', unit: '$' },
  { key: 'vix',    label: 'VIX',                   fred: 'VIXCLS',       unit: '' },
  { key: 'spx',    label: 'S&P 500',               fred: 'SP500',        unit: '' },
  { key: 'btc',    label: 'Bitcoin (Coinbase)',    fred: 'CBBTCUSD',     unit: '$' },
  { key: 'usdinr', label: 'USD/INR',               fred: 'DEXINUS',      unit: '' },
  { key: 'in10y',  label: 'India long-term yield (monthly)', fred: 'INDIRLTLT01STM', unit: '%' },
  { key: 'gold',   label: 'Gold',                  fred: null,           unit: '$' },
  { key: 'nifty',  label: 'Nifty 50',              fred: null,           unit: '' }
];

if (typeof module !== 'undefined') module.exports = MI;
