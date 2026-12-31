import { ArrowRight, BookOpen, CheckCircle2, ClipboardCheck, Droplets, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ScientificDisclaimer } from '../components/ScientificDisclaimer';
import { useLanguage } from '../context/LanguageContext';

export function HomePage() {
  const { t } = useLanguage();

  const steps = [
    {
      icon: FileText,
      title: t.home.step1Title,
      desc: t.home.step1Desc,
    },
    {
      icon: ClipboardCheck,
      title: t.home.step2Title,
      desc: t.home.step2Desc,
    },
    {
      icon: CheckCircle2,
      title: t.home.step3Title,
      desc: t.home.step3Desc,
    },
  ];

  const tips = [
    {
      title: 'Boil & Cool Suspicious Water',
      body: 'If drinking water appears cloudy or carries an unusual odour, bring it to a rolling boil for at least one minute before cooling and drinking.',
    },
    {
      title: 'Use Covered Clean Storage',
      body: 'Store drinking water in clean, covered containers with narrow mouths or taps to prevent secondary contamination from hands or dust.',
    },
    {
      title: 'Request Certified Lab Testing',
      body: 'Visual clarity does not guarantee microbial or chemical safety. Contact your Grama Panchayat or PHED lab for formal water-quality testing.',
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8 space-y-14">
      {/* Hero */}
      <section className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-10 lg:p-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="max-w-3xl space-y-6">
          <p className="text-xs sm:text-sm font-medium text-sky-800 dark:text-sky-300">
            {t.hero.panchayatLabel}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.12]">
            {t.hero.heading}
          </h1>
          <p className="text-base sm:text-lg leading-relaxed text-slate-600 dark:text-slate-300 max-w-2xl">
            {t.hero.description}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/report"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-sky-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-500 transition-colors whitespace-nowrap"
            >
              <Droplets className="h-4 w-4" aria-hidden="true" />
              <span>{t.hero.reportBtn}</span>
            </Link>
            <Link
              to="/track"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-6 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <span>{t.hero.trackBtn}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <ScientificDisclaimer />

      {/* How it works */}
      <section className="space-y-6">
        <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {t.home.howItWorksTitle}
        </h2>
        <div className="grid gap-5 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <Icon className="h-5 w-5 text-sky-700 dark:text-sky-400" aria-hidden="true" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {title}
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Safe-water awareness highlights */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t.home.awarenessTitle}
          </h2>
          <Link
            to="/awareness"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 hover:text-sky-900 dark:text-sky-400 dark:hover:text-sky-300 whitespace-nowrap"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>{t.home.viewAllAwareness}</span>
          </Link>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {tips.map((tip) => (
            <div
              key={tip.title}
              className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2.5 dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {tip.title}
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {tip.body}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
