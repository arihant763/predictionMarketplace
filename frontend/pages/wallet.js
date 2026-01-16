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
  const [paymentMethod, setPaymentMethod] = useState('card'); // 'card' or 'upi'
  const [upiId, setUpiId] = useState('');
  const [showUpiConfirm, setShowUpiConfirm] = useState(false);
  
  // Withdraw form state
  const [withdrawForm, setWithdrawForm] = useState({ amount: '', method: 'UPI', details: '' });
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
      if (paymentMethod === 'card') {
        const response = await walletAPI.createDeposit(amount);
        // Redirect to Stripe Checkout
        if (response.data.url) {
          window.location.href = response.data.url;
        }
      } else if (paymentMethod === 'upi') {
        // Use Razorpay for UPI payments
        const orderResponse = await walletAPI.createRazorpayOrder(amount);
        const { orderId, amount: orderAmount, currency, keyId } = orderResponse.data;

        // Load Razorpay checkout
        const options = {
          key: keyId,
          amount: orderAmount,
          currency: currency,
          name: 'PredictMarket',
          description: 'Wallet Deposit',
          order_id: orderId,
          handler: async function (response) {
            // Verify payment on server
            try {
              const verifyResponse = await walletAPI.verifyRazorpayPayment({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                amount: orderAmount,
              });
              setMessage({ 
                type: 'success', 
                text: `Payment successful! $${verifyResponse.data.amountCredited.toFixed(2)} added to your wallet.`
              });
              setDepositAmount('');
              fetchWallet();
            } catch (err) {
              setMessage({ type: 'error', text: 'Payment verification failed. Please contact support.' });
            }
          },
          prefill: {
            email: user?.email || '',
            contact: user?.phone || '',
          },
          theme: {
            color: '#6366f1',
          },
          modal: {
            ondismiss: function() {
              setDepositLoading(false);
              setMessage({ type: 'info', text: 'Payment cancelled.' });
            }
          }
        };

        const rzp = new window.Razorpay(options);
        rzp.open();
        setDepositLoading(false);
      }
    } catch (error) {
      setMessage({ 
        type: 'error', 
        text: error.response?.data?.error || 'Failed to initiate deposit' 
      });
      setDepositLoading(false);
    }
  };

  const handleUpiPaymentConfirm = async () => {
    const amount = parseFloat(depositAmount);
    
    if (!upiId || !upiId.includes('@')) {
      setMessage({ type: 'error', text: 'Please enter your UPI ID (e.g., yourname@upi)' });
      return;
    }

    setDepositLoading(true);
    
    try {
      const response = await walletAPI.createUpiDeposit({ amount, upiId });
      setMessage({ 
        type: 'success', 
        text: 'UPI payment request created! Complete the payment in your UPI app. Your balance will be updated after verification.' 
      });
      setShowUpiConfirm(false);
      setDepositAmount('');
      setUpiId('');
      fetchWallet();
    } catch (error) {
      setMessage({ 
        type: 'error', 
        text: error.response?.data?.error || 'Failed to create UPI payment request' 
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
        <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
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
              <h3>💰 Deposit Funds</h3>
              <p className={styles.cardDescription}>Add money to your wallet</p>
              
              {/* Payment Method Tabs */}
              <div className={styles.paymentTabs}>
                <button
                  className={`${styles.paymentTab} ${paymentMethod === 'card' ? styles.activeTab : ''}`}
                  onClick={() => { setPaymentMethod('card'); setShowUpiConfirm(false); }}
                  type="button"
                >
                  💳 Card
                </button>
                <button
                  className={`${styles.paymentTab} ${paymentMethod === 'upi' ? styles.activeTab : ''}`}
                  onClick={() => { setPaymentMethod('upi'); setShowUpiConfirm(false); }}
                  type="button"
                >
                  📱 UPI
                </button>
              </div>

              {!showUpiConfirm ? (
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
                    {depositLoading ? 'Processing...' : `Pay with ${paymentMethod === 'card' ? 'Card' : 'UPI'}`}
                  </button>
                </form>
              ) : (
                <div className={styles.upiConfirm}>
                  <div className={styles.upiDetails}>
                    <p className={styles.upiAmount}>Amount: <strong>₹{(parseFloat(depositAmount) * 83).toFixed(2)}</strong></p>
                    <p className={styles.usdAmount}>(≈ ${depositAmount} USD)</p>
                    
                    {/* UPI Deep Link Button - Opens GPay/PhonePe/Paytm */}
                    <a
                      href={`upi://pay?pa=meet.arihnt@okaxis&pn=PredictMarket&am=${(parseFloat(depositAmount) * 83).toFixed(2)}&cu=INR&tn=Wallet%20Deposit`}
                      className={`btn btn-primary ${styles.gpayButton}`}
                      style={{ width: '100%', display: 'block', textAlign: 'center', marginBottom: '1rem' }}
                    >
                      📱 Open UPI App to Pay
                    </a>
                    
                    <p className={styles.orDivider}>— or pay manually to —</p>
                    
                    <div className={styles.upiIdBox}>
                      <span className={styles.upiIdLabel}>UPI ID:</span>
                      <span className={styles.upiIdValue}>meet.arihnt@okaxis</span>
                    </div>
                  </div>
                  
                  <div className={styles.formGroup} style={{ marginTop: '1.5rem' }}>
                    <label>Your UPI ID (for verification after payment)</label>
                    <input
                      type="text"
                      className="input"
                      placeholder="yourname@upi"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      required
                    />
                  </div>
                  <button 
                    type="button"
                    onClick={handleUpiPaymentConfirm}
                    className="btn btn-primary" 
                    style={{ width: '100%' }}
                    disabled={depositLoading}
                  >
                    {depositLoading ? 'Verifying...' : 'I have completed the payment'}
                  </button>
                  <button 
                    type="button"
                    onClick={() => setShowUpiConfirm(false)}
                    className="btn btn-secondary" 
                    style={{ width: '100%', marginTop: '0.5rem' }}
                  >
                    Cancel
                  </button>
                </div>
              )}
              <p className={styles.secureNote}>
                {paymentMethod === 'card' ? '🔒 Secured by Stripe' : '🔒 Secure UPI Payment'}
              </p>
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
                    <option>UPI</option>
                    <option>Bank Transfer</option>
                    <option>PayPal</option>
                    <option>Crypto (USDT)</option>
                  </select>
                </div>
                <div className={styles.formGroup}>
                  <label>
                    {withdrawForm.method === 'UPI' ? 'Your UPI ID' : 
                     withdrawForm.method === 'PayPal' ? 'PayPal Email' :
                     withdrawForm.method === 'Crypto (USDT)' ? 'USDT Wallet Address' :
                     'Bank Account Number'}
                  </label>
                  <input
                    type="text"
                    className="input"
                    placeholder={
                      withdrawForm.method === 'UPI' ? 'yourname@upi' :
                      withdrawForm.method === 'PayPal' ? 'email@example.com' :
                      withdrawForm.method === 'Crypto (USDT)' ? '0x...' :
                      'Enter account number'
                    }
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
