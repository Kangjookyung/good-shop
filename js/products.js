(async function () {
  const sb = window.app.sb;
  const grid = document.getElementById('products');
  const alertBox = document.getElementById('alert');

  function showAlert(msg, kind = 'error') {
    alertBox.innerHTML = msg ? `<div class="alert alert-${kind}">${msg}</div>` : '';
  }

  // 가격은 정수(원). image_url은 nullable.
  const { data: products, error } = await sb
    .from('products')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    grid.innerHTML = '';
    showAlert('상품을 불러오지 못했습니다: ' + error.message);
    return;
  }
  if (!products || products.length === 0) {
    grid.innerHTML = '<div class="empty">등록된 상품이 없습니다.</div>';
    return;
  }

  grid.innerHTML = products
    .map((p) => {
      const img = p.image_url
        ? `<img src="${p.image_url}" alt="${escapeHtml(p.name)}" />`
        : '🛍️';
      return `
        <div class="product">
          <div class="product-img">${img}</div>
          <div class="product-body">
            <div class="product-name">${escapeHtml(p.name)}</div>
            <div class="product-desc">${escapeHtml(p.description || '')}</div>
            <div class="product-price">${formatPrice(p.price)}원</div>
            <button class="btn" data-buy="${p.id}">구매하기</button>
          </div>
        </div>
      `;
    })
    .join('');

  grid.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-buy]');
    if (!btn) return;
    const product = products.find((x) => String(x.id) === btn.dataset.buy);
    if (!product) return;
    await startPayment(product, btn);
  });

  async function startPayment(product, btn) {
    btn.disabled = true;
    showAlert('');
    try {
      const user = await window.app.getUser();
      if (!user) {
        // 로그인 후 돌아오기 위해 의도를 저장.
        sessionStorage.setItem('postLoginRedirect', 'products.html');
        window.location.href = 'login.html';
        return;
      }

      const orderId = 'order_' + (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '_' + Math.random().toString(36).slice(2));

      // 성공 콜백에서 검증/기록할 수 있도록 주문 정보를 잠시 저장.
      sessionStorage.setItem(
        'pendingOrder',
        JSON.stringify({
          orderId,
          productId: product.id,
          amount: product.price,
          productName: product.name,
        })
      );

      const tossPayments = TossPayments(window.APP_CONFIG.TOSS_CLIENT_KEY);
      const origin = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');
      await tossPayments.requestPayment('카드', {
        amount: product.price,
        orderId,
        orderName: product.name,
        customerEmail: user.email,
        successUrl: origin + 'payment-success.html',
        failUrl: origin + 'payment-fail.html',
      });
    } catch (err) {
      // 사용자가 결제창을 닫은 경우 등.
      showAlert(err.message || String(err));
      btn.disabled = false;
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
    );
  }
  function formatPrice(n) {
    return Number(n).toLocaleString('ko-KR');
  }
})();
