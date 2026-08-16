const http = require('http');
const mongoose = require('mongoose');
const app = require('../app');

let mongoServer;
let server;
let PORT = 5002;

// Helper to send HTTP requests to test server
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

async function runAuthTests() {
  console.log('\n--- Starting Authentication Automated Test Suite ---\n');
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
    // Attempt local MongoDB connection first
    let dbConnected = false;
    try {
      await mongoose.connect('mongodb://127.0.0.1:27017/crypto_tracker_test', {
        serverSelectionTimeoutMS: 2000,
      });
      dbConnected = true;
      console.log('[Test DB] Connected to local MongoDB test database');
    } catch (e) {
      console.log('[Test DB] Local MongoDB not active, spinning up memory server...');
      const { MongoMemoryServer } = require('mongodb-memory-server');
      mongoServer = await MongoMemoryServer.create();
      const uri = mongoServer.getUri();
      await mongoose.connect(uri);
      dbConnected = true;
      console.log('[Test DB] Connected to MongoMemoryServer');
    }

    // Clean test collection before starting
    const User = require('../models/User');
    await User.deleteMany({});

    // Start Express Test Server
    server = app.listen(PORT);

    // Test Data
    const testUser = {
      name: 'Alice Crypto',
      email: 'alice@example.com',
      password: 'securepassword123',
    };

    let authToken = '';

    // Test 1: Successful registration
    const regRes = await request('POST', '/api/auth/register', {}, testUser);
    assertTest(
      regRes.statusCode === 201 &&
        regRes.body.success === true &&
        typeof regRes.body.token === 'string' &&
        regRes.body.user.email === testUser.email &&
        regRes.body.user.password === undefined &&
        regRes.body.user.passwordHash === undefined,
      'Successful Registration (POST /api/auth/register)'
    );

    authToken = regRes.body.token;

    // Test 2: Password exposure check on registration
    const stringifiedRegBody = JSON.stringify(regRes.body);
    assertTest(
      !stringifiedRegBody.includes('password') &&
        !stringifiedRegBody.includes('securepassword123'),
      'Never expose password/hash in registration response'
    );

    // Test 3: Duplicate email registration error
    const dupRes = await request('POST', '/api/auth/register', {}, testUser);
    assertTest(
      dupRes.statusCode === 400 &&
        dupRes.body.success === false &&
        dupRes.body.error.message.includes('already exists'),
      'Duplicate Email Registration Rejection'
    );

    // Test 4: Successful login
    const loginRes = await request('POST', '/api/auth/login', {}, {
      email: testUser.email,
      password: testUser.password,
    });
    assertTest(
      loginRes.statusCode === 200 &&
        loginRes.body.success === true &&
        typeof loginRes.body.token === 'string' &&
        loginRes.body.user.email === testUser.email &&
        loginRes.body.user.password === undefined,
      'Successful Login (POST /api/auth/login)'
    );

    // Test 5: Password exposure check on login
    const stringifiedLoginBody = JSON.stringify(loginRes.body);
    assertTest(
      !stringifiedLoginBody.includes('password') &&
        !stringifiedLoginBody.includes('securepassword123'),
      'Never expose password/hash in login response'
    );

    // Test 6: Incorrect password login rejection
    const badPassRes = await request('POST', '/api/auth/login', {}, {
      email: testUser.email,
      password: 'wrongpassword',
    });
    assertTest(
      badPassRes.statusCode === 401 &&
        badPassRes.body.success === false &&
        badPassRes.body.error.message.includes('Invalid email or password'),
      'Incorrect Password Rejection'
    );

    // Test 7: Protected GET /api/auth/me route with valid JWT token
    const meRes = await request(
      'GET',
      '/api/auth/me',
      { Authorization: `Bearer ${authToken}` }
    );
    assertTest(
      meRes.statusCode === 200 &&
        meRes.body.success === true &&
        meRes.body.user.email === testUser.email &&
        meRes.body.user.password === undefined,
      'Protected GET /api/auth/me Route with Valid JWT'
    );

    // Test 8: Protected route missing JWT token rejection
    const noTokenRes = await request('GET', '/api/auth/me');
    assertTest(
      noTokenRes.statusCode === 401 &&
        noTokenRes.body.success === false &&
        noTokenRes.body.error.message.includes('token missing'),
      'Protected Route Missing Token Rejection'
    );

    // Test 9: Protected route invalid JWT token rejection
    const invalidTokenRes = await request(
      'GET',
      '/api/auth/me',
      { Authorization: 'Bearer invalid_jwt_token_payload' }
    );
    assertTest(
      invalidTokenRes.statusCode === 401 &&
        invalidTokenRes.body.success === false &&
        invalidTokenRes.body.error.message.includes('invalid or expired token'),
      'Protected Route Invalid Token Rejection'
    );

    // Clean up test database collection
    await User.deleteMany({});

    console.log(
      `\n--- Authentication Test Suite Results: ${passedCount}/${totalCount} Passed ---\n`
    );

    if (passedCount !== totalCount) {
      process.exitCode = 1;
    }
  } catch (error) {
    console.error('Auth test suite failed with error:', error);
    process.exitCode = 1;
  } finally {
    if (server) server.close();
    if (mongoose.connection && mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    if (mongoServer) await mongoServer.stop();
  }
}

runAuthTests();
