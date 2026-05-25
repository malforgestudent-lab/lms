import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import DashboardLayout from '@/components/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { CheckCircle, MessageSquare, Send, ChevronDown, ChevronUp } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const AdminComments = () => {
  const { user } = useAuth();
  const [comments, setComments] = useState<any[]>([]);
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const { toast } = useToast();

  const fetchComments = async () => {
    const { data: parents } = await supabase
      .from('module_comments')
      .select('*, modules(title, categories(name))')
      .is('parent_id', null)
      .order('created_at', { ascending: false });

    const parentIds = (parents ?? []).map(c => c.id);
    let replies: any[] = [];
    if (parentIds.length > 0) {
      const { data: repliesData } = await supabase
        .from('module_comments')
        .select('*')
        .in('parent_id', parentIds)
        .order('created_at', { ascending: true });
      replies = repliesData ?? [];
    }

    // Fetch all involved user profiles in one go
    const userIds = Array.from(new Set([
      ...(parents ?? []).map(c => c.user_id),
      ...replies.map(r => r.user_id),
    ].filter(Boolean)));

    let profilesMap: Record<string, string> = {};
    if (userIds.length > 0) {
      const { data: profs } = await supabase
        .from('profiles')
        .select('user_id, full_name')
        .in('user_id', userIds);
      profilesMap = Object.fromEntries((profs ?? []).map((p: any) => [p.user_id, p.full_name]));
    }

    const withReplies = (parents ?? []).map(c => ({
      ...c,
      author_name: profilesMap[c.user_id] || 'User',
      replies: replies
        .filter(r => r.parent_id === c.id)
        .map(r => ({ ...r, author_name: profilesMap[r.user_id] || 'User' })),
    }));
    setComments(withReplies);
  };

  useEffect(() => {
    fetchComments();
    // Realtime subscription for new comments
    const channel = supabase
      .channel('admin-comments')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'module_comments' }, () => {
        fetchComments();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const toggleResolved = async (id: string, current: boolean) => {
    await supabase.from('module_comments').update({ is_resolved: !current }).eq('id', id);
    fetchComments();
    toast({ title: current ? 'Marked as unresolved' : 'Marked as resolved' });
  };

  const sendReply = async (parentId: string, moduleId: string) => {
    const text = replyText[parentId]?.trim();
    if (!text || !user) return;
    const { error } = await supabase.from('module_comments').insert({
      user_id: user.id,
      module_id: moduleId,
      content: text,
      parent_id: parentId,
      is_admin_reply: true,
    });
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      setReplyText(prev => ({ ...prev, [parentId]: '' }));
      fetchComments();
      toast({ title: 'Reply sent' });
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <MessageSquare className="h-6 w-6 text-primary" /> Comments & Doubts
        </h1>
        {comments.length === 0 ? (
          <Card className="glass-card"><CardContent className="py-12 text-center text-muted-foreground">No comments yet</CardContent></Card>
        ) : (
          <div className="space-y-3">
            {comments.map((c) => (
              <Card key={c.id} className={`glass-card ${c.is_resolved ? 'opacity-60' : ''}`}>
                <CardContent className="py-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="font-medium text-sm">{c.author_name}</span>
                        <span className="text-xs text-muted-foreground">on</span>
                        <span className="text-sm text-primary">{(c.modules as any)?.title}</span>
                        {(c.modules as any)?.categories?.name && (
                          <Badge variant="outline" className="text-xs">{(c.modules as any).categories.name}</Badge>
                        )}
                        {c.is_resolved && <Badge variant="secondary" className="bg-success/10 text-success">Resolved</Badge>}
                      </div>
                      <p className="text-sm text-muted-foreground">{c.content}</p>
                      <p className="text-xs text-muted-foreground mt-1">{new Date(c.created_at).toLocaleString()}</p>
                    </div>
                    <div className="flex items-center gap-1 ml-2">
                      <Button variant="ghost" size="icon" onClick={() => toggleResolved(c.id, c.is_resolved)} title={c.is_resolved ? 'Mark unresolved' : 'Mark resolved'}>
                        <CheckCircle className={`h-4 w-4 ${c.is_resolved ? 'text-success' : 'text-muted-foreground'}`} />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setExpanded(prev => ({ ...prev, [c.id]: !prev[c.id] }))}>
                        {expanded[c.id] ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>

                  {/* Thread */}
                  {expanded[c.id] && (
                    <div className="mt-4 ml-4 border-l-2 border-primary/20 pl-4 space-y-3">
                      {c.replies?.map((r: any) => (
                        <div key={r.id} className={`p-2 rounded-md text-sm ${r.is_admin_reply ? 'bg-primary/10' : 'bg-secondary/50'}`}>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium text-xs">
                              {r.is_admin_reply ? '🛡️ Admin' : r.author_name}
                            </span>
                            <span className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</span>
                          </div>
                          <p className="text-muted-foreground">{r.content}</p>
                        </div>
                      ))}
                      <div className="flex gap-2">
                        <Textarea
                          value={replyText[c.id] || ''}
                          onChange={(e) => setReplyText(prev => ({ ...prev, [c.id]: e.target.value }))}
                          placeholder="Reply to this doubt..."
                          rows={2}
                          maxLength={1000}
                          className="flex-1 text-sm"
                        />
                        <Button size="icon" className="shrink-0 self-end" onClick={() => sendReply(c.id, c.module_id)}>
                          <Send className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminComments;
