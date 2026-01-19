import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import { authAPI, predictionsAPI, stocksAPI } from '../lib/api';
import useStore from '../lib/store';
import styles from '../styles/Dashboard.module.css';

export default function Dashboard() {
  const router = useRouter();
  const { user, isAuthenticated, isInitialized, updateUser } = useStore();
  const [userData, setUserData] = useState(null);
  const [predictions, setPredictions] = useState([]);
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    if (!isInitialized) return;
    
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    
    const fetchData = async () => {
      try {
        const [userRes, predictionsRes, stocksRes] = await Promise.all([
          authAPI.getMe(),
          predictionsAPI.getAll(),
          stocksAPI.getAll()
        ]);
        setUserData(userRes.data || {});
        // SYNC: Update global store with fresh user data (balance, stats)
        console.log('Dashboard /me response:', userRes.data);
        if (userRes.data) {
          updateUser(userRes.data);
        }
        setPredictions(Array.isArray(predictionsRes.data) ? predictionsRes.data : []);
        setStocks(Array.isArray(stocksRes.data) ? stocksRes.data.slice(0, 4) : []);
      } catch (error) {
        console.error('Failed to fetch data:', error);
        // If API fails due to auth, redirect to login
        if (error.response?.status === 401) { 
          router.push('/login');
        }
      } finally {
        setLoading(false);
      }
    };
    
    fetchData();

    // Poll for updates (Stocks, Predictions, Balance) every 2 seconds
    const intervalId = setInterval(async () => {
      try {
        const [stocksRes, predictionsRes, userRes] = await Promise.all([
          stocksAPI.getAll(),
          predictionsAPI.getAll(),
          authAPI.getMe()
        ]);

        if (stocksRes.data && Array.isArray(stocksRes.data)) {
          setStocks(stocksRes.data.slice(0, 4));
        }
        
        if (predictionsRes.data && Array.isArray(predictionsRes.data)) {
          setPredictions(predictionsRes.data);
        }

        if (userRes.data) {
          updateUser(userRes.data);
        }
      } catch (error) {
        console.error('Failed to poll updates:', error);
      }
    }, 2000);

    return () => clearInterval(intervalId);
  }, [isInitialized, isAuthenticated, router]);
  
  // Show loading only when initializing, redirect handled in useEffect
  if (!isInitialized) {
    return (
      <div className={styles.loading}>
        <div className={styles.spinner}></div>
        <p>Initializing...</p>
      </div>
    );
  }

  // If not authenticated and initialized, useEffect will redirect
  if (!isAuthenticated) {
    return (
      <div className={styles.loading}>
        <div className={styles.spinner}></div>
        <p>Redirecting to login...</p>
      </div>
    );
  }
  
  if (loading) {
    return (
      <div className={styles.loading}>
        <div className={styles.spinner}></div>
        <p>Loading dashboard...</p>
      </div>
    );
  }
  
  const pendingPredictions = predictions.filter(p => p.status === 'PENDING');
  const recentPredictions = predictions.slice(0, 5);
  
  return (
    <>
      <Head>
        <title>Dashboard - PredictMarket</title>
      </Head>
      
      <div className={styles.container}>
        <header className={styles.header}>
          <div>
            <h1>Welcome back, {user?.name}! 👋</h1>
            <p>Track your predictions and market insights</p>
          </div>
        </header>
        
        <div className={styles.statsGrid}>
          <div className="card stat-card">
            <span className="stat-value">{userData?.stats?.total_predictions || 0}</span>
            <span className="stat-label">Total Predictions</span>
          </div>
          <div className="card stat-card">
            <span className="stat-value" style={{ color: 'var(--color-bull)' }}>
              {userData?.stats?.wins || 0}
            </span>
            <span className="stat-label">Wins</span>
          </div>
          <div className="card stat-card">
            <span className="stat-value" style={{ color: 'var(--color-bear)' }}>
              {userData?.stats?.losses || 0}
            </span>
            <span className="stat-label">Losses</span>
          </div>
          <div className="card stat-card">
            <span className="stat-value">{userData?.stats?.winRate || 0}%</span>
            <span className="stat-label">Win Rate</span>
          </div>
        </div>
        
        <div className={styles.mainGrid}>
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <h2>Recent Predictions</h2>
              <Link href="/predictions"><a className={styles.viewAll}>View All →</a></Link>
            </div>
            
            {recentPredictions.length === 0 ? (
              <div className={styles.emptyState}>
                <p>No predictions yet</p>
                <Link href="/stocks"><a className="btn btn-primary">Make Your First Prediction</a></Link>
              </div>
            ) : (
              <div className={styles.predictionsList}>
                {recentPredictions.map((prediction) => (
                  <div key={prediction.id} className={styles.predictionCard}>
                    <div className={styles.predictionInfo}>
                      <span className={styles.stockSymbol}>{prediction.stock_symbol}</span>
                      <span className={`badge badge-${prediction.direction.toLowerCase()}`}>
                        {prediction.direction}
                      </span>
                      <span className={`badge badge-${prediction.status.toLowerCase()}`}>
                        {prediction.status}
                      </span>
                    </div>
                    <div className={styles.predictionMeta}>
                      <span>Timeframe: {prediction.timeframe}</span>
                      <span>Confidence: {prediction.confidence}%</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
          
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <h2>Quick Trade</h2>
              <Link href="/stocks"><a className={styles.viewAll}>All Stocks →</a></Link>
            </div>
            
            <div className={styles.quickStocks}>
              {stocks.map((stock) => (
                <Link href={`/stocks/${stock.symbol}`} key={stock.id}>
                  <a className={styles.quickStock}>
                    <div className={styles.stockInfo}>
                      <span className={styles.symbol}>{stock.symbol}</span>
                      <span className={styles.name}>{stock.name}</span>
                    </div>
                    <div className={styles.stockPrice}>
                      <span className={styles.price}>${parseFloat(stock.current_price).toFixed(2)}</span>
                      <span className={`${styles.change} ${parseFloat(stock.price_change) >= 0 ? styles.up : styles.down}`}>
                        {parseFloat(stock.price_change) >= 0 ? '+' : ''}{parseFloat(stock.price_change_percent).toFixed(2)}%
                      </span>
                    </div>
                  </a>
                </Link>
              ))}
            </div>
          </section>
        </div>
        
        {pendingPredictions.length > 0 && (
          <section className={styles.pendingSection}>
            <h3>⏳ {pendingPredictions.length} Pending Prediction{pendingPredictions.length > 1 ? 's' : ''}</h3>
            <p className={styles.pendingNote}>
              Your predictions will be resolved based on the selected timeframe.
            </p>
          </section>
        )}
      </div>
    </>
  );
}
