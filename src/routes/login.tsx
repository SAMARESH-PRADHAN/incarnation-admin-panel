import { useState } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthService, DEMO_CREDENTIALS } from "@/services/auth";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/login")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { redirect: string | undefined } => ({
    redirect: typeof s["redirect"] === "string" ? s["redirect"] : undefined,
  }),
  beforeLoad: () => {
    if (AuthService.isAuthenticated()) throw redirect({ to: "/admin/dashboard" });
  },
  head: () => pageHead("Sign in", "Sign in to the Incarnation admin panel."),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const { redirect: back } = Route.useSearch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    window.setTimeout(() => {
      try {
        AuthService.signIn(email, password);
        toast.success("Welcome back to Incarnation.");
        if (back && back.startsWith("/admin")) window.location.assign(back);
        else void navigate({ to: "/admin/dashboard" });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Sign in failed.");
        setBusy(false);
      }
    }, 450);
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-sidebar p-12 text-sidebar-foreground lg:flex lg:flex-col lg:justify-between">
        <div className="hairline-grid absolute inset-0 opacity-30" aria-hidden />
        <div className="relative flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-lg bg-sidebar-primary font-display text-2xl text-sidebar-primary-foreground">I</span>
          <span className="font-display text-2xl text-sidebar-accent-foreground">Incarnation</span>
        </div>
        <div className="relative max-w-md space-y-6">
          <p className="eyebrow text-sidebar-muted">Admin Panel</p>
          <h1 className="font-display text-5xl leading-[1.05] text-sidebar-accent-foreground">
            Uniforms, crafted <em className="text-sidebar-primary">at scale.</em>
          </h1>
          <p className="text-sm leading-relaxed text-sidebar-muted">
            Manage customizable uniforms, exclusive ready-made collections, print pricing, bulk discounts and every order from placement to delivery.
          </p>
        </div>
        <div className="relative grid grid-cols-3 gap-6 border-t border-sidebar-border pt-6 text-xs text-sidebar-muted">
          <div><p className="font-display text-2xl text-sidebar-accent-foreground">6</p>Uniform categories</div>
          <div><p className="font-display text-2xl text-sidebar-accent-foreground">4</p>Print techniques</div>
          <div><p className="font-display text-2xl text-sidebar-accent-foreground">₹</p>INR billing & GST</div>
        </div>
      </aside>
      <main className="flex items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-sm space-y-6 animate-fade-up" noValidate>
          <div className="space-y-2">
            <p className="eyebrow">Incarnation Admin</p>
            <h2 className="font-display text-4xl">Sign in</h2>
            <p className="text-sm text-muted-foreground">Use the demo credentials below to explore the panel.</p>
          </div>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="h-10 pl-9" placeholder="admin@incarnation.com" aria-invalid={!!error || undefined} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input id="password" type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-10 pl-9 pr-10" aria-invalid={!!error || undefined} />
                <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-accent" aria-label={show ? "Hide password" : "Show password"}>
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
          <Button type="submit" className="h-10 w-full" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"} <ArrowRight />
          </Button>
          <button
            type="button"
            onClick={() => {
              setEmail(DEMO_CREDENTIALS.email);
              setPassword(DEMO_CREDENTIALS.password);
            }}
            className="w-full rounded-xl border border-dashed bg-surface p-4 text-left text-xs transition-colors hover:border-ring"
          >
            <p className="font-medium text-foreground">Demo credentials · click to fill</p>
            <p className="mt-1 font-mono text-muted-foreground">{DEMO_CREDENTIALS.email}</p>
            <p className="font-mono text-muted-foreground">{DEMO_CREDENTIALS.password}</p>
          </button>
        </form>
      </main>
    </div>
  );
}
