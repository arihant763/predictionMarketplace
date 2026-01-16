import { create } from 'zustand';

const useStore = create((set, get) => ({
  // Auth state
  user: null,
  token: null,
  isAuthenticated: false,
  isInitialized: false,
  
  // Set user and token
  setAuth: (user, token) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
    }
    set({ user, token, isAuthenticated: true, isInitialized: true });
  },
  
  // Update user data (e.g. balance)
  updateUser: (userData) => {
    const newUser = { ...get().user, ...userData };
    if (typeof window !== 'undefined') {
      localStorage.setItem('user', JSON.stringify(newUser));
    }
    set({ user: newUser });
  },
  
  // Logout
  logout: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    }
    set({ user: null, token: null, isAuthenticated: false, isInitialized: true });
  },
  
  // Initialize auth from localStorage
  initAuth: () => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('token');
      const userStr = localStorage.getItem('user');
      if (token && userStr) {
        try {
          const user = JSON.parse(userStr);
          set({ user, token, isAuthenticated: true, isInitialized: true });
          return;
        } catch (e) {
          console.error('Failed to parse user from localStorage');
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
