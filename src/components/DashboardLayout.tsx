import { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import {
  LayoutDashboard, BookOpen, Users, MessageSquare,
  Settings, LogOut, FolderOpen, Mail, ChevronLeft, Menu, ScrollText,
} from 'lucide-react';
import logo from '@/assets/logo.png';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { cn } from '@/lib/utils';

const DashboardLayout = ({ children }: { children: ReactNode }) => {
  const { isAdmin, profile, signOut } = useAuth();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  const adminLinks = [
    { to: '/admin', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/admin/modules', icon: BookOpen, label: 'Modules' },
    { to: '/admin/categories', icon: FolderOpen, label: 'Categories' },
    { to: '/admin/users', icon: Users, label: 'Users' },
    { to: '/admin/requests', icon: Mail, label: 'Access Requests' },
    { to: '/admin/comments', icon: MessageSquare, label: 'Comments' },
    { to: '/admin/contacts', icon: Mail, label: 'Contact Inbox' },
    { to: '/admin/logs', icon: ScrollText, label: 'Activity Log' },
  ];

  const userLinks = [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/modules', icon: BookOpen, label: 'Modules' },
    { to: '/contact', icon: Mail, label: 'Contact' },
  ];

  const links = isAdmin ? adminLinks : userLinks;

  const isActive = (path: string) => {
    if (path === '/admin' || path === '/dashboard') return location.pathname === path;
    return location.pathname.startsWith(path);
  };

  return (
    <div className="min-h-screen flex bg-background">
      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex flex-col border-r border-border/50 bg-card/50 backdrop-blur-sm transition-all duration-300',
          collapsed ? 'w-16' : 'w-60'
        )}
      >
        <div className="h-16 flex items-center gap-2 px-4 border-b border-border/50">
          <img src={logo} alt="Malforge" className="h-7 w-7 shrink-0 object-contain" />
          {!collapsed && <span className="font-bold gradient-text truncate">Malforge</span>}
        </div>

        <nav className="flex-1 py-4 px-2 space-y-1 overflow-y-auto">
          {links.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition-colors',
                isActive(link.to)
                  ? 'bg-primary/10 text-primary font-medium'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <link.icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span>{link.label}</span>}
            </Link>
          ))}
        </nav>

        <div className="p-2 border-t border-border/50 space-y-1">
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-muted-foreground hover:bg-muted hover:text-foreground w-full transition-colors"
          >
            {collapsed ? <Menu className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            {!collapsed && <span>Collapse</span>}
          </button>
          <button
            onClick={signOut}
            className="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-muted-foreground hover:bg-destructive/10 hover:text-destructive w-full transition-colors"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className={cn('flex-1 transition-all duration-300', collapsed ? 'ml-16' : 'ml-60')}>
        <header className="h-16 border-b border-border/50 flex items-center justify-between px-6 bg-background/80 backdrop-blur-sm sticky top-0 z-30">
          <h2 className="font-semibold text-lg">
            {isAdmin ? 'Admin Panel' : 'Dashboard'}
          </h2>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">{profile?.full_name || 'User'}</span>
            {isAdmin && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                Admin
              </span>
            )}
          </div>
        </header>
        <div className="p-6">{children}</div>
      </main>
    </div>
  );
};

export default DashboardLayout;
