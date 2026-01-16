import Head from 'next/head';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { stocksAPI } from '../../lib/api';
import styles from '../../styles/Stocks.module.css';

export default function Stocks() {
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  useEffect(() => {
    const fetchStocks = async () => {
      try {
        const response = await stocksAPI.getAll();
        setStocks(response.data);
      } catch (error) {
        console.error('Failed to fetch stocks:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchStocks();
  }, []);
  
  const filteredStocks = stocks.filter(stock =>
    stock.symbol.toLowerCase().includes(searchTerm.toLowerCase()) ||
    stock.name.toLowerCase().includes(searchTerm.toLowerCase())
  );
  
  return (
    <>
      <Head>
        <title>Stocks - PredictMarket</title>
        <meta name="description" content="Browse stocks and make predictions on their price movements" />
      </Head>
      
      <div className={styles.container}>
        <header className={styles.header}>
          <div>
            <h1>Stock Market</h1>
            <p>Browse stocks and make your predictions</p>
          </div>
          <div className={styles.search}>
            <input
              type="text"
              className="input"
              placeholder="Search stocks..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </header>
        
        {loading ? (
          <div className={styles.loading}>
            <div className={styles.spinner}></div>
            <p>Loading stocks...</p>
          </div>
        ) : (
          <div className={styles.stockGrid}>
            {filteredStocks.map((stock) => (
              <Link href={`/stocks/${stock.symbol}`} key={stock.id}>
                <a className={styles.stockCard}>
                  <div className={styles.stockHeader}>
                    <div className={styles.stockInfo}>
                      <span className={styles.stockSymbol}>{stock.symbol}</span>
                      <span className={styles.stockSector}>{stock.sector}</span>
                    </div>
                    <span className={`${styles.stockChange} ${parseFloat(stock.price_change) >= 0 ? styles.up : styles.down}`}>
                      {parseFloat(stock.price_change) >= 0 ? '↑' : '↓'} {Math.abs(parseFloat(stock.price_change_percent)).toFixed(2)}%
                    </span>
                  </div>
                  
                  <p className={styles.stockName}>{stock.name}</p>
                  
                  <div className={styles.stockPriceRow}>
                    <span className={styles.stockPrice}>${parseFloat(stock.current_price).toFixed(2)}</span>
                    <span className={`${styles.priceChange} ${parseFloat(stock.price_change) >= 0 ? styles.up : styles.down}`}>
                      {parseFloat(stock.price_change) >= 0 ? '+' : ''}{parseFloat(stock.price_change).toFixed(2)}
                    </span>
                  </div>
                  
                  <div className={styles.predictionBar}>
                    <div 
                      className={styles.bullBar} 
                      style={{ width: `${((stock.bull_count || 0) / ((stock.bull_count || 0) + (stock.bear_count || 0) || 1)) * 100}%` }}
                    ></div>
                  </div>
                  
                  <div className={styles.predictionCounts}>
                    <span className={styles.bullCount}>🟢 {stock.bull_count || 0} Bull</span>
                    <span className={styles.bearCount}>🔴 {stock.bear_count || 0} Bear</span>
                  </div>
                </a>
              </Link>
            ))}
          </div>
        )}
        
        {!loading && filteredStocks.length === 0 && (
          <div className={styles.noResults}>
            <p>No stocks found matching &quot;{searchTerm}&quot;</p>
          </div>
        )}
      </div>
    </>
  );
}
