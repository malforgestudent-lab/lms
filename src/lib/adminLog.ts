import { logActivity } from './activityLog';

// Backwards-compatible wrapper: forwards to unified activity log.
export async function logAdminAction(params: {
  action: string;
  target_type?: string;
  target_id?: string | null;
  target_label?: string | null;
  details?: Record<string, any>;
}) {
  await logActivity(params);
}
