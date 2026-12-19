'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Siren, X } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '/availability', label: 'Find blood' },
  { href: '/blood-banks', label: 'Blood banks' },
  { href: '/hospitals', label: 'Hospitals' },
  { href: '/donate', label: 'Donate' },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div className="container flex h-16 items-center justify-between gap-4">
        <Logo />

        <nav className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                'rounded-lg px-3 py-2 text-sm font-medium text-ink-700 transition-colors hover:bg-muted hover:text-foreground',
                pathname === link.href && 'bg-muted text-foreground',
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Link href="/portal" className={cn(buttonVariants({ variant: 'ghost' }), 'hidden lg:inline-flex')}>
            Open portal
          </Link>
          <Link
            href="/emergency"
            className={cn(buttonVariants({ variant: 'outline' }), 'border-primary/30 text-primary hover:bg-crimson-50')}
          >
            <Siren className="h-4 w-4" />
            Need blood now
          </Link>
          <Link href="/login" className={buttonVariants()}>
            Sign in
          </Link>
        </div>

        <button
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border md:hidden"
          onClick={() => setOpen((value) => !value)}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t bg-background md:hidden">
          <div className="container flex flex-col gap-1 py-4">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-muted"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/emergency"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-primary hover:bg-crimson-50"
            >
              <Siren className="h-4 w-4" /> Need blood now
            </Link>
            <div className="mt-2 flex gap-2">
              <Link
                href="/portal"
                onClick={() => setOpen(false)}
                className={cn(buttonVariants({ variant: 'outline' }), 'flex-1')}
              >
                Open portal
              </Link>
              <Link href="/login" onClick={() => setOpen(false)} className={cn(buttonVariants(), 'flex-1')}>
                Sign in
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
