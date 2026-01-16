import '../styles/globals.css';
import Layout from '../components/layout/Layout';
import { useEffect } from 'react';
import useStore from '../lib/store';
import { GoogleOAuthProvider } from '@react-oauth/google';

function MyApp({ Component, pageProps }) {
  const { initAuth } = useStore();
  
  useEffect(() => {
    initAuth();
  }, []);

  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "180181141168-9hbj4kaunsobfmd85j5me9p5vgvsfrpq.apps.googleusercontent.com";

  return (
    <GoogleOAuthProvider clientId={googleClientId}>
      <Layout>
        <Component {...pageProps} />
      </Layout>
    </GoogleOAuthProvider>
  );
}

export default MyApp;
