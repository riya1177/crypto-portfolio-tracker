const http = require('http');
const mongoose = require('mongoose');
const app = require('../app');

let mongoServer;
let server;
let PORT = 5003;

function request(method, path, headers = {}, body = null) {
  return new Promise((resolve, reject) => {
    const postData = body ? JSON.stringify(body) : '';
    const reqHeaders = {
      ...headers,
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(postData),
    };

    const req = http.request(
      {
        host: 'localhost',
        port: PORT,
        path,
        method,
        headers: reqHeaders,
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
    if (postData) {
      req.write(postData);
    }
    req.end();
  });
}

async function runTransactionTests() {
  console.log('\n--- Starting Transaction Automated Test Suite ---\n');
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

    // Register User 1 & User 2
    const u1Res = await request('POST', '/api/auth/register', {}, {
      name: 'Trader One',
      email: 'trader1@example.com',
      password: 'password123',
    });
    const token1 = u1Res.body.token;

    const u2Res = await request('POST', '/api/auth/register', {}, {
      name: 'Trader Two',
      email: 'trader2@example.com',
      password: 'password123',
    });
    const token2 = u2Res.body.token;

    // Test 1: Successful BUY transaction
    const buyRes = await request(
      'POST',
      '/api/transactions',
      { Authorization: `Bearer ${token1}` },
      {
        symbol: 'BTC',
        type: 'BUY',
        quantity: 1.5,
        price: 60000,
      }
    );
    assertTest(
      buyRes.statusCode === 201 &&
        buyRes.body.success === true &&
        buyRes.body.transaction.symbol === 'BTC' &&
        buyRes.body.transaction.type === 'BUY' &&
        buyRes.body.transaction.quantity === 1.5 &&
        buyRes.body.transaction.price === 60000 &&
        buyRes.body.transaction.totalAmount === 90000,
      'Successful BUY Transaction Creation & Total Amount Calculation (1.5 * 60000 = 90000)'
    );

    const tx1Id = buyRes.body.transaction._id;

    // Buy 10 ETH first so holdings exist for SELL test
    await request(
      'POST',
      '/api/transactions',
      { Authorization: `Bearer ${token1}` },
      {
        symbol: 'ETH',
        type: 'BUY',
        quantity: 10,
        price: 3000,
      }
    );

    // Test 2: Successful SELL transaction (SELL 5 ETH out of 10 ETH holding)
    const sellRes = await request(
      'POST',
      '/api/transactions',
      { Authorization: `Bearer ${token1}` },
      {
        symbol: 'ETH',
        type: 'SELL',
        quantity: 5,
        price: 3000,
      }
    );
    assertTest(
      sellRes.statusCode === 201 &&
        sellRes.body.success === true &&
        sellRes.body.transaction.symbol === 'ETH' &&
        sellRes.body.transaction.type === 'SELL' &&
        sellRes.body.transaction.totalAmount === 15000,
      'Successful SELL Transaction Creation (5 * 3000 = 15000)'
    );

    // Test 3: Invalid Cryptocurrency Symbol Rejection
    const badSymRes = await request(
      'POST',
      '/api/transactions',
      { Authorization: `Bearer ${token1}` },
      {
        symbol: 'DOGE',
        type: 'BUY',
        quantity: 100,
        price: 0.1,
      }
    );
    assertTest(
      badSymRes.statusCode === 400 &&
        badSymRes.body.success === false &&
        badSymRes.body.error.message.includes('Symbol must be one of'),
      'Invalid Cryptocurrency Symbol Rejection (DOGE)'
    );

    // Test 4: Invalid Transaction Type Rejection
    const badTypeRes = await request(
      'POST',
      '/api/transactions',
      { Authorization: `Bearer ${token1}` },
      {
        symbol: 'SOL',
        type: 'TRANSFER',
        quantity: 10,
        price: 150,
      }
    );
    assertTest(
      badTypeRes.statusCode === 400 &&
        badTypeRes.body.success === false &&
        badTypeRes.body.error.message.includes('Transaction type must be one of'),
      'Invalid Transaction Type Rejection (TRANSFER)'
    );

    // Test 5: Zero/Negative Quantity Rejection
    const zeroQtyRes = await request(
      'POST',
      '/api/transactions',
      { Authorization: `Bearer ${token1}` },
      {
        symbol: 'SOL',
        type: 'BUY',
        quantity: 0,
        price: 150,
      }
    );
    assertTest(
      zeroQtyRes.statusCode === 400 &&
        zeroQtyRes.body.error.message.includes('Quantity must be a positive finite number'),
      'Zero Quantity Rejection (quantity = 0)'
    );

    const negQtyRes = await request(
      'POST',
      '/api/transactions',
      { Authorization: `Bearer ${token1}` },
      {
        symbol: 'SOL',
        type: 'BUY',
        quantity: -5,
        price: 150,
      }
    );
    assertTest(
      negQtyRes.statusCode === 400 &&
        negQtyRes.body.error.message.includes('Quantity must be a positive finite number'),
      'Negative Quantity Rejection (quantity = -5)'
    );

    // Test 6: Zero/Negative Price Rejection
    const zeroPriceRes = await request(
      'POST',
      '/api/transactions',
      { Authorization: `Bearer ${token1}` },
      {
        symbol: 'SOL',
        type: 'BUY',
        quantity: 10,
        price: 0,
      }
    );
    assertTest(
      zeroPriceRes.statusCode === 400 &&
        zeroPriceRes.body.error.message.includes('Price must be a positive finite number'),
      'Zero Price Rejection (price = 0)'
    );

    const stringQtyRes = await request(
      'POST',
      '/api/transactions',
      { Authorization: `Bearer ${token1}` },
      {
        symbol: 'SOL',
        type: 'BUY',
        quantity: 'invalid_string',
        price: 150,
      }
    );
    assertTest(
      stringQtyRes.statusCode === 400 &&
        stringQtyRes.body.error.message.includes('Quantity must be a positive finite number'),
      'Non-numeric Quantity Rejection'
    );

    // Test 7: Unauthenticated Request Rejection
    const unauthRes = await request('POST', '/api/transactions', {}, {
      symbol: 'BTC',
      type: 'BUY',
      quantity: 1,
      price: 50000,
    });
    assertTest(
      unauthRes.statusCode === 401 &&
        unauthRes.body.success === false &&
        unauthRes.body.error.message.includes('token missing'),
      'Unauthenticated Request Rejection (401)'
    );

    // Test 8: User can only see their own transactions, sorted newest first
    const user1TxRes = await request(
      'GET',
      '/api/transactions',
      { Authorization: `Bearer ${token1}` }
    );
    assertTest(
      user1TxRes.statusCode === 200 &&
        user1TxRes.body.count === 3 &&
        user1TxRes.body.transactions[0].type === 'SELL' && // SELL 5 ETH created latest (newest first)
        user1TxRes.body.transactions[2].symbol === 'BTC',
      'User 1 Transaction Listing & Newest First Sorting'
    );

    const user2TxRes = await request(
      'GET',
      '/api/transactions',
      { Authorization: `Bearer ${token2}` }
    );
    assertTest(
      user2TxRes.statusCode === 200 && user2TxRes.body.count === 0,
      'User 2 sees empty transaction list (User Isolation)'
    );

    // Test 9: User cannot access another user's transaction by ID
    const crossAccessRes = await request(
      'GET',
      `/api/transactions/${tx1Id}`,
      { Authorization: `Bearer ${token2}` }
    );
    assertTest(
      crossAccessRes.statusCode === 404 &&
        crossAccessRes.body.error.message.includes('Transaction not found'),
      'User 2 Accessing User 1 Transaction Rejection (404 Not Found)'
    );

    // Test 10: User cannot delete another user's transaction
    const crossDeleteRes = await request(
      'DELETE',
      `/api/transactions/${tx1Id}`,
      { Authorization: `Bearer ${token2}` }
    );
    assertTest(
      crossDeleteRes.statusCode === 404 &&
        crossDeleteRes.body.error.message.includes('Transaction not found'),
      'User 2 Deleting User 1 Transaction Rejection (404 Not Found)'
    );

    // Test 11: User can delete their own transaction
    const deleteOwnRes = await request(
      'DELETE',
      `/api/transactions/${tx1Id}`,
      { Authorization: `Bearer ${token1}` }
    );
    assertTest(
      deleteOwnRes.statusCode === 200 &&
        deleteOwnRes.body.success === true &&
        deleteOwnRes.body.message.includes('deleted successfully'),
      'User 1 Successfully Deletes Own Transaction'
    );

    await User.deleteMany({});
    await Transaction.deleteMany({});

    console.log(
      `\n--- Transaction Test Suite Results: ${passedCount}/${totalCount} Passed ---\n`
    );

    if (passedCount !== totalCount) {
      process.exitCode = 1;
    }
  } catch (err) {
    console.error('Transaction test suite failed:', err);
    process.exitCode = 1;
  } finally {
    if (server) server.close();
    if (mongoose.connection && mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    if (mongoServer) await mongoServer.stop();
  }
}

runTransactionTests();
