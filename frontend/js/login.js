document.addEventListener('DOMContentLoaded', () => {
  redirectIfAuthenticated();

  const loginForm = document.getElementById('loginForm');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const alertBox = document.getElementById('alertBox');
  const submitBtn = document.getElementById('submitBtn');

  function showAlert(msg) {
    alertBox.textContent = msg;
    alertBox.style.display = 'block';
  }

  function hideAlert() {
    alertBox.style.display = 'none';
    alertBox.textContent = '';
  }

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert();

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
      showAlert('Please enter both email and password.');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner"></span> Signing In...';

    const result = await apiFetch('/auth/login', {
      method: 'POST',
      body: { email, password },
    });

    submitBtn.disabled = false;
    submitBtn.textContent = 'Sign In';

    if (result.success && result.token) {
      setToken(result.token);
      setUser(result.user);
      window.location.href = '/dashboard.html';
    } else {
      const errMsg =
        result.error && result.error.message
          ? result.error.message
          : 'Invalid credentials or login failed.';
      showAlert(errMsg);
    }
  });
});
