import axios from 'axios';
import Cookies from 'js-cookie';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests (from cookies)
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = Cookies.get('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Auth API
export const authAPI = {
  signup: (data) => api.post('/auth/signup', data),
  login: (data) => api.post('/auth/login', data),
  googleLogin: (credential) => api.post('/auth/google', { credential }),
  getMe: () => api.get('/auth/me'),
  updateNotifications: (data) => api.put('/auth/notifications', data),
};

// Stocks API
export const stocksAPI = {
  getAll: () => api.get('/stocks'),
  getBySymbol: (symbol) => api.get(`/stocks/${symbol}`),
  getHistory: (symbol, period = '1M') => api.get(`/stocks/${symbol}/history?period=${period}`),
};

// Predictions API
export const predictionsAPI = {
  create: (data) => api.post('/predictions', data),
  getAll: (status) => api.get('/predictions', { params: { status } }),
  getById: (id) => api.get(`/predictions/${id}`),
  delete: (id) => api.delete(`/predictions/${id}`),
};

// Leaderboard API
export const leaderboardAPI = {
  get: (limit = 20, period = 'all') => api.get('/leaderboard', { params: { limit, period } }),
  getUserStats: (id) => api.get(`/leaderboard/user/${id}`),
};

// Wallet API
export const walletAPI = {
  get: () => api.get('/wallet'),
  withdraw: (data) => api.post('/wallet/withdraw', data),
  createDeposit: (amount) => api.post('/wallet/deposit', { amount }),
  createUpiDeposit: (data) => api.post('/wallet/deposit/upi', data),
  createRazorpayOrder: (amount) => api.post('/wallet/deposit/razorpay', { amount }),
  verifyRazorpayPayment: (data) => api.post('/wallet/deposit/razorpay/verify', data),
};

export default api;
