import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import DashboardLayout from '@/components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { BookOpen, Target, CheckCircle, Clock, FolderOpen } from 'lucide-react';

const UserDashboard = () => {
  const { user } = useAuth();
  const [modules, setModules] = useState<any[]>([]);
  const [progress, setProgress] = useState<any[]>([]);
  const [accessCategories, setAccessCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const [catAccessRes, progressRes, freeRes] = await Promise.all([
        supabase
          .from('category_access')
          .select('category_id, categories(id, name)')
          .eq('user_id', user.id),
        supabase.from('module_progress').select('*').eq('user_id', user.id),
        supabase
          .from('modules')
          .select('id, title, slug, description, difficulty, tags, is_free, category_id, categories(name)')
          .eq('is_published', true)
          .eq('is_free', true),
      ]);

      const accessedCatIds = (catAccessRes.data ?? []).map((a: any) => a.category_id);
      setAccessCategories((catAccessRes.data ?? []).map((a: any) => a.categories).filter(Boolean));

      // Modules from unlocked categories
      let accessModules: any[] = [];
      if (accessedCatIds.length > 0) {
        const { data } = await supabase
          .from('modules')
          .select('id, title, slug, description, difficulty, tags, is_free, category_id, categories(name)')
          .in('category_id', accessedCatIds)
          .eq('is_published', true);
        accessModules = data ?? [];
      }

      // Merge with free modules (everyone sees them), dedupe by id
      const freeModules = freeRes.data ?? [];
      const merged = [...accessModules];
      freeModules.forEach((fm: any) => {
        if (!merged.find(m => m.id === fm.id)) merged.push(fm);
      });

      setModules(merged);
      setProgress(progressRes.data ?? []);
      setLoading(false);
    };
    fetch();
  }, [user]);

  const getProgress = (moduleId: string) => progress.find(p => p.module_id === moduleId);
  const completed = progress.filter(p => p.completed).length;
  const avgProgress = progress.length ? Math.round(progress.reduce((s, p) => s + p.progress_percent, 0) / progress.length) : 0;

  const difficultyColor: Record<string, string> = {
    easy: 'bg-success/10 text-success',
    medium: 'bg-warning/10 text-warning',
    hard: 'bg-destructive/10 text-destructive',
    extreme: 'bg-accent/10 text-accent',
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-2xl font-bold">Welcome back!</h1>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: FolderOpen, value: accessCategories.length, label: 'Purchased Categories', color: 'text-primary', to: '/modules' },
            { icon: BookOpen, value: modules.length, label: 'Available Modules', color: 'text-accent', to: '/modules' },
            { icon: CheckCircle, value: completed, label: 'Completed', color: 'text-success', to: '/modules' },
            { icon: Clock, value: `${avgProgress}%`, label: 'Avg. Progress', color: 'text-warning', to: '/modules' },
          ].map((s) => (
            <Link key={s.label} to={s.to}>
              <Card className="glass-card hover:glow-primary transition-all duration-300 cursor-pointer h-full">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <s.icon className={`h-8 w-8 ${s.color}`} />
                    <div>
                      <p className="text-2xl font-bold">{s.value}</p>
                      <p className="text-sm text-muted-foreground">{s.label}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        {/* Purchased Categories */}
        {accessCategories.length > 0 && (
          <div>
            <h2 className="text-lg font-semibold mb-2">Your Categories</h2>
            <div className="flex flex-wrap gap-2">
              {accessCategories.map((cat: any) => (
                <Badge key={cat.id} variant="outline" className="text-primary border-primary/30 px-3 py-1">
                  <FolderOpen className="h-3 w-3 mr-1" /> {cat.name}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Modules */}
        <div>
          <h2 className="text-xl font-semibold mb-4">Your Modules</h2>
          {loading ? (
            <p className="text-muted-foreground">Loading...</p>
          ) : modules.length === 0 ? (
            <Card className="glass-card">
              <CardContent className="py-12 text-center">
                <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                {accessCategories.length > 0 ? (
                  <>
                    <p className="text-foreground font-medium">
                      You have access to {accessCategories.length} {accessCategories.length === 1 ? 'category' : 'categories'}.
                    </p>
                    <p className="text-muted-foreground text-sm mt-1">
                      No modules have been published yet in your unlocked categories. New content is on the way!
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-muted-foreground">You haven't been granted access to any program yet.</p>
                    <Link to="/modules" className="text-primary hover:underline mt-2 inline-block">
                      Browse & request access
                    </Link>
                  </>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {modules.map((m: any) => {
                const prog = getProgress(m.id);
                return (
                  <Link key={m.id} to={`/modules/${m.slug}`}>
                    <Card className="glass-card hover:glow-primary transition-all duration-300 h-full">
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between mb-2">
                          <Badge className={difficultyColor[m.difficulty] || ''} variant="secondary">
                            {m.difficulty}
                          </Badge>
                          {m.is_free && <Badge variant="outline" className="text-success border-success/30">Free</Badge>}
                        </div>
                        <CardTitle className="text-base">{m.title}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{m.description}</p>
                        {m.categories && (
                          <p className="text-xs text-primary mb-2">{(m.categories as any).name}</p>
                        )}
                        {prog && (
                          <div className="space-y-1">
                            <div className="flex justify-between text-xs text-muted-foreground">
                              <span>Progress</span>
                              <span>{prog.progress_percent}%</span>
                            </div>
                            <Progress value={prog.progress_percent} className="h-1.5" />
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default UserDashboard;
