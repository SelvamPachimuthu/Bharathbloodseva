import type { Metadata } from 'next';
import { ProsePage } from '@/components/site/prose-page';

export const metadata: Metadata = { title: 'About' };

export default function AboutPage() {
  return (
    <ProsePage
      eyebrow="About"
      title="A bridge, not a black box."
      lead="RaktaSetu is an independent product in the central multi-tenant SaaS ecosystem, built for blood banks, hospitals, administrators and donors in India."
    >
      <h2>What we are</h2>
      <p>
        RaktaSetu (from <em>rakta</em>, blood, and <em>setu</em>, bridge) connects people who need
        blood with verified facilities that hold it. It tracks individual blood units, coordinates
        emergency requests, supports donors with explicit consent, and gives city and district
        administrators a regional view of availability and data freshness.
      </p>

      <h2>What we are not</h2>
      <p>
        RaktaSetu is not a medical provider. It does not perform automated blood compatibility
        testing, does not decide whether a unit is suitable for a patient, and does not perform
        transfusions. Those decisions belong to licensed medical staff at the hospital blood bank.
        In a life-threatening emergency, call <strong>108</strong>.
      </p>

      <h2>Principles</h2>
      <ul>
        <li><strong>Verified before visible.</strong> A facility&apos;s inventory appears publicly only after official verification.</li>
        <li><strong>A unit, not a number.</strong> Each bag has an identity, a lifecycle and an audit trail.</li>
        <li><strong>Consent is explicit.</strong> Donor contact sharing is opt-in and revocable.</li>
        <li><strong>Least privilege.</strong> Roles and facility scoping limit what each person can see.</li>
        <li><strong>Honest freshness.</strong> Stale data is labelled, not hidden.</li>
      </ul>

      <h2>Independence</h2>
      <p>
        RaktaSetu has its own branding, website, web application, Android and iOS applications,
        PostgreSQL database, backend modules, dashboards, subscriptions and deployment. It shares
        the central ecosystem&apos;s identity, tenant management and billing infrastructure.
      </p>

      <h2>Contact</h2>
      <p>
        For product questions, write to <strong>hello@raktasetu.example</strong>. For privacy
        requests, see the <a className="text-primary underline" href="/privacy">privacy policy</a>.
      </p>
    </ProsePage>
  );
}
