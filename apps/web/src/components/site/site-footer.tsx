import Link from 'next/link';
import { Logo } from '@/components/brand/logo';

const COLUMNS = [
  {
    title: 'Find blood',
    links: [
      { href: '/availability', label: 'Availability search' },
      { href: '/blood-banks', label: 'Blood bank directory' },
      { href: '/hospitals', label: 'Hospital directory' },
      { href: '/emergency', label: 'Emergency request' },
    ],
  },
  {
    title: 'Give blood',
    links: [
      { href: '/donate', label: 'Become a donor' },
      { href: '/portal/donor', label: 'Donation history' },
      { href: '/portal/donor', label: 'Consent settings' },
      { href: '/login', label: 'Donor sign in' },
    ],
  },
  {
    title: 'For organizations',
    links: [
      { href: '/portal/blood-bank', label: 'Blood bank portal' },
      { href: '/portal/hospital', label: 'Hospital portal' },
      { href: '/portal/city-admin', label: 'City administration' },
      { href: '/portal/super-admin', label: 'Super admin' },
    ],
  },
  {
    title: 'Platform',
    links: [
      { href: '/login', label: 'Sign in' },
      { href: '/portal', label: 'Open portal' },
      { href: '/availability', label: 'Data freshness' },
      { href: '/about', label: 'About RaktaSetu' },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t bg-sand-100">
      <div className="container py-12">
        <div className="grid gap-10 lg:grid-cols-[1.3fr_2.7fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-500">
              A bridge between people who need blood and the facilities that hold it. Verified
              inventory, city-wise availability, and emergency coordination.
            </p>
            <p className="mt-4 text-xs text-ink-500">
              RaktaSetu supports coordination and record-keeping. It does not provide medical advice,
              automated compatibility decisions or transfusions. In a medical emergency, call{' '}
              <span className="font-semibold text-foreground">108</span>.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {COLUMNS.map((column) => (
              <div key={column.title}>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-500">{column.title}</h4>
                <ul className="mt-3 space-y-2">
                  {column.links.map((link) => (
                    <li key={`${column.title}-${link.label}`}>
                      <Link href={link.href} className="text-sm text-ink-700 hover:text-primary">
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-10 flex flex-col justify-between gap-3 border-t pt-6 text-xs text-ink-500 sm:flex-row">
          <p>© {new Date().getFullYear()} RaktaSetu. An independent product in the central SaaS ecosystem.</p>
          <div className="flex gap-5">
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link href="/terms" className="hover:text-foreground">Terms</Link>
            <Link href="/accessibility" className="hover:text-foreground">Accessibility</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
