(async function () {
  const sb = window.app.sb;
  const root = document.getElementById('content');
  const summary = document.getElementById('summary');

  const user = await window.app.requireAdmin();
  if (!user) return;

  // RLS 정책에서 admin@admin.com만 전체 SELECT 가능하도록 설정해두면
  // 클라이언트 쿼리는 단순히 모든 행을 받아오면 된다.
  const { data, error } = await sb
    .from('payments')
    .select('id, order_id, user_email, amount, status, created_at, products(name)')
    .order('created_at', { ascending: false });

  if (error) {
    root.innerHTML = `<div class="alert alert-error">불러오기 실패: ${error.message}</div>`;
    return;
  }
  if (!data || data.length === 0) {
    summary.textContent = '';
    root.innerHTML = '<div class="empty">아직 결제 내역이 없습니다.</div>';
    return;
  }

  const total = data
    .filter((p) => p.status === 'DONE')
    .reduce((s, p) => s + Number(p.amount), 0);
  summary.textContent = `총 ${data.length}건 · 완료 합계 ${total.toLocaleString('ko-KR')}원`;

  const rows = data
    .map(
      (p) => `
        <tr>
          <td>${formatDate(p.created_at)}</td>
          <td>${escapeHtml(p.user_email || '-')}</td>
          <td>${escapeHtml(p.products?.name || '-')}</td>
          <td>${Number(p.amount).toLocaleString('ko-KR')}원</td>
          <td class="status-${p.status}">${p.status}</td>
          <td><code style="font-size:12px;">${escapeHtml(p.order_id)}</code></td>
        </tr>`
    )
    .join('');

  root.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>일시</th>
          <th>구매자</th>
          <th>상품</th>
          <th>금액</th>
          <th>상태</th>
          <th>주문번호</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
    );
  }
  function formatDate(s) {
    const d = new Date(s);
    return d.toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' });
  }
})();
