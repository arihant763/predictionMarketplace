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
    timeframe TEXT NOT NULL CHECK(timeframe IN ('1D', '1W', '1M')),
    confidence INTEGER NOT NULL CHECK(confidence >= 1 AND confidence <= 100),
    status TEXT DEFAULT 'PENDING' CHECK(status IN ('PENDING', 'WON', 'LOST')),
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
