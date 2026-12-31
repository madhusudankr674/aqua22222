import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { ComplaintPhoto } from '../components/ComplaintPhoto';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  listCitizenComplaints,
  listComplaintTimeline,
  lookupPublicComplaint,
  type ComplaintPublicRecord,
  type ComplaintRecord,
  type TimelineEntry,
} from '../lib/complaints';

export function TrackPage() {
  const { t } = useLanguage();
  const { firebaseUser, authReady } = useAuth();
  const [searchParams] = useSearchParams();

  const [complaintId, setComplaintId] = useState(searchParams.get('id') || '');
  const [last4, setLast4] = useState(searchParams.get('last4') || '');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [result, setResult] = useState<ComplaintPublicRecord | null>(null);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);

  const [myComplaints, setMyComplaints] = useState<ComplaintRecord[]>([]);
  const [loadingMine, setLoadingMine] = useState(false);

  const runLookup = async (id: string, digits: string) => {
    setSearchError(null);
    setResult(null);
    setTimeline([]);
    setSearching(true);
    try {
      const record = await lookupPublicComplaint(id, digits);
      if (!record) {
        setSearchError(t.track.notFound);
        return;
      }
      setResult(record);
      if (firebaseUser && (record.citizenUid === firebaseUser.uid)) {
        const events = await listComplaintTimeline(record.complaintId);
        setTimeline(events);
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : t.track.notFound);
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    const id = searchParams.get('id');
    const digits = searchParams.get('last4');
    if (id && digits && digits.length === 4) {
      void runLookup(id, digits);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setMyComplaints([]);
      return;
    }
    setLoadingMine(true);
    void listCitizenComplaints(firebaseUser.uid)
      .then(setMyComplaints)
      .catch(() => setMyComplaints([]))
      .finally(() => setLoadingMine(false));
  }, [authReady, firebaseUser]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runLookup(complaintId, last4);
  };

  const inputClass =
    'w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500';

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          {t.track.title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">{t.track.subtitle}</p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2 space-y-1.5">
            <label className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              {t.track.complaintIdLabel}
            </label>
            <input
              type="text"
              value={complaintId}
              onChange={(e) => setComplaintId(e.target.value)}
              placeholder="AQ-2026-WARD1-XXXXXX"
              className={`${inputClass} font-mono`}
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              {t.track.mobileLast4Label}
            </label>
            <input
              type="text"
              maxLength={4}
              value={last4}
              onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="1234"
              className={`${inputClass} font-mono tabular-nums`}
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={searching}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60 dark:bg-sky-600 dark:hover:bg-sky-500 cursor-pointer"
        >
          {searching ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Search className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{searching ? t.track.searchingBtn : t.track.searchBtn}</span>
        </button>

        {searchError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{searchError}</span>
          </div>
        )}
      </form>

      {result && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {t.track.detailsTitle}
            </h2>
            <span className="font-mono text-xs font-semibold text-sky-800 dark:text-sky-300 tabular-nums">
              {result.complaintId}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 text-sm">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Status</p>
              <p className="font-semibold text-slate-900 dark:text-white">{result.status}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Ward · Locality</p>
              <p className="font-semibold text-slate-900 dark:text-white">
                {result.ward} · {result.locality}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Category</p>
              <p className="font-semibold text-slate-900 dark:text-white">
                {t.categories[result.category] || result.category}
              </p>
            </div>
          </div>

          {result.engineerRemarks && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-700 dark:bg-slate-800/70 space-y-1">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                {t.track.remarksLabel}
              </p>
              <p className="text-slate-800 dark:text-slate-100">{result.engineerRemarks}</p>
            </div>
          )}

          {result.imageUrls.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Attached Photographs ({result.imageUrls.length})
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                {result.imageUrls.map((url, idx) => (
                  <ComplaintPhoto
                    key={url}
                    src={url}
                    alt={`Complaint evidence ${idx + 1}`}
                    className="h-36 w-full object-cover"
                  />
                ))}
              </div>
            </div>
          )}

          {timeline.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {t.track.timelineTitle}
              </h3>
              <ul className="space-y-2">
                {timeline.map((evt) => (
                  <li
                    key={evt.id}
                    className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2"
                  >
                    <span className="font-semibold text-slate-900 dark:text-white shrink-0">
                      {evt.status}:
                    </span>
                    <span>{evt.note}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {firebaseUser && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            {t.track.myReportsTitle}
          </h2>
          {loadingMine ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">Loading your complaints...</p>
          ) : myComplaints.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              You have not submitted any complaints under this Google account yet.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/70">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold text-slate-700 dark:text-slate-300">
                      Complaint ID
                    </th>
                    <th className="px-4 py-3 text-left font-semibold text-slate-700 dark:text-slate-300">
                      Ward
                    </th>
                    <th className="px-4 py-3 text-left font-semibold text-slate-700 dark:text-slate-300">
                      Category
                    </th>
                    <th className="px-4 py-3 text-left font-semibold text-slate-700 dark:text-slate-300">
                      Photos
                    </th>
                    <th className="px-4 py-3 text-left font-semibold text-slate-700 dark:text-slate-300">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {myComplaints.map((c) => (
                    <tr
                      key={c.complaintId}
                      onClick={() => {
                        setComplaintId(c.complaintId);
                        setLast4(c.mobileLast4);
                        void runLookup(c.complaintId, c.mobileLast4);
                      }}
                      className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-sky-800 dark:text-sky-300 tabular-nums whitespace-nowrap">
                        {c.complaintId}
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {c.ward}
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                        {t.categories[c.category] || c.category}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                        {c.imageUrls.length}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                        {c.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
