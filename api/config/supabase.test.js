const { supabase, supabaseAdmin } = require('./supabase');

describe('Supabase配置', () => {
  it('应该提供占位符客户端', () => {
    expect(supabase).toBeDefined();
    expect(supabaseAdmin).toBeDefined();
  });
});