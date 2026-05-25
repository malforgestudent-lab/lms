import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import DashboardLayout from '@/components/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, Trash2, Pencil, Check, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const AdminCategories = () => {
  const [categories, setCategories] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const { toast } = useToast();

  const fetchCategories = async () => {
    const { data } = await supabase.from('categories').select('*').order('name');
    setCategories(data ?? []);
  };

  useEffect(() => { fetchCategories(); }, []);

  const addCategory = async () => {
    if (!name.trim()) return;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const { error } = await supabase.from('categories').insert({ name: name.trim(), slug });
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      setName('');
      fetchCategories();
      toast({ title: 'Category added' });
    }
  };

  const updateCategory = async (id: string) => {
    if (!editName.trim()) return;
    const slug = editName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const { error } = await supabase.from('categories').update({ name: editName.trim(), slug }).eq('id', id);
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      setEditId(null);
      fetchCategories();
      toast({ title: 'Category updated' });
    }
  };

  const deleteCategory = async (id: string) => {
    if (!confirm('Delete this category? All modules in this category will be unassigned.')) return;
    await supabase.from('categories').delete().eq('id', id);
    fetchCategories();
    toast({ title: 'Category deleted', variant: 'destructive' });
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in max-w-2xl">
        <h1 className="text-2xl font-bold">Categories (Products)</h1>
        <p className="text-sm text-muted-foreground">Categories act as products. Users purchase access to a category to unlock all modules inside it.</p>

        <div className="flex gap-2">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New category name (e.g. Android, IoT, Red Team)..."
            maxLength={100}
            onKeyDown={(e) => e.key === 'Enter' && addCategory()}
          />
          <Button onClick={addCategory} className="glow-primary shrink-0">
            <Plus className="h-4 w-4 mr-2" /> Add
          </Button>
        </div>

        <div className="space-y-2">
          {categories.map((c) => (
            <Card key={c.id} className="glass-card">
              <CardContent className="py-3 flex items-center justify-between">
                {editId === c.id ? (
                  <div className="flex gap-2 flex-1 mr-2">
                    <Input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      maxLength={100}
                      onKeyDown={(e) => e.key === 'Enter' && updateCategory(c.id)}
                    />
                    <Button size="icon" variant="ghost" onClick={() => updateCategory(c.id)}><Check className="h-4 w-4 text-success" /></Button>
                    <Button size="icon" variant="ghost" onClick={() => setEditId(null)}><X className="h-4 w-4" /></Button>
                  </div>
                ) : (
                  <>
                    <div>
                      <p className="font-medium">{c.name}</p>
                      <p className="text-xs text-muted-foreground">/{c.slug}</p>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" onClick={() => { setEditId(c.id); setEditName(c.name); }}>
                        <Pencil className="h-4 w-4 text-muted-foreground" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => deleteCategory(c.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AdminCategories;
