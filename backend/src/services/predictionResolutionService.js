const db = require('../db');
const { v4: uuidv4 } = require('uuid');
const stockDataService = require('./stockDataService');

let resolutionInterval;

/**
 * Start the background service to resolve predictions
 */
function startResolutionLoop() {
  if (resolutionInterval) clearInterval(resolutionInterval);
  
  console.log('🔄 Prediction resolution service started...');
  
  resolutionInterval = setInterval(async () => {
    try {
      resolvePredictions();
    } catch (error) {
      console.error('Resolution loop error:', error);
    }
  }, 2000); // Check every 2 seconds matching the stock update interval
}

/**
 * Core logic to check and resolve predictions
 */
async function resolvePredictions() {
  // 1. Get all PENDING predictions
  const pendingPredictions = db.prepare(`
    SELECT p.*, s.symbol 
    FROM predictions p 
    JOIN stocks s ON p.stock_id = s.id 
    WHERE p.status = 'PENDING'
  `).all();
  
  if (pendingPredictions.length === 0) return;
  
  // Group by symbol to batch price fetches
  const predictionsBySymbol = {};
  pendingPredictions.forEach(pred => {
    if (!predictionsBySymbol[pred.symbol]) {
      predictionsBySymbol[pred.symbol] = [];
    }
    predictionsBySymbol[pred.symbol].push(pred);
  });
  
  // 2. Process each stock
  for (const symbol in predictionsBySymbol) {
    try {
      // Get current price (will use cache if available)
      const stockData = await stockDataService.getStockQuote(symbol);
      const currentPrice = stockData.price;
      
      const predictions = predictionsBySymbol[symbol];
      
      for (const prediction of predictions) {
        if (!prediction.target_price) continue;
        
        let won = false;
        
        // 3. Check winning conditions
        if (prediction.direction === 'BULL') {
          // Bull wins if price goes ABOVE or EQUAL to target
          if (currentPrice >= prediction.target_price) {
            won = true;
          }
        } else if (prediction.direction === 'BEAR') {
          // Bear wins if price goes BELOW or EQUAL to target
          if (currentPrice <= prediction.target_price) {
            won = true;
          }
        }
        
        if (won) {
          resolveAsWin(prediction, currentPrice);
        }
      }
    } catch (error) {
      console.error(`Error checking predictions for ${symbol}:`, error.message);
    }
  }
}

/**
 * Handle winning prediction logic (DB updates)
 */
function resolveAsWin(prediction, currentPrice) {
  console.log(`🏆 Prediction ${prediction.id} WON! ${prediction.symbol} reached ${currentPrice} (Target: ${prediction.target_price})`);
  
  db.transaction(() => {
    // 1. Update prediction status
    db.prepare(`
      UPDATE predictions 
      SET status = 'WON', resolved_at = CURRENT_TIMESTAMP, actual_result = ? 
      WHERE id = ?
    `).run(currentPrice, prediction.id);
    
    // 2. Credit user wallet
    db.prepare(`
      UPDATE users 
      SET balance = balance + ? 
      WHERE id = ?
    `).run(prediction.potential_payout, prediction.user_id);
    
    // 3. Record transaction
    db.prepare(`
      INSERT INTO transactions (id, user_id, amount, type, status, description)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      uuidv4(), 
      prediction.user_id, 
      prediction.potential_payout, 
      'PREDICTION_WIN', 
      'COMPLETED', 
      `Win: ${prediction.symbol} ${prediction.direction} reached ${prediction.target_price}`
    );
  })();
}

module.exports = {
  startResolutionLoop
};
