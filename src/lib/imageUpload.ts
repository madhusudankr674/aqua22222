import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import {
  ALLOWED_IMAGE_EXTENSIONS,
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_COMPRESSED_IMAGE_BYTES,
  MAX_PHOTOS_PER_COMPLAINT,
  MAX_RAW_IMAGE_BYTES,
  formatBytes,
} from './constants';
import { auth, storage } from './firebase';

export type StorageProvider = 'vercel-blob' | 'firebase-storage' | 'firestore-photo';

export interface CompressedPhoto {
  id: string;
  file: File;
  blob: Blob;
  dataUrl: string;
  originalName: string;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
  reductionPercent: number;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
}

export interface PendingFirestorePhoto {
  photoId: string;
  complaintId: string;
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
  dataUrl: string;
  sizeBytes: number;
  width: number;
  height: number;
}

export interface UploadedPhotoResult {
  url: string;
  provider: StorageProvider;
  size: number;
  contentType: string;
  pendingFirestorePhoto?: PendingFirestorePhoto;
}

export interface PhotoUploadProgress {
  index: number;
  total: number;
  percent: number;
  stage: 'preparing' | 'uploading' | 'done' | 'error';
  message?: string;
}

const FIRESTORE_MAX_DATA_URL_CHARS = 700_000; // safely below 750k rule limit & 1 MiB doc cap
const FIRESTORE_MAX_RAW_BYTES = 520_000;

function getFileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

export function validateSelectedImages(existingCount: number, incoming: File[]): string | null {
  if (existingCount + incoming.length > MAX_PHOTOS_PER_COMPLAINT) {
    return `You can attach up to ${MAX_PHOTOS_PER_COMPLAINT} photographs per complaint.`;
  }

  for (const file of incoming) {
    const mime = (file.type || '').toLowerCase();
    const ext = getFileExtension(file.name || '');
    const validMime = ALLOWED_IMAGE_MIME_TYPES.includes(
      mime as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
    );
    const validExt = ALLOWED_IMAGE_EXTENSIONS.includes(
      ext as (typeof ALLOWED_IMAGE_EXTENSIONS)[number]
    );

    // Mobile cameras and drag-and-drop sometimes supply an empty file.type — allow known image extensions.
    if (!validMime && !(mime === '' && validExt)) {
      return `Unsupported file "${file.name}". Please select JPG, JPEG, PNG, or WebP images.`;
    }
    if (file.size === 0) {
      return `File "${file.name}" is empty. Please choose another photograph.`;
    }
    if (file.size > MAX_RAW_IMAGE_BYTES) {
      return `File "${file.name}" (${formatBytes(file.size)}) exceeds the 20 MB maximum raw file size.`;
    }
  }

  return null;
}

function loadImageFromSource(src: string, revoke: boolean, label: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      if (revoke) URL.revokeObjectURL(src);
      resolve(img);
    };
    img.onerror = () => {
      if (revoke) URL.revokeObjectURL(src);
      reject(new Error(`Unable to decode image "${label}". Please try another JPG or PNG photo.`));
    };
    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Image compression failed in this browser. Please try a smaller photo.'));
        }
      },
      mimeType,
      quality
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read compressed image data.'));
    reader.readAsDataURL(blob);
  });
}

async function encodeScaledJpeg(
  img: HTMLImageElement,
  maxDimension: number,
  quality: number
): Promise<{ blob: Blob; dataUrl: string; width: number; height: number }> {
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;
  const scale = Math.min(1, maxDimension / Math.max(srcWidth, srcHeight));
  const targetWidth = Math.max(1, Math.round(srcWidth * scale));
  const targetHeight = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser Canvas 2D is unavailable for image compression.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const blob = await canvasToBlob(canvas, 'image/jpeg', quality);
  const dataUrl = await blobToDataUrl(blob);
  return { blob, dataUrl, width: targetWidth, height: targetHeight };
}

/**
 * Single-pass adaptive compression:
 * - Resizes down to maxDimension (1080px default) keeping aspect ratio
 * - Converts to clean JPEG (flattens transparent PNG onto white background)
 * - Output stays small enough for instant preview, Vercel Blob, Firebase Storage, AND Firestore subcollection!
 */
