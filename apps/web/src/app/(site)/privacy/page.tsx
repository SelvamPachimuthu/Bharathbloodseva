import type { Metadata } from 'next';
import { ProsePage } from '@/components/site/prose-page';

export const metadata: Metadata = { title: 'Privacy' };

export default function PrivacyPage() {
  return (
    <ProsePage
      eyebrow="Privacy"
      title="Privacy policy"
      updated="19 December 2026"
      lead="Blood coordination needs trust. We collect the minimum needed to coordinate care, protect identity, and keep donors in control of their data."
    >
      <h2>Data we collect</h2>
      <ul>
        <li><strong>Account:</strong> name, email, phone, role memberships from the central identity service.</li>
        <li><strong>Donor data:</strong> blood group, date of birth, gender, weight, city/PIN, donation history, consent choices.</li>
        <li><strong>Patient request data:</strong> patient name, age, gender, contact phone, blood group/component needed, clinical notes you choose to provide.</li>
        <li><strong>Facility data:</strong> registration and licence details, address, inventory units, reservations, issuances.</li>
        <li><strong>Technical data:</strong> audit logs (who accessed what, when), IP address and user-agent for security.</li>
      </ul>

      <h2>Why we process it</h2>
      <ul>
        <li>To coordinate blood availability and emergency requests you initiate.</li>
        <li>To verify facilities and protect the safety of the supply chain.</li>
        <li>To honour consent choices and legal/regulatory record-keeping.</li>
        <li>To secure the service and detect abuse.</li>
      </ul>

      <h2>Protection</h2>
      <p>
        Patient names, contact numbers and clinical notes are encrypted at rest with AES-256-GCM
        envelope encryption. Access tokens are short-lived and verified against the central identity
        provider. Access to medical data is role-restricted and written to an append-only, hash-chained
        audit log. Backups are encrypted and tested.
      </p>

      <h2>Sharing</h2>
      <p>
        Patient contact details are shared with a blood bank only in the context of a request it
        responds to. Donor contact details are shared only with the donor&apos;s
        <strong> emergency-contact consent</strong>. We do not sell personal data. Aggregated
        availability counts contain no personal identifiers.
      </p>

      <h2>Retention</h2>
      <p>
        Request and issuance records are retained for the period required by applicable medical and
        blood safety regulations. Consent events are retained as a historical record. Audit logs are
        retained for security and compliance. You may ask for deletion of data that is not under a
        legal retention obligation.
      </p>

      <h2>Your rights</h2>
      <ul>
        <li>Access and correct your profile.</li>
        <li>Export your donor data from the donor portal (JSON).</li>
        <li>Withdraw any consent; it takes effect immediately.</li>
        <li>Ask questions or raise a grievance with the privacy contact below.</li>
      </ul>

      <h2>Children</h2>
      <p>
        Donor registration is intended for people aged 18 and above. Emergency requests for minors
        must be made by a parent, guardian or hospital representative.
      </p>

      <h2>Contact</h2>
      <p>
        Privacy contact and grievance officer: <strong>privacy@raktasetu.example</strong>. We aim to
        respond within 30 days.
      </p>
    </ProsePage>
  );
}
