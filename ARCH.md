# Architecture

`CLAUDE.md`가 "무엇을, 어떻게 셋업하는지"라면, 이 문서는 "어떤 부품으로 어떻게 굴러가는지"를 설명합니다.

---

## 디렉토리 구조

```
goods-shop/
├── index.html              # 랜딩
├── login.html              # 로그인/회원가입 (탭으로 모드 전환)
├── products.html           # 상품 목록 + 결제 진입점
├── payment-success.html    # Toss success 콜백 → DB 기록
├── payment-fail.html       # Toss fail 콜백 표시
├── history.html            # 내 결제 내역
├── admin.html              # 관리자 전체 결제 내역
│
├── css/
│   └── style.css           # 모든 페이지 공용 스타일
│
├── js/
│   ├── config.js           # 외부 키 (publishable, test client key, admin email)
│   ├── supabase.js         # Supabase 클라이언트 + 인증 가드 (window.app)
│   ├── nav.js              # 상단 네비 동적 렌더링 (#nav 컨테이너에 주입)
│   ├── login.js            # login.html 동작
│   ├── products.js         # 상품 목록 + 결제 시작
│   ├── payment-success.js  # success 콜백 처리
│   ├── history.js          # 내 결제 내역
│   └── admin.js            # 관리자 결제 내역
│
├── CLAUDE.md               # 프로젝트 개요 + 셋업 가이드
└── ARCH.md                 # (이 문서)
```

빌드 단계 없음. 순수 정적. 모든 HTML은 `<script>` 태그로 외부 라이브러리(`@supabase/supabase-js`, Toss SDK)를 CDN에서 로드합니다.

---

## 스크립트 로드 순서 규약

각 페이지에서 다음 순서를 지킵니다 — 의존 관계가 깨지면 `window.app`이 정의되기 전에 페이지 스크립트가 실행되어 에러가 납니다.

```html
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script src="https://js.tosspayments.com/v1/payment"></script>  <!-- 결제 페이지만 -->
<script src="js/config.js"></script>
<script src="js/supabase.js"></script>
<script src="js/nav.js"></script>
<script src="js/<page>.js"></script>
```

---

## 전역 객체

| 이름 | 어디서 만들어지나 | 무엇 |
| --- | --- | --- |
| `window.APP_CONFIG` | `js/config.js` | 키 상수들 |
| `window.supabase` | CDN 스크립트 | supabase-js v2 모듈 (UMD) |
| `window.app` | `js/supabase.js` | 우리 헬퍼: `sb`, `getUser`, `isAdmin`, `requireLogin`, `requireAdmin`, `signOut` |

페이지 스크립트는 `window.app`만 의존합니다.

---

## 데이터 모델

### `auth.users` (Supabase 내장)

회원가입은 `signUp({ email, password })`로 진행. 이메일 인증 OFF 가정. 관리자는 콘솔에서 `admin@admin.com`으로 직접 생성.

### `public.products`

| 컬럼 | 타입 | 비고 |
| --- | --- | --- |
| `id` | `bigserial` PK | |
| `name` | `text` | |
| `description` | `text` (nullable) | |
| `price` | `integer` | 원 단위 정수 |
| `image_url` | `text` (nullable) | 비어 있으면 이모지 placeholder |
| `created_at` | `timestamptz` | |

**RLS:** `select using (true)` — 비로그인 사용자도 조회 가능. 쓰기는 정책 없음 → 콘솔(서비스롤)에서만 가능.

### `public.payments`

| 컬럼 | 타입 | 비고 |
| --- | --- | --- |
| `id` | `bigserial` PK | |
| `user_id` | `uuid` FK→`auth.users` | RLS 키 |
| `user_email` | `text` | denormalized — admin이 사용자 메일을 보기 위함 |
| `product_id` | `bigint` FK→`products` (`set null`) | 상품이 지워져도 결제 기록은 유지 |
| `order_id` | `text` UNIQUE | Toss 주문번호. 클라이언트가 UUID로 생성 |
| `payment_key` | `text` | Toss가 콜백으로 전달 |
| `amount` | `integer` | |
| `status` | `text` | `DONE` / `FAIL` / `CANCELED` |
| `created_at` | `timestamptz` | |

**RLS 정책 3개:**

1. `users insert own payments` — `INSERT WITH CHECK (auth.uid() = user_id)`
2. `users read own payments` — `SELECT USING (auth.uid() = user_id)`
3. `admin reads all payments` — `SELECT USING ((auth.jwt() ->> 'email') = 'admin@admin.com')`

→ 일반 사용자는 본인 행만 보고/넣고, 관리자는 모든 행을 볼 수 있음. 관리자라도 INSERT/UPDATE/DELETE는 정책에 없으므로 막힘.

> 관리자 판별을 JWT의 `email` 클레임으로 한 이유: 별도 `profiles` 테이블이나 role 컬럼 없이 한 줄로 끝나고, 클라이언트의 `app.isAdmin()` 판별과 정확히 동일한 기준이 되기 때문. 관리자 이메일을 바꾸려면 정책의 문자열도 같이 바꿔야 함을 유의.

