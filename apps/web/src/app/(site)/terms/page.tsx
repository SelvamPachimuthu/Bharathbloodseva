import type { Metadata } from 'next';
import { ProsePage } from '@/components/site/prose-page';

export const metadata: Metadata = { title: 'Terms' };

export default function TermsPage() {
  return (
    <ProsePage
      eyebrow="Terms"
      title="Terms of use"
      updated="19 December 2026"
      lead="These terms govern the use of the RaktaSetu website, portals and mobile applications."
    >
      <h2>1. The service</h2>
      <p>
        RaktaSetu provides information about blood availability, tools for blood banks and hospitals
        to manage inventory and requests, donor consent management and administrative dashboards.
        Availability information is indicative and must be confirmed with the facility.
      </p>

      <h2>2. Not medical advice</h2>
      <p>
        RaktaSetu does not provide medical advice, diagnosis, compatibility determination or
        treatment. Blood transfusion decisions are made by licensed medical professionals. In an
        emergency, call 108 or visit a hospital.
      </p>

      <h2>3. Accounts</h2>
      <ul>
        <li>You must provide accurate information and keep your identity secure.</li>
        <li>Facility roles are granted to authorized representatives; impersonation is prohibited.</li>
        <li>You are responsible for activity performed under your account.</li>
      </ul>

      <h2>4. Facility obligations</h2>
      <p>
        Blood banks and hospitals must hold valid registrations and licences, maintain accurate
        inventory records, and only release units according to their own medical and regulatory
        procedures. Verification by RaktaSetu is an additional review, not a substitute for statutory
        licensing.
      </p>

      <h2>5. Acceptable use</h2>
      <ul>
        <li>No false emergency requests, harassment, scraping of personal data or attempts to bypass access controls.</li>
        <li>No use of the service for blood commerce or paid transfusion arrangements.</li>
        <li>No automated clinical decisions or machine-driven compatibility determinations.</li>
      </ul>

      <h2>6. Availability and liability</h2>
      <p>
        The service is provided on an &quot;as available&quot; basis. We aim for high availability but
        do not guarantee uninterrupted service. To the extent permitted by law, RaktaSetu is not
        liable for indirect loss arising from reliance on indicative availability; nothing in these
        terms limits liability that cannot be limited by law.
      </p>

      <h2>7. Governing law</h2>
      <p>
        These terms are governed by the laws of India, with courts in Chennai, Tamil Nadu having
        jurisdiction, subject to applicable consumer and data protection law.
      </p>
    </ProsePage>
  );
}
