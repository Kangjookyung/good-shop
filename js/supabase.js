// Supabase 클라이언트 + 인증 유틸을 전역(window.app)으로 노출.
// 모든 페이지에서 supabase-js v2 UMD 번들을 먼저 로드한 뒤 이 파일을 불러야 한다.
(function () {
  const { SUPABASE_URL, SUPABASE_ANON_KEY, ADMIN_EMAIL } = window.APP_CONFIG;
  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  async function getUser() {
    const { data } = await client.auth.getUser();
    return data.user || null;
  }

  function isAdmin(user) {
    return !!user && user.email === ADMIN_EMAIL;
  }

  // 로그인 필요 페이지 진입 가드 — 미로그인이면 login.html로 보낸다.
  async function requireLogin() {
    const user = await getUser();
    if (!user) {
      window.location.href = 'login.html';
      return null;
    }
    return user;
  }

  // 관리자 전용 페이지 진입 가드.
  async function requireAdmin() {
    const user = await requireLogin();
    if (!user) return null;
    if (!isAdmin(user)) {
      alert('관리자만 접근할 수 있습니다.');
      window.location.href = 'index.html';
      return null;
    }
    return user;
  }

  async function signOut() {
    await client.auth.signOut();
    window.location.href = 'index.html';
  }

  window.app = {
    sb: client,
    getUser,
    isAdmin,
    requireLogin,
    requireAdmin,
    signOut,
  };
})();
