import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import DashboardLayout from '@/components/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Users, ShieldCheck, X, GripVertical, BookOpen, MousePointerClick, Clock, Check, UserX } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';

interface CategoryOption {
  id: string;
  name: string;
  slug: string;
}

interface UserRow {
  id: string;
  user_id: string;
  full_name: string | null;
  created_at: string;
  is_approved: boolean;
  user_roles: { role: string }[];
  purchasedCategories: string[];
  purchasedCategoryIds: string[];
}

// ---------- Draggable course chip ----------
const DraggableCourse = ({ cat }: { cat: CategoryOption }) => {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `course-${cat.id}`,
    data: { categoryId: cat.id, name: cat.name },
  });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={`flex items-center gap-2 px-3 py-2 rounded-lg border border-primary/30 bg-primary/5 hover:bg-primary/10 cursor-grab active:cursor-grabbing transition-colors ${
        isDragging ? 'opacity-40' : ''
      }`}
    >
      <GripVertical className="h-4 w-4 text-muted-foreground" />
      <BookOpen className="h-4 w-4 text-primary" />
      <span className="text-sm font-medium">{cat.name}</span>
    </div>
  );
};

// ---------- Droppable user card with inline toggles ----------
const DroppableUser = ({
  user,
  categories,
  onRevoke,
  onGrant,
  onApprove,
  onReject,
}: {
  user: UserRow;
  categories: CategoryOption[];
  onRevoke: (uid: string, cid: string, name: string) => void;
  onGrant: (uid: string, cid: string, name: string) => void;
  onApprove: (u: UserRow) => void;
  onReject: (u: UserRow) => void;
}) => {
  const { isOver, setNodeRef } = useDroppable({
    id: `user-${user.user_id}`,
    data: { userId: user.user_id },
  });
  const isAdmin = user.user_roles?.some((r) => r.role === 'admin');
  const showPending = !user.is_approved && !isAdmin;
  const assignedSet = new Set(user.purchasedCategoryIds);

  return (
    <Card
      ref={setNodeRef}
      className={`glass-card transition-all ${
        isOver ? 'ring-2 ring-primary border-primary scale-[1.01]' : ''
      } ${showPending ? 'border-warning/40' : ''}`}
    >
      <CardContent className="py-4 space-y-3">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-medium">{user.full_name || 'Unnamed'}</p>
              {showPending ? (
                <Badge variant="outline" className="text-warning border-warning/40 gap-1 text-xs">
                  <Clock className="h-3 w-3" /> Pending approval
                </Badge>
              ) : !isAdmin ? (
                <Badge variant="outline" className="text-success border-success/40 text-xs">Approved</Badge>
              ) : null}
              {user.user_roles?.map((r) => (
                <Badge key={r.role} variant="secondary" className={r.role === 'admin' ? 'bg-primary/10 text-primary text-xs' : 'text-xs'}>
                  {r.role}
                </Badge>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Signed up {new Date(user.created_at).toLocaleString()}
            </p>
          </div>
          {!isAdmin && (
            <div className="flex items-center gap-3 shrink-0">
              <label className="flex items-center gap-2 cursor-pointer">
                <span className={`text-xs font-medium ${user.is_approved ? 'text-success' : 'text-warning'}`}>
                  {user.is_approved ? 'Approved' : 'Approve'}
                </span>
                <Switch
                  checked={user.is_approved}
                  onCheckedChange={(checked) => {
                    if (checked) onApprove(user);
                    else onReject(user);
                  }}
                />
              </label>
            </div>
          )}
        </div>

        {/* Per-category toggles */}
        {!isAdmin && (
          <div className="pt-2 border-t border-border/30">
            <div className="flex items-center gap-2 mb-2">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Module Access</p>
              {isOver && <span className="text-xs text-primary">Drop to grant</span>}
            </div>
            {categories.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">No modules created yet.</p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                {categories.map((cat) => {
                  const enabled = assignedSet.has(cat.id);
                  return (
                    <label
                      key={cat.id}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-md border transition-colors cursor-pointer ${
                        enabled ? 'border-primary/40 bg-primary/5' : 'border-border/40 hover:border-primary/30'
                      } ${!user.is_approved ? 'opacity-60' : ''}`}
                    >
                      <span className="text-sm font-medium truncate flex items-center gap-1.5">
                        <BookOpen className="h-3.5 w-3.5 text-primary shrink-0" />
                        {cat.name}
                      </span>
                      <Switch
                        checked={enabled}
                        disabled={!user.is_approved}
                        onCheckedChange={(checked) => {
                          if (checked) onGrant(user.user_id, cat.id, cat.name);
                          else onRevoke(user.user_id, cat.id, cat.name);
                        }}
                      />
                    </label>
                  );
                })}
              </div>
            )}
            {!user.is_approved && (
              <p className="text-xs text-muted-foreground/70 mt-2 italic">Approve user first to enable module toggles.</p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const AdminUsers = () => {
  const { user: adminUser } = useAuth();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [activeDrag, setActiveDrag] = useState<CategoryOption | null>(null);
  const { toast } = useToast();

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const fetchData = async () => {
    const [profilesRes, rolesRes, accessRes, catsRes] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('user_roles').select('user_id, role'),
      supabase.from('category_access').select('user_id, category_id, categories(name)'),
      supabase.from('categories').select('id, name, slug').order('name'),
    ]);

    if (profilesRes.error) {
      toast({ title: 'Could not load users', description: profilesRes.error.message, variant: 'destructive' });
      setUsers([]);
      return;
    }

    setCategories(catsRes.data ?? []);

    const rolesMap: Record<string, { role: string }[]> = {};
    (rolesRes.data ?? []).forEach((r: any) => {
      if (!rolesMap[r.user_id]) rolesMap[r.user_id] = [];
      rolesMap[r.user_id].push({ role: r.role });
    });

    const accessMap: Record<string, { ids: string[]; names: string[] }> = {};
    (accessRes.data ?? []).forEach((a: any) => {
      const uid = a.user_id;
      if (!accessMap[uid]) accessMap[uid] = { ids: [], names: [] };
      if (a.category_id) accessMap[uid].ids.push(a.category_id);
      if (a.categories?.name) accessMap[uid].names.push(a.categories.name);
    });

    const mapped = (profilesRes.data ?? []).map((u: any) => ({
      ...u,
      user_roles: rolesMap[u.user_id] || [],
      is_approved: u.is_approved ?? false,
      purchasedCategories: accessMap[u.user_id]?.names || [],
      purchasedCategoryIds: accessMap[u.user_id]?.ids || [],
    }));
    // Pending users first
    mapped.sort((a: UserRow, b: UserRow) => Number(a.is_approved) - Number(b.is_approved));
    setUsers(mapped);
  };

  useEffect(() => {
    fetchData();

    // Real-time updates: refresh whenever profiles or category_access change
    const channel = supabase
      .channel('admin-users-watch')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => fetchData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'category_access' }, () => fetchData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_roles' }, () => fetchData())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const grantCategory = async (userId: string, categoryId: string, categoryName: string) => {
    if (!adminUser) return;
    const { error } = await supabase
      .from('category_access')
      .insert({ user_id: userId, category_id: categoryId, granted_by: adminUser.id });
    if (error) {
      toast({ title: 'Failed to grant access', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Access granted', description: `${categoryName} unlocked.` });
    fetchData();
  };

  const rejectUser = async (u: UserRow) => {
    // Toggle off = revoke approval (simple unapprove). Keeps profile intact.
    const { error } = await supabase
      .from('profiles')
      .update({ is_approved: false, approved_at: null, approved_by: null })
      .eq('user_id', u.user_id);
    if (error) {
      toast({ title: 'Failed to revoke', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Approval revoked', description: `${u.full_name || 'User'} no longer has access.` });
    fetchData();
  };



  const revokeCategory = async (userId: string, categoryId: string, categoryName: string) => {
    await supabase.from('category_access').delete().eq('user_id', userId).eq('category_id', categoryId);
    toast({ title: 'Access revoked', description: `Removed ${categoryName} access.` });
    fetchData();
  };

  const approveUser = async (u: UserRow) => {
    if (!adminUser) return;
    const { error } = await supabase
      .from('profiles')
      .update({ is_approved: true, approved_at: new Date().toISOString(), approved_by: adminUser.id })
      .eq('user_id', u.user_id);
    if (error) {
      toast({ title: 'Approval failed', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'User approved', description: `${u.full_name || 'User'} can now access the LMS.` });
    // Send approval email if email infrastructure is set up; ignore otherwise.
    try {
      await supabase.functions.invoke('send-transactional-email', {
        body: {
          templateName: 'account-approved',
          recipientUserId: u.user_id,
          idempotencyKey: `account-approved-${u.user_id}`,
          templateData: { name: u.full_name || 'there' },
        },
      });
    } catch (e) {
      console.warn('Approval email not sent (email not configured yet)', e);
    }
    fetchData();
  };

  const handleDragStart = (e: DragStartEvent) => {
    const cat = categories.find((c) => `course-${c.id}` === e.active.id);
    setActiveDrag(cat ?? null);
  };

  const handleDragEnd = async (e: DragEndEvent) => {
    setActiveDrag(null);
    const { active, over } = e;
    if (!over || !adminUser) return;
    const categoryId = active.data.current?.categoryId as string | undefined;
    const categoryName = active.data.current?.name as string | undefined;
    const userId = over.data.current?.userId as string | undefined;
    if (!categoryId || !userId) return;

    const targetUser = users.find((u) => u.user_id === userId);
    if (targetUser?.purchasedCategoryIds.includes(categoryId)) {
      toast({ title: 'Already assigned', description: `${targetUser.full_name || 'User'} already has access to ${categoryName}.` });
      return;
    }

    const { error } = await supabase
      .from('category_access')
      .insert({ user_id: userId, category_id: categoryId, granted_by: adminUser.id });

    if (error) {
      toast({ title: 'Failed to grant access', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Access granted', description: `${categoryName} unlocked for ${targetUser?.full_name || 'user'}.` });
    fetchData();
  };

  return (
    <DashboardLayout>
      <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="space-y-6 animate-fade-in">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" /> Users ({users.length})
          </h1>

          {/* Course palette */}
          <Card className="glass-card border-primary/20">
            <CardContent className="py-4">
              <div className="flex items-center gap-2 mb-3">
                <MousePointerClick className="h-4 w-4 text-primary" />
                <h2 className="text-sm font-semibold">Courses — drag onto a user to grant access</h2>
              </div>
              {categories.length === 0 ? (
                <p className="text-xs text-muted-foreground">No categories yet. Create some in Categories first.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => (
                    <DraggableCourse key={cat.id} cat={cat} />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* User list — Pending users appear at the top */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                New Users / Pending ({users.filter(u => !u.is_approved && !u.user_roles?.some(r => r.role === 'admin')).length})
              </h2>
            </div>
            <div className="space-y-2">
              {users.map((u) => (
                <DroppableUser
                  key={u.id}
                  user={u}
                  categories={categories}
                  onRevoke={revokeCategory}
                  onGrant={grantCategory}
                  onApprove={approveUser}
                  onReject={rejectUser}
                />
              ))}
            </div>
          </div>
        </div>

        <DragOverlay>
          {activeDrag ? (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-primary bg-primary/20 shadow-lg">
              <BookOpen className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">{activeDrag.name}</span>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </DashboardLayout>
  );
};

export default AdminUsers;
