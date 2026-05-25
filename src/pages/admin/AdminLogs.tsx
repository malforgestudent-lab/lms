import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import DashboardLayout from '@/components/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollText, Search } from 'lucide-react';

interface LogRow {
  id: string;
  user_name: string | null;
  user_role: string | null;
  action: string;
  target_type: string | null;
  target_label: string | null;
  details: any;
  created_at: string;
}

const actionColor = (action: string) => {
  if (action.includes('delete') || action.includes('reject') || action === 'logout') return 'bg-destructive/10 text-destructive';
  if (action.includes('approve') || action.includes('create') || action === 'login') return 'bg-success/10 text-success';
  if (action.includes('update') || action.includes('role')) return 'bg-warning/10 text-warning';
  return 'bg-primary/10 text-primary';
};

const AdminLogs = () => {
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'all' | 'admin' | 'user'>('all');

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from('activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1000);
      setLogs((data ?? []) as LogRow[]);
    };
    load();
    const channel = supabase
      .channel('activity-logs-watch')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'activity_logs' }, load)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const filtered = logs.filter((l) => {
    if (filter !== 'all' && l.user_role !== filter) return false;
    if (!q) return true;
    const s = q.toLowerCase();
    return (
      l.action.toLowerCase().includes(s) ||
      (l.user_name ?? '').toLowerCase().includes(s) ||
      (l.target_label ?? '').toLowerCase().includes(s) ||
      (l.target_type ?? '').toLowerCase().includes(s)
    );
  });

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ScrollText className="h-6 w-6 text-primary" /> Activity Log
        </h1>

        <div className="flex flex-wrap items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by action, user, or target..."
              className="pl-9"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Tabs value={filter} onValueChange={(v) => setFilter(v as any)}>
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="admin">Admins</TabsTrigger>
              <TabsTrigger value="user">Users</TabsTrigger>
            </TabsList>
          </Tabs>
          <span className="text-xs text-muted-foreground ml-auto">{filtered.length} entries</span>
        </div>

        {filtered.length === 0 ? (
          <Card className="glass-card">
            <CardContent className="py-12 text-center text-muted-foreground">
              No log entries.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {filtered.map((l) => (
              <Card key={l.id} className="glass-card">
                <CardContent className="py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge className={actionColor(l.action)} variant="secondary">{l.action}</Badge>
                      {l.user_role && (
                        <Badge variant="outline" className="text-xs">{l.user_role}</Badge>
                      )}
                      {l.target_type && (
                        <span className="text-xs text-muted-foreground">{l.target_type}</span>
                      )}
                      {l.target_label && (
                        <span className="text-sm font-medium truncate">{l.target_label}</span>
                      )}
                    </div>
                    {l.details && (
                      <p className="text-xs text-muted-foreground mt-1 font-mono truncate">
                        {JSON.stringify(l.details)}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-medium">{l.user_name || 'Unknown'}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(l.created_at).toLocaleString()}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminLogs;
