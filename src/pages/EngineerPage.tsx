import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Lock } from 'lucide-react';
import { ComplaintPhoto } from '../components/ComplaintPhoto';
import { useAuth } from '../context/AuthContext';
import {
  listAllComplaintsForEngineer,
  updateComplaintStatusAsEngineer,
  type ComplaintRecord,
} from '../lib/complaints';
import { COMPLAINT_STATUSES, type ComplaintStatus } from '../lib/constants';

export function EngineerPage() {
  const { firebaseUser, isEngineer, authReady, signInWithGoogle, signingIn } = useAuth();
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<ComplaintRecord | null>(null);
  const [status, setStatus] = useState<ComplaintStatus>('Under Review');
  const [remarks, setRemarks] = useState('');
  const [action, setAction] = useState('');
  const [assigned, setAssigned] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !firebaseUser || !isEngineer) return;
    setLoading(true);
    void listAllComplaintsForEngineer()
      .then(setComplaints)
      .catch(() => setComplaints([]))
      .finally(() => setLoading(false));
  }, [authReady, firebaseUser, isEngineer]);

  const openComplaint = (item: ComplaintRecord) => {
    setSelected(item);
    setStatus(item.status);
    setRemarks(item.engineerRemarks || '');
    setAction(item.correctiveAction || '');
    setAssigned(item.assignedEngineer || firebaseUser?.displayName || '');
    setSavedNotice(null);
  };

  const handleSave = async () => {
    if (!selected || !firebaseUser) return;
    setSaving(true);
    setSavedNotice(null);
    try {
      await updateComplaintStatusAsEngineer({
        complaintId: selected.complaintId,
        actorUid: firebaseUser.uid,
        status,
        engineerRemarks: remarks,
        correctiveAction: action,
        assignedEngineer: assigned,
      });
      setComplaints((prev) =>
        prev.map((c) =>
          c.complaintId === selected.complaintId
            ? { ...c, status, engineerRemarks: remarks, correctiveAction: action, assignedEngineer: assigned }
            : c
        )
      );
      setSavedNotice('Complaint status updated successfully.');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';

  if (!authReady) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-sm text-slate-500 dark:text-slate-400">
        Checking access...
      </div>
    );
  }

  if (!firebaseUser || !isEngineer) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 space-y-4 text-center dark:border-slate-800 dark:bg-slate-900">
          <Lock className="mx-auto h-7 w-7 text-slate-500 dark:text-slate-400" aria-hidden="true" />
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Engineer Dashboard Access
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Authorized Grama Panchayat and PHED engineers sign in with an approved Google account
            to inspect submitted reports, view attached photographs, and log corrective actions.
          </p>
          {!firebaseUser && (
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signInWithGoogle().catch(() => undefined)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-500 cursor-pointer"
            >
              {signingIn ? 'Signing in...' : 'Sign in with Google'}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
          Engineer Dashboard
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Review community water reports, inspect attached photographs, and update resolution status.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading submitted complaints...</p>
      ) : complaints.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          No complaints have been submitted yet.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-3 overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/70">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold text-slate-700 dark:text-slate-300">
                    ID
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-700 dark:text-slate-300">
                    Ward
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
                {complaints.map((c) => (
                  <tr
                    key={c.complaintId}
                    onClick={() => openComplaint(c)}
                    className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                      selected?.complaintId === c.complaintId
                        ? 'bg-sky-50/70 dark:bg-sky-950/30'
                        : ''
                    }`}
                  >
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-sky-800 dark:text-sky-300 tabular-nums whitespace-nowrap">
                      {c.complaintId}
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {c.ward}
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

          <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            {!selected ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Select a complaint row to review details, photos, and record updates.
              </p>
            ) : (
              <>
                <div className="space-y-1 border-b border-slate-200 dark:border-slate-800 pb-3">
                  <p className="font-mono text-xs font-semibold text-sky-800 dark:text-sky-300">
                    {selected.complaintId}
                  </p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {selected.category}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {selected.description}
                  </p>
                </div>

                {selected.imageUrls.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {selected.imageUrls.map((url, idx) => (
                      <ComplaintPhoto
                        key={url}
                        src={url}
                        alt={`Evidence ${idx + 1}`}
                        className="h-20 w-full object-cover"
                      />
                    ))}
                  </div>
                )}

                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Status
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as ComplaintStatus)}
                      className={inputClass}
                    >
                      {COMPLAINT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Assigned Engineer
                    </label>
                    <input
                      type="text"
                      value={assigned}
                      onChange={(e) => setAssigned(e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Engineer Remarks
                    </label>
                    <textarea
                      rows={2}
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Corrective Action
                    </label>
                    <textarea
                      rows={2}
                      value={action}
                      onChange={(e) => setAction(e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  {savedNotice && (
                    <p className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>{savedNotice}</span>
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave()}
                    className="inline-flex w-full min-h-[42px] items-center justify-center gap-2 rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60 cursor-pointer"
                  >
                    {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    <span>Save Update</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
