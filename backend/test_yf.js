const pkg = require('yahoo-finance2');
let yahooFinance;

if (pkg.YahooFinance) {
  yahooFinance = new pkg.YahooFinance();
} else if (pkg.default) {
  yahooFinance = pkg.default;
} else {
  yahooFinance = pkg;
}

async function test() {
  const symbol = 'AAPL';
  const queryOptions = { period1: '2023-01-01', interval: '1d' };
  
  console.log('Testing yahooFinance.historical...');
  try {
    const res = await yahooFinance.historical(symbol, queryOptions);
    console.log('historical result type:', Array.isArray(res) ? 'Array' : typeof res);
    if (Array.isArray(res) && res.length > 0) {
        console.log('Sample quote:', res[0]);
    }
  } catch (e) {
    console.error('historical failed:', e.message);
  }

  console.log('\nTesting yahooFinance.chart...');
  try {
    const res = await yahooFinance.chart(symbol, queryOptions);
    console.log('chart result keys:', Object.keys(res));
    if (res.quotes) console.log('chart has .quotes');
  } catch (e) {
    console.error('chart failed:', e.message);
  }
}

test();
