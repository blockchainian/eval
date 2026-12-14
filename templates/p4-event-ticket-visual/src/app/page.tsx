export const dynamic = 'force-dynamic';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col items-start justify-center gap-4 px-6 py-16">
      <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">
        Event Ticket Detail — Starter Boilerplate
      </h1>
      <p className="text-sm leading-relaxed text-neutral-600">
        Implement the event detail page and ticket QR code pass modal according to{' '}
        <code className="rounded bg-neutral-200/70 px-1.5 py-0.5 text-xs">SPEC.md</code>,
        using the local mock API server and pre-extracted assets in{' '}
        <code className="rounded bg-neutral-200/70 px-1.5 py-0.5 text-xs">public/images/</code>.
      </p>
    </main>
  );
}
