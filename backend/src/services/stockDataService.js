/**
 * Stock Data Service
 * Fetches real-time stock data using the yahoo-finance2 library
 */

// Robust import for yahoo-finance2
const pkg = require('yahoo-finance2');
let yahooFinance;

if (pkg.YahooFinance) {
  yahooFinance = new pkg.YahooFinance();
} else if (pkg.default) {
  // CommonJS default export is often the class itself in this version
  try {
    yahooFinance = new pkg.default();
  } catch (e) {
    // If it's not a constructor, it might be the instance already (unlikely given error)
    yahooFinance = pkg.default;
  }
} else {
  yahooFinance = pkg;
}

// Ensure suppressNotices is called only if it exists
if (yahooFinance && typeof yahooFinance.suppressNotices === 'function') {
  yahooFinance.suppressNotices(['yahooSurvey']);
}

// Suppress console warnings from yahoo-finance2 about logger
// Suppress console warnings if needed (removed invalid call)

// In-memory cache for stock prices
// Structure: { 'AAPL': { price: 150.25, change: 1.25, changePercent: 0.85, timestamp: 123456789 } }
const priceCache = {};
const CACHE_TTL = 2 * 1000; // 2 seconds

/**
 * Fetch real-time stock data for a given symbol
 */
async function getStockQuote(symbol) {
  const now = Date.now();
  
  // Return cached value if fresh
  if (priceCache[symbol] && (now - priceCache[symbol].timestamp < CACHE_TTL)) {
    return priceCache[symbol].data;
  }
  
  try {
    const quote = await yahooFinance.quoteSummary(symbol, { modules: ['price'] });
    
    if (!quote || !quote.price) {
      throw new Error(`No price data found for ${symbol}`);
    }

    const priceData = quote.price;
    const currentPrice = priceData.regularMarketPrice;
    // previousClose might be undefined if not available, fallback to regularMarketOpen or currentPrice
    const previousClose = priceData.regularMarketPreviousClose || priceData.regularMarketOpen || currentPrice;
    
    const priceChange = currentPrice - previousClose;
    const priceChangePercent = previousClose !== 0 ? (priceChange / previousClose) * 100 : 0;
    
    const data = {
      price: parseFloat(currentPrice.toFixed(2)),
      change: parseFloat(priceChange.toFixed(2)),
      changePercent: parseFloat(priceChangePercent.toFixed(2)),
      updatedAt: new Date().toISOString()
    };
    
    // Store in cache
    priceCache[symbol] = {
      timestamp: now,
      data: data
    };
    
    return data;
  } catch (error) {
    console.error(`Error fetching stock quote for ${symbol}:`, error.message);
    
    // Fallback to cache if available, even if stale
    if (priceCache[symbol]) {
      return priceCache[symbol].data;
    }
    
    throw new Error(`Could not fetch stock data for ${symbol}`);
  }
}

/**
 * Fetch historical data for a given symbol
 */
async function getStockHistory(symbol, period = '1M') {
  // Map our period to Yahoo Finance range/interval
  let period1; // Start date
  const period2 = new Date(); // Now
  let interval = '1d';
  
  const now = new Date();
  
  if (period === '5m') {
    period1 = new Date(now.getTime() - 5 * 60 * 1000); // 5 minutes ago
    interval = '1m';
  } else if (period === '15m') {
    period1 = new Date(now.getTime() - 15 * 60 * 1000); // 15 minutes ago
    interval = '1m';
  } else if (period === '20m') {
    period1 = new Date(now.getTime() - 20 * 60 * 1000); // 20 minutes ago
    interval = '1m';
  } else if (period === '1W') {
    period1 = new Date(now.setDate(now.getDate() - 7));
    interval = '15m'; // More granular for 1 week
  } else if (period === '1M') {
    period1 = new Date(now.setMonth(now.getMonth() - 1));
    interval = '1d';
  } else if (period === '3M') {
    period1 = new Date(now.setMonth(now.getMonth() - 3));
    interval = '1d';
  } else if (period === '1Y') {
    period1 = new Date(now.setFullYear(now.getFullYear() - 1));
    interval = '1wk';
  } else {
    // Default 1M
    period1 = new Date(now.setMonth(now.getMonth() - 1));
  }
  
  try {
    const queryOptions = { period1, period2, interval };
    // Use historical() to get clean OHLC data instead of raw chart()
    const result = await yahooFinance.historical(symbol, queryOptions);
    
    if (!Array.isArray(result) || result.length === 0) {
      throw new Error(`No historical data found for ${symbol}`);
    }

    const history = result.map(quote => ({
      date: quote.date.toISOString().split('T')[0],
      open: quote.open ? parseFloat(quote.open.toFixed(2)) : null,
      high: quote.high ? parseFloat(quote.high.toFixed(2)) : null,
      low: quote.low ? parseFloat(quote.low.toFixed(2)) : null,
      close: quote.close ? parseFloat(quote.close.toFixed(2)) : null,
      volume: quote.volume
    })).filter(day => day.close !== null);
    
    return history;
  } catch (error) {
    console.error(`Error fetching stock history for ${symbol}:`, error.message);
    throw new Error(`Could not fetch historical data for ${symbol}`);
  }
}

module.exports = {
  getStockQuote,
  getStockHistory
};
