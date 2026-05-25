import { supabase } from '@/integrations/supabase/client';

export async function logActivity(params: {
  action: string;
  target_type?: string;
  target_id?: string | null;
  target_label?: string | null;
  details?: Record<string, any>;
}) {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const [{ data: profile }, { data: roles }] = await Promise.all([
      supabase.from('profiles').select('full_name').eq('user_id', user.id).maybeSingle(),
      supabase.from('user_roles').select('role').eq('user_id', user.id),
    ]);
    const role = roles?.some((r: any) => r.role === 'admin') ? 'admin' : 'user';
    await supabase.from('activity_logs').insert({
      user_id: user.id,
      user_name: profile?.full_name ?? user.email ?? null,
      user_role: role,
      action: params.action,
      target_type: params.target_type ?? null,
      target_id: params.target_id ?? null,
      target_label: params.target_label ?? null,
      details: params.details ?? null,
    });
  } catch (e) {
    // don't crash UI on logging failures
    console.warn('logActivity failed', e);
  }
}
