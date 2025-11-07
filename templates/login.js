document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const username = e.target.username.value.trim();
  const password = e.target.password.value.trim();
  const errorMsg = document.getElementById('errorMsg');
  errorMsg.textContent = '';

  if (!username || !password) {
    errorMsg.textContent = 'Please enter both username and password.';
    return;
  }

  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ username, password })
    });

    const data = await response.json(); // ✅ Only call once

    if (response.ok) {
      window.location.href = data.redirect || '/index.html'; // fallback in case redirect is missing
    } else {
      errorMsg.textContent = data.message || 'Login failed';
    }
  } catch (error) {
    errorMsg.textContent = 'An error occurred. Please try again.';
    console.error(error);
  }
});
