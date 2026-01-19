import Link from 'next/link';
import { useRouter } from 'next/router';
import useStore from '../../lib/store';
import styles from './Header.module.css';

export default function Header() {
  const router = useRouter();
  const { user, isAuthenticated, logout } = useStore();
  
  const handleLogout = () => {
    logout();
    router.push('/');
  };

  // Logo links to dashboard when authenticated, home when not
  const logoHref = isAuthenticated ? '/dashboard' : '/';
  
  return (
    <header className={styles.header}>
      <div className={styles.container}>
        <Link href={logoHref}>
          <a className={styles.logo}>
            <span className={styles.logoIcon}>📈</span>
            <span className={styles.logoText}>PredictMarket</span>
          </a>
        </Link>
        
        <nav className={styles.nav}>
          <Link href="/stocks">
            <a className={router.pathname === '/stocks' ? styles.navLinkActive : styles.navLink}>Stocks</a>
          </Link>
          <Link href="/leaderboard">
            <a className={router.pathname === '/leaderboard' ? styles.navLinkActive : styles.navLink}>Leaderboard</a>
          </Link>
          {isAuthenticated && (
            <>
              <Link href="/dashboard">
                <a className={router.pathname === '/dashboard' ? styles.navLinkActive : styles.navLink}>Dashboard</a>
              </Link>
              <Link href="/predictions">
                <a className={router.pathname === '/predictions' ? styles.navLinkActive : styles.navLink}>My Predictions</a>
              </Link>
              <Link href="/wallet">
                <a className={router.pathname === '/wallet' ? styles.navLinkActive : styles.navLink}>Wallet</a>
              </Link>
            </>
          )}
        </nav>
        
        <div className={styles.actions}>
          {isAuthenticated ? (
            <div className={styles.userMenu}>
              <Link href="/wallet">
                <a className={styles.userInfo}>
                  <span className={styles.userName}>{user?.name}</span>
                  <span className={styles.userBalance}>${parseFloat(user?.balance || 0).toFixed(2)}</span>
                </a>
              </Link>
              <button onClick={handleLogout} className={styles.logoutBtn}>
                Logout
              </button>
            </div>
          ) : (
            <div className={styles.authButtons}>
              <Link href="/login">
                <a className="btn btn-secondary">Login</a>
              </Link>
              <Link href="/signup">
                <a className="btn btn-primary">Sign Up</a>
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
