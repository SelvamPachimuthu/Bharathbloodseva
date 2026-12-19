import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'RaktaSetu – Emergency blood availability, connected',
    template: '%s · RaktaSetu',
  },
  description:
    'Find verified blood availability by city, PIN code and blood group. Coordinate emergency blood requests with verified blood banks and hospitals across India.',
  keywords: ['blood bank', 'blood availability', 'emergency blood', 'blood donor', 'India', 'hospital'],
  openGraph: {
    title: 'RaktaSetu',
    description: 'Emergency blood availability, connected.',
    type: 'website',
    locale: 'en_IN',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
