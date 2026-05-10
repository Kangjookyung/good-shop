# Goods Shop

소규모 굿즈 판매 웹사이트. **프런트엔드는 GitHub Pages**에 배포되는 vanilla HTML/CSS/JS이고, **백엔드/DB/인증은 Supabase**, **결제는 Toss Payments 테스트 모드**입니다.

> 상세한 디렉토리 구조 / 데이터 모델 / 결제 플로우는 [`ARCH.md`](./ARCH.md)를 참고하세요.

---

## 페이지 한눈에 보기

| URL | 역할 | 인증 |
| --- | --- | --- |
| `index.html` | 랜딩 | 누구나 |
| `login.html` | 로그인 / 회원가입 (탭 전환) | 누구나 |
| `products.html` | 상품 목록 + Toss 결제창 호출 | 결제 시 로그인 필요 |
| `payment-success.html` | Toss 성공 콜백 → `payments` 테이블 기록 | 로그인 필요 |
| `payment-fail.html` | Toss 실패 콜백 표시 | — |
| `history.html` | 내 결제 내역 (RLS로 본인만) | 로그인 필요 |
| `admin.html` | 모든 사람의 결제 내역 | `admin@admin.com`만 |

---

## 외부 자격증명

`js/config.js`에 그대로 들어가 있습니다. 모두 **클라이언트 노출이 안전한 키**입니다.

| 키 | 값 | 비고 |
| --- | --- | --- |
| `SUPABASE_URL` | `https://bmsdnyppwxxdhngoxwqw.supabase.co` | |
| `SUPABASE_ANON_KEY` | `sb_publishable_akBVAWSJlUlNN33LbN7MoA_pmFieMvu` | publishable(anon) — RLS로 보호 |
| `TOSS_CLIENT_KEY` | `test_ck_4yKeq5bgrpzyE6kYgJ7X3GX0lzW6` | 테스트 모드 클라이언트 키 |
| `ADMIN_EMAIL` | `admin@admin.com` | 관리자 판별용 |

> **service role key는 절대 이 레포에 넣지 마세요.** Supabase 콘솔에 보이는 `service_role` 키는 RLS를 우회하므로 백엔드 전용입니다.

---

## Supabase 초기 셋업 (한 번만)

### 1. 이메일 인증(Confirm email) 끄기

1. Supabase 대시보드 → **Authentication → Providers → Email**
2. **"Confirm email"** 토글 **OFF**
3. 저장

이걸 끄지 않으면 회원가입 직후 세션이 발급되지 않아 곧바로 로그인이 되지 않습니다.

### 2. 테이블 / RLS 생성 SQL

Supabase 대시보드 → **SQL Editor**에 아래를 그대로 붙여넣고 실행하세요.

```sql
-- =============================================
-- products: 누구나 SELECT 가능, 쓰기는 콘솔에서 직접
-- =============================================
create table if not exists public.products (
  id          bigserial primary key,
  name        text not null,
  description text,
  price       integer not null check (price >= 0),
  image_url   text,
  created_at  timestamptz not null default now()
);

alter table public.products enable row level security;

drop policy if exists "products are public" on public.products;
create policy "products are public"
  on public.products for select
  using (true);

-- =============================================
-- payments: 본인만 INSERT/SELECT, admin은 SELECT 전체
-- =============================================
create table if not exists public.payments (
  id          bigserial primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  user_email  text not null,
  product_id  bigint references public.products(id) on delete set null,
  order_id    text not null unique,
  payment_key text,
  amount      integer not null check (amount >= 0),
  status      text not null default 'DONE',
  created_at  timestamptz not null default now()
);

create index if not exists payments_user_id_created_at_idx
  on public.payments (user_id, created_at desc);

alter table public.payments enable row level security;

drop policy if exists "users insert own payments"   on public.payments;
drop policy if exists "users read own payments"     on public.payments;
drop policy if exists "admin reads all payments"    on public.payments;

-- 본인만 자기 행 INSERT
create policy "users insert own payments"
  on public.payments for insert
  with check (auth.uid() = user_id);

-- 본인만 자기 행 SELECT
create policy "users read own payments"
  on public.payments for select
  using (auth.uid() = user_id);

-- 관리자는 전체 SELECT
create policy "admin reads all payments"
  on public.payments for select
  using ((auth.jwt() ->> 'email') = 'admin@admin.com');
```

