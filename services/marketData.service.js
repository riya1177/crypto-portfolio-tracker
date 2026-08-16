const SUPPORTED_SYMBOLS = ['BTC', 'ETH', 'SOL'];

const SYMBOL_TO_COINGECKO_ID = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  SOL: 'solana',
};

const COINGECKO_ID_TO_SYMBOL = {
  bitcoin: 'BTC',
  ethereum: 'ETH',
  solana: 'SOL',
};

// In-Memory Cache State
let cacheData = null;
let cacheTimestamp = 0;

// Custom fetch hook for unit testing/mocking
let customFetch = null;

/**
 * Configure a custom fetch implementation for unit testing
 */
const setMockFetch = (mockFn) => {
  customFetch = mockFn;
};

/**
 * Clear current market data cache
 */
const clearCache = () => {
  cacheData = null;
  cacheTimestamp = 0;
};

/**
 * Force cache timestamp to 0 to simulate cache expiration for testing
 */
const expireCache = () => {
  cacheTimestamp = 0;
};

/**
 * Get cache TTL in milliseconds from env
 */
const getCacheTTL = () => {
  const seconds = parseInt(process.env.MARKET_DATA_CACHE_TTL || '60', 10);
  return (isNaN(seconds) ? 60 : seconds) * 1000;
};

/**
 * Get request timeout in milliseconds from env
 */
const getRequestTimeout = () => {
  const ms = parseInt(process.env.MARKET_DATA_TIMEOUT || '5000', 10);
  return isNaN(ms) ? 5000 : ms;
};

/**
 * Fetch market prices for all supported symbols from external API
 * @returns {Promise<Object>} Map of symbol to USD price
 */
const fetchExternalMarketPrices = async () => {
  const baseUrl =
    process.env.MARKET_DATA_API_URL ||
    'https://api.coingecko.com/api/v3/simple/price';

  const ids = Object.values(SYMBOL_TO_COINGECKO_ID).join(',');
  const url = `${baseUrl}?ids=${ids}&vs_currencies=usd`;

  const timeoutMs = getRequestTimeout();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const fetchFn = customFetch || globalThis.fetch;
    if (!fetchFn) {
      throw new Error('Global fetch is not supported in this Node environment');
    }

    const response = await fetchFn(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(
        `External market API returned HTTP status ${response.status}`
      );
    }

    const data = await response.json();

    // Validate and transform response structure
    const transformed = {};
    for (const [coinId, symbol] of Object.entries(COINGECKO_ID_TO_SYMBOL)) {
      if (
        data &&
        data[coinId] &&
        typeof data[coinId].usd === 'number' &&
        Number.isFinite(data[coinId].usd)
      ) {
        transformed[symbol] = data[coinId].usd;
      } else {
        throw new Error(
          `Invalid or missing price data for asset ${symbol} from market API`
        );
      }
    }

    return transformed;
  } catch (error) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new Error(
        `Market data request timed out after ${timeoutMs}ms`
      );
    }
    throw error;
  }
};

/**
 * Get current market prices with caching and fault tolerance
 * @returns {Promise<Object>} Object with prices for BTC, ETH, SOL
 */
const getMarketPrices = async () => {
  const now = Date.now();
  const ttl = getCacheTTL();

  // Return fresh cached data if within TTL
  if (cacheData && now - cacheTimestamp < ttl) {
    return { ...cacheData, _cached: true };
  }

  try {
    const freshData = await fetchExternalMarketPrices();
    cacheData = freshData;
    cacheTimestamp = Date.now();
    return { ...cacheData, _cached: false };
  } catch (error) {
    console.error(`[MarketDataService] API Fetch Warning: ${error.message}`);

    // Serve stale cache if available when API fails
    if (cacheData) {
      console.warn('[MarketDataService] Returning stale cached market prices');
      return { ...cacheData, _cached: true, _stale: true };
    }

    throw new Error(
      `Unable to fetch market data: ${error.message}`
    );
  }
};

/**
 * Get price for a specific supported cryptocurrency symbol
 * @param {string} symbol Symbol e.g. BTC, ETH, SOL
 * @returns {Promise<Object>} { symbol, price }
 */
const getMarketPriceBySymbol = async (symbol) => {
  const upperSymbol =
    typeof symbol === 'string' ? symbol.trim().toUpperCase() : '';

  if (!SUPPORTED_SYMBOLS.includes(upperSymbol)) {
    const error = new Error(
      `Symbol '${symbol}' is not supported. Supported symbols: ${SUPPORTED_SYMBOLS.join(', ')}`
    );
    error.statusCode = 400;
    throw error;
  }

  const allPrices = await getMarketPrices();

  return {
    symbol: upperSymbol,
    price: allPrices[upperSymbol],
  };
};

module.exports = {
  SUPPORTED_SYMBOLS,
  getMarketPrices,
  getMarketPriceBySymbol,
  clearCache,
  expireCache,
  setMockFetch,
};
