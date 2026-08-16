# Crypto Portfolio Tracker & Analytics Platform

A full-stack Node.js / Express / MongoDB cryptocurrency portfolio simulation and analytics platform.

> [!NOTE]
> This application is a simulation and analytics platform. It does NOT perform real cryptocurrency trading, store private wallet keys, or process real money transactions.

---

## Features

1. **User Authentication**: Secure user registration and login with bcrypt password hashing and JWT token authentication.
2. **Transaction System**: Full support for BUY and SELL transactions for BTC, ETH, and SOL with validation and ownership isolation.
3. **Market Data Service**: Integrated live market price fetcher (CoinGecko API) with 60-second in-memory caching, request timeout handling (`AbortController`), and stale cache fallback.
4. **Portfolio Calculation Engine**: Calculates real-time asset holdings, Weighted Average Cost Basis, current market valuations, unrealized Profit/Loss ($ and %), and portfolio summaries.
5. **Interactive Dashboard**: Modern dark-mode web dashboard featuring live market prices, asset breakdown tables, transaction history, and Chart.js allocation charts.

---

## Technology Stack

- **Backend**: Node.js, Express.js
- **Database**: MongoDB, Mongoose
- **Authentication**: JWT (JSON Web Tokens), `bcryptjs`
- **Market Data**: CoinGecko Free Simple Price API
- **Frontend**: HTML5, Vanilla CSS3 (Dark Theme), Vanilla JavaScript (ES6+), Chart.js

---

## Security Note on Token Storage

In this simulation project, JWT authentication tokens are stored in browser `localStorage` for simplicity and standard SPA token passing via HTTP Authorization Bearer headers.

> [!IMPORTANT]
> **Production Security Note**: For production applications handling sensitive financial or user data, developers should carefully evaluate token storage mechanisms. Storing sensitive JWT tokens in `localStorage` can expose them to Cross-Site Scripting (XSS) risks if untrusted third-party scripts execute in the browser. In production environments, using secure, HttpOnly, SameSite cookies is recommended to mitigate XSS and CSRF risks.

---

## Getting Started

### Prerequisites

- Node.js (v18+)
- MongoDB (running locally on port 27017 or remote MongoDB URI)

### Installation

1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables in `.env`:
   ```env
   PORT=5000
   MONGODB_URI=mongodb://localhost:27017/crypto-portfolio-tracker
   NODE_ENV=development
   JWT_SECRET=supersecretcryptojwtkey_change_in_production_12345
   JWT_EXPIRES_IN=30d
   MARKET_DATA_API_URL=https://api.coingecko.com/api/v3/simple/price
   MARKET_DATA_CACHE_TTL=60
   MARKET_DATA_TIMEOUT=5000
   ```

3. Start the application:
   ```bash
   npm start
   # or for development with auto-reload:
   npm run dev
   ```

4. Access the web dashboard in your browser:
   `http://localhost:5000`

---

## Automated Test Suites

Run all automated unit and integration tests (Auth, Transactions, Market Data, Portfolio Engine):

```bash
npm test
```

Individual test suites:
- `npm run test:auth` — Authentication unit tests
- `npm run test:transactions` — Transaction CRUD & ownership tests
- `npm run test:market` — CoinGecko API, caching, and error tests
- `npm run test:portfolio` — Portfolio calculations & insufficient holdings tests
