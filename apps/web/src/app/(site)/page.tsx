import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  Boxes,
  Building2,
  Clock4,
  Droplets,
  HeartHandshake,
  Hospital,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Siren,
  Sparkles,
} from 'lucide-react';
import { BLOOD_GROUPS, BLOOD_GROUP_LABELS } from '@raktasetu/shared';
import { AvailabilitySearch } from '@/components/domain/availability-search';
import { BloodGroupBadge } from '@/components/domain/blood-group-badge';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

const FEATURES = [
  {
    icon: MapPin,
    title: 'City, district and PIN code search',
    body: 'Drill from state to district to city or search a six-digit PIN code to see verified availability nearby.',
  },
  {
    icon: PackageCheck,
    title: 'Unit-level, not just totals',
    body: 'Every bag carries a unique ID, component, collection and expiry date, test and release status, reservation and issue history.',
  },
  {
    icon: Siren,
    title: 'Emergency request workflow',
    body: 'Verified requesters raise a request, matching blood banks are notified, staff confirm availability, and a reservation is created only after confirmation.',
  },
  {
    icon: ShieldCheck,
    title: 'Verified facilities only',
    body: 'Blood banks and hospitals are reviewed against licence and registration details before their inventory appears in public availability.',
  },
  {
    icon: HeartHandshake,
    title: 'Donor consent by design',
    body: 'Contact sharing, donation history, research and marketing each have their own consent. Revocation applies immediately.',
  },
  {
    icon: Clock4,
    title: 'Freshness you can see',
    body: 'Availability carries a data-freshness indicator so you know how recently the facility updated its stock.',
  },
];

const STEPS = [
  {
    title: 'Search verified availability',
    body: 'Choose a blood group, component and city or PIN code. Only released, non-reactive, unexpired and unreserved units at verified facilities are counted.',
  },
  {
    title: 'Confirm with the facility',
    body: 'A blood bank can reserve specific units for you or your hospital. The reservation is time-boxed and visible to both sides.',
  },
  {
    title: 'Coordinate the transfer',
    body: 'Hospital and blood bank staff track the request, issuance and hospital stock. Every step is written to an immutable audit trail.',
  },
];