export async function compressImageOnce(file: File, maxDimension = 1080): Promise<CompressedPhoto> {
  const objectUrl = URL.createObjectURL(file);
  const img = await loadImageFromSource(objectUrl, true, file.name);

  const attempts: Array<[number, number]> = [
    [maxDimension, 0.78],
    [maxDimension, 0.65],
    [960, 0.58],
    [800, 0.5],
  ];

  let result: { blob: Blob; dataUrl: string; width: number; height: number } | null = null;
  for (const [dim, q] of attempts) {
    const candidate = await encodeScaledJpeg(img, dim, q);
    result = candidate;
    if (candidate.blob.size <= FIRESTORE_MAX_RAW_BYTES && candidate.dataUrl.length <= FIRESTORE_MAX_DATA_URL_CHARS) {
      break;
    }
  }

  if (!result) {
    throw new Error(`Unable to compress "${file.name}".`);
  }

  if (result.blob.size > MAX_COMPRESSED_IMAGE_BYTES) {
    throw new Error(
      `Compressed image "${file.name}" (${formatBytes(result.blob.size)}) is still too large. Please pick a smaller image.`
    );
  }

  const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_') || 'photo';
  const compressedFile = new File([result.blob], `${baseName}.jpg`, {
    type: 'image/jpeg',
    lastModified: Date.now(),
  });
  const reductionPercent =
    file.size > 0 ? Math.max(0, Math.round(((file.size - result.blob.size) / file.size) * 100)) : 0;

  return {
    id: `${baseName}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    file: compressedFile,
    blob: result.blob,
    dataUrl: result.dataUrl,
    originalName: file.name,
    originalSize: file.size,
    compressedSize: result.blob.size,
    width: result.width,
    height: result.height,
    reductionPercent,
    mimeType: 'image/jpeg',
  };
}

async function ensureFitsFirestore(photo: CompressedPhoto): Promise<{
  dataUrl: string;
  sizeBytes: number;
  width: number;
  height: number;
}> {
  if (
    photo.compressedSize <= FIRESTORE_MAX_RAW_BYTES &&
    photo.dataUrl.length <= FIRESTORE_MAX_DATA_URL_CHARS
  ) {
    return {
      dataUrl: photo.dataUrl,
      sizeBytes: photo.compressedSize,
      width: photo.width,
      height: photo.height,
    };
  }

  const img = await loadImageFromSource(photo.dataUrl, false, photo.originalName);
  const attempts: Array<[number, number]> = [
    [800, 0.56],
    [640, 0.48],
    [512, 0.42],
  ];
  for (const [dim, q] of attempts) {
    const candidate = await encodeScaledJpeg(img, dim, q);
    if (
      candidate.blob.size <= FIRESTORE_MAX_RAW_BYTES &&
      candidate.dataUrl.length <= FIRESTORE_MAX_DATA_URL_CHARS
    ) {
      return {
        dataUrl: candidate.dataUrl,
        sizeBytes: candidate.blob.size,
        width: candidate.width,
        height: candidate.height,
      };
    }
  }

  throw new Error(
    `Photo "${photo.originalName}" is too complex to store compactly. Please select a smaller JPG or PNG image.`
  );
}

function uploadViaFirebaseStorage(
  complaintId: string,
  fileName: string,
  photo: CompressedPhoto,
  onProgress: (pct: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const storageRef = ref(storage, `complaints/${complaintId}/${fileName}`);
    const task = uploadBytesResumable(storageRef, photo.blob, {
      contentType: photo.mimeType,
      cacheControl: 'public,max-age=31536000',
    });

    const timeoutId = window.setTimeout(() => {
      task.cancel();
      reject(new Error('Firebase Storage upload timed out.'));
    }, 6000);

    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (error) => {
        window.clearTimeout(timeoutId);
        reject(error);
      },
      async () => {
        window.clearTimeout(timeoutId);
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

async function uploadViaServerlessApi(
  complaintId: string,
  photo: CompressedPhoto,
  idToken: string
): Promise<UploadedPhotoResult> {
  const response = await fetch('/api/uploads', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      complaintId,
      filename: photo.file.name,
      dataUrl: photo.dataUrl,
    }),
  });

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? ((await response.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
        size?: number;
        contentType?: string;
        provider?: StorageProvider;
      })
    : null;

  if (!response.ok || !payload?.url) {
    throw new Error(payload?.error || `Server image upload returned HTTP ${response.status}.`);
  }

  return {
    url: payload.url,
    provider: payload.provider || 'vercel-blob',
    size: payload.size || photo.compressedSize,
    contentType: payload.contentType || photo.mimeType,
  };
}

// Fast check so preview/unconfigured environments don't hang waiting on 404/503 retries for every photo.
let cachedBlobConfigured: boolean | null = null;
async function isBlobApiLikelyConfigured(): Promise<boolean> {
  if (cachedBlobConfigured !== null) return cachedBlobConfigured;
  try {
    const res = await fetch('/api/health', { method: 'GET' });
    if (!res.ok) return false;
    const data = (await res.json()) as { blobConfigured?: boolean };
    cachedBlobConfigured = Boolean(data.blobConfigured);
    return cachedBlobConfigured;
  } catch {
    // On Vercel serverless without /api/health, try POST /api/uploads directly once.
    return true;
  }
}

/**
 * Permanently uploads pre-compressed complaint photos with 3-tier storage:
 * 1. Vercel Blob (`POST /api/uploads`) — used automatically when `BLOB_READ_WRITE_TOKEN` is set.
 * 2. Firebase Storage — used automatically if a Storage bucket is enabled in Firebase Console.
 * 3. Firestore permanent `complaints/{complaintId}/photos/{photoId}` subcollection —
 *    guaranteed zero-config permanent cloud storage so submission works immediately in BOTH
 *    AI Studio preview AND Vercel production without failing!
 */
export async function uploadComplaintPhotos(
  complaintId: string,
  photos: CompressedPhoto[],
  onProgress?: (progress: PhotoUploadProgress) => void
): Promise<UploadedPhotoResult[]> {
  if (photos.length === 0) return [];

  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in with Google before uploading photographs.');
  }

  let idToken = '';
  try {
    idToken = await currentUser.getIdToken();
  } catch {
    idToken = '';
  }

  const blobReady = Boolean(idToken) && (await isBlobApiLikelyConfigured());
  let tryFirebaseStorage = true;
  const results: UploadedPhotoResult[] = [];

  for (let i = 0; i < photos.length; i += 1) {
    const photo = photos[i];
    const fileName = `photo_${i + 1}_${Date.now()}.jpg`;
    onProgress?.({
      index: i,
      total: photos.length,
      percent: 25,
      stage: 'uploading',
      message: `Uploading photo ${i + 1} of ${photos.length}...`,
    });

    // Tier 1: Vercel Blob serverless API
    if (blobReady && idToken) {
      try {
        const uploaded = await uploadViaServerlessApi(complaintId, photo, idToken);
        results.push(uploaded);
        onProgress?.({ index: i, total: photos.length, percent: 100, stage: 'done' });
        continue;
      } catch {
        // Move cleanly to next permanent provider
      }
    }

    // Tier 2: Firebase Storage (skip remaining photos if first fails with missing bucket/404)
    if (tryFirebaseStorage) {
      try {
        const url = await uploadViaFirebaseStorage(complaintId, fileName, photo, (pct) => {
          onProgress?.({
            index: i,
            total: photos.length,
            percent: Math.max(25, pct),
            stage: 'uploading',
          });
        });
        results.push({
          url,
          provider: 'firebase-storage',
          size: photo.compressedSize,
          contentType: photo.mimeType,
        });
        onProgress?.({ index: i, total: photos.length, percent: 100, stage: 'done' });
        continue;
      } catch {
        tryFirebaseStorage = false;
      }
    }

    // Tier 3: Permanent Firestore photo subcollection (saved atomically inside the complaint writeBatch)
    const compact = await ensureFitsFirestore(photo);
    const photoId = `photo_${i + 1}_${Date.now()}`;
    results.push({
      url: `firestore-photo://${complaintId}/${photoId}`,
      provider: 'firestore-photo',
      size: compact.sizeBytes,
      contentType: 'image/jpeg',
      pendingFirestorePhoto: {
        photoId,
        complaintId,
        contentType: 'image/jpeg',
        dataUrl: compact.dataUrl,
        sizeBytes: compact.sizeBytes,
        width: compact.width,
        height: compact.height,
      },
    });
    onProgress?.({ index: i, total: photos.length, percent: 100, stage: 'done' });
  }

  return results;
}
