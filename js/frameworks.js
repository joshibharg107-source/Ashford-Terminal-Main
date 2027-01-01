/* Transmission frameworks: standard economic mechanisms for common kinds of
   development. These are teaching frameworks, not forecasts, and the UI labels
   them that way. Effects: up | down | two-way (direction of pressure on price,
   or on yield for yield rows; "up" for USD/INR series means a weaker rupee). */
'use strict';
var MI = typeof MI !== 'undefined' ? MI : require('./config.js');

(function () {
  // [asset, direction, 'direct'|'indirect', channel]
  const e = (asset, dir, order, why) => ({ asset, dir, order, why });
  // [series key or null, 'up'|'down' or null, plain-language description]
  const s = (series, dir, text) => ({ series, dir, text });

  const FRAMEWORKS = {
    inflation_hot: {
      label: 'Inflation running hotter',
      mechanism: 'Stickier inflation makes it likelier the central bank keeps policy rates higher for longer. That lifts expected rates and yields, which raises the cost of holding non-yielding assets and lowers the present value of future profits.',
      effects: [
        e('ust','up','direct','Markets price a higher policy path, so yields reprice upward.'),
        e('usd','up','indirect','Higher US yields relative to other countries attract capital.'),
        e('gold','two-way','indirect','Higher real yields weigh on gold; demand for an inflation hedge pulls the other way.'),
        e('useq','down','indirect','A higher discount rate lowers valuations, especially for long-duration growth stocks.'),
        e('btc','down','indirect','Tighter expected liquidity usually reduces appetite for speculative assets.'),
        e('nifty','down','indirect','Higher US yields can pull foreign money out of emerging markets.'),
        e('inr','up','indirect','A stronger dollar tends to weaken the rupee (USD/INR rises).')
      ],
      drivers: [s('y2','up','US 2-year yield rises (policy path repricing)'), s('real10','up','10-year real yield rises'), s('usd','up','Dollar strengthens')],
      breaks: 'The effect fades if the surprise comes from volatile items (food, energy), or if markets already expected it.'
    },
    inflation_cool: {
      label: 'Inflation cooling',
      mechanism: 'Slower inflation gives the central bank more room to cut or to stop raising. Expected rates and yields fall, which lowers the opportunity cost of holding gold and raises the present value of future profits.',
      effects: [
        e('ust','down','direct','Markets price a lower policy path.'),
        e('usd','down','indirect','The US yield advantage narrows.'),
        e('gold','up','indirect','Lower real yields reduce the cost of holding gold.'),
        e('useq','up','indirect','A lower discount rate supports valuations, unless the cooling reflects collapsing demand.'),
        e('btc','up','indirect','Easier expected liquidity supports speculative demand.'),
        e('nifty','up','indirect','Lower US yields favour flows into emerging markets.'),
        e('inr','down','indirect','A softer dollar eases pressure on the rupee.')
      ],
      drivers: [s('y2','down','US 2-year yield falls'), s('real10','down','10-year real yield falls'), s('usd','down','Dollar weakens')],
      breaks: 'If cooling comes with sharply weaker activity, recession fear can push equities and Bitcoin down instead.'
    },
    labor_strong: {
      label: 'Labour market / growth stronger',
      mechanism: 'Strong activity supports company earnings but also wage and price pressure, so the central bank has less reason to cut. Which of the two dominates depends on whether markets are more worried about growth or about inflation.',
      effects: [
        e('ust','up','direct','Fewer rate cuts get priced.'),
        e('usd','up','indirect','Relative US strength and higher yields.'),
        e('gold','down','indirect','Higher real yields and a firmer dollar.'),
        e('useq','two-way','indirect','Better earnings outlook against a higher discount rate.'),
        e('oil','up','indirect','Stronger activity implies more fuel demand.'),
        e('nifty','two-way','indirect','Better global demand against a stronger dollar.')
      ],
      drivers: [s('y2','up','US 2-year yield rises'), s('usd','up','Dollar strengthens'), s('unemp','down','Unemployment falls')],
      breaks: 'Revisions to earlier months, or weak wage growth, can reverse the read.'
    },
    labor_weak: {
      label: 'Labour market / growth weaker',
      mechanism: 'Weak activity raises the chance of rate cuts but threatens earnings. Mild softness is often read as helpful for risk assets; a sharp deterioration is read as recession risk.',
      effects: [
        e('ust','down','direct','More rate cuts get priced and money seeks safety.'),
        e('usd','two-way','indirect','Lower yields weaken it; a global scare can strengthen it.'),
        e('gold','up','indirect','Lower real yields and safe-haven demand.'),
        e('useq','two-way','indirect','Cheaper money against weaker profits.'),
        e('oil','down','indirect','Softer fuel demand.'),
        e('btc','two-way','indirect','Easier liquidity against lower risk appetite.')
      ],
      drivers: [s('y2','down','US 2-year yield falls'), s('unemp','up','Unemployment rises'), s('vix','up','Volatility rises if recession fear builds')],
      breaks: 'One weak print distorted by weather or strikes is not a trend.'
    },
    policy_hawkish: {
      label: 'Central bank more hawkish',
      mechanism: 'A tighter expected policy path raises short-term yields and the discount rate, and drains liquidity from risk assets.',
      effects: [
        e('ust','up','direct','Short-end yields reprice first.'),
        e('usd','up','direct','Higher expected return on dollar assets.'),
        e('gold','down','indirect','Higher real yields.'),
        e('useq','down','indirect','Higher discount rate and financing cost.'),
        e('btc','down','indirect','Less liquidity.'),
        e('nifty','down','indirect','Possible foreign outflows.'),
        e('inr','up','indirect','Dollar strength weakens the rupee.')
      ],
      drivers: [s('y2','up','US 2-year yield rises'), s('usd','up','Dollar strengthens'), s('spx','down','Equities fall')],
      breaks: 'A hawkish statement that markets had already priced, or that they do not believe, moves little.'
    },
    policy_dovish: {
      label: 'Central bank more dovish',
      mechanism: 'An easier expected policy path lowers short-term yields and the discount rate, and adds liquidity.',
      effects: [
        e('ust','down','direct','Short-end yields reprice first.'),
        e('usd','down','direct','Lower expected return on dollar assets.'),
        e('gold','up','indirect','Lower real yields.'),
        e('useq','up','indirect','Lower discount rate.'),
        e('btc','up','indirect','More liquidity.'),
        e('nifty','up','indirect','Supports emerging-market flows.')
      ],
      drivers: [s('y2','down','US 2-year yield falls'), s('usd','down','Dollar weakens'), s('spx','up','Equities rise')],
      breaks: 'If the easing is a response to stress, risk assets can fall despite lower rates.'
    },
    policy_hold: {
      label: 'Central bank holds rates',
      mechanism: 'When the rate itself does not change, markets react to guidance: whether the next move now looks sooner, later or in a different direction than they had assumed.',
      effects: [ e('ust','two-way','direct','Depends on the guidance compared with what was priced.'), e('usd','two-way','indirect','Only matters for the dollar if this is the Fed or shifts rate differences.') ],
      drivers: [s(null,null,'Whether guidance changed compared with the previous statement')],
      breaks: 'A hold that was fully expected, with unchanged guidance, usually moves little.'
    },
    india_tighter: {
      label: 'India: inflation or rates higher',
      mechanism: 'Higher Indian inflation or a higher repo rate raises expected local borrowing costs, which lifts government bond yields and weighs on rate-sensitive shares.',
      effects: [ e('indbond','up','direct','Markets price a higher RBI policy path.'), e('nifty','down','indirect','Higher financing costs, especially for banks, autos and property borrowers.'), e('inr','two-way','indirect','Higher rates can attract money; higher inflation erodes the currency.') ],
      drivers: [s('in10y','up','India long-term yield rises'), s('nifty','down','Nifty falls')],
      breaks: 'A food-price spike the RBI chooses to look through may change little.'
    },
    india_easier: {
      label: 'India: inflation or rates lower',
      mechanism: 'Lower Indian inflation or a repo rate cut lowers expected local borrowing costs, which pulls government bond yields down and supports rate-sensitive shares.',
      effects: [ e('indbond','down','direct','Markets price a lower RBI policy path.'), e('nifty','up','indirect','Cheaper credit for companies and households.'), e('inr','two-way','indirect','A smaller rate advantage weighs; better growth prospects can help.') ],
      drivers: [s('in10y','down','India long-term yield falls'), s('nifty','up','Nifty rises')],
      breaks: 'If the cut responds to a sharp slowdown, shares can fall anyway.'
    },
    india_growth: {
      label: 'India: growth stronger',
      mechanism: 'Faster growth supports company earnings, but can leave the RBI less room to cut.',
      effects: [ e('nifty','up','indirect','Better earnings outlook.'), e('indbond','two-way','indirect','Fewer expected cuts against healthier public finances.') ],
      drivers: [s('nifty','up','Nifty rises')],
      breaks: 'One strong quarter driven by statistical effects may not repeat.'
    },
    oil_supply_shock: {
      label: 'Oil supply disrupted or cut',
      mechanism: 'Less supply raises the oil price. Fuel costs feed inflation and squeeze consumers and energy importers, which complicates rate cuts.',
      effects: [
        e('oil','up','direct','Tighter physical supply.'),
        e('ust','up','indirect','Higher inflation expectations.'),
        e('useq','down','indirect','Higher costs and less consumer spending; energy producers can gain.'),
        e('nifty','down','indirect','India imports most of its crude, so costs and the trade deficit rise.'),
        e('inr','up','indirect','A larger import bill weakens the rupee.'),
        e('indbond','up','indirect','Imported inflation pushes Indian yields up.'),
        e('gold','two-way','indirect','Hedge demand against higher rates.')
      ],
      drivers: [s('brent','up','Brent rises and holds'), s('bei10','up','Inflation expectations rise'), s('usdinr','up','Rupee weakens')],
      breaks: 'Spare capacity, stock releases or weak demand can offset the disruption quickly.'
    },
    oil_supply_glut: {
      label: 'Oil supply rising or demand falling',
      mechanism: 'Cheaper oil lowers inflation pressure and helps importers, though a fall caused by weak demand also signals a slowing economy.',
      effects: [
        e('oil','down','direct','Supply exceeds demand.'),
        e('ust','down','indirect','Lower inflation expectations.'),
        e('nifty','up','indirect','Lower import bill for India.'),
        e('inr','down','indirect','Smaller trade deficit supports the rupee.'),
        e('indbond','down','indirect','Less imported inflation.')
      ],
      drivers: [s('brent','down','Brent falls'), s('bei10','down','Inflation expectations fall')],
      breaks: 'Producer cuts or a geopolitical disruption can reverse the move.'
    },
    geopolitical_escalation: {
      label: 'Geopolitical escalation',
      mechanism: 'Uncertainty raises demand for safe assets and a premium on commodities whose supply could be interrupted.',
      effects: [
        e('gold','up','direct','Safe-haven demand.'),
        e('oil','up','direct','Risk premium if producers or shipping routes are involved.'),
        e('usd','up','indirect','Demand for dollar liquidity.'),
        e('useq','down','indirect','Lower risk appetite.'),
        e('btc','two-way','indirect','Has traded both as a risk asset and as an alternative store of value.'),
        e('nifty','down','indirect','Risk-off flows and costlier oil.')
      ],
      drivers: [s('vix','up','Volatility rises'), s('brent','up','Brent rises'), s('gold','up','Gold rises')],
      breaks: 'These moves often unwind if the conflict does not spread or disrupt supply.'
    },
    geopolitical_easing: {
      label: 'Geopolitical tension easing',
      mechanism: 'Safe-haven and supply-risk premiums shrink and risk appetite recovers.',
      effects: [
        e('gold','down','direct','Less safe-haven demand.'),
        e('oil','down','direct','Smaller supply-risk premium.'),
        e('useq','up','indirect','Better risk appetite.'),
        e('nifty','up','indirect','Risk-on flows and cheaper oil.')
      ],
      drivers: [s('vix','down','Volatility falls'), s('brent','down','Brent falls')],
      breaks: 'A ceasefire or deal that is not implemented restores the premium.'
    },
    tariffs: {
      label: 'Tariffs or trade restrictions',
      mechanism: 'Trade barriers raise import costs and disrupt supply chains: upward pressure on prices and downward pressure on growth at the same time.',
      effects: [
        e('useq','down','direct','Margin pressure and retaliation risk.'),
        e('ust','two-way','indirect','Inflation risk lifts yields; growth risk lowers them.'),
        e('usd','two-way','indirect','Depends on retaliation and on which economy is hurt more.'),
        e('gold','up','indirect','Policy uncertainty.'),
        e('nifty','two-way','indirect','Depends on whether India is targeted or gains diverted trade.')
      ],
      drivers: [s('vix','up','Volatility rises'), s('bei10','up','Inflation expectations rise')],
      breaks: 'Exemptions, delays or negotiations can remove most of the effect.'
    },
    crypto_specific: {
      label: 'Crypto-specific development',
      mechanism: 'Regulation, fund flows or exchange events change who can hold crypto and how easily, which moves demand independently of the macro picture.',
      effects: [ e('btc','two-way','direct','Direction depends on whether access and confidence improve or worsen.') ],
      drivers: [s('btc',null,'Bitcoin price response and whether it holds')],
      breaks: 'Macro liquidity conditions can swamp crypto-specific news.'
    },
    corporate: {
      label: 'Company or sector news',
      mechanism: 'Affects expected earnings of particular companies. It moves a whole market only if the company is very large in the index or signals a sector-wide change.',
      effects: [ e('useq','two-way','indirect','Index impact depends on the company’s weight and read-across.') ],
      drivers: [s('spx',null,'Whether the wider index moves or only the company')],
      breaks: 'Company-specific causes do not carry to the rest of the market.'
    },
    other: {
      label: 'No standard framework matched',
      mechanism: 'No standard transmission channel was identified from the text, so no asset effects are asserted.',
      effects: [], drivers: [], breaks: ''
    }
  };

  MI.FRAMEWORKS = FRAMEWORKS;
  if (typeof module !== 'undefined') module.exports = MI;
})();
