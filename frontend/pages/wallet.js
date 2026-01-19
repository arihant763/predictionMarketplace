import Head from 'next/head';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { walletAPI } from '../lib/api';
import useStore from '../lib/store';
import styles from '../styles/Wallet.module.css';

export default function Wallet() {
  const router = useRouter();
  const { user, isAuthenticated, isInitialized, updateUser } = useStore();
  const [walletData, setWalletData] = useState({ balance: 0, transactions: [] });
  const [loading, setLoading] = useState(true);
  
  const [withdrawForm, setWithdrawForm] = useState({ amount: '', method: 'Bank Transfer', details: '' });
  const [depositLoading, setDepositLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    if (!isInitialized) return;

    if (!isAuthenticated) {
      router.push('/login');
      return;
    }

    fetchWallet();
  }, [isInitialized, isAuthenticated, router]);

  const fetchWallet = async () => {
    try {
      const response = await walletAPI.get();
      // SYNC: Update global store with fresh balance
      console.log('Wallet / response:', response.data);
      if (response.data) {
        setWalletData(response.data);
        if (response.data.balance !== undefined) {
          updateUser({ balance: response.data.balance });
        }
      }
    } catch (error) {
      console.error('Failed to fetch wallet:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoDeposit = async () => {
    setDepositLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const response = await walletAPI.depositDemo();
      setMessage({ 
        type: 'success', 
        text: `Success! $${response.data.amountCredited.toFixed(2)} added to your wallet (Demo Credits).`
      });
      fetchWallet();
    } catch (error) {
      setMessage({ 
        type: 'error', 
        text: error.response?.data?.error || 'Failed to add demo credits' 
      });
    } finally {
      setDepositLoading(false);
    }
  };

  const handleWithdraw = async (e) => {
    e.preventDefault();
    if (!withdrawForm.amount || withdrawForm.amount <= 0) {
      setMessage({ type: 'error', text: 'Please enter a valid amount' });
      return;
    }

    if (withdrawForm.amount > walletData.balance) {
      setMessage({ type: 'error', text: 'Insufficient balance' });
      return;
    }

    setSubmitting(true);
    setMessage({ type: '', text: '' });

    try {
      await walletAPI.withdraw(withdrawForm);
      setMessage({ type: 'success', text: 'Simulated withdrawal submitted! No real funds will be transferred.' });
      setWithdrawForm({ amount: '', method: 'Bank Transfer', details: '' });
      fetchWallet();
    } catch (error) {
      setMessage({ 
        type: 'error', 
        text: error.response?.data?.error || 'Failed to submit withdrawal' 
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (!isInitialized || loading) {
    return (
      <div className={styles.loading}>
        <div className={styles.spinner}></div>
        <p>Loading wallet...</p>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>Wallet - PredictMarket</title>
      </Head>

      <div className={styles.container}>
        <header className={styles.header}>
          <h1>Your Wallet</h1>
          <p>Manage your demo credits for stock predictions</p>
        </header>

        {message.text && (
          <div className={`${styles.globalMessage} ${styles[message.type]}`}>
            {message.text}
          </div>
        )}

        <div className={styles.grid}>
          <div className={styles.balanceSection}>
            <div className="card">
              <span className={styles.statLabel}>Current Balance (Demo)</span>
              <span className={styles.balanceValue}>${parseFloat(walletData.balance).toFixed(2)}</span>
            </div>

            {/* Deposit Card */}
            <div className={`${styles.depositCard} card`}>
              <h3>🎁 Get More Credits</h3>
              <p className={styles.cardDescription}>Instantly add $1,000 for practice trading</p>
              
              <button 
                type="button" 
                className="btn btn-primary" 
                style={{ width: '100%', marginTop: '1rem' }}
                onClick={handleDemoDeposit}
                disabled={depositLoading}
              >
                {depositLoading ? 'Processing...' : 'Add $1,000 Demo Credits'}
              </button>
              
              <p className={styles.secureNote}>
                ✨ Demo mode: No real money involved
              </p>
            </div>

            {/* Withdraw Card */}
            <div className={`${styles.withdrawCard} card`}>
              <h3>💸 Simulated Withdrawal</h3>
              <p className={styles.cardDescription}>Test the withdrawal flow using your demo balance</p>
              <form onSubmit={handleWithdraw}>
                <div className={styles.formGroup}>
                  <label>Amount (Demo $)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="input"
                    placeholder="0.00"
                    value={withdrawForm.amount}
                    onChange={(e) => setWithdrawForm({ ...withdrawForm, amount: e.target.value })}
                    required
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>Simulated Method</label>
                  <select
                    className="input"
                    value={withdrawForm.method}
                    onChange={(e) => setWithdrawForm({ ...withdrawForm, method: e.target.value })}
                  >
                    <option>Bank Transfer</option>
                    <option>UPI</option>
                    <option>PayPal</option>
                  </select>
                </div>
                <button 
                  type="submit" 
                  className="btn btn-secondary" 
                  style={{ width: '100%' }}
                  disabled={submitting}
                >
                  {submitting ? 'Processing...' : 'Submit Request'}
                </button>
              </form>
            </div>
          </div>

          <div className={styles.historySection}>
            <div className="card">
              <h3>Demo Transaction History</h3>
              {walletData.transactions.length === 0 ? (
                <p className={styles.empty}>No transactions yet.</p>
              ) : (
                <div className={styles.transactionList}>
                  {walletData.transactions.map((tx) => (
                    <div key={tx.id} className={styles.transactionItem}>
                      <div className={styles.txInfo}>
                        <span className={styles.txDesc}>{tx.description}</span>
                        <span className={styles.txDate}>
                          {new Date(tx.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <div className={styles.txMeta}>
                        <span className={`${styles.txAmount} ${tx.amount > 0 ? styles.positive : styles.negative}`}>
                          {tx.amount > 0 ? '+' : ''}${Math.abs(tx.amount).toFixed(2)}
                        </span>
                        <span className={`${styles.txStatus} ${styles[tx.status.toLowerCase()]}`}>
                          {tx.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
