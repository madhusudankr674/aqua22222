import { Info } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export function ScientificDisclaimer({ compact = false }: { compact?: boolean }) {
  const { t } = useLanguage();

  return (
    <div
      className={`rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900/70 dark:bg-amber-950/30 ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      }`}
    >
      <div className="flex items-start gap-3">
        <Info
          className="h-5 w-5 shrink-0 text-amber-800 dark:text-amber-300 mt-0.5"
          aria-hidden="true"
        />
        <div className="space-y-1">
          <p className="font-display text-sm font-semibold text-amber-950 dark:text-amber-200">
            {t.disclaimer.heading}
          </p>
          <p className="text-xs sm:text-sm leading-relaxed text-amber-900 dark:text-amber-100/90">
            {t.disclaimer.body}
          </p>
        </div>
      </div>
    </div>
  );
}
