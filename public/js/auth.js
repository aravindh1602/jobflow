// Handles the login/register page (index.html)
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.dataset.tab;
    document.getElementById('login-form').classList.toggle('hidden', tab !== 'login');
    document.getElementById('register-form').classList.toggle('hidden', tab !== 'register');
  });
});

// If already logged in, skip straight to the dashboard
if (getToken()) {
  window.location.href = 'dashboard.html';
}

document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = document.getElementById('login-msg');
  msg.textContent = '';
  try {
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    const { token } = await Api.login(email, password);
    setToken(token);
    window.location.href = 'dashboard.html';
  } catch (err) {
    msg.textContent = err.message;
  }
});

document.getElementById('register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = document.getElementById('register-msg');
  msg.textContent = '';
  try {
    const name = document.getElementById('register-name').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    const { token } = await Api.register(name, email, password);
    setToken(token);
    window.location.href = 'dashboard.html';
  } catch (err) {
    msg.textContent = err.message;
  }
});
