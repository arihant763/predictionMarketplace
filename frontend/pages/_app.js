import '../styles/globals.css';
import Layout from '../components/layout/Layout';
import { useEffect } from 'react';
import useStore from '../lib/store';
import { GoogleOAuthProvider } from '@react-oauth/google';
import ErrorBoundary from '../components/ErrorBoundary';

function MyApp({ Component, pageProps }) {
  const { initAuth } = useStore();
  
  useEffect(() => {
    initAuth();
  }, []);

  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "180181141168-9hbj4kaunsobfmd85j5me9p5vgvsfrpq.apps.googleusercontent.com";
  console.log('Google Client ID:', googleClientId);

  return (
    <GoogleOAuthProvider clientId={googleClientId}>
      <ErrorBoundary>
        <Layout>
          <Component {...pageProps} />
        </Layout>
      </ErrorBoundary>
    </GoogleOAuthProvider>
  );
}

export default MyApp;