### 3. 관리자 계정 만들기

Supabase 대시보드 → **Authentication → Users → Add user → Create new user**

- Email: `admin@admin.com`
- Password: `superadmin`
- **"Auto Confirm User" 체크**

### 4. 샘플 상품 넣기 (선택)

```sql
insert into public.products (name, description, price, image_url) values
  ('스티커 팩',  '귀여운 스티커 5종 세트',  3000,  null),
  ('머그컵',     '로고 머그컵 350ml',      12000, null),
  ('티셔츠',     '면 100% 반팔 티셔츠',    25000, null);
```

---

## 로컬에서 실행하기

순수 정적이지만 `file://`로 열면 일부 브라우저에서 fetch가 막혀요. 간단한 정적 서버를 띄우세요.

```powershell
# 디렉토리 안에서
python -m http.server 5500
# 또는
npx serve .
```

브라우저로 `http://localhost:5500` 접속.

> **Toss 결제창의 successUrl/failUrl은 동일 origin이어야** 콜백이 안전합니다. 코드는 현재 페이지 origin을 자동으로 사용하므로 별도 설정 없이 동작합니다.

---

## GitHub Pages에 배포

1. GitHub에 새 repo를 만들고 이 폴더 내용을 그대로 푸시
2. repo의 **Settings → Pages → Source: Deploy from a branch** → `main` / `(root)` 선택
3. 1~2분 후 `https://<user>.github.io/<repo>/` 에서 확인

특별한 빌드 단계는 없습니다.

---

## 결제 플로우의 한계와 보강 방안 (중요)

이 프로젝트는 **GitHub Pages = 정적 호스팅**이므로 서버 측 코드를 둘 수 없습니다. Toss의 정식 결제 완료를 위해선 secret key로 `confirm` API를 호출해야 하는데, secret key는 클라이언트에 노출하면 안 되므로 **현재 코드는 confirm을 생략하고 success 콜백 정보만 `payments` 테이블에 기록하는 데모 모드**로 동작합니다.

테스트 모드에서는 결제창에서 정상적으로 카드 정보를 입력해 흐름을 끝까지 따라갈 수 있고, DB에 결제 내역이 기록됩니다. 다만 Toss 콘솔에서는 **승인 대기(미확정) 상태**로 남고 일정 시간 후 자동 취소됩니다.

**프로덕션으로 가려면** Supabase Edge Function(또는 별도 서버)에서 confirm을 호출해야 합니다:

```ts
// supabase/functions/confirm-payment/index.ts (예시)
Deno.serve(async (req) => {
  const { paymentKey, orderId, amount } = await req.json();
  const r = await fetch('https://api.tosspayments.com/v1/payments/confirm', {
    method: 'POST',
    headers: {
      'Authorization': 'Basic ' + btoa(Deno.env.get('TOSS_SECRET_KEY')! + ':'),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ paymentKey, orderId, amount }),
  });
  return new Response(await r.text(), { status: r.status });
});
```

이후 `js/payment-success.js`에서 INSERT 전에 위 함수를 호출해 200을 받은 후에만 기록하도록 바꾸면 됩니다.

---

## 자주 막히는 곳

- **회원가입 후 세션이 안 잡힘** → Supabase에서 "Confirm email"이 켜져있지 않은지 확인
- **상품 페이지가 빈 목록** → SQL이 실제로 적용됐는지, RLS의 `products are public` 정책이 살아있는지 확인
- **관리자 페이지에서 다른 사람 결제가 안 보임** → admin 계정 이메일이 정확히 `admin@admin.com`인지, `admin reads all payments` 정책이 적용되었는지 확인
- **Toss 결제창이 뜨다 멈춤** → 같은 orderId를 두 번 쓰면 막힙니다. `js/products.js`는 매번 UUID 기반으로 생성하므로 일반적으론 문제 없음
