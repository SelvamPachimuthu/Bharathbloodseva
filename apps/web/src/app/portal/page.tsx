'use client';

import Link from 'next/link';
import {
  ArrowRight,
  Bell,
  Building2,
  ClipboardList,
  Droplets,
  HeartHandshake,
  HeartPulse,
  MapPin,
  ShieldCheck,
  Siren,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/portal/page-shell';
import { RoleBadges } from '@/components/portal/portal-shell';
import { useApi } from '@/hooks/use-api';
import { useSession } from '@/hooks/use-session';
import { timeAgo } from '@/lib/format';
import { cn } from '@/lib/utils';

interface Notification {
  id: string;
  title: string;
  body: string;
  channel: string;
  readAt: string | null;
  createdAt: string;
}

const BLOOD_BANK_ROLES = ['BLOOD_BANK_OWNER', 'BLOOD_BANK_MANAGER', 'INVENTORY_STAFF'];
const HOSPITAL_ROLES = ['HOSPITAL_ADMIN', 'HOSPITAL_STAFF'];
const REGION_ROLES = ['CITY_ADMIN', 'DISTRICT_ADMIN'];
const PLATFORM_ROLES = ['SUPER_ADMIN', 'PLATFORM_ADMIN'];

export default function PortalHomePage() {
  const { session, loading } = useSession();
  const { data: notifications, reload } = useApi<Notification[]>(session ? '/notifications?unreadOnly=true' : null);
  const roles = session?.roles ?? [];
  const memberships = session?.memberships ?? [];

  const workspaces = [
    {
      show: roles.some((r) => PLATFORM_ROLES.includes(r)),
      href: '/portal/super-admin',
      title: 'Super Admin',
      description: 'Tenants, facilities, verification, emergency monitoring and audit.',
      icon: ShieldCheck,
    },
    {
      show: memberships.some((m) => m.facilityId && BLOOD_BANK_ROLES.includes(m.role)),
      href: '/portal/blood-bank',
      title: 'Blood Bank',
      description: 'Inventory units, reservations, issuance, expiry and thresholds.',
      icon: Droplets,
    },
    {
      show: memberships.some((m) => m.facilityId && HOSPITAL_ROLES.includes(m.role)),
      href: '/portal/hospital',
      title: 'Hospital',
      description: 'Blood requirements, availability, reservations and hospital stock.',
      icon: HeartPulse,
    },
    {
      show: roles.some((r) => REGION_ROLES.includes(r)),
      href: '/portal/city-admin',
      title: 'City Administration',
      description: 'Regional availability, data freshness, facilities and emergency oversight.',
      icon: MapPin,
    },
    {
      show: session?.permissions.includes('facility:manage') ?? false,
      href: '/portal/register-facility',
      title: 'Register a facility',
      description: 'Onboard a blood bank or hospital for official verification.',
      icon: Building2,
    },
    {
      show: true,
      href: '/portal/requests',
      title: 'Blood requests',
      description: 'Track your requests, facility responses and fulfilment.',
      icon: ClipboardList,
    },
    {
      show: true,
      href: '/portal/donor',
      title: 'Donor profile',
      description: 'Consent settings, donation history and data export.',
      icon: HeartHandshake,
    },
  ].filter((workspace) => workspace.show);

  const markRead = async (id: string) => {
    const { apiFetch } = await import('@/lib/api');
    await apiFetch(`/notifications/${id}/read`, { method: 'POST' });
    reload();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title={loading ? 'Welcome' : `Welcome, ${session?.fullName?.split(' ')[0] ?? 'there'}`}
        description="Your role-aware home across RaktaSetu."
        actions={
          <>
            <Link href="/emergency" className={buttonVariants({ variant: 'outline' })}>
              <Siren className="h-4 w-4" /> Emergency request
            </Link>
            <Link href="/availability" className={buttonVariants()}>
              Find blood
            </Link>
          </>
        }
      />

      {session && <RoleBadges roles={roles} />}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {workspaces.map((workspace) => {
          const Icon = workspace.icon;
          return (
            <Link key={workspace.href} href={workspace.href} className="group">
              <Card className="h-full transition-all group-hover:-translate-y-0.5 group-hover:border-primary/30 group-hover:shadow-md">
                <CardContent className="flex h-full flex-col p-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-crimson-50 text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-3 font-semibold">{workspace.title}</h3>
                  <p className="mt-1 flex-1 text-sm text-muted-foreground">{workspace.description}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary">
                    Open <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-base"><Bell className="h-4 w-4 text-primary" /> Notifications</CardTitle>
            <Link href="/portal/requests" className="text-xs text-primary hover:underline">View activity</Link>
          </CardHeader>
          <CardContent>
            {(notifications?.length ?? 0) === 0 && <p className="text-sm text-muted-foreground">You are all caught up.</p>}
            <div className="divide-y">
              {notifications?.slice(0, 6).map((notification) => (
                <div key={notification.id} className="flex items-start justify-between gap-3 py-2.5">
                  <div>
                    <p className="text-sm font-medium">{notification.title}</p>
                    <p className="text-xs text-muted-foreground">{notification.body}</p>
                    <p className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                      {notification.channel.replace('_', ' ')} · {timeAgo(notification.createdAt)}
                    </p>
                  </div>
                  <button onClick={() => void markRead(notification.id)} className="shrink-0 text-[11px] font-medium text-primary hover:underline">
                    Mark read
                  </button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><Building2 className="h-4 w-4 text-primary" /> Your access</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-lg border p-3">
              <span className="text-muted-foreground">Active tenant</span>
              <span className="font-medium">{session?.memberships.find((m) => m.tenantId === session.activeTenantId)?.tenantSlug ?? 'Public access'}</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <span className="text-muted-foreground">Roles</span>
              <span className="font-medium">{roles.length}</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <span className="text-muted-foreground">Permissions</span>
              <span className="font-medium">{session?.permissions.length ?? 0}</span>
            </div>
            <div className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">
              Access is scoped by role and facility. Every medical-data access is audited.
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(memberships ?? []).slice(0, 8).map((membership) => (
                <Badge key={`${membership.role}-${membership.facilityId ?? membership.regionCityId ?? 'tenant'}`} variant="outline">
                  {membership.role.replaceAll('_', ' ')}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="rounded-xl border bg-sand-100 p-4 text-xs text-muted-foreground">
        RaktaSetu never makes automated transfusion or compatibility decisions. Availability is
        indicative; a hospital blood bank confirms and cross-matches before any transfusion. In an
        emergency call <span className="font-semibold text-foreground">108</span>.
      </div>
    </div>
  );
}
