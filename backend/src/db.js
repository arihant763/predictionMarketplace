const Database = require('better-sqlite3');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

// Initialize SQLite database
const dbPath = path.join(__dirname, '..', 'data', 'prediction_marketplace.db');
const fs = require('fs');

// Ensure data directory exists
const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(dbPath);

// Create tables
// Users table
db.prepare(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    phone TEXT,
    avatar TEXT,
    balance REAL DEFAULT 100.0,
    email_notifications INTEGER DEFAULT 1,
    sms_notifications INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`).run();

// Migration: Add columns if they don't exist
try {
  db.prepare('ALTER TABLE users ADD COLUMN balance REAL DEFAULT 100.0').run();
} catch (e) {}
try {
  db.prepare('ALTER TABLE users ADD COLUMN avatar TEXT').run();
} catch (e) {}
try {
  db.prepare('ALTER TABLE users ADD COLUMN otp TEXT').run();
} catch (e) {}
try {
  db.prepare('ALTER TABLE users ADD COLUMN otp_expiry DATETIME').run();
} catch (e) {}

// Transactions table
db.prepare(`
  CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    amount REAL NOT NULL,
    type TEXT NOT NULL,
    status TEXT NOT NULL,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users (id)
  )
`).run();

// Stocks table
db.exec(`
  CREATE TABLE IF NOT EXISTS stocks (
    id TEXT PRIMARY KEY,
    symbol TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    sector TEXT,
    current_price REAL,
    price_change REAL,
    price_change_percent REAL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS predictions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    stock_id TEXT NOT NULL,
    direction TEXT NOT NULL CHECK(direction IN ('BULL', 'BEAR', 'NEUTRAL')),
    target_price REAL,
    timeframe TEXT NOT NULL CHECK(timeframe IN ('5Minute', '15Minute', '20Minute')),
    confidence INTEGER NOT NULL CHECK(confidence >= 1 AND confidence <= 100),
    status TEXT DEFAULT 'PENDING' CHECK(status IN ('PENDING', 'WON', 'LOST', 'CANCELLED')),
    entry_price REAL,
    actual_result REAL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    resolved_at DATETIME,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (stock_id) REFERENCES stocks(id)
  );

  CREATE INDEX IF NOT EXISTS idx_predictions_user ON predictions(user_id);
  CREATE INDEX IF NOT EXISTS idx_predictions_stock ON predictions(stock_id);
  CREATE INDEX IF NOT EXISTS idx_predictions_status ON predictions(status);
`);

// Migration: Update timeframe/status CHECK constraints for existing table
try {
  const tableInfo = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='predictions'").get();
  if (tableInfo && (!tableInfo.sql.includes("'5Minute'") || !tableInfo.sql.includes("'CANCELLED'"))) {
    console.log('🔄 Migrating predictions table for cancellation and alignment...');
    db.transaction(() => {
      // 1. Rename existing table
      db.prepare('ALTER TABLE predictions RENAME TO predictions_old').run();
      
      // 2. Create new table with updated CHECK constraint
      db.prepare(`
        CREATE TABLE predictions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          stock_id TEXT NOT NULL,
          direction TEXT NOT NULL CHECK(direction IN ('BULL', 'BEAR', 'NEUTRAL')),
          target_price REAL,
          timeframe TEXT NOT NULL CHECK(timeframe IN ('5Minute', '15Minute', '20Minute')),
          confidence INTEGER NOT NULL CHECK(confidence >= 1 AND confidence <= 100),
          status TEXT DEFAULT 'PENDING' CHECK(status IN ('PENDING', 'WON', 'LOST', 'CANCELLED')),
          entry_price REAL,
          actual_result REAL,
          bid_amount REAL DEFAULT 0.0,
          potential_payout REAL DEFAULT 0.0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          resolved_at DATETIME,
          FOREIGN KEY (user_id) REFERENCES users(id),
          FOREIGN KEY (stock_id) REFERENCES stocks(id)
        )
      `).run();
      
      // 3. Migrate data
      db.prepare(`
        INSERT INTO predictions (id, user_id, stock_id, direction, target_price, timeframe, confidence, status, entry_price, actual_result, bid_amount, potential_payout, created_at, resolved_at)
        SELECT id, user_id, stock_id, direction, target_price, 
               CASE 
                 WHEN timeframe = '5M' THEN '5Minute' 
                 WHEN timeframe = '15M' THEN '15Minute' 
                 WHEN timeframe = '20M' THEN '20Minute'
                 WHEN timeframe = '1D' THEN '20Minute'
                 WHEN timeframe = '1W' THEN '20Minute'
                 WHEN timeframe = '1M' THEN '20Minute'
                 ELSE timeframe 
               END,
               confidence, status, entry_price, actual_result, bid_amount, potential_payout, created_at, resolved_at
        FROM predictions_old
      `).run();
      
      // 4. Recreate indices (drop old ones first to avoid name conflicts)
      db.prepare('DROP INDEX IF EXISTS idx_predictions_user').run();
      db.prepare('DROP INDEX IF EXISTS idx_predictions_stock').run();
      db.prepare('DROP INDEX IF EXISTS idx_predictions_status').run();
      
      db.prepare('CREATE INDEX idx_predictions_user ON predictions(user_id)').run();
      db.prepare('CREATE INDEX idx_predictions_stock ON predictions(stock_id)').run();
      db.prepare('CREATE INDEX idx_predictions_status ON predictions(status)').run();
      
      // 5. Drop old table
      db.prepare('DROP TABLE predictions_old').run();
    })();
    console.log('✅ Migration complete!');
  }
} catch (e) {
  console.error('❌ Migration failed:', e);
}

// Migration: Add columns to predictions table if they don't exist
try {
  db.prepare('ALTER TABLE predictions ADD COLUMN bid_amount REAL DEFAULT 0.0').run();
} catch (e) {}
try {
  db.prepare('ALTER TABLE predictions ADD COLUMN potential_payout REAL DEFAULT 0.0').run();
} catch (e) {}

// Seed some popular stocks
const seedStocks = [
  { symbol: 'AAPL', name: 'Apple Inc.', sector: 'Technology' },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', sector: 'Technology' },
  { symbol: 'MSFT', name: 'Microsoft Corporation', sector: 'Technology' },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', sector: 'Consumer Cyclical' },
  { symbol: 'TSLA', name: 'Tesla Inc.', sector: 'Automotive' },
  { symbol: 'META', name: 'Meta Platforms Inc.', sector: 'Technology' },
  { symbol: 'NVDA', name: 'NVIDIA Corporation', sector: 'Technology' },
  { symbol: 'JPM', name: 'JPMorgan Chase & Co.', sector: 'Financial Services' },
  { symbol: 'V', name: 'Visa Inc.', sector: 'Financial Services' },
  { symbol: 'JNJ', name: 'Johnson & Johnson', sector: 'Healthcare' },
];

const insertStock = db.prepare(`
  INSERT OR IGNORE INTO stocks (id, symbol, name, sector, current_price, price_change, price_change_percent)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);

seedStocks.forEach(stock => {
  // Generate mock prices for demo
  const basePrice = Math.random() * 500 + 50;
  const change = (Math.random() - 0.5) * 20;
  const changePercent = (change / basePrice) * 100;
  
  insertStock.run(
    uuidv4(),
    stock.symbol,
    stock.name,
    stock.sector,
    basePrice.toFixed(2),
    change.toFixed(2),
    changePercent.toFixed(2)
  );
});

module.exports = db;
