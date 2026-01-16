const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { authMiddleware } = require('../middleware/auth');
const { createCheckoutSession, verifyWebhook, createPayout } = require('../services/paymentService');

const router = express.Router();

// Create deposit checkout session
router.post('/deposit', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { amount } = req.body;
    
    if (!amount || amount < 1) {
      return res.status(400).json({ error: 'Minimum deposit is $1' });
    }
    
    if (amount > 10000) {
      return res.status(400).json({ error: 'Maximum deposit is $10,000' });
    }
    
    const user = db.prepare('SELECT email FROM users WHERE id = ?').get(userId);
    
    const session = await createCheckoutSession(userId, parseFloat(amount), user.email);
    
    res.json({
      sessionId: session.id,
      url: session.url,
    });
  } catch (error) {
    console.error('Deposit error:', error);
    res.status(500).json({ error: 'Failed to create deposit session' });
  }
});

// Stripe webhook handler (called by Stripe when payment completes)
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  
  try {
    const event = verifyWebhook(req.body, sig);
    
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      const userId = session.metadata.userId;
      const amount = session.amount_total / 100; // Convert cents to dollars
      
      // Credit the user's balance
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
          `Stripe deposit - ${session.payment_intent}`
        );
      })();
      
      console.log(`💰 Deposit completed: $${amount} for user ${userId}`);
    }
    
    res.json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(400).json({ error: 'Webhook verification failed' });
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
