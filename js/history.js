(async function () {
  const sb = window.app.sb;
  const root = document.getElementById('content');

  const user = await window.app.requireLogin();
  if (!user) return;

  // RLS로 본인 행만 보이지만, 명시적으로도 user_id 필터를 둔다.
  const { data, error } = await sb
    .from('payments')
    .select('id, order_id, amount, status, created_at, products(name)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    root.innerHTML = `<div class="alert alert-error">불러오기 실패: ${error.message}</div>`;
    return;
  }
  if (!data || data.length === 0) {
    root.innerHTML = '<div class="empty">아직 결제 내역이 없습니다.</div>';
    return;
  }

  const rows = data
    .map(
      (p) => `
        <tr>
          <td>${formatDate(p.created_at)}</td>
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
