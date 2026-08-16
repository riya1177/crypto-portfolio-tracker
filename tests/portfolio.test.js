const http = require('http');
const mongoose = require('mongoose');
const app = require('../app');
const marketDataService = require('../services/marketData.service');

let mongoServer;
let server;
let PORT = 5005;

function request(method, path, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: 'localhost',
        port: PORT,
        path,
        method,
        headers,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            const parsedBody = data ? JSON.parse(data) : {};
            resolve({ statusCode: res.statusCode, body: parsedBody });
          } catch (e) {
            resolve({ statusCode: res.statusCode, body: data });
          }
        });
      }
    );

    req.on('error', reject);
    req.end();
  });
}

function postTx(token, txData) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify(txData);
    const req = http.request(
      {
        host: 'localhost',
        port: PORT,
        path: '/api/transactions',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
          Authorization: `Bearer ${token}`,
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          resolve({ statusCode: res.statusCode, body: JSON.parse(data) });
        });
      }
    );
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

async function runPortfolioTests() {
  console.log('\n--- Starting Portfolio Calculation Automated Test Suite ---\n');
  let passedCount = 0;
  let totalCount = 0;

  function assertTest(condition, name, details = '') {
    totalCount++;
    if (condition) {
      console.log(`[PASS] Test ${totalCount}: ${name}`);
      passedCount++;
    } else {
      console.error(`[FAIL] Test ${totalCount}: ${name} ${details}`);
    }
  }

  try {
    // DB setup
    try {
      await mongoose.connect('mongodb://127.0.0.1:27017/crypto_tracker_test', {
        serverSelectionTimeoutMS: 2000,
      });
      console.log('[Test DB] Connected to local MongoDB test database');
    } catch (e) {
      console.log('[Test DB] Spinning up memory server...');
      const { MongoMemoryServer } = require('mongodb-memory-server');
      mongoServer = await MongoMemoryServer.create();
      await mongoose.connect(mongoServer.getUri());
      console.log('[Test DB] Connected to MongoMemoryServer');
    }

    const User = require('../models/User');
    const { Transaction } = require('../models/Transaction');

    await User.deleteMany({});
    await Transaction.deleteMany({});

    server = app.listen(PORT);

    // Mock Market Data Prices: BTC = 95000, ETH = 3200, SOL = 140
    marketDataService.setMockFetch(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        bitcoin: { usd: 95000 },
        ethereum: { usd: 3200 },
        solana: { usd: 140 },
      }),
    }));
    marketDataService.clearCache();

    // Register User 1 & User 2
    const u1Res = await request('POST', '/api/auth/register', {}, {
      name: 'Portfolio User 1',
      email: 'puser1@example.com',
      password: 'password123',
    });
    // Helper to send json body
    const regRes1 = await new Promise((resolve) => {
      const postData = JSON.stringify({
        name: 'Portfolio User 1',
        email: 'puser1@example.com',
        password: 'password123',
      });
      const req = http.request(
        {
          host: 'localhost',
          port: PORT,
          path: '/api/auth/register',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(postData),
          },
        },
        (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => resolve({ statusCode: res.statusCode, body: JSON.parse(data) }));
        }
      );
      req.write(postData);
      req.end();
    });
    const token1 = regRes1.body.token;

    const regRes2 = await new Promise((resolve) => {
      const postData = JSON.stringify({
        name: 'Portfolio User 2',
        email: 'puser2@example.com',
        password: 'password123',
      });
      const req = http.request(
        {
          host: 'localhost',
          port: PORT,
          path: '/api/auth/register',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(postData),
          },
        },
        (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => resolve({ statusCode: res.statusCode, body: JSON.parse(data) }));
        }
      );
      req.write(postData);
      req.end();
    });
    const token2 = regRes2.body.token;

    // Test 1: User with no transactions
    const emptyPort = await request('GET', '/api/portfolio', {
      Authorization: `Bearer ${token1}`,
    });
    assertTest(
      emptyPort.statusCode === 200 &&
        emptyPort.body.success === true &&
        emptyPort.body.data.summary.totalInvestment === 0 &&
        emptyPort.body.data.summary.currentValue === 0 &&
        emptyPort.body.data.assets.length === 0,
      'User with No Transactions Portfolio Output'
    );

    // Test 2: Single BTC BUY transaction (0.5 BTC @ 90,000)
    await postTx(token1, { symbol: 'BTC', type: 'BUY', quantity: 0.5, price: 90000 });
    const singleBuyPort = await request('GET', '/api/portfolio', {
      Authorization: `Bearer ${token1}`,
    });
    // Cost basis = 45000, current price = 95000 -> currentValue = 47500, unrealizedP&L = 2500, P&L% = 5.56%
    assertTest(
      singleBuyPort.statusCode === 200 &&
        singleBuyPort.body.data.assets.length === 1 &&
        singleBuyPort.body.data.assets[0].symbol === 'BTC' &&
        singleBuyPort.body.data.assets[0].quantity === 0.5 &&
        singleBuyPort.body.data.assets[0].averageBuyPrice === 90000 &&
        singleBuyPort.body.data.assets[0].costBasis === 45000 &&
        singleBuyPort.body.data.assets[0].currentValue === 47500 &&
        singleBuyPort.body.data.assets[0].unrealizedProfitLoss === 2500 &&
        singleBuyPort.body.data.assets[0].unrealizedProfitLossPercentage === 5.56,
      'Single BTC BUY Portfolio Calculation & Metrics'
    );

    // Test 3: Multiple BTC BUY transactions (Weighted Average Cost)
    // Add 0.5 BTC @ 70,000 -> total holding = 1 BTC, total cost = 45000 + 35000 = 80000, avg buy price = 80000
    await postTx(token1, { symbol: 'BTC', type: 'BUY', quantity: 0.5, price: 70000 });
    const multiBuyPort = await request('GET', '/api/portfolio', {
      Authorization: `Bearer ${token1}`,
    });
    // holding = 1 BTC, costBasis = 80000, currentValue = 95000, P&L = 15000, P&L% = 18.75%
    assertTest(
      multiBuyPort.body.data.assets[0].quantity === 1 &&
        multiBuyPort.body.data.assets[0].averageBuyPrice === 80000 &&
        multiBuyPort.body.data.assets[0].costBasis === 80000 &&
        multiBuyPort.body.data.assets[0].currentValue === 95000 &&
        multiBuyPort.body.data.assets[0].unrealizedProfitLoss === 15000 &&
        multiBuyPort.body.data.assets[0].unrealizedProfitLossPercentage === 18.75,
      'Multiple BTC BUY Transactions Weighted Average Cost Calculation'
    );

    // Test 4: BTC BUY + SELL transaction
    // Currently 1 BTC @ avg 80k (cost basis 80k). SELL 0.4 BTC @ 100k.
    // Remaining quantity = 0.6 BTC. Remaining cost basis = 0.6 * 80000 = 48000.
    await postTx(token1, { symbol: 'BTC', type: 'SELL', quantity: 0.4, price: 100000 });
    const sellPort = await request('GET', '/api/portfolio', {
      Authorization: `Bearer ${token1}`,
    });
    // quantity = 0.6, averageBuyPrice = 80000, costBasis = 48000, currentValue = 0.6 * 95000 = 57000, P&L = 9000, P&L% = 18.75%
    assertTest(
      sellPort.body.data.assets[0].quantity === 0.6 &&
        sellPort.body.data.assets[0].averageBuyPrice === 80000 &&
        sellPort.body.data.assets[0].costBasis === 48000 &&
        sellPort.body.data.assets[0].currentValue === 57000 &&
        sellPort.body.data.assets[0].unrealizedProfitLoss === 9000 &&
        sellPort.body.data.assets[0].unrealizedProfitLossPercentage === 18.75,
      'BTC BUY + SELL Remaining Cost Basis & Unrealized P&L Calculation'
    );

    // Test 5: Multiple Assets (Add ETH & SOL)
    await postTx(token1, { symbol: 'ETH', type: 'BUY', quantity: 10, price: 3000 });
    await postTx(token1, { symbol: 'SOL', type: 'BUY', quantity: 50, price: 100 });
    const multiAssetPort = await request('GET', '/api/portfolio', {
      Authorization: `Bearer ${token1}`,
    });
    assertTest(
      multiAssetPort.body.data.assets.length === 3 &&
        multiAssetPort.body.data.summary.totalInvestment === 83000 && // 48000 + 30000 + 5000
        multiAssetPort.body.data.summary.currentValue === 96000 && // 57000 + 32000 + 7000
        multiAssetPort.body.data.summary.totalUnrealizedProfitLoss === 13000 &&
        multiAssetPort.body.data.summary.totalUnrealizedProfitLossPercentage === 15.66,
      'Multiple Asset Portfolio Aggregation & Overall Summary'
    );

    // Test 6: Complete Asset Liquidation (Sell all 50 SOL)
    await postTx(token1, { symbol: 'SOL', type: 'SELL', quantity: 50, price: 150 });
    const liquidPort = await request('GET', '/api/portfolio', {
      Authorization: `Bearer ${token1}`,
    });
    assertTest(
      liquidPort.body.data.assets.length === 2 &&
        !liquidPort.body.data.assets.some((a) => a.symbol === 'SOL'),
      'Complete Asset Liquidation (SOL omitted from active assets)'
    );

    // Test 7: Negative Holding Prevention / Insufficient Holdings Rejection
    // User owns 0.6 BTC. Attempting to SELL 1.0 BTC should be rejected with 400 Bad Request
    const overflowSell = await postTx(token1, {
      symbol: 'BTC',
      type: 'SELL',
      quantity: 1.0,
      price: 100000,
    });
    assertTest(
      overflowSell.statusCode === 400 &&
        overflowSell.body.success === false &&
        overflowSell.body.error.message.includes('Insufficient holdings'),
      'Negative Holdings Rejection (SELL > Holdings -> 400 Insufficient holdings)'
    );

    // Test 8: User Isolation (User 2 sees empty portfolio)
    const user2Port = await request('GET', '/api/portfolio', {
      Authorization: `Bearer ${token2}`,
    });
    assertTest(
      user2Port.statusCode === 200 &&
        user2Port.body.data.assets.length === 0 &&
        user2Port.body.data.summary.totalInvestment === 0,
      'User 2 Isolated Portfolio (Unaffected by User 1)'
    );

    // Test 9: Unauthenticated Access Rejection (401)
    const unauthPort = await request('GET', '/api/portfolio');
    assertTest(
      unauthPort.statusCode === 401 &&
        unauthPort.body.success === false &&
        unauthPort.body.error.message.includes('token missing'),
      'Unauthenticated GET /api/portfolio Rejection (401)'
    );

    // Test 10: Market Data Failure Handling (503 Service Unavailable when no cache)
    marketDataService.clearCache();
    marketDataService.setMockFetch(async () => ({
      ok: false,
      status: 500,
      json: async () => ({ error: 'Market API Down' }),
    }));

    const apiFailPort = await request('GET', '/api/portfolio', {
      Authorization: `Bearer ${token1}`,
    });
    assertTest(
      apiFailPort.statusCode === 503 &&
        apiFailPort.body.success === false &&
        apiFailPort.body.error.message.includes('Unable to fetch market data'),
      'Market Data Failure Handling on Portfolio Calculation (503)'
    );

    // Reset market mock and clear DB
    marketDataService.setMockFetch(null);
    marketDataService.clearCache();
    await User.deleteMany({});
    await Transaction.deleteMany({});

    console.log(
      `\n--- Portfolio Calculation Test Suite Results: ${passedCount}/${totalCount} Passed ---\n`
    );

    if (passedCount !== totalCount) {
      process.exitCode = 1;
    }
  } catch (err) {
    console.error('Portfolio test suite error:', err);
    process.exitCode = 1;
  } finally {
    if (server) server.close();
    if (mongoose.connection && mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    if (mongoServer) await mongoServer.stop();
  }
}

runPortfolioTests();
