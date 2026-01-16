import Head from 'next/head';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import { stocksAPI, predictionsAPI } from '../../lib/api';
import useStore from '../../lib/store';
import styles from '../../styles/StockDetail.module.css';

export default function StockDetail() {
  const router = useRouter();
  const { symbol } = router.query;
  const { isAuthenticated, isInitialized, user, updateUser } = useStore();
  
  const [stock, setStock] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('1M');
  
  // Prediction form
  const [predictionForm, setPredictionForm] = useState({
    direction: '',
    timeframe: '1W',
    confidence: 70,
    targetPrice: '',
    bidAmount: '10.00'
  });
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  
  useEffect(() => {
    if (!symbol) return;
    
    const fetchStock = async () => {
      try {
        const [stockRes, historyRes] = await Promise.all([
          stocksAPI.getBySymbol(symbol),
          stocksAPI.getHistory(symbol, period)
        ]);
        setStock(stockRes.data);
        setHistory(historyRes.data.history);
      } catch (error) {
        console.error('Failed to fetch stock:', error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchStock();
  }, [symbol, period]);
  
  const handlePrediction = async (direction) => {
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    
    setSubmitting(true);
    setMessage({ type: '', text: '' });
    
    try {
      const response = await predictionsAPI.create({
        stockSymbol: symbol,
        direction,
        timeframe: predictionForm.timeframe,
        confidence: predictionForm.confidence,
        targetPrice: predictionForm.targetPrice || null,
        bidAmount: parseFloat(predictionForm.bidAmount)
      });
      
      const { notifications: notifInfo, newBalance } = response.data;
      
      // Update balance in store
      if (newBalance !== undefined) {
        updateUser({ balance: newBalance });
      }

      let successText = `${direction} prediction created successfully!`;
      if (notifInfo.email === 'queued' || notifInfo.sms === 'queued') {
        const channels = [];
        if (notifInfo.email === 'queued') channels.push('Email');
        if (notifInfo.sms === 'queued') channels.push('SMS');
        successText += ` Notifications sent via ${channels.join(' & ')}. (Check server logs for test previews)`;
      }
      
      setMessage({ type: 'success', text: successText });
      setPredictionForm({ ...predictionForm, targetPrice: '', bidAmount: '10.00' });
      
      // Refresh stock data
      const stockRes = await stocksAPI.getBySymbol(symbol);
      setStock(stockRes.data);
    } catch (error) {
      setMessage({ 
        type: 'error', 
        text: error.response?.data?.error || 'Failed to create prediction' 
      });
    } finally {
      setSubmitting(false);
    }
  };
  
  if (loading) {
    return (
      <div className={styles.loading}>
        <div className={styles.spinner}></div>
        <p>Loading stock data...</p>
      </div>
    );
  }
  
  if (!stock) {
    return (
      <div className={styles.notFound}>
        <h2>Stock not found</h2>
        <p>The stock "{symbol}" could not be found.</p>
      </div>
    );
  }
  
  const priceUp = parseFloat(stock.price_change) >= 0;
  
  return (
    <>
      <Head>
        <title>{stock.symbol} - {stock.name} | PredictMarket</title>
      </Head>
      
      <div className={styles.container}>
        <header className={styles.header}>
          <div className={styles.stockTitle}>
            <h1>{stock.symbol}</h1>
            <span className={styles.stockName}>{stock.name}</span>
            <span className={styles.sector}>{stock.sector}</span>
          </div>
          <div className={styles.priceInfo}>
            <span className={styles.price}>${parseFloat(stock.current_price).toFixed(2)}</span>
            <span className={`${styles.change} ${priceUp ? styles.up : styles.down}`}>
              {priceUp ? '+' : ''}{parseFloat(stock.price_change).toFixed(2)} ({parseFloat(stock.price_change_percent).toFixed(2)}%)
            </span>
          </div>
        </header>
        
        <div className={styles.mainGrid}>
          <div className={styles.chartSection}>
            <div className={styles.chartHeader}>
              <h2>Price History</h2>
              <div className={styles.periodButtons}>
                {['1W', '1M', '3M', '1Y'].map((p) => (
                  <button
                    key={p}
                    className={`${styles.periodBtn} ${period === p ? styles.active : ''}`}
                    onClick={() => setPeriod(p)}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            
            <div className={styles.chartContainer}>
              <div className={styles.miniChart}>
                {history.map((point, i) => {
                  const maxPrice = Math.max(...history.map(h => parseFloat(h.high)));
                  const minPrice = Math.min(...history.map(h => parseFloat(h.low)));
                  const range = maxPrice - minPrice;
                  const height = ((parseFloat(point.close) - minPrice) / range) * 100;
                  
                  return (
                    <div 
                      key={i} 
                      className={styles.chartBar}
                      style={{ height: `${height}%` }}
                      title={`${point.date}: $${point.close}`}
                    ></div>
                  );
                })}
              </div>
              <div className={styles.chartLabels}>
                <span>{history[0]?.date}</span>
                <span>{history[history.length - 1]?.date}</span>
              </div>
            </div>
          </div>
          
          <div className={styles.predictionSection}>
            <h2>Make a Prediction</h2>
            
            {message.text && (
              <div className={`${styles.message} ${styles[message.type]}`}>
                {message.text}
              </div>
            )}
            
            <div className={styles.predictionStats}>
              <div className={styles.statItem}>
                <span className={styles.statValue}>{stock.stats?.total_predictions || 0}</span>
                <span className={styles.statLabel}>Total Predictions</span>
              </div>
              <div className={styles.statItem}>
                <span className={`${styles.statValue} ${styles.bullText}`}>{stock.stats?.bull_predictions || 0}</span>
                <span className={styles.statLabel}>Bullish</span>
              </div>
              <div className={styles.statItem}>
                <span className={`${styles.statValue} ${styles.bearText}`}>{stock.stats?.bear_predictions || 0}</span>
                <span className={styles.statLabel}>Bearish</span>
              </div>
            </div>
            
            <div className={styles.formGroup}>
              <label>Timeframe</label>
              <div className={styles.timeframeButtons}>
                {['1D', '1W', '1M'].map((tf) => (
                  <button
                    key={tf}
                    className={`${styles.tfBtn} ${predictionForm.timeframe === tf ? styles.active : ''}`}
                    onClick={() => setPredictionForm({ ...predictionForm, timeframe: tf })}
                  >
                    {tf === '1D' ? '1 Day' : tf === '1W' ? '1 Week' : '1 Month'}
                  </button>
                ))}
              </div>
            </div>
            
            <div className={styles.formGroup}>
              <label>Confidence: {predictionForm.confidence}%</label>
              <input
                type="range"
                min="1"
                max="100"
                value={predictionForm.confidence}
                onChange={(e) => setPredictionForm({ ...predictionForm, confidence: parseInt(e.target.value) })}
                className={styles.rangeInput}
              />
            </div>
            
            <div className={styles.formGroup}>
              <label>Target Price (Optional)</label>
              <input
                type="number"
                className="input"
                placeholder="e.g. 150.00"
                value={predictionForm.targetPrice}
                onChange={(e) => setPredictionForm({ ...predictionForm, targetPrice: e.target.value })}
              />
            </div>

            <div className={styles.bidGroup}>
              <div className={styles.formGroup}>
                <label>Bid Amount ($)</label>
                <input
                  type="number"
                  step="0.01"
                  className="input"
                  placeholder="0.00"
                  value={predictionForm.bidAmount}
                  onChange={(e) => setPredictionForm({ ...predictionForm, bidAmount: e.target.value })}
                  required
                />
              </div>
              <div className={styles.payoutCard}>
                <span className={styles.payoutLabel}>Potential Payout</span>
                <span className={styles.payoutValue}>
                  ${(parseFloat(predictionForm.bidAmount || 0) * 2).toFixed(2)}
                </span>
                <span className={styles.payoutSub}>If your prediction wins</span>
              </div>
            </div>
            
            <div className={styles.predictionButtons}>
              <button
                className={`btn btn-bull ${styles.predictBtn}`}
                onClick={() => handlePrediction('BULL')}
                disabled={submitting}
              >
                🟢 Bullish
              </button>
              <button
                className={`btn btn-bear ${styles.predictBtn}`}
                onClick={() => handlePrediction('BEAR')}
                disabled={submitting}
              >
                🔴 Bearish
              </button>
            </div>
            
            {isInitialized && !isAuthenticated && (
              <p className={styles.loginPrompt}>
                Please <a href="/login">login</a> to make predictions
              </p>
            )}
          </div>
        </div>
        
        {stock.recentPredictions?.length > 0 && (
          <section className={styles.recentPredictions}>
            <h3>Recent Community Predictions</h3>
            <div className={styles.predictionList}>
              {stock.recentPredictions.map((pred) => (
                <div key={pred.id} className={styles.predictionItem}>
                  <span className={styles.userName}>{pred.user_name}</span>
                  <span className={`badge badge-${pred.direction.toLowerCase()}`}>{pred.direction}</span>
                  <span className={styles.timeframe}>{pred.timeframe}</span>
                  <span className={styles.confidence}>{pred.confidence}% confident</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
