import Head from 'next/head';
import { useEffect, useState } from 'react';
import { leaderboardAPI } from '../lib/api';
import styles from '../styles/Leaderboard.module.css';

export default function Leaderboard() {
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('all');
  
  useEffect(() => {
    const fetchLeaderboard = async () => {
      setLoading(true);
      try {
        const response = await leaderboardAPI.get(50, period);
        setLeaderboard(response.data);
      } catch (error) {
        console.error('Failed to fetch leaderboard:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchLeaderboard();
  }, [period]);
  
  const getRankIcon = (rank) => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return `#${rank}`;
  };
  
  return (
    <>
      <Head>
        <title>Leaderboard - PredictMarket</title>
        <meta name="description" content="See the top stock market predictors and their win rates" />
      </Head>
      
      <div className={styles.container}>
        <header className={styles.header}>
          <div>
            <h1>Leaderboard</h1>
            <p>Top predictors ranked by win rate</p>
          </div>
          <div className={styles.periodFilter}>
            <button
              className={`${styles.periodBtn} ${period === 'all' ? styles.active : ''}`}
              onClick={() => setPeriod('all')}
            >
              All Time
            </button>
            <button
              className={`${styles.periodBtn} ${period === 'month' ? styles.active : ''}`}
              onClick={() => setPeriod('month')}
            >
              This Month
            </button>
            <button
              className={`${styles.periodBtn} ${period === 'week' ? styles.active : ''}`}
              onClick={() => setPeriod('week')}
            >
              This Week
            </button>
          </div>
        </header>
        
        {loading ? (
          <div className={styles.loading}>
            <div className={styles.spinner}></div>
            <p>Loading leaderboard...</p>
          </div>
        ) : leaderboard.length === 0 ? (
          <div className={styles.empty}>
            <p>No predictions yet for this period.</p>
            <p>Be the first to make a prediction!</p>
          </div>
        ) : (
          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.rankCol}>Rank</th>
                  <th className={styles.userCol}>Predictor</th>
                  <th className={styles.statCol}>Win Rate</th>
                  <th className={styles.statCol}>Wins</th>
                  <th className={styles.statCol}>Losses</th>
                  <th className={styles.statCol}>Total</th>
                  <th className={styles.statCol}>Avg Confidence</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((user) => (
                  <tr key={user.id} className={user.rank <= 3 ? styles.topRank : ''}>
                    <td className={styles.rankCell}>
                      <span className={styles.rankIcon}>{getRankIcon(user.rank)}</span>
                    </td>
                    <td className={styles.userCell}>
                      <div className={styles.userInfo}>
                        <div className={styles.avatar}>
                          {user.name.charAt(0).toUpperCase()}
                        </div>
                        <span className={styles.userName}>{user.name}</span>
                      </div>
                    </td>
                    <td className={styles.winRateCell}>
                      <div className={styles.winRateBar}>
                        <div 
                          className={styles.winRateFill} 
                          style={{ width: `${user.win_rate || 0}%` }}
                        ></div>
                      </div>
                      <span className={styles.winRateValue}>{user.win_rate || 0}%</span>
                    </td>
                    <td className={styles.statCell}>
                      <span className={styles.wins}>{user.wins || 0}</span>
                    </td>
                    <td className={styles.statCell}>
                      <span className={styles.losses}>{user.losses || 0}</span>
                    </td>
                    <td className={styles.statCell}>{user.total_predictions}</td>
                    <td className={styles.statCell}>{user.avg_confidence}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
