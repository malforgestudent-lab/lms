import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import DashboardLayout from '@/components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, BookOpen, Lock, FolderOpen } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const ModuleBrowser = () => {
  const { user } = useAuth();
  const [modules, setModules] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [categoryAccess, setCategoryAccess] = useState<string[]>([]);
  const [pendingRequests, setPendingRequests] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [diffFilter, setDiffFilter] = useState('all');
  const [requestDialog, setRequestDialog] = useState<{ open: boolean; categoryId: string; categoryName: string }>({ open: false, categoryId: '', categoryName: '' });
  const [requestMessage, setRequestMessage] = useState('');
  const { toast } = useToast();

  useEffect(() => {
    const fetch = async () => {
      const [modulesRes, catsRes, accessRes, reqRes] = await Promise.all([
        supabase.from('modules').select('*, categories(name)').eq('is_published', true).order('sort_order'),
        supabase.from('categories').select('*').order('name'),
        user ? supabase.from('category_access').select('category_id').eq('user_id', user.id) : Promise.resolve({ data: [] }),
        user ? supabase.from('access_requests').select('category_id').eq('user_id', user.id).eq('status', 'pending').not('category_id', 'is', null) : Promise.resolve({ data: [] }),
      ]);
      setModules(modulesRes.data ?? []);
      setCategories(catsRes.data ?? []);
      setCategoryAccess((accessRes.data ?? []).map((a: any) => a.category_id));
      setPendingRequests((reqRes.data ?? []).map((r: any) => r.category_id));
    };
    fetch();
  }, [user]);

  const requestCategoryAccess = async () => {
    if (!user || !requestDialog.categoryId) return;
    const { error } = await supabase.from('access_requests').insert({
      user_id: user.id,
      category_id: requestDialog.categoryId,
      message: requestMessage.trim() || null,
    });
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      setPendingRequests(r => [...r, requestDialog.categoryId]);
      toast({ title: 'Access requested!', description: 'Admin will review your request shortly.' });
    }
    setRequestDialog({ open: false, categoryId: '', categoryName: '' });
    setRequestMessage('');
  };

  const filtered = modules.filter(m => {
    if (search && !m.title.toLowerCase().includes(search.toLowerCase())) return false;
    if (catFilter !== 'all' && m.category_id !== catFilter) return false;
    if (diffFilter !== 'all' && m.difficulty !== diffFilter) return false;
    return true;
  });

  const hasAccess = (m: any) => m.is_free || categoryAccess.includes(m.category_id);
  const isCategoryPending = (catId: string) => pendingRequests.includes(catId);

  const diffColor: Record<string, string> = {
    easy: 'bg-success/10 text-success',
    medium: 'bg-warning/10 text-warning',
    hard: 'bg-destructive/10 text-destructive',
    extreme: 'bg-accent/10 text-accent',
  };

  // Show categories the user has unlocked OR categories that contain free modules.
  // Within each category, paid modules from locked categories are hidden;
  // free modules are always visible.
  const categoriesWithModules = categories
    .map(cat => {
      const unlocked = categoryAccess.includes(cat.id);
      const mods = filtered.filter(m =>
        m.category_id === cat.id && (unlocked || m.is_free)
      );
      return {
        ...cat,
        modules: mods,
        hasAccess: unlocked,
        isPending: isCategoryPending(cat.id),
      };
    })
    .filter(c => c.modules.length > 0 || c.hasAccess);

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-2xl font-bold">Browse Modules</h1>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search modules..." className="pl-9" />
          </div>
          <Select value={catFilter} onValueChange={setCatFilter}>
            <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="Category" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={diffFilter} onValueChange={setDiffFilter}>
            <SelectTrigger className="w-full sm:w-40"><SelectValue placeholder="Difficulty" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Levels</SelectItem>
              <SelectItem value="easy">Easy</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="hard">Hard</SelectItem>
              <SelectItem value="extreme">Extreme</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Grouped by category */}
        {categoriesWithModules.length === 0 ? (
          <Card className="glass-card">
            <CardContent className="py-12 text-center text-muted-foreground">
              <BookOpen className="h-12 w-12 mx-auto mb-4" />
              No modules found
            </CardContent>
          </Card>
        ) : (
          categoriesWithModules.map(cat => (
            <div key={cat.id} className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <FolderOpen className="h-5 w-5 text-primary" />
                  {cat.name}
                  {cat.hasAccess && <Badge variant="outline" className="text-primary border-primary/30 text-xs">Unlocked</Badge>}
                </h2>
                {!cat.hasAccess && !cat.isPending && (
                  <Button size="sm" variant="outline" onClick={() => setRequestDialog({ open: true, categoryId: cat.id, categoryName: cat.name })}>
                    Request Category Access
                  </Button>
                )}
                {cat.isPending && (
                  <Badge variant="secondary" className="bg-warning/10 text-warning">Request Pending</Badge>
                )}
              </div>
              {cat.modules.length === 0 ? (
                <Card className="glass-card border-primary/20">
                  <CardContent className="py-8 text-center text-muted-foreground text-sm">
                    <BookOpen className="h-8 w-8 mx-auto mb-2 text-primary/60" />
                    You have access to <span className="text-primary font-medium">{cat.name}</span>, but no modules have been published in this category yet. Check back soon!
                  </CardContent>
                </Card>
              ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {cat.modules.map((m: any) => (
                    <Card key={m.id} className="glass-card hover:glow-primary transition-all duration-300">
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between mb-2">
                          <Badge className={diffColor[m.difficulty]} variant="secondary">{m.difficulty}</Badge>
                          {m.is_free ? (
                            <Badge variant="outline" className="text-success border-success/30">Free</Badge>
                          ) : hasAccess(m) ? (
                            <Badge variant="outline" className="text-primary border-primary/30">Unlocked</Badge>
                          ) : (
                            <Lock className="h-4 w-4 text-muted-foreground" />
                          )}
                        </div>
                        <CardTitle className="text-base">{m.title}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{m.description}</p>
                        {m.tags?.length > 0 && (
                          <div className="flex flex-wrap gap-1 mb-3">
                            {m.tags.slice(0, 3).map((t: string) => (
                              <span key={t} className="text-xs px-2 py-0.5 rounded bg-secondary text-muted-foreground">{t}</span>
                            ))}
                          </div>
                        )}
                        {hasAccess(m) ? (
                          <Link to={`/modules/${m.slug}`}>
                            <Button size="sm" className="w-full">Open Module</Button>
                          </Link>
                        ) : (
                          <Button size="sm" variant="secondary" className="w-full" disabled>
                            <Lock className="h-3 w-3 mr-1" /> Unlock via Category
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Request Access Dialog */}
      <Dialog open={requestDialog.open} onOpenChange={(open) => !open && setRequestDialog({ open: false, categoryId: '', categoryName: '' })}>
        <DialogContent className="glass-card">
          <DialogHeader>
            <DialogTitle>Request Access: {requestDialog.categoryName}</DialogTitle>
            <DialogDescription>
              Submit a request to the admin. Once approved, you'll have access to all modules in this category.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={requestMessage}
            onChange={(e) => setRequestMessage(e.target.value)}
            placeholder="Optional message to admin..."
            maxLength={500}
            rows={3}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRequestDialog({ open: false, categoryId: '', categoryName: '' })}>Cancel</Button>
            <Button onClick={requestCategoryAccess} className="glow-primary">Submit Request</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default ModuleBrowser;
