'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Building2,
  ClipboardList,
  Droplets,
  HeartHandshake,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  ScrollText,
  ShieldCheck,
  Siren,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { ROLE_LABELS } from '@raktasetu/shared';
import { Logo } from '@/components/brand/logo';
import { Badge } from '@/components/ui/badge';
import { useSession } from '@/hooks/use-session';
import { clearSession } from '@/lib/auth';
import { cn } from '@/lib/utils';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const BLOOD_BANK_ROLES = ['BLOOD_BANK_OWNER', 'BLOOD_BANK_MANAGER', 'INVENTORY_STAFF'];
const HOSPITAL_ROLES = ['HOSPITAL_ADMIN', 'HOSPITAL_STAFF'];
const REGION_ROLES = ['CITY_ADMIN', 'DISTRICT_ADMIN'];
const PLATFORM_ROLES = ['SUPER_ADMIN', 'PLATFORM_ADMIN'];

export function PortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { session } = useSession();
  const [open, setOpen] = useState(false);

  const roles = session?.roles ?? [];
  const memberships = session?.memberships ?? [];
  const hasRole = (list: string[]) => roles.some((role) => list.includes(role));
  const hasFacilityRole = (list: string[]) => memberships.some((m) => m.facilityId && list.includes(m.role));

  const sections: NavSection[] = [
    {
      title: 'Workspace',
      items: [
        { href: '/portal', label: 'Overview', icon: LayoutDashboard, exact: true },
        { href: '/portal/requests', label: 'Blood requests', icon: ClipboardList },
        { href: '/portal/donor', label: 'Donor profile', icon: HeartHandshake },
      ],
    },
  ];

  const platformItems: NavItem[] = [
    { href: '/portal/super-admin', label: 'Platform overview', icon: ShieldCheck, exact: true },
    { href: '/portal/super-admin/verifications', label: 'Verifications', icon: Building2 },
    { href: '/portal/super-admin/facilities', label: 'Facilities', icon: MapPin },
    { href: '/portal/super-admin/users', label: 'Users', icon: Users },
    { href: '/portal/super-admin/emergency', label: 'Emergency monitor', icon: Siren },
    { href: '/portal/super-admin/audit', label: 'Audit logs', icon: ScrollText },
  ];
  if (hasRole(PLATFORM_ROLES)) sections.push({ title: 'Super admin', items: platformItems });

  const bloodBankItems: NavItem[] = [
    { href: '/portal/blood-bank', label: 'Blood bank dashboard', icon: Droplets, exact: true },
    { href: '/portal/blood-bank/requests', label: 'Emergency requests', icon: Siren },
  ];
  if (hasFacilityRole(BLOOD_BANK_ROLES)) sections.push({ title: 'Blood bank', items: bloodBankItems });

  if (hasFacilityRole(HOSPITAL_ROLES)) {
    sections.push({
      title: 'Hospital',
      items: [{ href: '/portal/hospital', label: 'Hospital dashboard', icon: HeartPulse, exact: true }],
    });
  }

  if (hasRole(REGION_ROLES)) {
    sections.push({
      title: 'City administration',
      items: [{ href: '/portal/city-admin', label: 'Regional dashboard', icon: MapPin, exact: true }],
    });
  }

  const primaryRole = roles[0];
  const activeItem = (item: NavItem) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);

  const signOut = () => {
    clearSession();
    router.push('/');
    router.refresh();
  };

  const nav = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5">
        <Logo />
        <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        {sections.map((section) => (
          <div key={section.title}>
            <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {section.title}
            </p>
            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-ink-700 transition-colors hover:bg-muted hover:text-foreground',
                      activeItem(item) && 'bg-crimson-50 text-primary hover:bg-crimson-50 hover:text-primary',
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="border-t p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
            {(session?.fullName ?? 'U').slice(0, 1)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{session?.fullName ?? 'Loading…'}</p>
            {primaryRole && (
              <p className="truncate text-[11px] text-muted-foreground">
                {ROLE_LABELS[primaryRole as keyof typeof ROLE_LABELS] ?? primaryRole}
              </p>
            )}
          </div>
          <button onClick={signOut} className="rounded-md p-2 text-muted-foreground hover:bg-muted" aria-label="Sign out">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-sand-50">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background px-4 lg:hidden">
        <Logo />
        <button className="rounded-lg border p-2" onClick={() => setOpen(true)} aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-background shadow-xl">{nav}</aside>
        </div>
      )}

      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r bg-background lg:block">{nav}</aside>

      <main className="lg:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
      </main>
    </div>
  );
}

export function RoleBadges({ roles }: { roles: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {roles.map((role) => (
        <Badge key={role} variant="secondary">
          {ROLE_LABELS[role as keyof typeof ROLE_LABELS] ?? role}
        </Badge>
      ))}
    </div>
  );
}
