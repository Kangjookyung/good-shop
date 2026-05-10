// 모든 페이지 상단 네비게이션을 동적으로 그려준다.
// 로그인 상태와 관리자 여부에 따라 표시되는 메뉴가 달라진다.
(async function renderNav() {
  const mount = document.getElementById('nav');
  if (!mount) return;

  const user = await window.app.getUser();
  const admin = window.app.isAdmin(user);

  const links = [
    { href: 'index.html', label: '홈' },
    { href: 'products.html', label: '상품' },
  ];
  if (user) links.push({ href: 'history.html', label: '내 결제 내역' });
  if (admin) links.push({ href: 'admin.html', label: '관리자' });

  const linksHtml = links
    .map((l) => `<a href="${l.href}">${l.label}</a>`)
    .join('');

  const right = user
    ? `<span class="nav-user">${user.email}</span>
       <button id="nav-logout" class="btn btn-ghost">로그아웃</button>`
    : `<a href="login.html" class="btn">로그인</a>`;

  mount.innerHTML = `
    <div class="nav-inner">
      <a href="index.html" class="nav-brand">Goods Shop</a>
      <nav class="nav-links">${linksHtml}</nav>
      <div class="nav-right">${right}</div>
    </div>
  `;

  const logoutBtn = document.getElementById('nav-logout');
  if (logoutBtn) logoutBtn.addEventListener('click', () => window.app.signOut());
})();
