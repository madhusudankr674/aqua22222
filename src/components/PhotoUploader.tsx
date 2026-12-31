import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import { MAX_PHOTOS_PER_COMPLAINT, formatBytes } from '../lib/constants';
import { useLanguage } from '../context/LanguageContext';
import {
  compressImageOnce,
  validateSelectedImages,
  type CompressedPhoto,
  type PhotoUploadProgress,
} from '../lib/imageUpload';

interface PhotoUploaderProps {
  photos: CompressedPhoto[];
  onPhotosChange: (photos: CompressedPhoto[]) => void;
  compressing: boolean;
  onCompressingChange: (state: boolean) => void;
  uploadStates: Record<number, PhotoUploadProgress>;
  disabled?: boolean;
}

const ACCEPT_ATTR = 'image/jpeg,image/jpg,image/png,image/webp';

export function PhotoUploader({
  photos,
  onPhotosChange,
  compressing,
  onCompressingChange,
  uploadStates,
  disabled = false,
}: PhotoUploaderProps) {
  const { t } = useLanguage();
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const isFull = photos.length >= MAX_PHOTOS_PER_COMPLAINT;

  const processFiles = async (incoming: File[]) => {
    if (incoming.length === 0) return;

    const validationError = validateSelectedImages(photos.length, incoming);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    onCompressingChange(true);
    try {
      const compressed = await Promise.all(incoming.map((file) => compressImageOnce(file, 1280)));
      onPhotosChange([...photos, ...compressed]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to optimize selected photograph. Please try a JPG or PNG image.'
      );
    } finally {
      onCompressingChange(false);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    void processFiles(files);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (disabled || compressing || isFull) return;
    const files = Array.from(event.dataTransfer.files || []);
    void processFiles(files);
  };

  const handleRemove = (index: number) => {
    onPhotosChange(photos.filter((_, i) => i !== index));
    setError(null);
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && !compressing && !isFull) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-xl border border-dashed p-5 transition-colors ${
          isDragging
            ? 'border-sky-600 bg-sky-50 dark:border-sky-400 dark:bg-sky-950/30'
            : 'border-slate-300 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-900/50'
        }`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
              {photos.length} / {MAX_PHOTOS_PER_COMPLAINT} photographs attached
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              JPG, JPEG, PNG, WebP · Auto-compressed before permanent upload · Drag & drop supported
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Hidden inputs kept outside buttons for reliable mobile camera & gallery triggers */}
            <input
              ref={galleryInputRef}
              type="file"
              accept={ACCEPT_ATTR}
              multiple
              disabled={disabled || compressing || isFull}
              onChange={handleFileChange}
              className="sr-only"
              aria-label="Choose photographs from gallery"
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept={ACCEPT_ATTR}
              capture="environment"
              disabled={disabled || compressing || isFull}
              onChange={handleFileChange}
              className="sr-only"
              aria-label="Take a photograph using mobile camera"
            />

            <button
              type="button"
              disabled={disabled || compressing || isFull}
              onClick={() => galleryInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              {compressing ? (
                <Loader2 className="h-4 w-4 animate-spin text-sky-700 dark:text-sky-400" aria-hidden="true" />
              ) : (
                <ImagePlus className="h-4 w-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
              )}
              <span>{compressing ? t.report.compressingBtn : t.report.galleryBtn}</span>
            </button>

            <button
              type="button"
              disabled={disabled || compressing || isFull}
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-sky-600 dark:hover:bg-sky-500 cursor-pointer whitespace-nowrap"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span>{t.report.cameraBtn}</span>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-700 dark:text-rose-400 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {photos.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-3">
          {photos.map((photo, index) => {
            const status = uploadStates[index];
            return (
              <div
                key={photo.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="relative h-40 w-full bg-slate-100 dark:bg-slate-800">
                  <img
                    src={photo.dataUrl}
                    alt={`Water issue preview ${index + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleRemove(index)}
                    aria-label={`Remove photograph ${index + 1}`}
                    className="absolute right-2 top-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900/80 text-white hover:bg-rose-700 disabled:opacity-40 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>

                  {status && status.stage === 'uploading' && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/65 px-4 text-white">
                      <Upload className="h-5 w-5 animate-pulse" aria-hidden="true" />
                      <div className="w-full overflow-hidden rounded-full bg-white/25 h-1.5">
                        <div
                          className="h-full bg-sky-400 transition-all duration-200"
                          style={{ width: `${status.percent}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs tabular-nums">{status.percent}%</span>
                    </div>
                  )}

                  {status && status.stage === 'done' && (
                    <div className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-emerald-700/95 px-2 py-1 text-[11px] font-semibold text-white">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Uploaded</span>
                    </div>
                  )}

                  {status && status.stage === 'error' && (
                    <div className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-rose-700/95 px-2 py-1 text-[11px] font-semibold text-white">
                      <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Failed</span>
                    </div>
                  )}
                </div>

                <div className="space-y-1 px-3 py-2.5">
                  <p className="truncate text-xs font-medium text-slate-800 dark:text-slate-100">
                    {photo.originalName}
                  </p>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                    <span>
                      {formatBytes(photo.originalSize)} → {formatBytes(photo.compressedSize)}
                    </span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      -{photo.reductionPercent}%
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {photo.width} × {photo.height} px · JPEG
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
