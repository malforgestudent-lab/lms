import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import DashboardLayout from '@/components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { Save, ArrowLeft, Paperclip, Upload, Trash2, Download } from 'lucide-react';
import MDEditor from '@uiw/react-md-editor';
import { logActivity } from '@/lib/activityLog';

const ModuleEditor = () => {
  const { id } = useParams();
  const isNew = id === 'new';
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const [categories, setCategories] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [moduleId, setModuleId] = useState<string | null>(isNew ? null : (id ?? null));
  const [attachments, setAttachments] = useState<any[]>([]);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    title: '',
    slug: '',
    description: '',
    content: '# Module Title\n\nStart writing your module content here...\n\n## Section 1\n\n```python\nprint("Hello, Malforge!")\n```\n',
    difficulty: 'easy' as string,
    category_id: '',
    tags: '',
    is_free: false,
    is_published: false,
  });

  const loadAttachments = async (mid: string) => {
    const { data } = await supabase
      .from('module_attachments')
      .select('*')
      .eq('module_id', mid)
      .order('created_at', { ascending: true });
    setAttachments(data ?? []);
  };

  useEffect(() => {
    supabase.from('categories').select('*').order('name').then(({ data }) => setCategories(data ?? []));

    if (!isNew && id) {
      supabase.from('modules').select('*').eq('id', id).single().then(({ data }) => {
        if (data) {
          setForm({
            title: data.title,
            slug: data.slug,
            description: data.description || '',
            content: data.content,
            difficulty: data.difficulty,
            category_id: data.category_id || '',
            tags: (data.tags || []).join(', '),
            is_free: data.is_free,
            is_published: data.is_published,
          });
        }
      });
      loadAttachments(id);
    }
  }, [id, isNew]);

  const generateSlug = (title: string) => 
    title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  const handleTitleChange = (title: string) => {
    setForm(f => ({ ...f, title, slug: isNew ? generateSlug(title) : f.slug }));
  };

  const handleSave = async () => {
    if (!form.title.trim() || !form.slug.trim()) {
      toast({ title: 'Title and slug are required', variant: 'destructive' });
      return;
    }
    if (!form.category_id) {
      toast({ title: 'Category is required', description: 'Every module must belong to a category.', variant: 'destructive' });
      return;
    }
    setSaving(true);
    const payload = {
      title: form.title.trim(),
      slug: form.slug.trim(),
      description: form.description.trim(),
      content: form.content,
      difficulty: form.difficulty as any,
      category_id: form.category_id,
      tags: form.tags.split(',').map(t => t.trim()).filter(Boolean),
      is_free: form.is_free,
      is_published: form.is_published,
      ...(isNew ? { created_by: user?.id } : {}),
    };

    let savedId = id as string | undefined;
    let error: any = null;
    if (isNew) {
      const { data, error: err } = await supabase.from('modules').insert(payload).select('id').single();
      error = err;
      savedId = data?.id;
    } else {
      const { error: err } = await supabase.from('modules').update(payload).eq('id', id);
      error = err;
    }

    setSaving(false);
    if (error) {
      toast({ title: 'Error saving module', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: isNew ? 'Module created!' : 'Module updated!' });
      logActivity({
        action: isNew ? 'module_created' : 'module_updated',
        target_type: 'module',
        target_id: savedId,
        target_label: payload.title,
      });
      if (isNew && savedId) {
        setModuleId(savedId);
        // Stay on page so admin can attach files; navigate to edit URL
        navigate(`/admin/modules/${savedId}`, { replace: true });
      } else {
        navigate('/admin/modules');
      }
    }
  };

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (!moduleId) {
      toast({ title: 'Save the module first', description: 'You need to save the module before attaching files.', variant: 'destructive' });
      return;
    }
    setUploading(true);
    for (const file of Array.from(files)) {
      const path = `${moduleId}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const { error: upErr } = await supabase.storage.from('module-attachments').upload(path, file, {
        cacheControl: '3600',
        upsert: false,
      });
      if (upErr) {
        toast({ title: 'Upload failed', description: upErr.message, variant: 'destructive' });
        continue;
      }
      const { data: pub } = supabase.storage.from('module-attachments').getPublicUrl(path);
      const { error: dbErr } = await supabase.from('module_attachments').insert({
        module_id: moduleId,
        file_name: file.name,
        file_path: path,
        file_url: pub.publicUrl,
        file_size: file.size,
        mime_type: file.type || null,
        uploaded_by: user?.id,
      });
      if (dbErr) {
        toast({ title: 'Saving attachment failed', description: dbErr.message, variant: 'destructive' });
      } else {
        logActivity({ action: 'attachment_uploaded', target_type: 'module', target_id: moduleId, target_label: file.name });
      }
    }
    setUploading(false);
    await loadAttachments(moduleId);
  };

  const handleDeleteAttachment = async (att: any) => {
    if (!confirm(`Delete "${att.file_name}"?`)) return;
    await supabase.storage.from('module-attachments').remove([att.file_path]);
    await supabase.from('module_attachments').delete().eq('id', att.id);
    logActivity({ action: 'attachment_deleted', target_type: 'module', target_id: att.module_id, target_label: att.file_name });
    if (moduleId) await loadAttachments(moduleId);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in max-w-5xl">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => navigate('/admin/modules')}>
            <ArrowLeft className="h-4 w-4 mr-2" /> Back
          </Button>
          <h1 className="text-2xl font-bold">{isNew ? 'Create Module' : 'Edit Module'}</h1>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <Card className="glass-card lg:col-span-1">
            <CardHeader>
              <CardTitle className="text-base">Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Title</Label>
                <Input value={form.title} onChange={(e) => handleTitleChange(e.target.value)} maxLength={200} />
              </div>
              <div className="space-y-2">
                <Label>Slug</Label>
                <Input value={form.slug} onChange={(e) => setForm(f => ({ ...f, slug: e.target.value }))} maxLength={200} />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea value={form.description} onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))} maxLength={500} rows={3} />
              </div>
              <div className="space-y-2">
                <Label>Difficulty</Label>
                <Select value={form.difficulty} onValueChange={(v) => setForm(f => ({ ...f, difficulty: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="easy">Easy</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="hard">Hard</SelectItem>
                    <SelectItem value="extreme">Extreme</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Category <span className="text-destructive">*</span></Label>
                <Select value={form.category_id} onValueChange={(v) => setForm(f => ({ ...f, category_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select category (required)" /></SelectTrigger>
                  <SelectContent>
                    {categories.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Module inherits access from its category.</p>
              </div>
              <div className="space-y-2">
                <Label>Tags (comma separated)</Label>
                <Input value={form.tags} onChange={(e) => setForm(f => ({ ...f, tags: e.target.value }))} placeholder="pentesting, web, exploit" />
              </div>
              <div className="flex items-center justify-between">
                <Label>Free Module</Label>
                <Switch checked={form.is_free} onCheckedChange={(v) => setForm(f => ({ ...f, is_free: v }))} />
              </div>
              <div className="flex items-center justify-between">
                <Label>Published</Label>
                <Switch checked={form.is_published} onCheckedChange={(v) => setForm(f => ({ ...f, is_published: v }))} />
              </div>
              <Button onClick={handleSave} className="w-full glow-primary" disabled={saving}>
                <Save className="h-4 w-4 mr-2" /> {saving ? 'Saving...' : 'Save Module'}
              </Button>
            </CardContent>
          </Card>

          <Card className="glass-card lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Content (Markdown)</CardTitle>
            </CardHeader>
            <CardContent>
              <div data-color-mode="dark">
                <MDEditor
                  value={form.content}
                  onChange={(v) => setForm(f => ({ ...f, content: v || '' }))}
                  height={600}
                  preview="live"
                />
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card lg:col-span-3">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Paperclip className="h-4 w-4" /> Attachments
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {!moduleId ? (
                <p className="text-sm text-muted-foreground">Save the module first to attach files.</p>
              ) : (
                <>
                  <label className="flex items-center justify-center gap-2 border-2 border-dashed border-border rounded-md p-4 cursor-pointer hover:bg-muted/40 transition-colors">
                    <Upload className="h-4 w-4" />
                    <span className="text-sm">{uploading ? 'Uploading…' : 'Click to upload files (PDF, ZIP, images, etc.)'}</span>
                    <input
                      type="file"
                      multiple
                      className="hidden"
                      disabled={uploading}
                      onChange={(e) => { handleUpload(e.target.files); e.currentTarget.value = ''; }}
                    />
                  </label>
                  {attachments.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center">No attachments yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {attachments.map((a) => (
                        <div key={a.id} className="flex items-center justify-between gap-3 p-2 rounded-md bg-secondary/50">
                          <div className="flex items-center gap-3 min-w-0">
                            <Paperclip className="h-4 w-4 text-primary shrink-0" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium truncate">{a.file_name}</p>
                              {a.file_size && (
                                <p className="text-xs text-muted-foreground">{(a.file_size / 1024).toFixed(1)} KB</p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <a href={a.file_url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground">
                              <Download className="h-4 w-4" />
                            </a>
                            <Button size="icon" variant="ghost" onClick={() => handleDeleteAttachment(a)}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default ModuleEditor;
