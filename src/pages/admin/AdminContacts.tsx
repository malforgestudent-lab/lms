import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import DashboardLayout from '@/components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Mail, Search, CheckCircle, Circle, ExternalLink } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow } from 'date-fns';

const AdminContacts = () => {
  const [contacts, setContacts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');
  const { toast } = useToast();

  const fetchContacts = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('contact_submissions')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      setContacts(data ?? []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchContacts();
  }, []);

  const toggleRead = async (id: string, current: boolean) => {
    const { error } = await supabase
      .from('contact_submissions')
      .update({ is_read: !current })
      .eq('id', id);
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      setContacts(c => c.map(x => x.id === id ? { ...x, is_read: !current } : x));
    }
  };

  const filtered = contacts.filter(c => {
    if (filter === 'unread' && c.is_read) return false;
    if (filter === 'read' && !c.is_read) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        c.name?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.subject?.toLowerCase().includes(q) ||
        c.message?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const unreadCount = contacts.filter(c => !c.is_read).length;

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Mail className="h-6 w-6 text-primary" /> Contact Submissions
            {unreadCount > 0 && (
              <Badge className="bg-primary/10 text-primary border-primary/30">{unreadCount} new</Badge>
            )}
          </h1>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, subject, or message..."
              className="pl-9"
            />
          </div>
          <div className="flex gap-2">
            {(['all', 'unread', 'read'] as const).map(f => (
              <Button
                key={f}
                size="sm"
                variant={filter === f ? 'default' : 'outline'}
                onClick={() => setFilter(f)}
                className="capitalize"
              >
                {f}
              </Button>
            ))}
          </div>
        </div>

        {/* List */}
        {loading ? (
          <p className="text-muted-foreground">Loading...</p>
        ) : filtered.length === 0 ? (
          <Card className="glass-card">
            <CardContent className="py-12 text-center text-muted-foreground">
              <Mail className="h-12 w-12 mx-auto mb-4" />
              No contact submissions found.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filtered.map((c) => (
              <Card
                key={c.id}
                className={`glass-card transition-all ${!c.is_read ? 'border-primary/40' : ''}`}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-base flex items-center gap-2 flex-wrap">
                        {!c.is_read && <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />}
                        {c.subject || '(No subject)'}
                      </CardTitle>
                      <p className="text-sm text-muted-foreground mt-1">
                        From <span className="text-foreground font-medium">{c.name}</span>
                        {' • '}
                        <a
                          href={`mailto:${c.email}`}
                          className="text-primary hover:underline inline-flex items-center gap-1"
                        >
                          {c.email} <ExternalLink className="h-3 w-3" />
                        </a>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => toggleRead(c.id, c.is_read)}
                      >
                        {c.is_read ? (
                          <><Circle className="h-3 w-3 mr-1" /> Mark unread</>
                        ) : (
                          <><CheckCircle className="h-3 w-3 mr-1" /> Mark read</>
                        )}
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm whitespace-pre-wrap text-foreground/90">{c.message}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminContacts;
