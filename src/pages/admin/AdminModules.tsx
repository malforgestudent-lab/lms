import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import DashboardLayout from '@/components/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, Pencil, Trash2, Eye, EyeOff } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const AdminModules = () => {
  const [modules, setModules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchModules = async () => {
    const { data } = await supabase
      .from('modules')
      .select('*, categories(name)')
      .order('created_at', { ascending: false });
    setModules(data ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchModules(); }, []);

  const togglePublish = async (id: string, current: boolean) => {
    await supabase.from('modules').update({ is_published: !current }).eq('id', id);
    fetchModules();
    toast({ title: current ? 'Module unpublished' : 'Module published' });
  };

  const deleteModule = async (id: string) => {
    if (!confirm('Are you sure you want to delete this module?')) return;
    await supabase.from('modules').delete().eq('id', id);
    fetchModules();
    toast({ title: 'Module deleted', variant: 'destructive' });
  };

  const diffColor: Record<string, string> = {
    easy: 'bg-success/10 text-success',
    medium: 'bg-warning/10 text-warning',
    hard: 'bg-destructive/10 text-destructive',
    extreme: 'bg-accent/10 text-accent',
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Modules</h1>
          <Link to="/admin/modules/new">
            <Button className="glow-primary"><Plus className="h-4 w-4 mr-2" /> New Module</Button>
          </Link>
        </div>

        {loading ? (
          <p className="text-muted-foreground">Loading...</p>
        ) : modules.length === 0 ? (
          <Card className="glass-card">
            <CardContent className="py-12 text-center text-muted-foreground">
              No modules yet. Create your first module!
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {modules.map((m) => (
              <Card key={m.id} className="glass-card">
                <CardContent className="py-4 flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <h3 className="font-semibold truncate">{m.title}</h3>
                      <Badge className={diffColor[m.difficulty]} variant="secondary">{m.difficulty}</Badge>
                      {m.is_free && <Badge variant="outline" className="text-success border-success/30">Free</Badge>}
                      {!m.is_published && <Badge variant="outline" className="text-muted-foreground">Draft</Badge>}
                    </div>
                    <p className="text-sm text-muted-foreground truncate">{m.description}</p>
                    {m.categories && <span className="text-xs text-primary">{(m.categories as any).name}</span>}
                  </div>
                  <div className="flex items-center gap-2 ml-4 shrink-0">
                    <Button variant="ghost" size="icon" onClick={() => togglePublish(m.id, m.is_published)}>
                      {m.is_published ? <Eye className="h-4 w-4 text-success" /> : <EyeOff className="h-4 w-4 text-muted-foreground" />}
                    </Button>
                    <Link to={`/admin/modules/${m.id}`}>
                      <Button variant="ghost" size="icon"><Pencil className="h-4 w-4" /></Button>
                    </Link>
                    <Button variant="ghost" size="icon" onClick={() => deleteModule(m.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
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

export default AdminModules;
