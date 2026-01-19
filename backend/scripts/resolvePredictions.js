const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, '..', 'data', 'prediction_marketplace.db');
const db = new Database(dbPath);

console.log('🏁 Starting prediction resolution...');

/**
 * Resolves a single prediction
 */
function resolvePrediction(prediction) {
  const { id, user_id, direction, entry_price, current_price, target_price, potential_payout, symbol } = prediction;
  
  let status = 'LOST';
  
  // Wins are now based on hitting the Target Price
  if (direction === 'BULL') {
    if (current_price >= target_price) status = 'WON';
  } else if (direction === 'BEAR') {
    if (current_price <= target_price) status = 'WON';
  } else if (direction === 'NEUTRAL') {
    // For neutral, we expect it to be within 0.5% of the Target Price
    const diff = Math.abs(current_price - target_price) / target_price;
    if (diff <= 0.005) status = 'WON';
  }

  db.transaction(() => {
    // Update prediction status
    db.prepare(`
      UPDATE predictions 
      SET status = ?, resolved_at = CURRENT_TIMESTAMP, actual_result = ? 
      WHERE id = ?
    `).run(status, current_price, id);

    if (status === 'WON') {
      // Credit user balance
      db.prepare('UPDATE users SET balance = balance + ? WHERE id = ?').run(potential_payout, user_id);
      
      // Record winnings transaction
      db.prepare(`
        INSERT INTO transactions (id, user_id, amount, type, status, description)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        require('uuid').v4(), 
        user_id, 
        potential_payout, 
        'PREDICTION_WIN', 
        'COMPLETED', 
        `Winnings from ${symbol} prediction (${status})`
      );
      
      console.log(`✅ WON: User ${user_id} earned $${potential_payout.toFixed(2)} on ${symbol}`);
    } else {
      console.log(`❌ LOST: User ${user_id} on ${symbol}`);
    }
  })();
}

try {
  // Get all pending predictions joined with current stock prices
  const pendingPredictions = db.prepare(`
    SELECT p.*, s.symbol, s.current_price 
    FROM predictions p 
    JOIN stocks s ON p.stock_id = s.id 
    WHERE p.status = 'PENDING'
  `).all();

  console.log(`🔍 Found ${pendingPredictions.length} pending predictions.`);

  pendingPredictions.forEach(resolvePrediction);

  console.log('✨ Resolution complete.');
} catch (error) {
  console.error('💥 Resolution failed:', error);
} finally {
  db.close();
}
