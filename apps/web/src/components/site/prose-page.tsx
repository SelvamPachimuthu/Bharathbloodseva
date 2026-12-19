export function ProsePage({
  eyebrow,
  title,
  updated,
  lead,
  children,
}: {
  eyebrow: string;
  title: string;
  updated?: string;
  lead?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="container max-w-3xl py-12 lg:py-16">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
      <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
      {updated && <p className="mt-2 text-xs text-muted-foreground">Last updated {updated}</p>}
      {lead && <p className="mt-4 text-lg leading-relaxed text-ink-500">{lead}</p>}
      <div className="mt-8 space-y-6 text-sm leading-relaxed text-ink-700 [&_h2]:mt-8 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-foreground [&_h3]:mt-6 [&_h3]:font-semibold [&_h3]:text-foreground [&_li]:ml-5 [&_li]:list-disc [&_li]:py-0.5 [&_strong]:text-foreground">
        {children}
      </div>
    </div>
  );
}
