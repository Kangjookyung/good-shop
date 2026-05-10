(async function () {
  const sb = window.app.sb;
  const alertBox = document.getElementById('alert');
  const detailBox = document.getElementById('detail');
  const heading = document.querySelector('main h2');

  function show(msg, kind = 'info') {
    alertBox.innerHTML = `<div class="alert alert-${kind}">${msg}</div>`;
  }

  // Toss는 successUrl로 paymentKey, orderId, amount를 query string으로 전달한다.
  const params = new URLSearchParams(window.location.search);
  const paymentKey = params.get('paymentKey');
  const orderId = params.get('orderId');
  const amount = Number(params.get('amount'));

  if (!paymentKey || !orderId || !Number.isFinite(amount)) {
    heading.textContent = '결제 정보를 확인할 수 없습니다';
    show('결제 콜백에 필요한 파라미터가 없습니다.', 'error');
    return;
  }

  const user = await window.app.requireLogin();
  if (!user) return;

  // 결제 요청 시점에 저장해둔 주문 정보로 product_id/이름 등을 복원한다.
  let pending = null;
  try {
    pending = JSON.parse(sessionStorage.getItem('pendingOrder') || 'null');
  } catch (_) {}

  if (!pending || pending.orderId !== orderId || pending.amount !== amount) {
    heading.textContent = '주문 정보가 일치하지 않습니다';
    show('이 브라우저에서 시작한 주문이 아닙니다.', 'error');
    return;
  }

  // 정적 호스팅이라 secret key로 confirm을 호출할 수 없다.
  // 테스트 모드 데모용으로 결제 콜백 정보를 그대로 payments 테이블에 기록한다.
  // 프로덕션에서는 Supabase Edge Function 등 서버사이드에서 confirm을 호출해야 한다 (CLAUDE.md 참고).
  const { error } = await sb.from('payments').insert({
    user_id: user.id,
    user_email: user.email,
    product_id: pending.productId,
    order_id: orderId,
    payment_key: paymentKey,
    amount,
    status: 'DONE',
  });

  if (error) {
    heading.textContent = '결제 기록 실패';
    show('payments 테이블에 기록하지 못했습니다: ' + error.message, 'error');
    return;
  }

  sessionStorage.removeItem('pendingOrder');
  heading.textContent = '결제가 완료되었습니다 🎉';
  show(`${pending.productName} · ${amount.toLocaleString('ko-KR')}원`, 'success');
  detailBox.innerHTML = `
    <div>주문번호: <code>${orderId}</code></div>
    <div>결제키: <code>${paymentKey}</code></div>
  `;
})();
