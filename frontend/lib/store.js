import { create } from 'zustand';
import Cookies from 'js-cookie';

// Cookie options for security
const COOKIE_OPTIONS = {
  expires: 7, // 7 days
  secure: process.env.NODE_ENV === 'production', // HTTPS only in production
  sameSite: 'strict',
};

const useStore = create((set, get) => ({
  // Auth state
  user: null,
  token: null,
  isAuthenticated: false,
  isInitialized: false,
  
  // Set user and token
  setAuth: (user, token) => {
    if (typeof window !== 'undefined') {
      Cookies.set('token', token, COOKIE_OPTIONS);
      Cookies.set('user', JSON.stringify(user), COOKIE_OPTIONS);
    }
    set({ user, token, isAuthenticated: true, isInitialized: true });
  },
  
  // Update user data (e.g. balance)
  updateUser: (userData) => {
    const newUser = { ...get().user, ...userData };
    if (typeof window !== 'undefined') {
      Cookies.set('user', JSON.stringify(newUser), COOKIE_OPTIONS);
    }
    set({ user: newUser });
  },
  
  // Logout
  logout: () => {
    if (typeof window !== 'undefined') {
      Cookies.remove('token');
      Cookies.remove('user');
    }
    set({ user: null, token: null, isAuthenticated: false, isInitialized: true });
  },
  
  // Initialize auth from cookies
  initAuth: () => {
    if (typeof window !== 'undefined') {
      const token = Cookies.get('token');
      const userStr = Cookies.get('user');
      if (token && userStr) {
        try {
          const user = JSON.parse(userStr);
          set({ user, token, isAuthenticated: true, isInitialized: true });
          return;
        } catch (e) {
          console.error('Failed to parse user from cookies');
          Cookies.remove('token');
          Cookies.remove('user');
        }
      }
      set({ isInitialized: true });
    }
  },
  
  // Stocks state
  stocks: [],
  setStocks: (stocks) => set({ stocks }),
  
  // Selected stock
  selectedStock: null,
  setSelectedStock: (stock) => set({ selectedStock: stock }),
  
  // Predictions state
  predictions: [],
  setPredictions: (predictions) => set({ predictions }),
  addPrediction: (prediction) => set((state) => ({
    predictions: [prediction, ...state.predictions]
  })),
  
  // Leaderboard
  leaderboard: [],
  setLeaderboard: (leaderboard) => set({ leaderboard }),
  
  // Loading states
  loading: {
    auth: false,
    stocks: false,
    predictions: false,
    leaderboard: false,
  },
  setLoading: (key, value) => set((state) => ({
    loading: { ...state.loading, [key]: value }
  })),
}));

export default useStore;

