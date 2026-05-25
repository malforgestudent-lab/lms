import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import DashboardLayout from '@/components/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Check, X, FolderOpen, UserPlus, ShieldCheck, Eye, User as UserIcon, Clock, Users as UsersIcon } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { logAdminAction } from '@/lib/adminLog';

type PermissionLevel = 'admin' | 'user' | 'view_only';

interface PendingSignup {
  id: string;
  user_id: string;
  full_name: string | null;
  created_at: string;
}

interface ManagedUser {
  user_id: string;
  full_name: string | null;
  role: PermissionLevel;
}

const AdminRequests = () => {
  const { user } = useAuth();
  const [requests, setRequests] = useState<any[]>([]);
  const [pendingSignups, setPendingSignups] = useState<PendingSignup[]>([]);
  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>([]);
  const [selectedLevels, setSelectedLevels] = useState<Record<string, PermissionLevel>>({});
  const { toast } = useToast();

  const fetchRequests = async () => {
    const { data } = await supabase
      .from('access_requests')
      .select('*, categories(name), profiles!access_requests_user_id_fkey(full_name)')
      .order('created_at', { ascending: false });
    setRequests(data ?? []);
  };

  const fetchPendingSignups = async () => {
    // Profiles not yet approved
    const { data: profs } = await supabase
      .from('profiles')
      .select('id, user_id, full_name, created_at')
      .eq('is_approved', false)
      .order('created_at', { ascending: false });

    if (!profs?.length) {
      setPendingSignups([]);
      return;
    }

    // Exclude any users that are already admins
    const { data: roles } = await supabase
      .from('user_roles')
      .select('user_id, role')
      .in('user_id', profs.map(p => p.user_id));

    const adminIds = new Set((roles ?? []).filter(r => r.role === 'admin').map(r => r.user_id));
    setPendingSignups(profs.filter(p => !adminIds.has(p.user_id)));
  };

  const fetchManagedUsers = async () => {
    const { data: profs } = await supabase
      .from('profiles')
      .select('user_id, full_name, is_approved')
      .eq('is_approved', true)
      .order('full_name', { ascending: true });
    if (!profs?.length) { setManagedUsers([]); return; }
    const { data: roles } = await supabase
      .from('user_roles')
      .select('user_id, role')
      .in('user_id', profs.map(p => p.user_id));
    const roleMap = new Map<string, PermissionLevel>();
    (roles ?? []).forEach((r: any) => {
      const cur = roleMap.get(r.user_id);
      // prefer admin > user > view_only
      if (r.role === 'admin' || !cur) roleMap.set(r.user_id, r.role as PermissionLevel);
    });
    setManagedUsers(profs.map(p => ({
      user_id: p.user_id,
      full_name: p.full_name,
      role: roleMap.get(p.user_id) || 'user',
    })));
  };

  useEffect(() => {
    fetchRequests();
    fetchPendingSignups();
    fetchManagedUsers();

    const channel = supabase
      .channel('admin-requests-watch')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => { fetchPendingSignups(); fetchManagedUsers(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_roles' }, () => { fetchPendingSignups(); fetchManagedUsers(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'access_requests' }, () => fetchRequests())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const changeUserRole = async (target: ManagedUser, newRole: PermissionLevel) => {
    if (target.role === newRole) return;
    await supabase.from('user_roles').delete().eq('user_id', target.user_id);
    const { error } = await supabase.from('user_roles').insert({ user_id: target.user_id, role: newRole });
    if (error) {
      toast({ title: 'Role change failed', description: error.message, variant: 'destructive' });
      return;
    }
    await logAdminAction({
      action: 'role_changed',
      target_type: 'user',
      target_id: target.user_id,
      target_label: target.full_name || 'User',
      details: { from: target.role, to: newRole },
    });
    toast({ title: 'Role updated', description: `${target.full_name || 'User'} → ${newRole}` });
    fetchManagedUsers();
  };

  const handleAction = async (req: any, action: 'approved' | 'rejected') => {
    await supabase.from('access_requests').update({
      status: action,
      reviewed_by: user?.id,
      reviewed_at: new Date().toISOString(),
    }).eq('id', req.id);

    if (action === 'approved' && req.category_id) {
      await supabase.from('category_access').insert({
        user_id: req.user_id,
        category_id: req.category_id,
        granted_by: user?.id,
      });
    }

    await logAdminAction({
      action: action === 'approved' ? 'request_approved' : 'request_rejected',
      target_type: 'access_request',
      target_id: req.id,
      target_label: (req.profiles as any)?.full_name || 'User',
      details: { category: (req.categories as any)?.name },
    });
    toast({ title: `Request ${action}` });
    fetchRequests();
  };

  const approveSignup = async (signup: PendingSignup) => {
    if (!user) return;
    const level: PermissionLevel = selectedLevels[signup.user_id] || 'user';

    // Approve profile
    const { error: profileErr } = await supabase
      .from('profiles')
      .update({ is_approved: true, approved_at: new Date().toISOString(), approved_by: user.id })
      .eq('user_id', signup.user_id);

    if (profileErr) {
      toast({ title: 'Approval failed', description: profileErr.message, variant: 'destructive' });
      return;
    }

    // Set role: clear existing non-admin roles for clean state, then insert chosen role.
    // (We keep things idempotent: delete existing 'user'/'view_only' rows for this user, never delete 'admin'.)
    await supabase.from('user_roles').delete().eq('user_id', signup.user_id).in('role', ['user', 'view_only']);

    const { error: roleErr } = await supabase
      .from('user_roles')
      .insert({ user_id: signup.user_id, role: level });

    if (roleErr) {
      toast({ title: 'Role assignment failed', description: roleErr.message, variant: 'destructive' });
      return;
    }

    const labels: Record<PermissionLevel, string> = { admin: 'Admin', user: 'User', view_only: 'View-only' };
    await logAdminAction({
      action: 'signup_approved',
      target_type: 'user',
      target_id: signup.user_id,
      target_label: signup.full_name || 'User',
      details: { role: level },
    });
    toast({ title: 'User approved', description: `${signup.full_name || 'User'} granted ${labels[level]} access.` });
    fetchPendingSignups();
  };

  const rejectSignup = async (signup: PendingSignup) => {
    // Keep the profile but ensure unapproved (already is). Remove from pending UI.
    setPendingSignups(prev => prev.filter(s => s.user_id !== signup.user_id));
    toast({ title: 'Signup dismissed', description: `${signup.full_name || 'User'} removed from pending list.` });
  };

  const setLevel = (userId: string, level: PermissionLevel) => {
    setSelectedLevels(prev => ({ ...prev, [userId]: level }));
  };

  const statusColor: Record<string, string> = {
    pending: 'bg-warning/10 text-warning',
    approved: 'bg-success/10 text-success',
    rejected: 'bg-destructive/10 text-destructive',
  };

  const levelOptions: { value: PermissionLevel; label: string; icon: typeof ShieldCheck }[] = [
    { value: 'admin', label: 'Admin', icon: ShieldCheck },
    { value: 'user', label: 'User', icon: UserIcon },
    { value: 'view_only', label: 'View-only', icon: Eye },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-8 animate-fade-in">
        {/* New Signups */}
        <section className="space-y-3">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <UserPlus className="h-6 w-6 text-primary" /> New Signups
            {pendingSignups.length > 0 && (
              <Badge variant="secondary" className="bg-warning/10 text-warning ml-1">
                {pendingSignups.length}
              </Badge>
            )}
          </h1>
          <p className="text-sm text-muted-foreground">
            Choose a permission level for each new user, then approve.
          </p>

          {pendingSignups.length === 0 ? (
            <Card className="glass-card">
              <CardContent className="py-8 text-center text-muted-foreground text-sm">
                No new signups awaiting approval.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {pendingSignups.map((s) => {
                const current = selectedLevels[s.user_id] || 'user';
                return (
                  <Card key={s.id} className="glass-card border-warning/30">
                    <CardContent className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-medium">{s.full_name || 'Unnamed user'}</p>
                          <Badge variant="outline" className="text-warning border-warning/40 gap-1 text-xs">
                            <Clock className="h-3 w-3" /> Pending
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Signed up {new Date(s.created_at).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex rounded-md border border-border/50 overflow-hidden">
                          {levelOptions.map(({ value, label, icon: Icon }) => {
                            const active = current === value;
                            return (
                              <button
                                key={value}
                                type="button"
                                onClick={() => setLevel(s.user_id, value)}
                                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
                                  active
                                    ? 'bg-primary text-primary-foreground'
                                    : 'bg-background hover:bg-muted text-muted-foreground'
                                }`}
                              >
                                <Icon className="h-3.5 w-3.5" />
                                {label}
                              </button>
                            );
                          })}
                        </div>
                        <Button size="sm" onClick={() => approveSignup(s)} className="gap-1">
                          <Check className="h-4 w-4" /> Approve
                        </Button>
                        <Button size="sm" variant="ghost" className="text-destructive" onClick={() => rejectSignup(s)}>
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {/* Manage User Roles */}
        <section className="space-y-3">
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <UsersIcon className="h-6 w-6 text-primary" /> Manage User Roles
          </h2>
          <p className="text-sm text-muted-foreground">
            Change the access level of any approved user at any time.
          </p>
          {managedUsers.length === 0 ? (
            <Card className="glass-card"><CardContent className="py-8 text-center text-muted-foreground text-sm">No approved users yet.</CardContent></Card>
          ) : (
            <div className="space-y-2">
              {managedUsers.map((u) => (
                <Card key={u.user_id} className="glass-card">
                  <CardContent className="py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <p className="font-medium truncate">{u.full_name || 'Unnamed user'}</p>
                    <div className="flex rounded-md border border-border/50 overflow-hidden self-start">
                      {levelOptions.map(({ value, label, icon: Icon }) => {
                        const active = u.role === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            onClick={() => changeUserRole(u, value)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
                              active ? 'bg-primary text-primary-foreground' : 'bg-background hover:bg-muted text-muted-foreground'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>

        {/* Category Access Requests */}
        <section className="space-y-3">
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <FolderOpen className="h-6 w-6 text-primary" /> Category Access Requests
          </h2>
          {requests.length === 0 ? (
            <Card className="glass-card"><CardContent className="py-12 text-center text-muted-foreground">No requests yet</CardContent></Card>
          ) : (
            <div className="space-y-3">
              {requests.map((r) => (
                <Card key={r.id} className="glass-card">
                  <CardContent className="py-4 flex items-center justify-between">
                    <div>
                      <p className="font-medium">{(r.profiles as any)?.full_name || 'Unknown User'}</p>
                      <p className="text-sm text-muted-foreground">
                        Requesting: <span className="text-primary font-medium">{(r.categories as any)?.name || 'Unknown Category'}</span>
                      </p>
                      {r.message && <p className="text-xs text-muted-foreground mt-1">"{r.message}"</p>}
                      <p className="text-xs text-muted-foreground mt-1">{new Date(r.created_at).toLocaleString()}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={statusColor[r.status]} variant="secondary">{r.status}</Badge>
                      {r.status === 'pending' && (
                        <>
                          <Button size="sm" variant="ghost" className="text-success" onClick={() => handleAction(r, 'approved')}>
                            <Check className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => handleAction(r, 'rejected')}>
                            <X className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
};

export default AdminRequests;
