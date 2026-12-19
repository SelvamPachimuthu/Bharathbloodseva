import type { Metadata } from 'next';
import { ProsePage } from '@/components/site/prose-page';

export const metadata: Metadata = { title: 'Accessibility' };

export default function AccessibilityPage() {
  return (
    <ProsePage
      eyebrow="Accessibility"
      title="Accessibility statement"
      updated="19 December 2026"
      lead="RaktaSetu targets WCAG 2.2 AA across the public website, portals and mobile applications."
    >
      <h2>What we do</h2>
      <ul>
        <li>Semantic headings, landmarks and labelled form controls.</li>
        <li>Keyboard-operable navigation and visible focus indicators.</li>
        <li>Colour pairings checked for contrast; information never conveyed by colour alone.</li>
        <li>Large touch targets and responsive layouts for the mobile app.</li>
        <li>Plain-language content with an option to contact a human.</li>
      </ul>

      <h2>Known limitations</h2>
      <p>
        Data tables and maps can be complex with screen readers. Detailed availability is also
        available as text lists, and facility addresses are readable without a map. We are improving
        table captions and map alternatives.
      </p>

      <h2>Feedback</h2>
      <p>
        If something is hard to use, tell us at <strong>accessibility@raktasetu.example</strong> and
        we will respond within 10 working days. In an emergency, always call 108.
      </p>
    </ProsePage>
  );
}
