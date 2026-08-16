const http = require('http');
const app = require('../app');
const marketDataService = require('../services/marketData.service');

let server;
let PORT = 5004;

function request(method, path) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: 'localhost',
        port: PORT,
        path,
        method,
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

async function runMarketTests() {
  console.log('\n--- Starting Market Data Automated Test Suite ---\n');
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
    server = app.listen(PORT);

    // Mock API Data
    const mockCoinGeckoResponse = {
      bitcoin: { usd: 95000 },
      ethereum: { usd: 3200 },
      solana: { usd: 140 },
    };

    let externalCallCount = 0;

    // Set up mock fetch implementation
    marketDataService.setMockFetch(async (url, options) => {
      externalCallCount++;

      // Simulate timeout if signal is aborted
      if (options && options.signal && options.signal.aborted) {
        const err = new Error('The operation was aborted');
        err.name = 'AbortError';
        throw err;
      }

      return {
        ok: true,
        status: 200,
        json: async () => mockCoinGeckoResponse,
      };
    });

    // Clear cache before starting
    marketDataService.clearCache();

    // Test 1: Successful GET /api/market/prices (All prices transformed)
    const allPricesRes = await request('GET', '/api/market/prices');
    assertTest(
      allPricesRes.statusCode === 200 &&
        allPricesRes.body.success === true &&
        allPricesRes.body.data.BTC === 95000 &&
        allPricesRes.body.data.ETH === 3200 &&
        allPricesRes.body.data.SOL === 140,
      'Successful All Prices Retrieval & Response Transformation (GET /api/market/prices)'
    );

    // Test 2: Cache Behavior Verification (Second call serves cached data without calling external API)
    const initialCallCount = externalCallCount;
    const cachedPricesRes = await request('GET', '/api/market/prices');
    assertTest(
      cachedPricesRes.statusCode === 200 &&
        cachedPricesRes.body.data.BTC === 95000 &&
        externalCallCount === initialCallCount,
      'In-Memory Cache Hit (No additional external API call)'
    );

    // Test 3: Successful single symbol queries (BTC, ETH, SOL)
    const btcRes = await request('GET', '/api/market/prices/BTC');
    assertTest(
      btcRes.statusCode === 200 &&
        btcRes.body.success === true &&
        btcRes.body.data.symbol === 'BTC' &&
        btcRes.body.data.price === 95000,
      'Single Symbol Price Retrieval (GET /api/market/prices/BTC)'
    );

    const ethRes = await request('GET', '/api/market/prices/ETH');
    assertTest(
      ethRes.statusCode === 200 &&
        ethRes.body.data.symbol === 'ETH' &&
        ethRes.body.data.price === 3200,
      'Single Symbol Price Retrieval (GET /api/market/prices/ETH)'
    );

    const solRes = await request('GET', '/api/market/prices/SOL');
    assertTest(
      solRes.statusCode === 200 &&
        solRes.body.data.symbol === 'SOL' &&
        solRes.body.data.price === 140,
      'Single Symbol Price Retrieval (GET /api/market/prices/SOL)'
    );

    // Test 4: Unsupported symbol query rejection (400 Bad Request)
    const dogeRes = await request('GET', '/api/market/prices/DOGE');
    assertTest(
      dogeRes.statusCode === 400 &&
        dogeRes.body.success === false &&
        dogeRes.body.error.message.includes('not supported'),
      'Unsupported Symbol Rejection (GET /api/market/prices/DOGE -> 400)'
    );

    // Test 5: External API Error Handling (Simulating HTTP 500 error when cache is empty)
    marketDataService.clearCache();
    marketDataService.setMockFetch(async () => ({
      ok: false,
      status: 500,
      json: async () => ({ error: 'Server Error' }),
    }));

    const errRes = await request('GET', '/api/market/prices');
    assertTest(
      errRes.statusCode === 503 &&
        errRes.body.success === false &&
        errRes.body.error.message.includes('Unable to fetch market data'),
      'External API Failure Handling (503 Service Unavailable)'
    );

    // Test 6: External API Timeout Handling
    marketDataService.clearCache();
    marketDataService.setMockFetch(async (url, options) => {
      const err = new Error('The operation was aborted');
      err.name = 'AbortError';
      throw err;
    });

    const timeoutRes = await request('GET', '/api/market/prices');
    assertTest(
      timeoutRes.statusCode === 503 &&
        timeoutRes.body.success === false &&
        timeoutRes.body.error.message.includes('timed out'),
      'External API Timeout Handling (503 Service Unavailable)'
    );

    // Test 7: Stale Cache Fallback on API Failure
    marketDataService.clearCache();
    marketDataService.setMockFetch(async () => ({
      ok: true,
      status: 200,
      json: async () => mockCoinGeckoResponse,
    }));
    // Populate cache
    await marketDataService.getMarketPrices();

    // Expire cache timestamp artificially to force re-fetch attempt
    marketDataService.expireCache();

    // Make mock fetch fail
    marketDataService.setMockFetch(async () => {
      throw new Error('Network Connection Failed');
    });

    const stalePrices = await marketDataService.getMarketPrices();
    assertTest(
      stalePrices.BTC === 95000 && stalePrices._stale === true,
      'Stale Cache Fallback on Network Error'
    );

    // Reset mock fetch hook and cache
    marketDataService.setMockFetch(null);
    marketDataService.clearCache();

    console.log(
      `\n--- Market Data Test Suite Results: ${passedCount}/${totalCount} Passed ---\n`
    );

    if (passedCount !== totalCount) {
      process.exitCode = 1;
    }
  } catch (err) {
    console.error('Market data test suite error:', err);
    process.exitCode = 1;
  } finally {
    if (server) server.close();
  }
}

runMarketTests();
