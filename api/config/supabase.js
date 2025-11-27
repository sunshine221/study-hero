const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || '';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

let supabase;
let supabaseAdmin;

try {
  supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${supabaseAnonKey}` } }
  });
  supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
    global: { headers: { apikey: supabaseServiceRoleKey, Authorization: `Bearer ${supabaseServiceRoleKey}` } }
  });
} catch (error) {
  console.warn('Supabase客户端初始化失败:', error.message);
  supabase = null;
  supabaseAdmin = null;
}

module.exports = {
  supabase,
  supabaseAdmin
};
