/**
 * Authentication Helper Module
 */
function getToken() {
  return localStorage.getItem('token');
}

function setToken(token) {
  localStorage.setItem('token', token);
}

function getUser() {
  const userStr = localStorage.getItem('user');
  try {
    return userStr ? JSON.parse(userStr) : null;
  } catch (e) {
    return null;
  }
}

function setUser(user) {
  localStorage.setItem('user', JSON.stringify(user));
}

function logoutAndRedirect() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = '/login.html';
}

function requireAuth() {
  const token = getToken();
  if (!token) {
    window.location.href = '/login.html';
  }
}

function redirectIfAuthenticated() {
  const token = getToken();
  if (token) {
    window.location.href = '/dashboard.html';
  }
}
