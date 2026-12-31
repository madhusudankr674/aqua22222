import { ScientificDisclaimer } from '../components/ScientificDisclaimer';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
          About Aqua Connect
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Transparent community drinking-water issue reporting, tracking, and awareness.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-4 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <p>
          Aqua Connect connects citizens with Grama Panchayat and PHED engineers through structured
          drinking-water observation reports, supporting photographs, and Complaint ID tracking.
        </p>
        <p>
          Instead of losing issues across informal calls or messages, every submitted report is
          assigned a unique Complaint ID, stores permanently hosted photo evidence linked to the
          record, and records engineer updates over time.
        </p>
      </div>

      <ScientificDisclaimer compact />
    </div>
  );
}
