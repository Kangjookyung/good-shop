(function () {
  const sb = window.app.sb;

  const tabs = document.querySelectorAll('.tab');
  const submitBtn = document.getElementById('submit-btn');
  const form = document.getElementById('auth-form');
  const alertBox = document.getElementById('alert');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');

  let mode = 'login';

  function setMode(next) {
    mode = next;
    tabs.forEach((t) => t.classList.toggle('active', t.dataset.mode === mode));
    submitBtn.textContent = mode === 'login' ? '로그인' : '회원가입';
    passwordInput.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
    showAlert('');
  }

  function showAlert(msg, kind = 'error') {
    if (!msg) {
      alertBox.innerHTML = '';
      return;
    }
    alertBox.innerHTML = `<div class="alert alert-${kind}">${msg}</div>`;
  }

  tabs.forEach((t) => t.addEventListener('click', () => setMode(t.dataset.mode)));

  // 이미 로그인되어 있으면 메인으로 보낸다.
  window.app.getUser().then((user) => {
    if (user) window.location.href = 'index.html';
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    submitBtn.disabled = true;
    showAlert('');

    try {
      if (mode === 'login') {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        window.location.href = 'index.html';
      } else {
        const { data, error } = await sb.auth.signUp({ email, password });
        if (error) throw error;
        // 이메일 인증을 꺼둔 환경 가정 — session이 즉시 발급된다.
        if (data.session) {
          window.location.href = 'index.html';
        } else {
          showAlert(
            '계정이 생성되었지만 세션이 발급되지 않았습니다. ' +
              'Supabase 대시보드에서 이메일 인증(Confirm email)을 꺼주세요.',
            'info'
          );
        }
      }
    } catch (err) {
      showAlert(err.message || String(err));
    } finally {
      submitBtn.disabled = false;
    }
  });
})();
