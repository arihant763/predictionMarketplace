const express = require('express');
const db = require('../db');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Get leaderboard
router.get('/', (req, res) => {
  try {
    const { limit = 20, period = 'all' } = req.query;
    
    // Build date filter
    let dateFilter = '';
    if (period === 'week') {
      dateFilter = "AND p.created_at >= datetime('now', '-7 days')";
    } else if (period === 'month') {
      dateFilter = "AND p.created_at >= datetime('now', '-30 days')";
    }
    
    const leaderboard = db.prepare(`
      SELECT 
        u.id,
        u.name,
        u.avatar,
        COUNT(p.id) as total_predictions,
        SUM(CASE WHEN p.status = 'WON' THEN 1 ELSE 0 END) as wins,
        SUM(CASE WHEN p.status = 'LOST' THEN 1 ELSE 0 END) as losses,
        ROUND(
          CAST(SUM(CASE WHEN p.status = 'WON' THEN 1 ELSE 0 END) AS FLOAT) / 
          NULLIF(SUM(CASE WHEN p.status IN ('WON', 'LOST') THEN 1 ELSE 0 END), 0) * 100, 
          1
        ) as win_rate,
        AVG(p.confidence) as avg_confidence
      FROM users u
      LEFT JOIN predictions p ON u.id = p.user_id ${dateFilter}
      GROUP BY u.id
      HAVING total_predictions > 0
      ORDER BY win_rate DESC, wins DESC, total_predictions DESC
      LIMIT ?
    `).all(parseInt(limit));
    
    // Add rank
    const rankedLeaderboard = leaderboard.map((user, index) => ({
      rank: index + 1,
      ...user,
      win_rate: user.win_rate || 0,
      avg_confidence: Math.round(user.avg_confidence || 0)
    }));
    
    res.json(rankedLeaderboard);
  } catch (error) {
    console.error('Get leaderboard error:', error);
    res.status(500).json({ error: 'Failed to get leaderboard' });
  }
});

// Get user stats
router.get('/user/:id', (req, res) => {
  try {
    const { id } = req.params;
    
    const user = db.prepare('SELECT id, name, avatar, created_at FROM users WHERE id = ?').get(id);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Get user stats
    const stats = db.prepare(`
      SELECT 
        COUNT(*) as total_predictions,
        SUM(CASE WHEN status = 'WON' THEN 1 ELSE 0 END) as wins,
        SUM(CASE WHEN status = 'LOST' THEN 1 ELSE 0 END) as losses,
        SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) as pending,
        AVG(confidence) as avg_confidence
      FROM predictions WHERE user_id = ?
    `).get(id);
    
    const winRate = stats.wins + stats.losses > 0 
      ? ((stats.wins / (stats.wins + stats.losses)) * 100).toFixed(1)
      : 0;
    
    // Get prediction breakdown by stock
    const stockBreakdown = db.prepare(`
      SELECT 
        s.symbol,
        s.name,
        COUNT(p.id) as predictions,
        SUM(CASE WHEN p.status = 'WON' THEN 1 ELSE 0 END) as wins
      FROM predictions p
      JOIN stocks s ON p.stock_id = s.id
      WHERE p.user_id = ?
      GROUP BY s.id
      ORDER BY predictions DESC
      LIMIT 5
    `).all(id);
    
    // Get user rank
    const rankResult = db.prepare(`
      WITH RankedUsers AS (
        SELECT 
          u.id,
          ROW_NUMBER() OVER (ORDER BY 
            CAST(SUM(CASE WHEN p.status = 'WON' THEN 1 ELSE 0 END) AS FLOAT) / 
            NULLIF(SUM(CASE WHEN p.status IN ('WON', 'LOST') THEN 1 ELSE 0 END), 0) DESC,
            SUM(CASE WHEN p.status = 'WON' THEN 1 ELSE 0 END) DESC
          ) as rank
        FROM users u
        LEFT JOIN predictions p ON u.id = p.user_id
        GROUP BY u.id
        HAVING COUNT(p.id) > 0
      )
      SELECT rank FROM RankedUsers WHERE id = ?
    `).get(id);
    
    res.json({
      ...user,
      stats: {
        ...stats,
        winRate: parseFloat(winRate),
        avgConfidence: Math.round(stats.avg_confidence || 0)
      },
      rank: rankResult ? rankResult.rank : null,
      stockBreakdown
    });
  } catch (error) {
    console.error('Get user stats error:', error);
    res.status(500).json({ error: 'Failed to get user stats' });
  }
});

module.exports = router;
