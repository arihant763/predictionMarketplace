/**
 * Stock Data Service
 * Fetches real-time stock data from Yahoo Finance public API
 */

const axios = require('axios');

// In-memory cache for stock prices
// Structure: { 'AAPL': { price: 150.25, change: 1.25, changePercent: 0.85, timestamp: 123456789 } }
const priceCache = {};
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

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
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}`;
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    });
    
    const result = response.data.chart.result[0];
    const meta = result.meta;
    
    const currentPrice = meta.regularMarketPrice;
    const previousClose = meta.previousClose;
    const priceChange = currentPrice - previousClose;
    const priceChangePercent = (priceChange / previousClose) * 100;
    
    const data = {
      price: parseFloat(currentPrice.toFixed(2)),
      change: parseFloat(priceChange.toFixed(2)),
      changePercent: parseFloat(priceChangePercent.toFixed(2)),
      updatedAt: new Date(meta.regularMarketTime * 1000).toISOString()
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
  let range = '1mo';
  let interval = '1d';
  
  if (period === '1W') { range = '5d'; interval = '1h'; }
  else if (period === '1M') { range = '1mo'; interval = '1d'; }
  else if (period === '3M') { range = '3mo'; interval = '1d'; }
  else if (period === '1Y') { range = '1y'; interval = '1wk'; }
  
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?range=${range}&interval=${interval}`;
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    });
    
    const result = response.data.chart.result[0];
    const timestamps = result.timestamp;
    const quotes = result.indicators.quote[0];
    
    const history = timestamps.map((ts, i) => ({
      date: new Date(ts * 1000).toISOString().split('T')[0],
      open: quotes.open[i] ? parseFloat(quotes.open[i].toFixed(2)) : null,
      high: quotes.high[i] ? parseFloat(quotes.high[i].toFixed(2)) : null,
      low: quotes.low[i] ? parseFloat(quotes.low[i].toFixed(2)) : null,
      close: quotes.close[i] ? parseFloat(quotes.close[i].toFixed(2)) : null,
      volume: quotes.volume[i]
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