---

## 인증 / 라우팅 가드

| 가드 | 어디서 호출 | 실패시 동작 |
| --- | --- | --- |
| (없음) | `index.html`, `login.html`, `products.html`(목록만) | — |
| `requireLogin()` | `history.html`, `payment-success.html`, 결제 시작 시점 | `login.html`로 리다이렉트 |
| `requireAdmin()` | `admin.html` | 비로그인이면 `login.html`, 관리자 아니면 alert 후 `index.html` |

`nav.js`는 가드와 별개로 **항상 비동기로 사용자 상태를 읽어** 메뉴를 다시 그립니다. 그래서 새로고침 직후 잠깐 메뉴가 비어 보이는 짧은 깜빡임이 생길 수 있습니다 (의도된 단순화).

---

## 결제 플로우 (현재 구현)

```
products.html              Toss 결제창               payment-success.html
─────────────             ─────────────             ─────────────────────
[구매하기 클릭]
      │
      ├─ 로그인 체크 (없으면 login.html로)
      │
      ├─ orderId = "order_" + UUID
      │
      ├─ sessionStorage.pendingOrder = {orderId, productId, amount, productName}
      │
      └─ TossPayments(clientKey).requestPayment('카드', {
             amount, orderId, orderName,
             customerEmail, successUrl, failUrl
         })
                          │
                          ▼
                   카드 정보 입력
                   (테스트 모드)
                          │
              ┌───────────┴───────────┐
            성공                     실패
              │                       │
              ▼                       ▼
    successUrl로 리다이렉트     failUrl로 리다이렉트
    ?paymentKey=...             ?code=...&message=...
    &orderId=...
    &amount=...
              │                       │
              ▼                       ▼
                                payment-fail.html
                                · 사유 표시
                                · sessionStorage 정리
              ▼
    payment-success.html
    1) URL 쿼리 파싱
    2) requireLogin()
    3) sessionStorage.pendingOrder와 orderId/amount 일치 확인
    4) supabase.from('payments').insert({
         user_id, user_email, product_id,
         order_id, payment_key, amount, status:'DONE'
       })
       (RLS의 "users insert own payments" 정책으로 통과)
    5) sessionStorage 정리
    6) "결제 완료" UI
```

### 왜 confirm을 안 부르는가

Toss의 정식 결제 완료는 `https://api.tosspayments.com/v1/payments/confirm`에 **secret key**로 호출해야 합니다. secret key는 클라이언트에 노출 불가. GitHub Pages는 정적이라 서버 코드가 없으므로 현재는 success 콜백 정보만 신뢰하고 INSERT합니다.

→ 결과적으로 Toss 측에는 **승인 대기 상태**로 남고 일정 시간 후 자동 취소되지만, 우리 DB에는 결제 내역이 남습니다. 테스트/데모용으로 충분합니다.

→ 프로덕션 보강 방법은 `CLAUDE.md`의 "결제 플로우의 한계와 보강 방안" 섹션 참고.

---

## 보안 메모

- **publishable key + RLS**가 보안 경계입니다. `js/config.js`의 키는 모두 공개돼도 무방하지만, RLS 정책이 한 줄이라도 빠지면 즉시 데이터가 새므로 새 테이블 추가시 반드시 `enable row level security` + 적절한 정책을 함께 작성해야 합니다.
- **관리자 판별을 클라이언트 JS만으로 하면 안 됩니다.** `app.isAdmin()`은 UI 토글용일 뿐, 실제 데이터 접근은 RLS의 `(auth.jwt() ->> 'email') = 'admin@admin.com'` 정책으로 제어됩니다. 클라이언트 코드를 우회해도 RLS는 우회할 수 없습니다.
- **세션 저장 정보 검증**: `payment-success.js`는 sessionStorage의 `pendingOrder`와 URL 파라미터의 `orderId`/`amount`가 일치할 때만 INSERT합니다. URL을 임의로 만들어 다른 사람의 주문번호를 끼워 넣어도, sessionStorage에 매칭되는 pendingOrder가 없으면 차단됩니다.
- **`order_id` UNIQUE 제약**으로 같은 주문이 두 번 INSERT되는 것을 DB에서 한 번 더 막습니다.

---

## 확장 포인트

| 하고 싶은 것 | 어디를 건드리면 되는지 |
| --- | --- |
| 상품 추가/수정 UI | `admin.html`에 폼 추가 + `products`에 admin INSERT/UPDATE 정책 추가 |
| 환불 처리 | Edge Function으로 Toss `cancel` 호출 후 `payments.status` 갱신 |
| 결제 confirm 정식화 | Edge Function `confirm-payment` 추가 → `payment-success.js`에서 INSERT 전에 호출 |
| 상품 이미지 업로드 | Supabase Storage 버킷 생성 → admin UI에서 업로드 → URL을 `image_url`에 저장 |
| 관리자 다수 지원 | `profiles` 테이블 + `role` 컬럼으로 전환, RLS 정책의 이메일 비교를 role 비교로 교체 |
