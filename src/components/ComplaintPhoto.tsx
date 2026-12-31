import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { ImageOff, Loader2, X } from 'lucide-react';
import { db } from '../lib/firebase';

const memoryCache = new Map<string, string>();

interface ComplaintPhotoProps {
  src: string;
  alt: string;
  className?: string;
}

function parseFirestorePhotoUri(uri: string): { complaintId: string; photoId: string } | null {
  const match = /^firestore-photo:\/\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)$/.exec(uri);
  if (!match) return null;
  return { complaintId: match[1], photoId: match[2] };
}

export function ComplaintPhoto({ src, alt, className = 'h-32 w-full object-cover' }: ComplaintPhotoProps) {
  const parsed = parseFirestorePhotoUri(src);
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(() => {
    if (!parsed) return src;
    return memoryCache.get(src) || null;
  });
  const [loading, setLoading] = useState(() => Boolean(parsed && !memoryCache.has(src)));
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!parsed) {
      setResolvedUrl(src);
      setLoading(false);
      setFailed(false);
      return;
    }

    const cached = memoryCache.get(src);
    if (cached) {
      setResolvedUrl(cached);
      setLoading(false);
      setFailed(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setFailed(false);

    void getDoc(doc(db, 'complaints', parsed.complaintId, 'photos', parsed.photoId))
      .then((snap) => {
        if (cancelled) return;
        const data = snap.data() as { dataUrl?: string } | undefined;
        if (snap.exists() && typeof data?.dataUrl === 'string') {
          memoryCache.set(src, data.dataUrl);
          setResolvedUrl(data.dataUrl);
        } else {
          setFailed(true);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [src]);

  if (loading) {
    return (
      <div
        className={`${className} flex items-center justify-center rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800`}
      >
        <Loader2 className="h-5 w-5 animate-spin text-slate-400" aria-hidden="true" />
      </div>
    );
  }

  if (failed || !resolvedUrl) {
    return (
      <div
        className={`${className} flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400`}
      >
        <ImageOff className="h-5 w-5" aria-hidden="true" />
        <span className="text-[11px]">Image unavailable</span>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="block w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-sky-600/40"
      >
        <img
          src={resolvedUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`${className} hover:opacity-90 transition-opacity`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full flex flex-col items-center"
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close photo preview"
              className="mb-3 self-end inline-flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800 text-white hover:bg-slate-700 cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <img
              src={resolvedUrl}
              alt={alt}
              referrerPolicy="no-referrer"
              className="max-h-[80vh] w-auto max-w-full rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </>
  );
}
