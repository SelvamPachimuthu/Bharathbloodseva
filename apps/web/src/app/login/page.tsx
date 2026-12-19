'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Loader2, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiFetch } from '@/lib/api';
import { DEMO_USERS, saveSession } from '@/lib/auth';

export default function LoginPage() {
  const router = useRouter();
  const [centralUserId, setCentralUserId] = useState('central-super-admin');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const signIn = async (id: string, email?: string, name?: string) => {
    setBusy(id);
    setError(null);
    try {
      const result = await apiFetch<{ accessToken: string }>('/auth/dev-token', {
        method: 'POST',
        auth: false,
        body: JSON.stringify({ centralUserId: id, email, name }),
      });
      saveSession(result.accessToken);
      router.push('/portal');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_0.9fr]">
      <div className="flex flex-col px-6 py-8 sm:px-10 lg:px-16">
        <div className="flex items-center justify-between">
          <Logo />
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back to site
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Sign in</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">Welcome to RaktaSetu</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Authentication is provided by the central SaaS identity service. In local development you
            can use a demo identity below.
          </p>

          {error && (
            <Alert variant="destructive" className="mt-4">
              <AlertDescription>{error}. Is the API running on port 4000?</AlertDescription>
            </Alert>
          )}

          <Card className="mt-6">
            <CardContent className="p-5">
              <p className="text-sm font-medium">Development sign-in</p>
              <p className="text-xs text-muted-foreground">Choose a seeded identity to explore a role.</p>
              <div className="mt-3 grid gap-2">
                {DEMO_USERS.map((user) => (
                  <button
                    key={user.centralUserId}
                    onClick={() => signIn(user.centralUserId, user.email, user.label)}
                    disabled={busy !== null}
                    className="group flex items-center justify-between rounded-lg border px-3 py-2.5 text-left text-sm transition-colors hover:border-primary/40 hover:bg-crimson-50 disabled:opacity-60"
                  >
                    <span>
                      <span className="block font-medium">{user.label}</span>
                      <span className="block text-xs text-muted-foreground">{user.hint}</span>
                    </span>
                    {busy === user.centralUserId ? (
                      <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    ) : (
                      <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                    )}
                  </button>
                ))}
              </div>

              <div className="mt-5 border-t pt-4">
                <Label htmlFor="centralUserId">Or enter a central user ID</Label>
                <div className="mt-1.5 flex gap-2">
                  <Input id="centralUserId" value={centralUserId} onChange={(e) => setCentralUserId(e.target.value)} placeholder="central-user-id" />
                  <Button onClick={() => signIn(centralUserId)} disabled={busy !== null || !centralUserId}>
                    {busy === centralUserId ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Sign in'}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <p className="mt-6 flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
            In production this page redirects to the central identity provider using OIDC authorization
            code flow with PKCE. RaktaSetu never sees your password.
          </p>
        </div>
      </div>

      <div className="relative hidden overflow-hidden bg-crimson-900 text-white lg:block">
        <div className="absolute inset-0 bg-grid opacity-10" />
        <div className="relative flex h-full flex-col justify-between p-14">
          <div className="rounded-full border border-white/20 px-4 py-1.5 text-xs font-medium text-white/80">
            RaktaSetu · Product 6 of the central SaaS ecosystem
          </div>
          <div>
            <h2 className="font-display text-4xl font-semibold leading-tight">
              One identity.
              <br />
              Every surface.
            </h2>
            <p className="mt-4 max-w-sm text-white/70">
              The same central account works across the public website, the blood bank portal, the
              hospital portal, city administration and the mobile app.
            </p>
            <div className="mt-8 grid grid-cols-2 gap-3 text-sm">
              {['Super Admin', 'Blood Bank', 'Hospital', 'City Admin', 'Donor', 'Patient'].map((role) => (
                <div key={role} className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-white/80">
                  {role}
                </div>
              ))}
            </div>
          </div>
          <p className="text-xs text-white/50">
            Access is logged. Medical data is encrypted and only visible to authorized roles.
          </p>
        </div>
      </div>
    </div>
  );
}
