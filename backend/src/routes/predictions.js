const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { authMiddleware } = require('../middleware/auth');
const { notifyPredictionCreated } = require('../services/notificationService');

const router = express.Router();

// Create prediction (requires auth)
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { stockSymbol, direction, targetPrice, timeframe, confidence, bidAmount } = req.body;
    
    // Validate input
    if (!stockSymbol || !direction || !timeframe || !confidence || bidAmount === undefined) {
      return res.status(400).json({ 
        error: 'Stock symbol, direction, timeframe, confidence, and bid amount are required' 
      });
    }
    
    if (bidAmount < 0) {
      return res.status(400).json({ error: 'Bid amount cannot be negative' });
    }
    
    if (!['BULL', 'BEAR', 'NEUTRAL'].includes(direction)) {
      return res.status(400).json({ error: 'Direction must be BULL, BEAR, or NEUTRAL' });
    }
    
    if (!['1D', '1W', '1M'].includes(timeframe)) {
      return res.status(400).json({ error: 'Timeframe must be 1D, 1W, or 1M' });
    }
    
    if (confidence < 1 || confidence > 100) {
      return res.status(400).json({ error: 'Confidence must be between 1 and 100' });
    }
    
    // Get stock
    const stock = db.prepare('SELECT * FROM stocks WHERE symbol = ?').get(stockSymbol.toUpperCase());
    if (!stock) {
      return res.status(404).json({ error: 'Stock not found' });
    }
    
    // Get user for balance check
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    if (user.balance < bidAmount) {
      return res.status(400).json({ error: 'Insufficient balance' });
    }
    
    // Check if user already has a pending prediction for this stock
    const existingPrediction = db.prepare(`
      SELECT id FROM predictions 
      WHERE user_id = ? AND stock_id = ? AND status = 'PENDING'
    `).get(req.user.id, stock.id);
    
    if (existingPrediction) {
      return res.status(400).json({ 
        error: 'You already have a pending prediction for this stock' 
      });
    }
    
    // Create prediction and deduct balance in a transaction
    const predictionId = uuidv4();
    const potentialPayout = bidAmount * 2; // Simple 2x payout for demo
    
    db.transaction(() => {
      // Create prediction
      db.prepare(`
        INSERT INTO predictions (id, user_id, stock_id, direction, target_price, timeframe, confidence, entry_price, bid_amount, potential_payout)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        predictionId,
        req.user.id,
        stock.id,
        direction,
        targetPrice || null,
        timeframe,
        confidence,
        stock.current_price,
        bidAmount,
        potentialPayout
      );
      
      // Deduct from balance
      db.prepare('UPDATE users SET balance = balance - ? WHERE id = ?').run(bidAmount, req.user.id);
      
      // Record transaction
      db.prepare(`
        INSERT INTO transactions (id, user_id, amount, type, status, description)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(uuidv4(), req.user.id, -bidAmount, 'PREDICTION_STAKE', 'COMPLETED', `Stake for ${stock.symbol} prediction`);
    })();
    
    const prediction = db.prepare('SELECT * FROM predictions WHERE id = ?').get(predictionId);
    
    // Send notifications (async - don't block response)
    notifyPredictionCreated(user, stock, prediction)
      .then(function(results) {
        console.log('📬 Notification results:', {
          email: results.email && results.email.success ? 'sent' : 'failed',
          sms: results.sms && results.sms.success ? 'sent' : 'skipped'
        });
      })
      .catch(function(err) {
        console.error('Notification error:', err);
      });
    
    res.status(201).json({
      message: 'Prediction created successfully',
      prediction: {
        ...prediction,
        stock_symbol: stock.symbol,
        stock_name: stock.name
      },
      notifications: {
        email: user.email_notifications ? 'queued' : 'disabled',
        sms: user.phone && user.sms_notifications ? 'queued' : 'disabled'
      },
      newBalance: user.balance - bidAmount
    });
  } catch (error) {
    console.error('Create prediction error:', error);
    res.status(500).json({ error: 'Failed to create prediction' });
  }
});

// Get user's predictions
router.get('/', authMiddleware, (req, res) => {
  try {
    const { status, limit = 50 } = req.query;
    
    let query = `
      SELECT p.*, s.symbol as stock_symbol, s.name as stock_name, s.current_price as current_stock_price
      FROM predictions p
      JOIN stocks s ON p.stock_id = s.id
      WHERE p.user_id = ?
    `;
    
    const params = [req.user.id];
    
    if (status) {
      query += ' AND p.status = ?';
      params.push(status);
    }
    
    query += ' ORDER BY p.created_at DESC LIMIT ?';
    params.push(parseInt(limit));
    
    const predictions = db.prepare(query).all(...params);
    
    res.json(predictions);
  } catch (error) {
    console.error('Get predictions error:', error);
    res.status(500).json({ error: 'Failed to get predictions' });
  }
});

// Get prediction by ID
router.get('/:id', authMiddleware, (req, res) => {
  try {
    const { id } = req.params;
    
    const prediction = db.prepare(`
      SELECT p.*, s.symbol as stock_symbol, s.name as stock_name, s.current_price as current_stock_price
      FROM predictions p
      JOIN stocks s ON p.stock_id = s.id
      WHERE p.id = ? AND p.user_id = ?
    `).get(id, req.user.id);
    
    if (!prediction) {
      return res.status(404).json({ error: 'Prediction not found' });
    }
    
    res.json(prediction);
  } catch (error) {
    console.error('Get prediction error:', error);
    res.status(500).json({ error: 'Failed to get prediction' });
  }
});

// Cancel a pending prediction
router.delete('/:id', authMiddleware, (req, res) => {
  try {
    const { id } = req.params;
    
    const prediction = db.prepare('SELECT p.*, s.symbol FROM predictions p JOIN stocks s ON p.stock_id = s.id WHERE p.id = ? AND p.user_id = ?')
      .get(id, req.user.id);
    
    if (!prediction) {
      return res.status(404).json({ error: 'Prediction not found' });
    }
    
    if (prediction.status !== 'PENDING') {
      return res.status(400).json({ error: 'Can only cancel pending predictions' });
    }
    
    db.transaction(() => {
      // Refund bid amount if any
      if (prediction.bid_amount > 0) {
        db.prepare('UPDATE users SET balance = balance + ? WHERE id = ?').run(prediction.bid_amount, req.user.id);
        
        // Record refund transaction
        db.prepare(`
          INSERT INTO transactions (id, user_id, amount, type, status, description)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(uuidv4(), req.user.id, prediction.bid_amount, 'PREDICTION_REFUND', 'COMPLETED', `Refund for cancelled ${prediction.symbol} prediction`);
      }
      
      db.prepare('DELETE FROM predictions WHERE id = ?').run(id);
    })();
    
    res.json({ 
      message: 'Prediction cancelled successfully',
      refundedAmount: prediction.bid_amount
    });
  } catch (error) {
    console.error('Delete prediction error:', error);
    res.status(500).json({ error: 'Failed to delete prediction' });
  }
});

module.exports = router;
