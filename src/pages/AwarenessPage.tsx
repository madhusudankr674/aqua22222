import { ScientificDisclaimer } from '../components/ScientificDisclaimer';

const GUIDES = [
  {
    title: 'Boiling Water Safely',
    body: 'Bring drinking water to a full rolling boil for at least 1 minute (3 minutes at high altitude). Cool in a covered, clean vessel before drinking.',
  },
  {
    title: 'Safe Household Storage',
    body: 'Use clean, covered narrow-mouth vessels or containers with taps. Wash storage vessels regularly and avoid dipping cups with bare hands.',
  },
  {
    title: 'Identifying Pipeline Contamination Risks',
    body: 'Report cracked pipelines, leaking joints near drains, sudden drops in water pressure, or murky/discoloured water after rainfall promptly.',
  },
  {
    title: 'When to Request Certified Lab Testing',
    body: 'Clear water can still contain harmful microbes or dissolved chemicals. Always rely on authorized PHED or certified laboratory testing for water safety.',
  },
];

export function AwarenessPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
          Water Awareness Centre
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Practical safe-water habits for households and community volunteers.
        </p>
      </div>

      <ScientificDisclaimer compact />

      <div className="grid gap-5 sm:grid-cols-2">
        {GUIDES.map((guide) => (
          <article
            key={guide.title}
            className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2.5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {guide.title}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {guide.body}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
