import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Shield, Terminal, Target, Cpu, Lock, BookOpen, ArrowRight, ChevronRight } from 'lucide-react';
import logo from '@/assets/logo.png';
import { useAuth } from '@/hooks/useAuth';

const features = [
  { icon: Terminal, title: 'Hands-On Labs', description: 'Practice real-world attacks in sandboxed environments' },
  { icon: Target, title: 'Red Team Ops', description: 'Master offensive security techniques used by professionals' },
  { icon: Cpu, title: 'IoT Hacking', description: 'Exploit embedded systems and IoT device vulnerabilities' },
  { icon: Lock, title: 'Certified Content', description: 'Curated modules aligned with industry certifications' },
  { icon: BookOpen, title: 'Progress Tracking', description: 'Track your learning journey with detailed analytics' },
  { icon: Shield, title: 'Expert Support', description: 'Get doubts resolved by cybersecurity professionals' },
];

const difficulties = [
  { level: 'Easy', color: 'text-success', description: 'Fundamentals & basics' },
  { level: 'Medium', color: 'text-warning', description: 'Intermediate techniques' },
  { level: 'Hard', color: 'text-destructive', description: 'Advanced exploits' },
  { level: 'Extreme', color: 'text-accent', description: 'Elite-level challenges' },
];

const Index = () => {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <nav className="border-b border-border/50 backdrop-blur-sm sticky top-0 z-50 bg-background/80">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img src={logo} alt="Malforge Academy" className="h-9 w-9 object-contain" />
            <span className="text-xl font-bold gradient-text">Malforge Academy</span>
          </div>
          <div className="flex items-center gap-3">
            {user ? (
              <Link to="/dashboard">
                <Button variant="default" className="glow-primary">
                  Dashboard <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/auth">
                  <Button variant="ghost">Sign In</Button>
                </Link>
                <Link to="/auth">
                  <Button className="glow-primary">Get Started</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,hsl(217_91%_60%/0.15),transparent_70%)]" />
        <div className="container mx-auto px-4 py-24 md:py-36 text-center relative">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-primary/30 bg-primary/5 text-primary text-sm mb-6">
            <Terminal className="h-3.5 w-3.5" />
            Cybersecurity Training Platform
          </div>
          <h1 className="text-4xl md:text-6xl lg:text-7xl font-extrabold mb-6 leading-tight">
            Master the Art of<br />
            <span className="gradient-text">Offensive Security</span>
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10">
            Learn penetration testing, red teaming, and exploit development through
            hands-on modules crafted by industry experts.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/auth">
              <Button size="lg" className="glow-primary text-lg px-8">
                Start Learning <ChevronRight className="ml-2" />
              </Button>
            </Link>
            <Link to="/modules">
              <Button size="lg" variant="outline" className="text-lg px-8">
                Browse Modules
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Difficulty Levels */}
      <section className="py-16 border-t border-border/30">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-bold text-center mb-10">Difficulty Levels</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {difficulties.map((d) => (
              <div key={d.level} className="glass-card rounded-lg p-5 text-center">
                <div className={`text-xl font-bold mb-1 ${d.color}`}>{d.level}</div>
                <p className="text-sm text-muted-foreground">{d.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-4">Why Malforge Academy?</h2>
          <p className="text-muted-foreground text-center mb-12 max-w-xl mx-auto">
            Everything you need to go from beginner to elite cyber operator.
          </p>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f) => (
              <div key={f.title} className="glass-card rounded-lg p-6 hover:glow-primary transition-all duration-300 group">
                <f.icon className="h-8 w-8 text-primary mb-4 group-hover:text-accent transition-colors" />
                <h3 className="text-lg font-semibold mb-2">{f.title}</h3>
                <p className="text-muted-foreground text-sm">{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 border-t border-border/30">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to Begin?</h2>
          <p className="text-muted-foreground mb-8 max-w-md mx-auto">
            Join Malforge Academy and start your offensive security journey today.
          </p>
          <Link to="/auth">
            <Button size="lg" className="glow-primary text-lg px-10">
              Create Free Account
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/30 py-8">
        <div className="container mx-auto px-4 flex flex-col md:flex-row items-center justify-between text-sm text-muted-foreground">
          <div className="flex items-center gap-2 mb-4 md:mb-0">
            <img src={logo} alt="Malforge Academy" className="h-5 w-5 object-contain" />
            <span>Malforge Academy</span>
          </div>
          <div className="flex gap-6">
            <Link to="/contact" className="hover:text-foreground transition-colors">Contact</Link>
            <Link to="/modules" className="hover:text-foreground transition-colors">Modules</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Index;
