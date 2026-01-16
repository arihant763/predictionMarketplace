import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import { stocksAPI, leaderboardAPI } from '../lib/api';
import useStore from '../lib/store';
import styles from '../styles/Home.module.css';

export default function Home() {
  const router = useRouter();
  const { isAuthenticated, isInitialized } = useStore();
  const [topStocks, setTopStocks] = useState([]);
  const [topPredictors, setTopPredictors] = useState([]);

  // Redirect authenticated users to dashboard
  useEffect(() => {
    if (isInitialized && isAuthenticated) {
      router.replace('/dashboard');
    }
  }, [isInitialized, isAuthenticated, router]);
  
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [stocksRes, leaderboardRes] = await Promise.all([
          stocksAPI.getAll(),
          leaderboardAPI.get(5)
        ]);
        setTopStocks(stocksRes.data.slice(0, 6));
        setTopPredictors(leaderboardRes.data);
      } catch (error) {
        console.error('Failed to fetch data:', error);
      }
    };
    fetchData();
  }, []);
  
  return (
    <>
      <Head>
        <title>PredictMarket - Stock Prediction Marketplace</title>
        <meta name="description" content="Make predictions on stock market movements and compete with other traders" />
        <link rel="icon" href="/favicon.ico" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </Head>
      
      <div className={styles.hero}>
        <div className={styles.heroGlow}></div>
        <div className={styles.container}>
          <h1 className={styles.heroTitle}>
            Predict the Market.
            <br />
            <span className={styles.heroTitleAccent}>Prove Your Skills.</span>
          </h1>
          <p className={styles.heroDescription}>
            Make predictions on stock market movements, track your accuracy,
            and compete with traders worldwide on our leaderboards.
          </p>
          <div className={styles.heroActions}>
            <Link href="/signup">
              <a className="btn btn-primary">Get Started Free</a>
            </Link>
            <Link href="/stocks">
              <a className="btn btn-secondary">Browse Stocks</a>
            </Link>
          </div>
          
          <div className={styles.stats}>
            <div className={styles.stat}>
              <span className={styles.statValue}>10+</span>
              <span className={styles.statLabel}>Stocks Available</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statValue}>3</span>
              <span className={styles.statLabel}>Timeframes</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statValue}>100%</span>
              <span className={styles.statLabel}>Free to Use</span>
            </div>
          </div>
        </div>
      </div>
      
      <section className={styles.section}>
        <div className={styles.container}>
          <h2 className={styles.sectionTitle}>Featured Stocks</h2>
          <div className={styles.stockGrid}>
            {topStocks.map((stock) => (
              <Link href={`/stocks/${stock.symbol}`} key={stock.id}>
                <a className={styles.stockCard}>
                  <div className={styles.stockHeader}>
                    <span className={styles.stockSymbol}>{stock.symbol}</span>
                    <span className={`${styles.stockChange} ${parseFloat(stock.price_change) >= 0 ? styles.up : styles.down}`}>
                      {parseFloat(stock.price_change) >= 0 ? '+' : ''}{parseFloat(stock.price_change_percent).toFixed(2)}%
                    </span>
                  </div>
                  <p className={styles.stockName}>{stock.name}</p>
                  <p className={styles.stockPrice}>${parseFloat(stock.current_price).toFixed(2)}</p>
                  <div className={styles.stockPredictions}>
                    <span className={styles.bullCount}>🟢 {stock.bull_count || 0}</span>
                    <span className={styles.bearCount}>🔴 {stock.bear_count || 0}</span>
                  </div>
                </a>
              </Link>
            ))}
          </div>
          <div className={styles.sectionAction}>
            <Link href="/stocks">
              <a className="btn btn-secondary">View All Stocks →</a>
            </Link>
          </div>
        </div>
      </section>
      
      <section className={styles.section}>
        <div className={styles.container}>
          <h2 className={styles.sectionTitle}>How It Works</h2>
          <div className={styles.howItWorks}>
            <div className={styles.step}>
              <div className={styles.stepNumber}>1</div>
              <h3>Choose a Stock</h3>
              <p>Browse popular stocks and analyze their price history and community predictions.</p>
            </div>
            <div className={styles.step}>
              <div className={styles.stepNumber}>2</div>
              <h3>Make a Prediction</h3>
              <p>Predict whether the stock will go Bull 🟢, Bear 🔴, or stay Neutral 🟡.</p>
            </div>
            <div className={styles.step}>
              <div className={styles.stepNumber}>3</div>
              <h3>Track & Compete</h3>
              <p>Monitor your predictions and climb the leaderboard as you prove your skills.</p>
            </div>
          </div>
        </div>
      </section>
      
      {topPredictors.length > 0 && (
        <section className={styles.section}>
          <div className={styles.container}>
            <h2 className={styles.sectionTitle}>Top Predictors</h2>
            <div className={styles.leaderboardPreview}>
              {topPredictors.map((user, index) => (
                <div key={user.id} className={styles.leaderboardItem}>
                  <span className={styles.rank}>#{index + 1}</span>
                  <span className={styles.userName}>{user.name}</span>
                  <span className={styles.winRate}>{user.win_rate || 0}% Win Rate</span>
                  <span className={styles.totalPredictions}>{user.total_predictions} predictions</span>
                </div>
              ))}
            </div>
            <div className={styles.sectionAction}>
              <Link href="/leaderboard">
                <a className="btn btn-secondary">View Full Leaderboard →</a>
              </Link>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
