import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Clock, ShieldCheck, LogOut } from 'lucide-react';

const PendingApproval = () => {
  const { user, isApproved, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();

  // If approval comes through (realtime), bounce them to the dashboard
  useEffect(() => {
    if (!user) {
      navigate('/auth', { replace: true });
      return;
    }
    if (isApproved || isAdmin) {
      navigate(isAdmin ? '/admin' : '/dashboard', { replace: true });
      return;
    }

    const channel = supabase
      .channel('approval-watch')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          if ((payload.new as any).is_approved) {
            window.location.href = '/dashboard';
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, isApproved, isAdmin, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="glass-card max-w-md w-full">
        <CardHeader className="text-center">
          <div className="mx-auto h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center mb-3">
            <Clock className="h-7 w-7 text-primary" />
          </div>
          <CardTitle className="text-2xl">Awaiting Admin Approval</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-center">
          <p className="text-muted-foreground text-sm">
            Thanks for signing up to <span className="text-foreground font-medium">Malforge Academy</span>.
            Your account is pending review by an administrator.
          </p>
          <div className="flex items-start gap-3 text-left p-3 rounded-lg border border-primary/20 bg-primary/5">
            <ShieldCheck className="h-5 w-5 text-primary mt-0.5 shrink-0" />
            <p className="text-xs text-muted-foreground">
              You'll receive a confirmation email at <span className="text-primary font-medium">{user?.email}</span> as
              soon as you're approved. This page will refresh automatically.
            </p>
          </div>
          <Button variant="outline" className="w-full" onClick={signOut}>
            <LogOut className="h-4 w-4 mr-2" /> Sign out
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default PendingApproval;
