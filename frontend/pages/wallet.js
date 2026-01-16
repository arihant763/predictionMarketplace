import Head from 'next/head';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { loadStripe } from '@stripe/stripe-js';
import { walletAPI } from '../lib/api';
import useStore from '../lib/store';
import styles from '../styles/Wallet.module.css';

// Initialize Stripe
const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || 'pk_test_placeholder');

export default function Wallet() {
  const router = useRouter();
  const { user, isAuthenticated, isInitialized } = useStore();
  const [walletData, setWalletData] = useState({ balance: 0, transactions: [] });
  const [loading, setLoading] = useState(true);
  
  // Deposit form state
  const [depositAmount, setDepositAmount] = useState('');
  const [depositLoading, setDepositLoading] = useState(false);
  
  // Withdraw form state
  const [withdrawForm, setWithdrawForm] = useState({ amount: '', method: 'Bank Transfer', details: '' });
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    // Check for success/cancel from Stripe redirect
    if (router.query.success) {
      setMessage({ 
        type: 'success', 
        text: `Deposit of $${router.query.amount || ''} successful! Your balance has been updated.` 
      });
      // Clear query params
      router.replace('/wallet', undefined, { shallow: true });
    } else if (router.query.canceled) {
      setMessage({ type: 'error', text: 'Deposit was canceled.' });
      router.replace('/wallet', undefined, { shallow: true });
    }
  }, [router.query]);

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      window.location.href = '/login';
      return;
    }

    if (isAuthenticated) {
      fetchWallet();
    }
  }, [isAuthenticated, isInitialized]);

  const fetchWallet = async () => {
    try {
      const response = await walletAPI.get();
      setWalletData(response.data);
    } catch (error) {
      console.error('Failed to fetch wallet:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeposit = async (e) => {
    e.preventDefault();
    const amount = parseFloat(depositAmount);
    
    if (!amount || amount < 1) {
      setMessage({ type: 'error', text: 'Minimum deposit is $1' });
      return;
    }
    
    if (amount > 10000) {
      setMessage({ type: 'error', text: 'Maximum deposit is $10,000' });
      return;
    }

    setDepositLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const response = await walletAPI.createDeposit(amount);
      
      // Redirect to Stripe Checkout
      if (response.data.url) {
        window.location.href = response.data.url;
      }
    } catch (error) {
      setMessage({ 
        type: 'error', 
        text: error.response?.data?.error || 'Failed to initiate deposit' 
      });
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
      setMessage({ type: 'success', text: 'Withdrawal request submitted! It will be processed within 1-3 business days.' });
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
          <p>Deposit and withdraw real funds</p>
        </header>

        {message.text && (
          <div className={`${styles.globalMessage} ${styles[message.type]}`}>
            {message.text}
          </div>
        )}

        <div className={styles.grid}>
          <div className={styles.balanceSection}>
            <div className="card">
              <span className={styles.statLabel}>Current Balance</span>
              <span className={styles.balanceValue}>${parseFloat(walletData.balance).toFixed(2)}</span>
            </div>

            {/* Deposit Card */}
            <div className={`${styles.depositCard} card`}>
              <h3>💳 Deposit Funds</h3>
              <p className={styles.cardDescription}>Add money to your wallet using your credit/debit card</p>
              <form onSubmit={handleDeposit}>
                <div className={styles.formGroup}>
                  <label>Amount ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    max="10000"
                    className="input"
                    placeholder="Enter amount (min $1)"
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                    required
                  />
                </div>
                <button 
                  type="submit" 
                  className="btn btn-primary" 
                  style={{ width: '100%' }}
                  disabled={depositLoading}
                >
                  {depositLoading ? 'Redirecting to Payment...' : 'Deposit Now'}
                </button>
              </form>
              <p className={styles.secureNote}>🔒 Secured by Stripe</p>
            </div>

            {/* Withdraw Card */}
            <div className={`${styles.withdrawCard} card`}>
              <h3>💸 Withdraw Funds</h3>
              <p className={styles.cardDescription}>Request a withdrawal to your bank or payment method</p>
              <form onSubmit={handleWithdraw}>
                <div className={styles.formGroup}>
                  <label>Amount ($)</label>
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
                  <label>Method</label>
                  <select
                    className="input"
                    value={withdrawForm.method}
                    onChange={(e) => setWithdrawForm({ ...withdrawForm, method: e.target.value })}
                  >
                    <option>Bank Transfer</option>
                    <option>PayPal</option>
                    <option>Crypto (USDT)</option>
                  </select>
                </div>
                <div className={styles.formGroup}>
                  <label>Details (A/C No, Email, etc.)</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Enter payment details"
                    value={withdrawForm.details}
                    onChange={(e) => setWithdrawForm({ ...withdrawForm, details: e.target.value })}
                    required
                  />
                </div>
                <button 
                  type="submit" 
                  className="btn btn-secondary" 
                  style={{ width: '100%' }}
                  disabled={submitting}
                >
                  {submitting ? 'Processing...' : 'Withdraw Now'}
                </button>
              </form>
            </div>
          </div>

          <div className={styles.historySection}>
            <div className="card">
              <h3>Transaction History</h3>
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
