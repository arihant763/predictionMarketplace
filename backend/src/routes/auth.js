const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { JWT_SECRET, authMiddleware } = require('../middleware/auth');
const { sendOTPEmail, sendPasswordResetEmail } = require('../services/notificationService');

const router = express.Router();

// Signup
router.post('/signup', async (req, res) => {
  try {
    const { email, password, name, phone } = req.body;
    
    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Email, password, and name are required' });
    }
    
    // Check if user exists
    const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existingUser) {
      return res.status(400).json({ error: 'User already exists' });
    }
    
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Create user with optional phone number
    const userId = uuidv4();
    db.prepare(`
      INSERT INTO users (id, email, password, name, phone, balance, email_notifications, sms_notifications) 
      VALUES (?, ?, ?, ?, ?, 100.0, 1, 1)
    `).run(userId, email, hashedPassword, name, phone || null);
    
    // Generate token
    const token = jwt.sign({ id: userId, email }, JWT_SECRET, { expiresIn: '7d' });
    
    res.status(201).json({
      message: 'User created successfully',
      token,
      user: { id: userId, email, name, phone: phone || null, balance: 100.0 }
    });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    
    // Find user
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    // Verify password
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    // Generate token
    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    
    res.json({
      token,
      user: { 
        id: user.id, 
        email: user.email, 
        name: user.name, 
        phone: user.phone,
        avatar: user.avatar,
        balance: user.balance,
        email_notifications: user.email_notifications,
        sms_notifications: user.sms_notifications
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Failed to login' });
  }
});

// Google Login
router.post('/google', async (req, res) => {
  try {
    const { credential } = req.body;
    
    if (!credential) {
      return res.status(400).json({ error: 'Google credential is required' });
    }
    
    // Verify Google token using Google's tokeninfo endpoint
    // This is more compatible with Node 12 than the latest google-auth-library
    const googleResponse = await axios.get(`https://oauth2.googleapis.com/tokeninfo?id_token=${credential}`);
    
    const { email, name, picture, sub: googleId } = googleResponse.data;
    
    if (!email) {
      return res.status(400).json({ error: 'Google account must have an email' });
    }
    
    // Check if user exists by email
    let user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    
    if (!user) {
      // Create new user if they don't exist
      const userId = uuidv4();
      // Generate a random password since they are using Google
      const randomPassword = await bcrypt.hash(uuidv4(), 10);
      
      db.prepare(`
        INSERT INTO users (id, email, password, name, avatar, balance, email_notifications, sms_notifications) 
        VALUES (?, ?, ?, ?, ?, 100.0, 1, 1)
      `).run(userId, email, randomPassword, name, picture || null);
      
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    }
    
    // Generate JWT token
    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    
    res.json({
      token,
      user: { 
        id: user.id, 
        email: user.email, 
        name: user.name, 
        phone: user.phone,
        avatar: user.avatar,
        balance: user.balance,
        email_notifications: user.email_notifications,
        sms_notifications: user.sms_notifications
      }
    });
  } catch (error) {
    console.error('Google login error:', (error.response && error.response.data) || error.message);
    res.status(500).json({ error: 'Failed to authenticate with Google' });
  }
});

// Forgot Password - Request reset code
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    // Check if user exists
    const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (!user) {
      return res.status(404).json({ error: 'No account found with this email' });
    }

    // Generate 6-digit code
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiry = new Date();
    expiry.setMinutes(expiry.getMinutes() + 10); // 10 minute expiry

    // Save to DB
    db.prepare('UPDATE users SET otp = ?, otp_expiry = ? WHERE email = ?').run(
      code,
      expiry.toISOString(),
      email
    );

    // Send email
    await sendPasswordResetEmail(email, code);

    // Dev backup: log to console
    console.log(`🔑 Password reset code for ${email}: ${code}`);

    res.json({ message: 'Reset code sent to your email' });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ error: 'Failed to process request' });
  }
});

// Reset Password - Verify code and update password
router.post('/reset-password', async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;
    if (!email || !code || !newPassword) {
      return res.status(400).json({ error: 'Email, code, and new password are required' });
    }

    // Verify code and expiry
    const user = db.prepare('SELECT id, otp, otp_expiry FROM users WHERE email = ?').get(email);
    
    if (!user || user.otp !== code) {
      return res.status(400).json({ error: 'Invalid reset code' });
    }

    if (new Date(user.otp_expiry) < new Date()) {
      return res.status(400).json({ error: 'Reset code has expired' });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password and clear reset code
    db.prepare('UPDATE users SET password = ?, otp = NULL, otp_expiry = NULL WHERE id = ?').run(
      hashedPassword,
      user.id
    );

    res.json({ message: 'Password reset successful. You can now login with your new password.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

// Update current user stats logic in /me to use the same fields
router.get('/me', authMiddleware, (req, res) => {
  try {
    const user = db.prepare(`
      SELECT id, email, name, phone, avatar, balance, email_notifications, sms_notifications, created_at 
      FROM users WHERE id = ?
    `).get(req.user.id);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Get user stats
    const stats = db.prepare(`
      SELECT 
        COUNT(*) as total_predictions,
        SUM(CASE WHEN status = 'WON' THEN 1 ELSE 0 END) as wins,
        SUM(CASE WHEN status = 'LOST' THEN 1 ELSE 0 END) as losses,
        SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) as pending
      FROM predictions WHERE user_id = ?
    `).get(req.user.id);
    
    const winRate = stats.total_predictions > 0 
      ? ((stats.wins / (stats.wins + stats.losses)) * 100).toFixed(1)
      : 0;
    
    res.json({
      ...user,
      stats: {
        ...stats,
        winRate: parseFloat(winRate)
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Failed to get user' });
  }
});

// Update notification preferences
router.put('/notifications', authMiddleware, (req, res) => {
  try {
    const { email_notifications, sms_notifications, phone } = req.body;
    
    const updates = [];
    const params = [];
    
    if (typeof email_notifications !== 'undefined') {
      updates.push('email_notifications = ?');
      params.push(email_notifications ? 1 : 0);
    }
    
    if (typeof sms_notifications !== 'undefined') {
      updates.push('sms_notifications = ?');
      params.push(sms_notifications ? 1 : 0);
    }
    
    if (phone !== undefined) {
      updates.push('phone = ?');
      params.push(phone || null);
    }
    
    if (updates.length === 0) {
      return res.status(400).json({ error: 'No updates provided' });
    }
    
    params.push(req.user.id);
    
    db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    
    const user = db.prepare(`
      SELECT id, email, name, phone, balance, email_notifications, sms_notifications FROM users WHERE id = ?
    `).get(req.user.id);
    
    res.json({
      message: 'Notification preferences updated',
      user: user
    });
  } catch (error) {
    console.error('Update notifications error:', error);
    res.status(500).json({ error: 'Failed to update notification preferences' });
  }
});

module.exports = router;
