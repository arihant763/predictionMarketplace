const express = require('express');
const db = require('../db');
const { authMiddleware } = require('../middleware/auth');
const { getStockQuote, getStockHistory } = require('../services/stockDataService');

const router = express.Router();

/**
 * Helper to update stock price in DB
 */
function updateStockInDB(symbol, quote) {
  try {
    db.prepare(`
      UPDATE stocks 
      SET current_price = ?, price_change = ?, price_change_percent = ?, updated_at = ? 
      WHERE symbol = ?
    `).run(quote.price, quote.change, quote.changePercent, quote.updatedAt, symbol.toUpperCase());
  } catch (err) {
    console.error(`Failed to update DB for ${symbol}:`, err.message);
  }
}

// Get all stocks
router.get('/', async (req, res) => {
  try {
    const stocks = db.prepare(`
      SELECT id, symbol, name, sector, current_price, price_change, price_change_percent, updated_at
      FROM stocks
      ORDER BY symbol
    `).all();
    
    // Attempt to update prices for all stocks (will be fast if cached)
    const stocksWithRealPrices = await Promise.all(stocks.map(async (stock) => {
      try {
        const quote = await getStockQuote(stock.symbol);
        updateStockInDB(stock.symbol, quote);
        
        return {
          ...stock,
          current_price: quote.price,
          price_change: quote.change,
          price_change_percent: quote.changePercent,
          updated_at: quote.updatedAt
        };
      } catch (err) {
        // Fallback to DB price if API fails
        return stock;
      }
    }));
    
    // Get prediction counts for each stock
    const stocksWithStats = stocksWithRealPrices.map(stock => {
      const stats = db.prepare(`
        SELECT 
          COUNT(*) as prediction_count,
          SUM(CASE WHEN direction = 'BULL' THEN 1 ELSE 0 END) as bull_count,
          SUM(CASE WHEN direction = 'BEAR' THEN 1 ELSE 0 END) as bear_count
        FROM predictions WHERE stock_id = ?
      `).get(stock.id);
      
      return { ...stock, ...stats };
    });
    
    res.json(stocksWithStats);
  } catch (error) {
    console.error('Get stocks error:', error);
    res.status(500).json({ error: 'Failed to get stocks' });
  }
});

// Get stock by symbol
router.get('/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    
    const stock = db.prepare(`
      SELECT id, symbol, name, sector, current_price, price_change, price_change_percent, updated_at
      FROM stocks WHERE symbol = ?
    `).get(symbol.toUpperCase());
    
    if (!stock) {
      return res.status(404).json({ error: 'Stock not found' });
    }
    
    // Attempt to get fresh price
    let currentStockData = stock;
    try {
      const quote = await getStockQuote(symbol.toUpperCase());
      updateStockInDB(symbol.toUpperCase(), quote);
      currentStockData = {
        ...stock,
        current_price: quote.price,
        price_change: quote.change,
        price_change_percent: quote.changePercent,
        updated_at: quote.updatedAt
      };
    } catch (err) {
      console.warn(`Could not refresh price for ${symbol}, using DB value.`);
    }
    
    // Get prediction stats
    const stats = db.prepare(`
      SELECT 
        COUNT(*) as total_predictions,
        SUM(CASE WHEN direction = 'BULL' THEN 1 ELSE 0 END) as bull_predictions,
        SUM(CASE WHEN direction = 'BEAR' THEN 1 ELSE 0 END) as bear_predictions,
        SUM(CASE WHEN direction = 'NEUTRAL' THEN 1 ELSE 0 END) as neutral_predictions
      FROM predictions WHERE stock_id = ?
    `).get(stock.id);
    
    // Get recent predictions
    const recentPredictions = db.prepare(`
      SELECT p.*, u.name as user_name
      FROM predictions p
      JOIN users u ON p.user_id = u.id
      WHERE p.stock_id = ?
      ORDER BY p.created_at DESC
      LIMIT 10
    `).all(stock.id);
    
    res.json({
      ...currentStockData,
      stats,
      recentPredictions
    });
  } catch (error) {
    console.error('Get stock error:', error);
    res.status(500).json({ error: 'Failed to get stock' });
  }
});

// Get stock price history (real data from Yahoo Finance)
router.get('/:symbol/history', async (req, res) => {
  try {
    const { symbol } = req.params;
    const { period = '1M' } = req.query;
    
    const stock = db.prepare('SELECT * FROM stocks WHERE symbol = ?').get(symbol.toUpperCase());
    
    if (!stock) {
      return res.status(404).json({ error: 'Stock not found' });
    }
    
    const history = await getStockHistory(symbol.toUpperCase(), period);
    
    res.json({ symbol, period, history });
  } catch (error) {
    console.error('Get stock history error:', error);
    res.status(500).json({ error: 'Failed to get stock history' });
  }
});

module.exports = router;
