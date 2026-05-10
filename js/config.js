// 환경 설정 — GitHub Pages에 그대로 올라가는 정적 자원이므로
// 여기 들어가는 값은 모두 클라이언트 노출이 안전해야 한다.
//   - Supabase publishable(anon) key: RLS로 보호되므로 공개 가능
//   - Toss test client key: 테스트 모드 전용, 공개 가능
window.APP_CONFIG = {
  SUPABASE_URL: 'https://bmsdnyppwxxdhngoxwqw.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_akBVAWSJlUlNN33LbN7MoA_pmFieMvu',
  TOSS_CLIENT_KEY: 'test_ck_4yKeq5bgrpzyE6kYgJ7X3GX0lzW6',
  ADMIN_EMAIL: 'admin@admin.com',
};
