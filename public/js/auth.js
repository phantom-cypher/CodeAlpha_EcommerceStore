import { apiFetch } from './api.js';
import { initLayout, showToast } from './layout.js';

const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const errorBox = document.getElementById('auth-error');

function getSafeRedirect() {
  const next = new URLSearchParams(window.location.search).get('next');
  if (next && next.startsWith('/') && !next.startsWith('//')) {
    return next;
  }
  return '/';
}

function showError(msg) {
  errorBox.textContent = msg;
  errorBox.style.display = 'block';
}

function clearError() {
  errorBox.style.display = 'none';
}

tabLogin.addEventListener('click', () => {
  clearError();
  tabLogin.classList.add('active');
  tabRegister.classList.remove('active');
  loginForm.style.display = 'grid';
  registerForm.style.display = 'none';
});

tabRegister.addEventListener('click', () => {
  clearError();
  tabRegister.classList.add('active');
  tabLogin.classList.remove('active');
  registerForm.style.display = 'grid';
  loginForm.style.display = 'none';
});

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearError();
  try {
    await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: document.getElementById('login-email').value.trim(),
        password: document.getElementById('login-password').value,
      }),
    });
    showToast('Signed in!');
    window.location.href = getSafeRedirect();
  } catch (err) {
    showError(err.message);
  }
});

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearError();
  try {
    await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: document.getElementById('reg-name').value.trim(),
        email: document.getElementById('reg-email').value.trim(),
        password: document.getElementById('reg-password').value,
      }),
    });
    showToast('Account created!');
    window.location.href = getSafeRedirect();
  } catch (err) {
    showError(err.message);
  }
});

const user = await initLayout('auth');
if (user) {
  window.location.href = getSafeRedirect();
}
