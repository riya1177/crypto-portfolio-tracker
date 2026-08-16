document.addEventListener('DOMContentLoaded', () => {
  redirectIfAuthenticated();

  const registerForm = document.getElementById('registerForm');
  const nameInput = document.getElementById('name');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const confirmPasswordInput = document.getElementById('confirmPassword');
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

  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert();

    const name = nameInput.value.trim();
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    if (!name || !email || !password || !confirmPassword) {
      showAlert('All fields are required.');
      return;
    }

    if (password.length < 6) {
      showAlert('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      showAlert('Passwords do not match.');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner"></span> Creating Account...';

    const result = await apiFetch('/auth/register', {
      method: 'POST',
      body: { name, email, password },
    });

    submitBtn.disabled = false;
    submitBtn.textContent = 'Create Account';

    if (result.success && result.token) {
      setToken(result.token);
      setUser(result.user);
      window.location.href = '/dashboard.html';
    } else {
      const errMsg =
        result.error && result.error.message
          ? result.error.message
          : 'Account registration failed.';
      showAlert(errMsg);
    }
  });
});