const AVAILABILITY_CHECKS = [
  'Facility officially verified',
  'Unit released by the blood bank',
  'Testing non-reactive and recorded',
  'Not expired',
  'Not reserved or issued',
];

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden border-b bg-sand-100">
        <div className="absolute inset-0 bg-grid opacity-40 [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)]" />
        <div className="container relative grid gap-12 py-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-24">
          <div className="animate-fade-up">
            <Badge variant="outline" className="border-primary/30 bg-white/60 text-primary">
              <Sparkles className="mr-1.5 h-3 w-3" /> Blood availability · India
            </Badge>
            <h1 className="mt-5 max-w-2xl font-display text-4xl font-semibold leading-[1.08] tracking-tight text-balance sm:text-5xl lg:text-6xl">
              The shortest path between need and a verified unit.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-500">
              RaktaSetu shows city-wise blood availability from verified blood banks, tracks every
              unit from collection to issue, and coordinates emergency requests with the facilities
              closest to the patient.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/availability"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-8 text-base font-medium text-primary-foreground shadow-sm transition-colors hover:bg-crimson-700"
              >
                Find blood near you <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/emergency"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-primary/30 px-8 text-base font-medium text-primary transition-colors hover:bg-crimson-50"
              >
                <Siren className="h-4 w-4" /> Request emergency blood
              </Link>
            </div>
            <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-500">
              <span className="flex items-center gap-1.5"><BadgeCheck className="h-4 w-4 text-teal-600" /> Verified facilities</span>
              <span className="flex items-center gap-1.5"><Boxes className="h-4 w-4 text-teal-600" /> Unit-level inventory</span>
              <span className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-teal-600" /> Consent-based donor data</span>
            </div>
          </div>

          <div className="relative animate-fade-up [animation-delay:120ms]">
            <div className="absolute -right-8 -top-8 h-40 w-40 rounded-full bg-crimson-100 blur-2xl" />
            <Card className="relative border-white/60 bg-white/80 backdrop-blur">
              <div className="border-b px-6 py-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">What counts as available</p>
                  <Badge variant="success">Live rule</Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">The same rule powers search, reports and the API.</p>
              </div>
              <CardContent className="p-6">
                <ul className="space-y-3">
                  {AVAILABILITY_CHECKS.map((check) => (
                    <li key={check} className="flex items-center gap-3 text-sm">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-100 text-teal-700">
                        <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none">
                          <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                      {check}
                    </li>
                  ))}
                </ul>
                <div className="mt-6 grid grid-cols-3 gap-2 rounded-lg bg-sand-100 p-3 text-center">
                  <div>
                    <p className="text-lg font-semibold text-teal-600">8</p>
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">groups</p>
                  </div>
                  <div className="border-x">
                    <p className="text-lg font-semibold text-teal-600">8</p>
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">components</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold text-teal-600">1</p>
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">unit ID each</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Blood group strip */}
      <section className="border-b bg-background">
        <div className="container py-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-medium text-ink-500">Browse availability by blood group</p>
            <Link href="/availability" className="text-sm font-medium text-primary hover:underline">
              Open full search →
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-8">
            {BLOOD_GROUPS.map((group) => (
              <Link
                key={group}
                href={`/availability?bloodGroup=${group}`}
                className="group flex flex-col items-center gap-2 rounded-xl border bg-card px-2 py-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-soft"
              >
                <BloodGroupBadge group={group} />
                <span className="text-[11px] text-muted-foreground group-hover:text-foreground">
                  {BLOOD_GROUP_LABELS[group]}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Search */}
      <section className="border-b bg-sand-50 py-14">
        <div className="container">
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-3xl font-semibold tracking-tight">Check availability now</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Verified blood bank inventory, updated as facilities work.
              </p>
            </div>
            <Badge variant="success" className="w-fit">
              <span className="mr-1.5 h-1.5 w-1.5 animate-pulse-dot rounded-full bg-teal-600" /> Live from verified banks
            </Badge>
          </div>
          <AvailabilitySearch compact />
        </div>
      </section>

      {/* Features */}
      <section className="py-16 lg:py-20">
        <div className="container">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Built for the last mile</p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              Blood coordination that respects the unit, the donor and the patient.
            </h2>
            <p className="mt-3 text-ink-500">
              Aggregate counts hide the details that matter. RaktaSetu models each bag and each
              hand-off, with the privacy and audit controls a medical workflow demands.
            </p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card key={feature.title} className="transition-shadow hover:shadow-md">
                  <CardContent className="p-6">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-crimson-50 text-primary">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 font-semibold">{feature.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{feature.body}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-y bg-sand-100 py-16 lg:py-20">
        <div className="container">
          <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">How it works</h2>
          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <div key={step.title} className="relative">
                <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-primary/20 bg-background font-display text-lg font-semibold text-primary">
                  {index + 1}
                </span>
                <h3 className="mt-4 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Emergency */}
      <section className="py-16 lg:py-20">
        <div className="container">
          <div className="relative overflow-hidden rounded-2xl bg-crimson-900 px-6 py-12 text-white sm:px-12">
            <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-crimson-600/40 blur-2xl" />
            <div className="relative grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-center">
              <div>
                <Badge className="border-white/20 bg-white/10 text-white">
                  <Siren className="mr-1.5 h-3 w-3" /> Emergency workflow
                </Badge>
                <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                  An emergency that reaches the right blood bank, not an inbox.
                </h2>
                <p className="mt-3 max-w-2xl text-white/70">
                  Submit a verified request with the patient&apos;s blood group, component and city.
                  Matching verified facilities are notified, confirm their stock, and reserve units
                  before the hospital tracks fulfilment.
                </p>
                <ul className="mt-5 grid gap-2 text-sm text-white/80 sm:grid-cols-2">
                  <li className="flex items-center gap-2"><Droplets className="h-4 w-4 text-crimson-400" /> Reservation only after confirmation</li>
                  <li className="flex items-center gap-2"><Hospital className="h-4 w-4 text-crimson-400" /> Hospital fulfilment tracking</li>
                  <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-crimson-400" /> Full audit trail</li>
                  <li className="flex items-center gap-2"><Clock4 className="h-4 w-4 text-crimson-400" /> SLA-monitored requests</li>
                </ul>
              </div>
              <div className="flex flex-col gap-3 rounded-xl border border-white/15 bg-white/5 p-5">
                <p className="text-sm font-semibold">In a life-threatening emergency</p>
                <p className="text-sm text-white/70">
                  Call <span className="font-semibold text-white">108</span> first. Use RaktaSetu to
                  coordinate blood with facilities while the patient is being cared for.
                </p>
                <Link href="/emergency" className="mt-2 inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-white px-5 text-sm font-semibold text-crimson-900 transition-colors hover:bg-sand-100">
                  Create an emergency request <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/availability" className="inline-flex h-10 items-center justify-center rounded-lg border border-white/20 text-sm font-medium text-white hover:bg-white/10">
                  Check availability first
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Donor */}
      <section className="pb-16 lg:pb-24">
        <div className="container">
          <div className="grid gap-8 rounded-2xl border bg-sand-100 p-6 sm:p-10 lg:grid-cols-[1fr_0.8fr] lg:items-center">
            <div>
              <Badge variant="secondary" className="bg-white">
                <HeartHandshake className="mr-1.5 h-3 w-3 text-primary" /> Donors
              </Badge>
              <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight">
                Give blood. On your terms.
              </h2>
              <p className="mt-3 max-w-xl text-ink-500">
                Register once, choose exactly what you share, and keep your donation history in
                your own account. Your contact details are only shared with a verified facility
                when you consent to emergency contact.
              </p>
              <div className="mt-5 flex flex-wrap gap-2 text-xs">
                {['Emergency contact consent', 'Donation history', 'Research', 'Marketing – off by default'].map((item) => (
                  <span key={item} className="rounded-full border bg-white px-3 py-1 text-ink-700">{item}</span>
                ))}
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/donate" className={buttonVariants()}>Become a donor</Link>
                <Link href="/portal/donor" className={buttonVariants({ variant: 'outline' })}>My donor profile</Link>
              </div>
            </div>
            <div className="grid gap-3">
              <Card className="border-white">
                <CardContent className="flex items-center gap-4 p-4">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-600"><ShieldCheck className="h-5 w-5" /></span>
                  <div>
                    <p className="text-sm font-semibold">Explicit consent, every time</p>
                    <p className="text-xs text-muted-foreground">Consent events are append-only and revocable.</p>
                  </div>
                </CardContent>
              </Card>
              <Card className="border-white">
                <CardContent className="flex items-center gap-4 p-4">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-crimson-50 text-primary"><Building2 className="h-5 w-5" /></span>
                  <div>
                    <p className="text-sm font-semibold">Verified facilities only</p>
                    <p className="text-xs text-muted-foreground">Licence and registration checks before listing.</p>
                  </div>
                </CardContent>
              </Card>
              <Card className="border-white">
                <CardContent className="flex items-center gap-4 p-4">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-600"><Clock4 className="h-5 w-5" /></span>
                  <div>
                    <p className="text-sm font-semibold">Your history, your export</p>
                    <p className="text-xs text-muted-foreground">Download your donor data whenever you want.</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
