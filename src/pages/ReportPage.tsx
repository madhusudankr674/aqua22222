import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogIn,
  MapPin,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ComplaintPhoto } from '../components/ComplaintPhoto';
import { PhotoUploader } from '../components/PhotoUploader';
import { ScientificDisclaimer } from '../components/ScientificDisclaimer';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  createComplaintAtomically,
  generateComplaintId,
  type ComplaintRecord,
} from '../lib/complaints';
import {
  ISSUE_CATEGORIES,
  WARDS,
  extractMobileLast4,
  getLocalDateTimeInputValue,
  sanitizeMobile,
  validateReportInput,
  type IssueCategory,
  type ReportFormErrors,
  type Ward,
} from '../lib/constants';
import {
  uploadComplaintPhotos,
  type CompressedPhoto,
  type PhotoUploadProgress,
} from '../lib/imageUpload';

export function ReportPage() {
  const { t } = useLanguage();
  const { firebaseUser, profile, signingIn, authError, signInWithGoogle } = useAuth();

  const [citizenName, setCitizenName] = useState('');
  const [mobile, setMobile] = useState('');
  const [ward, setWard] = useState<Ward>('Ward 1');
  const [locality, setLocality] = useState('');
  const [category, setCategory] = useState<IssueCategory>('Muddy or cloudy water');
  const [observationDate, setObservationDate] = useState(getLocalDateTimeInputValue);
  const [continuingIssue, setContinuingIssue] = useState(true);
  const [description, setDescription] = useState('');
  const [landmark, setLandmark] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const [photos, setPhotos] = useState<CompressedPhoto[]>([]);
  const [compressing, setCompressing] = useState(false);
  const [uploadStates, setUploadStates] = useState<Record<number, PhotoUploadProgress>>({});

  const [errors, setErrors] = useState<ReportFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitPhase, setSubmitPhase] = useState<'idle' | 'uploading' | 'saving'>('idle');
  const [submittedComplaint, setSubmittedComplaint] = useState<ComplaintRecord | null>(null);

  useEffect(() => {
    if (profile) {
      setCitizenName((prev) => prev || profile.name || '');
      setMobile((prev) => prev || profile.mobile || '');
      if (profile.locality) {
        setLocality((prev) => prev || profile.locality || '');
      }
    }
  }, [profile]);

  const handleUseGps = () => {
    setGpsError(null);
    if (!navigator.geolocation) {
      setGpsError('GPS geolocation is not supported on this device/browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
        setLocating(false);
      },
      () => {
        setGpsError('Location permission denied or unavailable. Please enter a landmark manually.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitError(null);

    if (!firebaseUser) {
      setSubmitError('Please sign in with Google before submitting your water issue report.');
      return;
    }

    const input = {
      citizenName,
      mobile,
      ward,
      locality,
      category,
      description,
      landmark,
      latitude,
      longitude,
      observationDate,
      continuingIssue,
    };

    const validationErrors = validateReportInput(input);
    setErrors(validationErrors);
    const errorKeys = Object.keys(validationErrors) as Array<keyof ReportFormErrors>;
    if (errorKeys.length > 0) {
      const labels: Record<keyof ReportFormErrors, string> = {
        citizenName: 'Full Name',
        mobile: 'Mobile Number (10 digits)',
        locality: 'Village / Locality',
        description: 'Detailed Observation Description (at least 10 characters)',
        landmark: 'Landmark',
        observationDate: 'Observation Date & Time',
        coordinates: 'GPS Coordinates',
      };
      const missing = errorKeys.map((k) => labels[k]).join(', ');
      setSubmitError(`Please complete or fix these required fields before submitting: ${missing}.`);
      const firstField = document.querySelector(`[data-field="${errorKeys[0]}"]`) as HTMLElement | null;
      if (firstField) {
        firstField.scrollIntoView({ behavior: 'smooth', block: 'center' });
        firstField.focus?.();
      }
      return;
    }

    setSubmitting(true);
    setUploadStates({});
    const complaintId = generateComplaintId(ward);

    try {
      let uploadedPhotos = [] as Awaited<ReturnType<typeof uploadComplaintPhotos>>;
      if (photos.length > 0) {
        setSubmitPhase('uploading');
        uploadedPhotos = await uploadComplaintPhotos(complaintId, photos, (progress) => {
          setUploadStates((prev) => ({
            ...prev,
            [progress.index]: progress,
          }));
        });
      }

      setSubmitPhase('saving');
      const created = await createComplaintAtomically({
        complaintId,
        citizenUid: firebaseUser.uid,
        input,
        uploads: uploadedPhotos,
      });

      setSubmittedComplaint(created);
    } catch (err) {
      let message = 'Unable to submit report. Please review your details and retry.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string; path?: string };
          message = parsed.error
            ? `Submission failed${parsed.path ? ` (${parsed.path})` : ''}: ${parsed.error}`
            : err.message;
        } catch {
          message = err.message;
        }
      }
      setSubmitError(message);
    } finally {
      setSubmitting(false);
      setSubmitPhase('idle');
    }
  };

  const handleReset = () => {
    setPhotos([]);
    setUploadStates({});
    setDescription('');
    setLandmark('');
    setLatitude(null);
    setLongitude(null);
    setObservationDate(getLocalDateTimeInputValue());
    setErrors({});
    setSubmitError(null);
    setSubmittedComplaint(null);
  };

  const inputClass =
    'w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400';

  if (submittedComplaint) {
    const last4 = extractMobileLast4(submittedComplaint.mobile);
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 sm:p-8 space-y-6 dark:border-emerald-900/70 dark:bg-slate-900">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {t.report.successTitle}
              </h1>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                {t.report.successSubtitle}
              </p>
            </div>
          </div>

          <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-5 sm:grid-cols-2 dark:border-slate-700 dark:bg-slate-800/70">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.report.complaintIdLabel}
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-sky-900 dark:text-sky-300 tabular-nums select-all">
                {submittedComplaint.complaintId}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.report.verifyHintLabel}
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                {last4}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.report.wardLabel}
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-800 dark:text-slate-100">
                {submittedComplaint.ward} · {submittedComplaint.locality}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.report.categoryLabel}
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-800 dark:text-slate-100">
                {t.categories[submittedComplaint.category] || submittedComplaint.category}
              </p>
            </div>
          </div>

          {submittedComplaint.imageUrls.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Permanently Attached Photographs ({submittedComplaint.imageUrls.length})
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                {submittedComplaint.imageUrls.map((url, idx) => (
                  <ComplaintPhoto
                    key={url}
                    src={url}
                    alt={`Submitted complaint photo ${idx + 1}`}
                    className="h-32 w-full object-cover"
                  />
                ))}
              </div>
            </div>
          )}

          <ScientificDisclaimer compact />

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to={`/track?id=${encodeURIComponent(submittedComplaint.complaintId)}&last4=${encodeURIComponent(last4)}`}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap"
            >
              {t.report.trackNowBtn}
            </Link>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              {t.report.reportAnotherBtn}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          {t.report.title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 sm:text-base">
          {t.report.subtitle}
        </p>
      </div>

      <ScientificDisclaimer compact />

      {!firebaseUser && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 space-y-3 dark:border-amber-900/70 dark:bg-amber-950/30">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-amber-100">
                {t.report.signInPromptTitle}
              </h2>
              <p className="mt-1 text-sm text-slate-700 dark:text-amber-100/80">
                {t.report.signInPromptDesc}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signInWithGoogle().catch(() => undefined)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60 dark:bg-sky-600 dark:hover:bg-sky-500 cursor-pointer whitespace-nowrap"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>{signingIn ? 'Signing in...' : t.report.signInBtn}</span>
              </button>
              <Link
                to="/login?portal=resident"
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
              >
                Residents Login
              </Link>
            </div>
          </div>
          {authError && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
            >
              {authError}
            </p>
          )}
        </div>
      )}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        noValidate
        className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-8 dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Section 1: Citizen Details */}
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 pb-2">
            {t.report.citizenSection}
          </h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                {t.report.nameLabel}
              </label>
              <input
                type="text"
                data-field="citizenName"
                value={citizenName}
                onChange={(e) => setCitizenName(e.target.value)}
                placeholder="Full name"
                className={inputClass}
              />
              {errors.citizenName && (
                <p className="text-xs text-rose-700 dark:text-rose-400">{errors.citizenName}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                {t.report.mobileLabel}
              </label>
              <input
                type="tel"
                data-field="mobile"
                value={mobile}
                onChange={(e) => setMobile(sanitizeMobile(e.target.value))}
                placeholder="9876543210"
                className={`${inputClass} font-mono tabular-nums`}
              />
              {errors.mobile && (
                <p className="text-xs text-rose-700 dark:text-rose-400">{errors.mobile}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                {t.report.wardLabel}
              </label>
              <select
                value={ward}
                onChange={(e) => setWard(e.target.value as Ward)}
                className={inputClass}
              >
                {WARDS.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                {t.report.localityLabel}
              </label>
              <input
                type="text"
                data-field="locality"
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                placeholder="Village or locality name"
                className={inputClass}
              />
              {errors.locality && (
                <p className="text-xs text-rose-700 dark:text-rose-400">{errors.locality}</p>
              )}
            </div>
          </div>
        </section>

        {/* Section 2: Water Observation */}
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 pb-2">
            {t.report.observationSection}
          </h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                {t.report.categoryLabel}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as IssueCategory)}
                className={inputClass}
              >
                {ISSUE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t.categories[c] || c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                {t.report.dateLabel}
              </label>
              <input
                type="datetime-local"
                data-field="observationDate"
                value={observationDate}
                onChange={(e) => setObservationDate(e.target.value)}
                className={inputClass}
              />
              {errors.observationDate && (
                <p className="text-xs text-rose-700 dark:text-rose-400">{errors.observationDate}</p>
              )}
            </div>
          </div>

          <label className="inline-flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={continuingIssue}
              onChange={(e) => setContinuingIssue(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
            />
            <span>{t.report.continuingLabel}</span>
          </label>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              {t.report.descriptionLabel}
            </label>
            <textarea
              rows={4}
              data-field="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe water colour, smell, duration, affected households, or pipeline leak details..."
              className={`${inputClass} py-2.5 min-h-[110px]`}
            />
            {errors.description && (
              <p className="text-xs text-rose-700 dark:text-rose-400">{errors.description}</p>
            )}
          </div>
        </section>

        {/* Section 3: Location */}
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 pb-2">
            {t.report.locationSection}
          </h2>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              {t.report.landmarkLabel}
            </label>
            <input
              type="text"
              data-field="landmark"
              value={landmark}
              onChange={(e) => setLandmark(e.target.value)}
              placeholder="Near school gate, overhead tank, or standpost"
              className={inputClass}
            />
            {errors.landmark && (
              <p className="text-xs text-rose-700 dark:text-rose-400">{errors.landmark}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleUseGps}
              disabled={locating}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              {locating ? (
                <Loader2 className="h-4 w-4 animate-spin text-sky-700 dark:text-sky-400" aria-hidden="true" />
              ) : (
                <MapPin className="h-4 w-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
              )}
              <span>{locating ? t.report.gpsLoading : t.report.gpsBtn}</span>
            </button>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t.report.manualCoordsHint}
            </span>
          </div>

          {gpsError && (
            <p className="text-xs text-amber-800 dark:text-amber-300">{gpsError}</p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {t.report.latLabel}
              </label>
              <input
                type="number"
                step="any"
                value={latitude ?? ''}
                onChange={(e) => setLatitude(e.target.value === '' ? null : Number(e.target.value))}
                placeholder="13.3409"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {t.report.lngLabel}
              </label>
              <input
                type="number"
                step="any"
                value={longitude ?? ''}
                onChange={(e) => setLongitude(e.target.value === '' ? null : Number(e.target.value))}
                placeholder="77.1010"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
          </div>
          {errors.coordinates && (
            <p className="text-xs text-rose-700 dark:text-rose-400">{errors.coordinates}</p>
          )}
        </section>

        {/* Section 4: Fixed Supporting Photographs Upload */}
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 pb-2">
            {t.report.photosSection}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">{t.report.photosHint}</p>
          <PhotoUploader
            photos={photos}
            onPhotosChange={setPhotos}
            compressing={compressing}
            onCompressingChange={setCompressing}
            uploadStates={uploadStates}
            disabled={submitting}
          />
        </section>

        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertCircle
              className="h-5 w-5 shrink-0 text-rose-700 dark:text-rose-400 mt-0.5"
              aria-hidden="true"
            />
            <span className="break-words">{submitError}</span>
          </div>
        )}

        <div className="pt-2">
          <button
            type="submit"
            disabled={submitting || compressing || !firebaseUser}
            className="inline-flex w-full sm:w-auto min-h-[48px] items-center justify-center gap-2 rounded-lg bg-sky-700 px-8 py-3 text-sm font-semibold text-white transition-colors hover:bg-sky-800 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-sky-600 dark:hover:bg-sky-500 cursor-pointer whitespace-nowrap"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>
              {submitting
                ? submitPhase === 'uploading'
                  ? t.report.uploadingBtn
                  : t.report.submittingBtn
                : t.report.submitBtn}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
