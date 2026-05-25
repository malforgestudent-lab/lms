import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import DashboardLayout from '@/components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, BookOpen, Mail, MessageSquare, TrendingUp, Shield, FolderOpen } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const AdminDashboard = () => {
  const [stats, setStats] = useState({
    totalUsers: 0,
    activeUsers: 0,
    totalModules: 0,
    totalCategories: 0,
    pendingRequests: 0,
    totalComments: 0,
    activeAccess: 0,
  });
  const [categoryData, setCategoryData] = useState<any[]>([]);
  const [difficultyData, setDifficultyData] = useState<any[]>([]);

  useEffect(() => {
    const fetchStats = async () => {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const [users, activeUsers, modules, categories, requests, comments, access] = await Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase.from('module_progress').select('user_id', { count: 'exact', head: true }).gte('updated_at', since),
        supabase.from('modules').select('id, difficulty, category_id, categories(name)'),
        supabase.from('categories').select('id', { count: 'exact', head: true }),
        supabase.from('access_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
        supabase.from('module_comments').select('id', { count: 'exact', head: true }).eq('is_resolved', false),
        supabase.from('category_access').select('id', { count: 'exact', head: true }),
      ]);

      setStats({
        totalUsers: users.count ?? 0,
        activeUsers: activeUsers.count ?? 0,
        totalModules: modules.data?.length ?? 0,
        totalCategories: categories.count ?? 0,
        pendingRequests: requests.count ?? 0,
        totalComments: comments.count ?? 0,
        activeAccess: access.count ?? 0,
      });

      const catMap: Record<string, number> = {};
      modules.data?.forEach((m: any) => {
        const name = m.categories?.name || 'Uncategorized';
        catMap[name] = (catMap[name] || 0) + 1;
      });
      setCategoryData(Object.entries(catMap).map(([name, count]) => ({ name, count })));

      const diffMap: Record<string, number> = {};
      modules.data?.forEach((m: any) => {
        diffMap[m.difficulty] = (diffMap[m.difficulty] || 0) + 1;
      });
      setDifficultyData(Object.entries(diffMap).map(([name, value]) => ({ name, value })));
    };
    fetchStats();
  }, []);

  const COLORS = ['hsl(142, 71%, 45%)', 'hsl(38, 92%, 50%)', 'hsl(0, 72%, 51%)', 'hsl(187, 80%, 50%)'];

  const statCards = [
    { icon: Users, label: 'Total Users', value: stats.totalUsers, color: 'text-primary', to: '/admin/users' },
    { icon: TrendingUp, label: 'Active Users (24h)', value: stats.activeUsers, color: 'text-success', to: '/admin/users' },
    { icon: FolderOpen, label: 'Categories', value: stats.totalCategories, color: 'text-accent', to: '/admin/categories' },
    { icon: BookOpen, label: 'Modules', value: stats.totalModules, color: 'text-primary', to: '/admin/modules' },
    { icon: Mail, label: 'Pending Requests', value: stats.pendingRequests, color: 'text-warning', to: '/admin/requests' },
    { icon: MessageSquare, label: 'Open Doubts', value: stats.totalComments, color: 'text-destructive', to: '/admin/comments' },
    { icon: TrendingUp, label: 'Category Subscriptions', value: stats.activeAccess, color: 'text-success', to: '/admin/users' },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Shield className="h-6 w-6 text-primary" /> Admin Dashboard
        </h1>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {statCards.map((s) => (
            <Link key={s.label} to={s.to}>
              <Card className="glass-card hover:glow-primary transition-all duration-300 cursor-pointer h-full">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <s.icon className={`h-8 w-8 ${s.color}`} />
                    <div>
                      <p className="text-2xl font-bold">{s.value}</p>
                      <p className="text-xs text-muted-foreground">{s.label}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="glass-card">
            <CardHeader><CardTitle className="text-base">Modules by Category</CardTitle></CardHeader>
            <CardContent>
              {categoryData.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={categoryData}>
                    <XAxis dataKey="name" tick={{ fill: 'hsl(215, 20%, 55%)', fontSize: 11 }} />
                    <YAxis tick={{ fill: 'hsl(215, 20%, 55%)', fontSize: 11 }} />
                    <Tooltip contentStyle={{ background: 'hsl(222, 40%, 10%)', border: '1px solid hsl(222, 30%, 18%)', borderRadius: 8 }} labelStyle={{ color: 'hsl(210, 40%, 96%)' }} />
                    <Bar dataKey="count" fill="hsl(217, 91%, 60%)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-muted-foreground text-sm text-center py-12">No modules yet</p>
              )}
            </CardContent>
          </Card>
          <Card className="glass-card">
            <CardHeader><CardTitle className="text-base">Difficulty Distribution</CardTitle></CardHeader>
            <CardContent>
              {difficultyData.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie data={difficultyData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                      {difficultyData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ background: 'hsl(222, 40%, 10%)', border: '1px solid hsl(222, 30%, 18%)', borderRadius: 8 }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-muted-foreground text-sm text-center py-12">No data yet</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AdminDashboard;
