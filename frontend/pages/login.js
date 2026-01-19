import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useState } from 'react';
import { authAPI } from '../lib/api';
import useStore from '../lib/store';
import styles from '../styles/Auth.module.css';
import { GoogleLogin } from '@react-oauth/google';

export default function Login() {
  const router = useRouter();
  const { setAuth } = useStore();
  const [formData, setFormData] = useState({ email: '', password: '', code: '', newPassword: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetStep, setResetStep] = useState(0); // 0: Login, 1: Email Input, 2: Code & New Password
  const [message, setMessage] = useState('');
  
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    
    try {
      const response = await authAPI.login({
        email: formData.email,
        password: formData.password
      });
      setAuth(response.data.user, response.data.token);
      router.push('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to login');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await authAPI.forgotPassword(formData.email);
      setResetStep(2);
      setMessage('Reset code sent! Please check your email.');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to request reset');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await authAPI.resetPassword({
        email: formData.email,
        code: formData.code,
        newPassword: formData.newPassword
      });
      setMessage(response.data.message);
      setResetStep(0);
      setFormData({ ...formData, code: '', newPassword: '' });
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to reset password');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setError('');
    setLoading(true);
    try {
      const response = await authAPI.googleLogin(credentialResponse.credential);
      setAuth(response.data.user, response.data.token);
      router.push('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Google login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <>
      <Head>
        <title>Login - PredictMarket</title>
      </Head>
      
      <div className={styles.container}>
        <div className={styles.formCard}>
          <div className={styles.header}>
            <h1>{resetStep === 0 ? 'Welcome Back' : 'Reset Password'}</h1>
            <p>
              {resetStep === 0 
                ? 'Login to continue making predictions' 
                : resetStep === 1 
                  ? 'Enter your email to receive a reset code'
                  : 'Enter the code and your new password'}
            </p>
          </div>
          
          {error && <div className={styles.error}>{error}</div>}
          {message && <div className={styles.success}>{message}</div>}
          
          {resetStep === 0 && (
            <form onSubmit={handleSubmit} className={styles.form}>
              <div className="input-group">
                <label htmlFor="email">Email</label>
                <input
                  type="email"
                  id="email"
                  className="input"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="you@example.com"
                  required
                />
              </div>
              
              <div className="input-group">
                <label htmlFor="password">Password</label>
                <input
                  type="password"
                  id="password"
                  className="input"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="••••••••"
                  required
                />
              </div>

              <a 
                href="#" 
                className={styles.forgotPassword}
                onClick={(e) => {
                  e.preventDefault();
                  setResetStep(1);
                  setMessage('');
                  setError('');
                }}
              >
                Forgot Password?
              </a>
              
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Logging in...' : 'Login'}
              </button>
            </form>
          )}

          {resetStep === 1 && (
            <form onSubmit={handleForgotPassword} className={styles.form}>
              <div className="input-group">
                <label htmlFor="email-reset">Email</label>
                <input
                  type="email"
                  id="email-reset"
                  className="input"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="you@example.com"
                  required
                />
              </div>
              
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Requesting...' : 'Get Reset Code'}
              </button>

              <button 
                type="button" 
                className="btn btn-secondary" 
                style={{ marginTop: '0.5rem' }}
                onClick={() => setResetStep(0)}
              >
                Back to Login
              </button>
            </form>
          )}

          {resetStep === 2 && (
            <form onSubmit={handleResetPassword} className={styles.form}>
              <div className="input-group">
                <label htmlFor="code">Verification Code</label>
                <input
                  type="text"
                  id="code"
                  className="input"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  placeholder="6-digit code"
                  maxLength="6"
                  required
                />
              </div>

              <div className="input-group">
                <label htmlFor="newPassword">New Password</label>
                <input
                  type="password"
                  id="newPassword"
                  className="input"
                  value={formData.newPassword}
                  onChange={(e) => setFormData({ ...formData, newPassword: e.target.value })}
                  placeholder="••••••••"
                  required
                />
              </div>
              
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Resetting...' : 'Update Password'}
              </button>

              <button 
                type="button" 
                className="btn btn-secondary" 
                style={{ marginTop: '0.5rem' }}
                onClick={() => setResetStep(1)}
              >
                Back
              </button>
            </form>
          )}

          <div className={styles.separator}>
            <span>OR</span>
          </div>

          <div className={styles.googleWrapper}>
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() => setError('Google login failed')}
              useOneTap
              theme="filled_blue"
              shape="pill"
            />
          </div>
          
          <p className={styles.footer}>
            Don&apos;t have an account? <Link href="/signup"><a>Sign up</a></Link>
          </p>
        </div>
      </div>
    </>
  );
}
