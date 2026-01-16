import Header from './Header';
import styles from './Layout.module.css';

export default function Layout({ children }) {
  return (
    <div className={styles.layout}>
      <Header />
      <main className={styles.main}>
        {children}
      </main>
      <footer className={styles.footer}>
        <div className={styles.container}>
          <p>© {new Date().getFullYear()} PredictMarket. All predictions are for educational purposes only.</p>
          <p className={styles.disclaimer}>Not financial advice. Trade responsibly.</p>
        </div>
      </footer>
    </div>
  );
}
