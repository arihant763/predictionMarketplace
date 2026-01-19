import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import { predictionsAPI } from '../lib/api';
import useStore from '../lib/store';
import Modal from '../components/Modal';
import styles from '../styles/Predictions.module.css';

export default function Predictions() {
  const router = useRouter();
  const { isAuthenticated, isInitialized, updateUser } = useStore();
  const [predictions, setPredictions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [cancelModal, setCancelModal] = useState({ isOpen: false, predictionId: null });
  
  useEffect(() => {
    if (!isInitialized) return;
    
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    
    const fetchPredictions = async () => {
      try {
        const status = filter === 'all' ? undefined : filter.toUpperCase();
        const response = await predictionsAPI.getAll(status);
        setPredictions(response.data);
      } catch (error) {
        console.error('Failed to fetch predictions:', error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchPredictions();
  }, [isAuthenticated, router, filter]);
  
  const handleCancelClick = (id) => {
    setCancelModal({ isOpen: true, predictionId: id });
  };

  const confirmCancel = async () => {
    const id = cancelModal.predictionId;
    if (!id) return;
    
    try {
      const response = await predictionsAPI.cancel(id);
      
      // Update local state to reflect cancellation
      setPredictions(predictions.map(p => 
        p.id === id ? { ...p, status: 'CANCELLED' } : p
      ));
      
      // Update balance if refunded
      if (response.data.refundedAmount > 0) {
        updateUser({ balance: useStore.getState().user.balance + response.data.refundedAmount });
      }
    } catch (error) {
      console.error('Failed to cancel prediction:', error);
      alert('Failed to cancel prediction');
    } finally {
      setCancelModal({ isOpen: false, predictionId: null });
    }
  };
  
  if (!isInitialized || loading) {
    return (
      <div className={styles.loading}>
        <div className={styles.spinner}></div>
        <p>{!isInitialized ? 'Initializing...' : 'Loading predictions...'}</p>
      </div>
    );
  }
  
  if (!isAuthenticated) return null;
  
  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };
  
  return (
    <>
      <Head>
        <title>My Predictions - PredictMarket</title>
      </Head>
      
      <Modal
        isOpen={cancelModal.isOpen}
        onClose={() => setCancelModal({ isOpen: false, predictionId: null })}
        title="Cancel Prediction"
        onConfirm={confirmCancel}
        confirmText="Yes, Cancel Prediction"
        confirmStyle="danger"
      >
        <p>Are you sure you want to cancel this prediction? This action cannot be undone.</p>
        <p>Your bid amount will be fully refunded to your wallet.</p>
      </Modal>
      
      <div className={styles.container}>
        <header className={styles.header}>
          <div>
            <h1>My Predictions</h1>
            <p>Track all your market predictions</p>
          </div>
          <Link href="/stocks"><a className="btn btn-primary">+ New Prediction</a></Link>
        </header>
        
        <div className={styles.filterBar}>
          {['all', 'pending', 'won', 'lost', 'cancelled'].map((f) => (
            <button
              key={f}
              className={`${styles.filterBtn} ${filter === f ? styles.active : ''}`}
              onClick={() => setFilter(f)}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
        
        {predictions.length === 0 ? (
          <div className={styles.empty}>
            <p>No predictions found</p>
            <Link href="/stocks"><a className="btn btn-primary">Make Your First Prediction</a></Link>
          </div>
        ) : (
          <div className={styles.predictionGrid}>
            {predictions.map((prediction) => (
              <div key={prediction.id} className={styles.predictionCard}>
                <div className={styles.cardHeader}>
                  <Link href={`/stocks/${prediction.stock_symbol}`}>
                    <a className={styles.stockSymbol}>{prediction.stock_symbol}</a>
                  </Link>
                  <span className={`badge badge-${prediction.status.toLowerCase()}`}>
                    {prediction.status}
                  </span>
                </div>
                
                <p className={styles.stockName}>{prediction.stock_name}</p>
                
                <div className={styles.predictionDetails}>
                  <div className={styles.directionBadge}>
                    <span className={`badge badge-${prediction.direction.toLowerCase()}`}>
                      {prediction.direction === 'BULL' ? '🟢' : prediction.direction === 'BEAR' ? '🔴' : '🟡'} {prediction.direction}
                    </span>
                  </div>
                  
                  <div className={styles.detailRow}>
                    <span>Timeframe:</span>
                    <strong>{prediction.timeframe}</strong>
                  </div>
                  
                  <div className={styles.detailRow}>
                    <span>Confidence:</span>
                    <strong>{prediction.confidence}%</strong>
                  </div>
                  
                  <div className={styles.detailRow}>
                    <span>Entry Price:</span>
                    <strong>${parseFloat(prediction.entry_price).toFixed(2)}</strong>
                  </div>
                  
                  {prediction.target_price && (
                    <div className={styles.detailRow}>
                      <span>Target Price:</span>
                      <strong>${parseFloat(prediction.target_price).toFixed(2)}</strong>
                    </div>
                  )}
                  
                  <div className={styles.detailRow}>
                    <span>Current Price:</span>
                    <strong>${parseFloat(prediction.current_stock_price).toFixed(2)}</strong>
                  </div>

                  <div className={`${styles.detailRow} ${styles.financials}`}>
                    <div className={styles.financialItem}>
                      <span>Stake</span>
                      <strong className={styles.stakeValue}>${parseFloat(prediction.bid_amount || 0).toFixed(2)}</strong>
                    </div>
                    <div className={styles.financialItem}>
                      <span>Potential Payout</span>
                      <strong className={styles.payoutValue}>${parseFloat(prediction.potential_payout || 0).toFixed(2)}</strong>
                    </div>
                  </div>
                </div>
                
                <div className={styles.cardFooter}>
                  <span className={styles.date}>Created: {formatDate(prediction.created_at)}</span>
                  {prediction.status === 'PENDING' && (
                    <button 
                      className={styles.cancelBtn}
                      onClick={() => handleCancelClick(prediction.id)}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
