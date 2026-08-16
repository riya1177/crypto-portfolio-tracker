/**
 * API Fetch Helper Module
 */
const API_BASE_URL = '/api';

async function apiFetch(endpoint, options = {}) {
  const token = localStorage.getItem('token');

  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const config = {
    ...options,
    headers,
  };

  if (config.body && typeof config.body === 'object' && !(config.body instanceof String)) {
    config.body = JSON.stringify(config.body);
  }

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, config);

    // Handle 401 Unauthorized globally
    if (response.status === 401) {
      // Clear token and redirect if on protected page
      if (window.location.pathname.includes('dashboard')) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login.html';
      }
    }

    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        statusCode: response.status,
        error: data.error || { message: 'An unexpected server error occurred' },
      };
    }

    return data;
  } catch (err) {
    console.error('API Request Error:', err);
    return {
      success: false,
      statusCode: 0,
      error: {
        message: 'Network connection failed. Please check your internet connection.',
      },
    };
  }
}
