import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import DashboardLayout from '@/components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { ArrowLeft, BookOpen, MessageSquare, Send, CheckCircle, Maximize2, Minimize2, Paperclip, Download } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { logActivity } from '@/lib/activityLog';

const ModuleReader = () => {
  const { slug } = useParams();
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [module, setModule] = useState<any>(null);
  const [progress, setProgress] = useState<any>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [attachments, setAttachments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState('');
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);

  const loadComments = async (moduleId: string) => {
    const { data: rows } = await supabase
      .from('module_comments')
      .select('*')
      .eq('module_id', moduleId)
      .order('created_at', { ascending: true });
    const list = rows ?? [];
    const userIds = Array.from(new Set(list.map((c: any) => c.user_id).filter(Boolean)));
    let profilesMap: Record<string, string> = {};
    if (userIds.length > 0) {
      const { data: profs } = await supabase
        .from('profiles')
        .select('user_id, full_name')
        .in('user_id', userIds);
      profilesMap = Object.fromEntries((profs ?? []).map((p: any) => [p.user_id, p.full_name]));
    }
    setComments(list.map((c: any) => ({ ...c, author_name: profilesMap[c.user_id] || 'User' })));
  };

  useEffect(() => {
    const fetch = async () => {
      const { data: mod } = await supabase
        .from('modules')
        .select('*, categories(name)')
        .eq('slug', slug)
        .single();

      if (!mod) { navigate('/modules'); return; }
      setModule(mod);

      const { data: atts } = await supabase
        .from('module_attachments')
        .select('*')
        .eq('module_id', mod.id)
        .order('created_at', { ascending: true });
      setAttachments(atts ?? []);

      if (user) {
        const progRes = await supabase.from('module_progress').select('*').eq('user_id', user.id).eq('module_id', mod.id).maybeSingle();
        setProgress(progRes.data);
        await loadComments(mod.id);
        logActivity({ action: 'module_viewed', target_type: 'module', target_id: mod.id, target_label: mod.title });
      }
      setLoading(false);
    };
    fetch();
  }, [slug, user]);

  // Realtime comments
  useEffect(() => {
    if (!module) return;
    const channel = supabase
      .channel(`comments-${module.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'module_comments',
        filter: `module_id=eq.${module.id}`,
      }, () => {
        loadComments(module.id);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [module?.id]);

  const updateProgress = async (percent: number) => {
    if (!user || !module) return;
    const completed = percent >= 100;
    if (progress) {
      await supabase.from('module_progress').update({
        progress_percent: percent,
        completed,
        completed_at: completed ? new Date().toISOString() : null,
      }).eq('id', progress.id);
    } else {
      await supabase.from('module_progress').insert({
        user_id: user.id,
        module_id: module.id,
        progress_percent: percent,
        completed,
        completed_at: completed ? new Date().toISOString() : null,
      });
    }
    setProgress((p: any) => ({ ...p, progress_percent: percent, completed }));
    toast({ title: completed ? '🎉 Module completed!' : `Progress: ${percent}%` });
    logActivity({
      action: completed ? 'module_completed' : 'progress_updated',
      target_type: 'module',
      target_id: module.id,
      target_label: module.title,
      details: { percent },
    });
  };

  const submitComment = async () => {
    if (!newComment.trim() || !user || !module) return;
    const { error } = await supabase.from('module_comments').insert({
      user_id: user.id,
      module_id: module.id,
      content: newComment.trim(),
    });
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      setNewComment('');
      toast({ title: 'Comment submitted!' });
      logActivity({ action: 'comment_posted', target_type: 'module', target_id: module.id, target_label: module.title });
    }
  };

  const submitReply = async (parentId: string) => {
    const text = replyText[parentId]?.trim();
    if (!text || !user || !module) return;
    const { error } = await supabase.from('module_comments').insert({
      user_id: user.id,
      module_id: module.id,
      content: text,
      parent_id: parentId,
      is_admin_reply: !!isAdmin,
    });
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      setReplyText(prev => ({ ...prev, [parentId]: '' }));
      logActivity({ action: 'reply_posted', target_type: 'module', target_id: module.id, target_label: module.title, details: { parent_id: parentId } });
    }
  };

  // Anti-copy handler — admins are exempt
  const blockCopy = (e: React.SyntheticEvent) => {
    if (isAdmin) return;
    e.preventDefault();
    toast({ title: 'Copying is disabled', description: 'Module content is protected.', variant: 'destructive' });
    logActivity({ action: 'copy_attempt_blocked', target_type: 'module', target_id: module?.id, target_label: module?.title });
  };
  const noSelectStyle: React.CSSProperties = isAdmin
    ? {}
    : { userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' };

  // Keyboard shortcut for fullscreen
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && fullscreen) setFullscreen(false);
      if (e.key === 'F11') { e.preventDefault(); setFullscreen(f => !f); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [fullscreen]);

  if (loading) return <DashboardLayout><p className="text-muted-foreground">Loading...</p></DashboardLayout>;
  if (!module) return null;

  const diffColor: Record<string, string> = {
    easy: 'text-success',
    medium: 'text-warning',
    hard: 'text-destructive',
    extreme: 'text-accent',
  };

  // Build threaded comments
  const topLevel = comments.filter(c => !c.parent_id);
  const getReplies = (parentId: string) => comments.filter(c => c.parent_id === parentId);

  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-background overflow-y-auto">
        <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-sm border-b border-border/50 px-6 py-3 flex items-center justify-between">
          <h1 className="text-lg font-bold truncate">{module.title}</h1>
          <Button variant="ghost" size="sm" onClick={() => setFullscreen(false)}>
            <Minimize2 className="h-4 w-4 mr-2" /> Exit Fullscreen
          </Button>
        </div>
        <div className="max-w-4xl mx-auto px-6 py-8">
          <div
            className="markdown-content prose prose-invert max-w-none"
            style={noSelectStyle}
            onCopy={blockCopy}
            onCut={blockCopy}
            onContextMenu={blockCopy}
            onDragStart={blockCopy}
          >
            <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
              {module.content}
            </ReactMarkdown>
          </div>
        </div>
      </div>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in max-w-4xl">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-4 w-4 mr-2" /> Back
          </Button>
          <Button variant="outline" size="sm" onClick={() => setFullscreen(true)}>
            <Maximize2 className="h-4 w-4 mr-2" /> Fullscreen
          </Button>
        </div>

        {/* Header */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="secondary" className={`${diffColor[module.difficulty]} bg-secondary`}>{module.difficulty}</Badge>
            {module.categories && <Badge variant="outline">{(module.categories as any).name}</Badge>}
            {module.is_free && <Badge variant="outline" className="text-success border-success/30">Free</Badge>}
          </div>
          <h1 className="text-3xl font-bold">{module.title}</h1>
          {module.description && <p className="text-muted-foreground">{module.description}</p>}
        </div>

        {/* Progress */}
        {progress && (
          <Card className="glass-card">
            <CardContent className="py-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Your Progress</span>
                <span className="text-sm text-muted-foreground">{progress.progress_percent}%</span>
              </div>
              <Progress value={progress.progress_percent} className="h-2" />
            </CardContent>
          </Card>
        )}

        {/* Content */}
        <Card className="glass-card">
          <CardContent className="py-6">
            <div
              className="markdown-content prose prose-invert max-w-none"
              style={noSelectStyle}
              onCopy={blockCopy}
              onCut={blockCopy}
              onContextMenu={blockCopy}
              onDragStart={blockCopy}
            >
              <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
                {module.content}
              </ReactMarkdown>
            </div>
          </CardContent>
        </Card>

        {/* Attachments */}
        {attachments.length > 0 && (
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Paperclip className="h-4 w-4" /> Attachments
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {attachments.map((a) => (
                <a
                  key={a.id}
                  href={a.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={a.file_name}
                  onClick={() => logActivity({ action: 'attachment_downloaded', target_type: 'module', target_id: module.id, target_label: a.file_name })}
                  className="flex items-center justify-between gap-3 p-3 rounded-md bg-secondary/50 hover:bg-secondary transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Paperclip className="h-4 w-4 text-primary shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{a.file_name}</p>
                      {a.file_size && (
                        <p className="text-xs text-muted-foreground">{(a.file_size / 1024).toFixed(1)} KB</p>
                      )}
                    </div>
                  </div>
                  <Download className="h-4 w-4 text-muted-foreground shrink-0" />
                </a>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Progress buttons */}
        <div className="flex gap-2 flex-wrap">
          {[25, 50, 75, 100].map((p) => (
            <Button
              key={p}
              variant={progress?.progress_percent >= p ? 'default' : 'outline'}
              size="sm"
              onClick={() => updateProgress(p)}
            >
              {p === 100 ? <><CheckCircle className="h-4 w-4 mr-1" /> Complete</> : `${p}%`}
            </Button>
          ))}
        </div>

        {/* Comments (threaded) */}
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <MessageSquare className="h-4 w-4" /> Questions & Doubts
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Textarea
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Ask a question or submit a doubt..."
                maxLength={1000}
                rows={2}
                className="flex-1"
              />
              <Button onClick={submitComment} size="icon" className="shrink-0 self-end">
                <Send className="h-4 w-4" />
              </Button>
            </div>
            {topLevel.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No comments yet. Be the first!</p>
            ) : (
              <div className="space-y-3">
                {topLevel.map((c) => {
                  const replies = getReplies(c.id);
                  const isOwn = user?.id === c.user_id;
                  return (
                    <div key={c.id}>
                      <div className="p-3 rounded-lg bg-secondary/50">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm font-medium">{c.author_name}</span>
                          <span className="text-xs text-muted-foreground">{new Date(c.created_at).toLocaleString()}</span>
                          {c.is_resolved && <Badge variant="secondary" className="bg-success/10 text-success text-xs">Resolved</Badge>}
                        </div>
                        <p className="text-sm text-muted-foreground">{c.content}</p>
                      </div>
                      {/* Replies thread */}
                      {replies.map(r => (
                        <div key={r.id} className={`ml-6 mt-2 p-3 rounded-lg ${r.is_admin_reply ? 'bg-primary/10 border border-primary/20' : 'bg-secondary/30'}`}>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-sm font-medium">{r.is_admin_reply ? '🛡️ Admin' : r.author_name}</span>
                            <span className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</span>
                          </div>
                          <p className="text-sm text-muted-foreground">{r.content}</p>
                        </div>
                      ))}
                      {/* Two-way reply box: show to thread author or once admin has replied */}
                      {(isOwn || replies.some(r => r.is_admin_reply)) && (
                        <div className="ml-6 mt-2 flex gap-2">
                          <Textarea
                            value={replyText[c.id] || ''}
                            onChange={(e) => setReplyText(prev => ({ ...prev, [c.id]: e.target.value }))}
                            placeholder="Reply to continue the discussion..."
                            rows={1}
                            maxLength={1000}
                            className="flex-1 text-sm"
                          />
                          <Button size="icon" className="shrink-0 self-end" onClick={() => submitReply(c.id)}>
                            <Send className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default ModuleReader;
