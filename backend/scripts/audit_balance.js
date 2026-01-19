const db = require('../src/db');

console.log('🔍 Auditing User Balances...');

const users = db.prepare('SELECT id, name, email, balance FROM users').all();

users.forEach(user => {
  console.log(`\n👤 User: ${user.name} (${user.email})`);
  console.log(`   Claimed Balance: $${user.balance.toFixed(2)}`);

  const txs = db.prepare('SELECT amount, type, status FROM transactions WHERE user_id = ?').all(user.id);
  const calculatedBalance = txs.reduce((acc, tx) => acc + (tx.amount || 0), 100); // 100 is starting balance
  
  console.log(`   Transaction Count: ${txs.length}`);
  console.log(`   Calculated (Start + Txs): $${calculatedBalance.toFixed(2)}`);
  
  if (Math.abs(user.balance - calculatedBalance) > 0.01) {
    console.log(`   ⚠️ MISMATCH DETECTED! Diff: ${(user.balance - calculatedBalance).toFixed(2)}`);
  } else {
    console.log(`   ✅ Balance Consistent`);
  }
});

console.log('\n--- End of Audit ---');
