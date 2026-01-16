# Stock Prediction Marketplace

A fullstack web application for predicting stock market movements, tracking prediction accuracy, and competing on leaderboards.

## 🏗️ Tech Stack

- **Frontend**: Next.js 12, React 18, Zustand, Recharts
- **Backend**: Node.js, Express, SQLite (better-sqlite3)
- **Auth**: JWT + bcrypt

## 🚀 Getting Started

### Prerequisites

- Node.js 12+ and npm

### Installation

1. **Install Backend Dependencies**

   ```bash
   cd backend
   npm install
   ```

2. **Install Frontend Dependencies**
   ```bash
   cd frontend
   npm install
   ```

### Running the Application

1. **Start the Backend Server** (runs on port 5000)

   ```bash
   cd backend
   npm start
   ```

2. **Start the Frontend** (runs on port 3000)

   ```bash
   cd frontend
   npm run dev
   ```

3. Open http://localhost:3000 in your browser

## 📋 Features

- 🔐 User authentication (signup/login)
- 📊 Stock listings with real-time prices
- 📈 Interactive price charts
- 🎯 Make predictions (Bull/Bear/Neutral)
- 🏆 Global leaderboard
- 📱 Responsive design
- 🌙 Dark theme with glassmorphism

## 📂 Project Structure

```
prediction marketplace/
├── backend/
│   ├── src/
│   │   ├── index.js          # Express server
│   │   ├── db.js             # SQLite database
│   │   ├── routes/           # API routes
│   │   └── middleware/       # Auth middleware
│   └── package.json
│
├── frontend/
│   ├── pages/                # Next.js pages
│   ├── components/           # React components
│   ├── lib/                  # API client & store
│   ├── styles/               # CSS modules
│   └── package.json
│
└── README.md
```

## 🔌 API Endpoints

| Method | Endpoint              | Description        |
| ------ | --------------------- | ------------------ |
| POST   | `/api/auth/signup`    | Register user      |
| POST   | `/api/auth/login`     | Login              |
| GET    | `/api/auth/me`        | Get current user   |
| GET    | `/api/stocks`         | List stocks        |
| GET    | `/api/stocks/:symbol` | Stock details      |
| POST   | `/api/predictions`    | Create prediction  |
| GET    | `/api/predictions`    | User's predictions |
| GET    | `/api/leaderboard`    | Top predictors     |

## 📝 License

MIT
