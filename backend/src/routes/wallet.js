const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { authMiddleware } = require('../middleware/auth');
const router = express.Router();

// Deposit Demo Credits (Instant Demo Money)
router.post('/deposit/demo', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const amount = 1000; // Fixed demo amount
    
    db.transaction(() => {
      db.prepare('UPDATE users SET balance = balance + ? WHERE id = ?').run(amount, userId);
      
      db.prepare(`
        INSERT INTO transactions (id, user_id, amount, type, status, description)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        uuidv4(),
        userId,
        amount,
        'DEPOSIT',
        'COMPLETED',
        'Demo Credits Funding'
      );
    })();
    
    console.log(`🎁 Demo Credits: $${amount} added for user ${userId}`);
    
    res.json({
      success: true,
      amountCredited: amount,
      message: 'Demo credits added successfully!'
    });
  } catch (error) {
    console.error('Demo Deposit error:', error);
    res.status(500).json({ error: 'Failed to credit demo funds' });
  }
});

// Get wallet balance and transactions
router.get('/', authMiddleware, (req, res) => {
  try {
    const userId = req.user.id;
    
    const user = db.prepare('SELECT balance FROM users WHERE id = ?').get(userId);
    const transactions = db.prepare(`
      SELECT * FROM transactions 
      WHERE user_id = ? 
      ORDER BY created_at DESC 
      LIMIT 50
    `).all(userId);
    
    res.json({
      balance: user.balance,
      transactions
    });
  } catch (error) {
    console.error('Get wallet error:', error);
    res.status(500).json({ error: 'Failed to fetch wallet data' });
  }
});

// Submit a withdrawal request
router.post('/withdraw', authMiddleware, (req, res) => {
  try {
    const userId = req.user.id;
    const { amount, method, details } = req.body;
    
    if (!amount || amount <= 0) {
      return res.status(400).json({ error: 'Invalid withdrawal amount' });
    }
    
    const user = db.prepare('SELECT balance FROM users WHERE id = ?').get(userId);
    
    if (user.balance < amount) {
      return res.status(400).json({ error: 'Insufficient balance' });
    }
    
    // Create transaction record
    const transactionId = uuidv4();
    const description = `Withdrawal via ${method}${details ? ' (' + details + ')' : ''}`;
    
    db.transaction(() => {
      // Deduct from balance
      db.prepare('UPDATE users SET balance = balance - ? WHERE id = ?').run(amount, userId);
      
      // Record transaction
      db.prepare(`
        INSERT INTO transactions (id, user_id, amount, type, status, description)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(transactionId, userId, -amount, 'WITHDRAWAL', 'PENDING', description);
    })();
    
    res.json({
      message: 'Withdrawal request submitted successfully',
      transactionId,
      newBalance: user.balance - amount
    });
  } catch (error) {
    console.error('Withdrawal error:', error);
    res.status(500).json({ error: 'Failed to process withdrawal' });
  }
});

module.exports = router;
