import { LogIn, LogOut, UserCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { firebaseUser, profile, signingIn, authError, isEngineer, signInWithGoogle, signOutUser } =
    useAuth();

  return (
    <div className="mx-auto max-w-lg px-4 py-14">
      <div className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 space-y-6 dark:border-slate-800 dark:bg-slate-900">
        {firebaseUser ? (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <UserCircle2 className="h-10 w-10 text-sky-700 dark:text-sky-400" aria-hidden="true" />
              <div className="min-w-0">
                <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white truncate">
                  {profile?.name || firebaseUser.displayName || 'Citizen Account'}
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                  {firebaseUser.email}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
              Access role: <strong className="text-slate-900 dark:text-white">{isEngineer ? 'Authorized Engineer' : 'Citizen'}</strong>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                to="/report"
                className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-500"
              >
                Report an Issue
              </Link>
              <Link
                to="/track"
                className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                My Complaints
              </Link>
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200 cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                Sign in to Aqua Connect
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Sign in with your Google account to submit water issue reports, upload photographs,
                and track complaint updates securely.
              </p>
            </div>

            {authError && (
              <p
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
              >
                {authError}
              </p>
            )}

            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signInWithGoogle().catch(() => undefined)}
              className="inline-flex w-full min-h-[46px] items-center justify-center gap-2 rounded-lg bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60 dark:bg-sky-600 dark:hover:bg-sky-500 cursor-pointer"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
